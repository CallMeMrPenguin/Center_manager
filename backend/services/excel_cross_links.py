from typing import Dict, Tuple, List, Optional


def _col_letter(idx: int) -> str:
    out = ""
    n = idx
    while n > 0:
        n, rem = divmod(n - 1, 26)
        out = chr(65 + rem) + out
    return out


def _escape_sheet(name: str) -> str:
    return "'" + str(name).replace("'", "''") + "'"


def _norm_name(raw) -> str:
    return " ".join(str(raw or "").strip().lower().split())


def _find_header_and_cols(ws) -> Tuple[Optional[int], Dict[str, int]]:
    """Locates the main table header row and maps lowercase header text -> 1-based col index."""
    try:
        max_col = min(40, max(1, ws.UsedRange.Columns.Count))
    except Exception:
        max_col = 15

    for r in range(1, 14):
        row_vals = [str(ws.Cells(r, c).Value or "").strip() for c in range(1, max_col + 1)]
        upper_vals = [v.upper() for v in row_vals]
        if "STT" in upper_vals or "HỌ VÀ TÊN" in upper_vals or "HỌC SINH" in upper_vals:
            col_map: Dict[str, int] = {}
            for c_i, txt in enumerate(row_vals, start=1):
                if txt:
                    col_map[txt.lower()] = c_i
            return r, col_map
    return None, {}


def _col_matching(col_map: Dict[str, int], keywords: List[str]) -> Optional[int]:
    for h_low, c_i in col_map.items():
        for kw in keywords:
            if kw in h_low:
                return c_i
    return None


def _index_student_rows(ws, header_row: int, name_col: int) -> Dict[str, Tuple[str, int]]:
    """Maps normalized student name -> (sheet_name, row_number)."""
    out: Dict[str, Tuple[str, int]] = {}
    try:
        max_row = min(ws.UsedRange.Rows.Count + 5, header_row + 600)
    except Exception:
        max_row = header_row + 200

    empty_streak = 0
    for r in range(header_row + 1, max_row + 1):
        val = ws.Cells(r, name_col).Value
        s = str(val or "").strip()
        if not s:
            empty_streak += 1
            if empty_streak >= 8:
                break
            continue
        empty_streak = 0
        if s.upper().startswith(("NHÓM ", "NHẬN XÉT", "TRUNG BÌNH")):
            continue
        key = _norm_name(s)
        if key and key not in out:
            out[key] = (ws.Name, r)
    return out


def _add_clean_hyperlink(ws, cell, target_sheet: str, target_addr: str, tooltip: str = ""):
    """Adds an internal worksheet hyperlink while preserving the cell's existing font styling."""
    orig_val = cell.Value
    if orig_val is None or str(orig_val).strip() in ("", "-", "–"):
        return
    try:
        orig_color = cell.Font.Color
        orig_bold = cell.Font.Bold
        orig_size = cell.Font.Size
        orig_name = cell.Font.Name
        sub_addr = f"{_escape_sheet(target_sheet)}!{target_addr}"
        ws.Hyperlinks.Add(
            Anchor=cell,
            Address="",
            SubAddress=sub_addr,
            ScreenTip=tooltip or f"Chuyển đến {target_sheet}",
            TextToDisplay=str(orig_val),
        )
        cell.Font.Name = orig_name or "Segoe UI"
        cell.Font.Size = orig_size or 10
        cell.Font.Bold = orig_bold
        cell.Font.Color = orig_color
        cell.Font.Underline = 2  # Subtle single underline indicating clickability
    except Exception:
        pass


def wire_workbook_hyperlinks(wb):
    """
    Connects related tabs across a multi-sheet report workbook with clickable Excel hyperlinks:
    - Bảng Xếp Hạng: Student Name -> Ma Trận Nắm Vững (or Lịch Sử); Xếp Hạng -> Phân Nhóm; Xu Hướng -> Biến Động
    - Phân Nhóm / Biến Động / Cần Phụ Đạo / Ma Trận Nắm Vững: Student Name -> Bảng Xếp Hạng
    - Thống Kê Kỹ Năng & Unit: Unit Name -> matching Unit column on Ma Trận Nắm Vững (or Phân Tích Pivot)
    - Quick jump navigation strip on Biểu Đồ Tổng Quan & Phân Tích Pivot
    """
    visible_sheets = [w for w in wb.Worksheets if w.Visible == -1 and not w.Name.startswith("_")]
    if len(visible_sheets) < 2:
        return

    rankings_ws = None
    grouping_ws = None
    fluct_ws = None
    remedial_ws = None
    history_ws = None
    unit_ws = None
    pivot_ws = None
    dashboard_ws = None
    glossary_ws = None
    mastery_sheets = []

    for w in visible_sheets:
        n = w.Name
        if "Bảng Xếp Hạng" in n or rankings_ws is None and n not in (
            "Biểu Đồ Tổng Quan", "Phân Tích Pivot", "Chú Giải Thuật Ngữ",
            "Phân Nhóm Học Lực", "Biến Động Điểm Số", "Danh Sách Cần Phụ Đạo",
            "Thống Kê Kỹ Năng & Unit", "Lịch Sử Điểm Số"
        ) and "Ma Trận" not in n:
            if rankings_ws is None:
                rankings_ws = w
        if "Phân Nhóm" in n:
            grouping_ws = w
        elif "Biến Động" in n:
            fluct_ws = w
        elif "Phụ Đạo" in n:
            remedial_ws = w
        elif "Ma Trận" in n:
            mastery_sheets.append(w)
        elif "Thống Kê Kỹ Năng" in n:
            unit_ws = w
        elif "Lịch Sử" in n:
            history_ws = w
        elif "Pivot" in n:
            pivot_ws = w
        elif "Biểu Đồ" in n:
            dashboard_ws = w
        elif "Chú Giải" in n:
            glossary_ws = w

    # Index student locations across tabs
    rank_idx: Dict[str, Tuple[str, int]] = {}
    group_idx: Dict[str, Tuple[str, int]] = {}
    fluct_idx: Dict[str, Tuple[str, int]] = {}
    mastery_idx: Dict[str, Tuple[str, int]] = {}
    history_idx: Dict[str, Tuple[str, int]] = {}
    unit_col_idx: Dict[str, Tuple[str, str, int]] = {}

    if rankings_ws:
        r_hdr, r_cols = _find_header_and_cols(rankings_ws)
        r_name_c = _col_matching(r_cols, ["họ và tên", "học sinh"])
        if r_hdr and r_name_c:
            rank_idx = _index_student_rows(rankings_ws, r_hdr, r_name_c)

    if grouping_ws:
        g_hdr, g_cols = _find_header_and_cols(grouping_ws)
        g_name_c = _col_matching(g_cols, ["họ và tên", "học sinh"])
        if g_hdr and g_name_c:
            group_idx = _index_student_rows(grouping_ws, g_hdr, g_name_c)

    if fluct_ws:
        f_hdr, f_cols = _find_header_and_cols(fluct_ws)
        f_name_c = _col_matching(f_cols, ["họ và tên", "học sinh"])
        if f_hdr and f_name_c:
            fluct_idx = _index_student_rows(fluct_ws, f_hdr, f_name_c)

    for m_ws in mastery_sheets:
        m_hdr, m_cols = _find_header_and_cols(m_ws)
        m_name_c = _col_matching(m_cols, ["học sinh", "họ và tên"])
        if m_hdr and m_name_c:
            mastery_idx.update(_index_student_rows(m_ws, m_hdr, m_name_c))
            # Index unit column headers on mastery sheet
            for c_i in range(m_name_c + 1, min(60, m_ws.UsedRange.Columns.Count + 1)):
                h_txt = str(m_ws.Cells(m_hdr, c_i).Value or "").strip()
                if h_txt:
                    first_line = h_txt.splitlines()[0].strip().lower()
                    if first_line and first_line not in unit_col_idx:
                        unit_col_idx[first_line] = (m_ws.Name, _col_letter(c_i), m_hdr)

    if history_ws:
        h_hdr, h_cols = _find_header_and_cols(history_ws)
        h_name_c = _col_matching(h_cols, ["học sinh", "họ và tên"])
        if h_hdr and h_name_c:
            history_idx = _index_student_rows(history_ws, h_hdr, h_name_c)

    # 1. Wire links FROM Bảng Xếp Hạng -> Mastery / History / Grouping / Fluctuations
    if rankings_ws:
        r_hdr, r_cols = _find_header_and_cols(rankings_ws)
        r_name_c = _col_matching(r_cols, ["họ và tên", "học sinh"])
        r_trend_c = _col_matching(r_cols, ["xu hướng"])
        r_tier_c = _col_matching(r_cols, ["xếp hạng"])
        if r_hdr and r_name_c:
            for key, (_sn, row_n) in rank_idx.items():
                dest = mastery_idx.get(key) or history_idx.get(key)
                if dest:
                    _add_clean_hyperlink(
                        rankings_ws, rankings_ws.Cells(row_n, r_name_c),
                        dest[0], f"B{dest[1]}", f"Xem chi tiết tại {dest[0]}"
                    )
                if r_trend_c and key in fluct_idx:
                    d_f = fluct_idx[key]
                    _add_clean_hyperlink(
                        rankings_ws, rankings_ws.Cells(row_n, r_trend_c),
                        d_f[0], f"B{d_f[1]}", f"Xem biến động tại {d_f[0]}"
                    )
                if r_tier_c and key in group_idx:
                    d_g = group_idx[key]
                    _add_clean_hyperlink(
                        rankings_ws, rankings_ws.Cells(row_n, r_tier_c),
                        d_g[0], f"B{d_g[1]}", f"Xem phân nhóm tại {d_g[0]}"
                    )

    # 2. Wire links FROM child sheets BACK to Bảng Xếp Hạng (or Mastery from Remedial)
    back_sheets = [w for w in (grouping_ws, fluct_ws, remedial_ws, *mastery_sheets) if w is not None]
    for s_ws in back_sheets:
        s_hdr, s_cols = _find_header_and_cols(s_ws)
        s_name_c = _col_matching(s_cols, ["họ và tên", "học sinh"])
        if not (s_hdr and s_name_c):
            continue
        s_map = _index_student_rows(s_ws, s_hdr, s_name_c)
        for key, (_sn, row_n) in s_map.items():
            target = (
                mastery_idx.get(key) if (s_ws == remedial_ws and key in mastery_idx) else rank_idx.get(key)
            )
            if target and target[0] != s_ws.Name:
                _add_clean_hyperlink(
                    s_ws, s_ws.Cells(row_n, s_name_c),
                    target[0], f"C{target[1]}", f"Đi tới {target[0]}"
                )

    # 3. Wire links FROM Thống Kê Kỹ Năng & Unit -> Ma Trận Nắm Vững unit column
    if unit_ws and (unit_col_idx or pivot_ws):
        u_hdr, u_cols = _find_header_and_cols(unit_ws)
        u_col = _col_matching(u_cols, ["unit", "chuyên đề"])
        if u_hdr and u_col:
            for r in range(u_hdr + 1, u_hdr + 120):
                val = str(unit_ws.Cells(r, u_col).Value or "").strip()
                if not val or val.upper().startswith("NHẬN XÉT"):
                    break
                low = val.lower()
                matched = None
                for uk, dest in unit_col_idx.items():
                    if uk in low or low in uk:
                        matched = dest
                        break
                if matched:
                    _add_clean_hyperlink(
                        unit_ws, unit_ws.Cells(r, u_col),
                        matched[0], f"{matched[1]}{matched[2]}", f"Xem cột {val} tại {matched[0]}"
                    )
                elif pivot_ws:
                    _add_clean_hyperlink(
                        unit_ws, unit_ws.Cells(r, u_col),
                        pivot_ws.Name, "A8", "Mở Phân Tích Pivot"
                    )

    # 4. Quick navigation links on Biểu Đồ Tổng Quan, Phân Tích Pivot, and Ma Trận Nắm Vững
    nav_targets = [
        (rankings_ws, "Bảng Xếp Hạng"),
        (dashboard_ws, "Biểu Đồ"),
        (pivot_ws, "Phân Tích Pivot"),
        (mastery_sheets[0] if mastery_sheets else None, "Ma Trận Nắm Vững"),
        (remedial_ws, "Cần Phụ Đạo"),
        (glossary_ws, "Chú Giải"),
    ]
    for host_ws in (dashboard_ws, pivot_ws):
        if host_ws is None:
            continue
        col_cur = 11  # Start at col K in Row 1 (right of merged A1:J1)
        for tgt_ws, label in nav_targets:
            if tgt_ws is None or tgt_ws.Name == host_ws.Name:
                continue
            cell = host_ws.Cells(1, col_cur)
            cell.Value = f"→ {label}"
            cell.Font.Name = "Segoe UI"
            cell.Font.Size = 9
            cell.Font.Bold = True
            cell.Font.Color = 0xD84E1D  # Royal blue BGR
            cell.HorizontalAlignment = -4108
            cell.VerticalAlignment = -4108
            _add_clean_hyperlink(host_ws, cell, tgt_ws.Name, "A1", f"Chuyển nhanh tới {tgt_ws.Name}")
            host_ws.Columns(col_cur).ColumnWidth = max(float(host_ws.Columns(col_cur).ColumnWidth), len(label) + 4)
            col_cur += 1

    # Add 1-click link from each Ma Trận Nắm Vững sheet -> Phân Tích Pivot
    if pivot_ws is not None:
        for m_ws in mastery_sheets:
            try:
                m_cols = max(4, m_ws.UsedRange.Columns.Count)
                link_col = m_cols + 1
                c_link = m_ws.Cells(1, link_col)
                c_link.Value = "→ Phân Tích Pivot"
                c_link.Font.Name = "Segoe UI"
                c_link.Font.Size = 9.5
                c_link.Font.Bold = True
                c_link.Font.Color = 0xD84E1D
                c_link.HorizontalAlignment = -4108
                c_link.VerticalAlignment = -4108
                _add_clean_hyperlink(
                    m_ws, c_link, pivot_ws.Name, "A8",
                    "Mở bảng Pivot lọc Từ Vựng / Ngữ Pháp"
                )
                m_ws.Columns(link_col).ColumnWidth = 20
            except Exception:
                pass

    # Link KPI cards on Bảng Xếp Hạng -> Biểu Đồ Tổng Quan / Danh Sách Cần Phụ Đạo
    if rankings_ws is not None and (dashboard_ws is not None or remedial_ws is not None):
        try:
            max_c = min(14, max(1, rankings_ws.UsedRange.Columns.Count))
            for r_kpi in (4, 5):
                for c_kpi in range(1, max_c + 1):
                    v_txt = str(rankings_ws.Cells(r_kpi, c_kpi).Value or "").strip().lower()
                    if not v_txt:
                        continue
                    if dashboard_ws and ("điểm tb" in v_txt or "giỏi" in v_txt):
                        _add_clean_hyperlink(
                            rankings_ws, rankings_ws.Cells(r_kpi, c_kpi),
                            dashboard_ws.Name, "A1", "Mở Biểu Đồ Tổng Quan"
                        )
                    elif remedial_ws and ("bổ trợ" in v_txt or "phụ đạo" in v_txt):
                        _add_clean_hyperlink(
                            rankings_ws, rankings_ws.Cells(r_kpi, c_kpi),
                            remedial_ws.Name, "A1", "Mở Danh Sách Cần Phụ Đạo"
                        )
        except Exception:
            pass
