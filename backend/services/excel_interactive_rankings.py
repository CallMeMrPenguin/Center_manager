import gc
import os
import tempfile
from typing import List, Dict, Any, Optional

from services.excel_pivot_charts import add_dashboard_charts_sheet
from services.excel_cross_links import wire_workbook_hyperlinks

# Semantic palette in Excel COM BGR format (0xBBGGRR), matching excelStyles.ts
TONE_BGR = {
    "emerald": (0x577804, 0xF5FDEC),  # text #047857, fill #ECFDF5
    "blue":    (0xD84E1D, 0xFFF6EF),  # text #1D4ED8, fill #EFF6FF
    "amber":   (0x0953B4, 0xEBFBFF),  # text #B45309, fill #FFFBEB
    "rose":    (0x3C12BE, 0xF2F1FF),  # text #BE123C, fill #FFF1F2
}


def _col_letter(idx: int) -> str:
    """Converts 1-based column index to Excel column letters (e.g., 1 -> A, 14 -> N)."""
    out = ""
    n = idx
    while n > 0:
        n, rem = divmod(n - 1, 26)
        out = chr(65 + rem) + out
    return out


def _escape_sheet(name: str) -> str:
    return "'" + str(name).replace("'", "''") + "'"


def _build_lookup_sheet(wb, sheet_meta: Dict[str, Any], idx: int):
    """Creates hidden lookup sheet _HS_<idx> storing text values and semantic color tones."""
    students = sheet_meta.get("students") or []
    row_count = int(sheet_meta["row_count"])
    if row_count <= 0 or not students:
        return None

    lookup_ws = wb.Worksheets.Add(Before=None, After=wb.Worksheets(wb.Worksheets.Count))
    lookup_ws.Name = f"_HS_{idx}"
    # Keep all lookup cells as literal text so decimals like '8.0' stay '8.0'
    lookup_ws.Range(f"A1:S{row_count + 2}").NumberFormat = "@"

    # Columns A..S (1..19)
    headers = [
        "name", "class_name", "rank_str", "nang_luc", "chuyen_can",
        "skills_summary", "btvn", "trend_stab",
        "cmt_nl", "cmt_cc", "cmt_stab", "cmt_action",
        "nl_tone", "cc_tone", "btvn_tone", "stab_tone", "action_tone",
        "cmt_simple_nl", "cmt_simple_action",
    ]
    for c_i, h in enumerate(headers, start=1):
        lookup_ws.Cells(1, c_i).Value = h

    for r_off, st in enumerate(students[:row_count]):
        rr = 2 + r_off
        trend_s = st.get("trend", "-")
        vol_s = st.get("volatility", "-")
        trend_stab = f"{trend_s} · {vol_s}" if vol_s and vol_s != "-" else trend_s
        fallback_lines = [ln.lstrip("- ").strip() for ln in str(st.get("comment", "")).splitlines() if ln.strip()]
        cmt_nl_val = st.get("cmt_nl") or (fallback_lines[0] if len(fallback_lines) > 0 else "")
        cmt_action_val = st.get("cmt_action") or (fallback_lines[3] if len(fallback_lines) > 3 else "")
        vals = [
            st.get("name", ""),
            st.get("class_name", "-"),
            st.get("rank_str", "-"),
            st.get("nang_luc", "-"),
            st.get("chuyen_can", "-"),
            st.get("skills_summary") or f"TV {st.get('vocab', '-')} · NP {st.get('grammar', '-')} · LĐ {st.get('mock_test', '-')}",
            st.get("btvn", "-"),
            trend_stab,
            cmt_nl_val,
            st.get("cmt_cc") or (fallback_lines[1] if len(fallback_lines) > 1 else ""),
            st.get("cmt_stab") or (fallback_lines[2] if len(fallback_lines) > 2 else ""),
            cmt_action_val,
            st.get("nl_tone", "blue"),
            st.get("cc_tone", "blue"),
            st.get("btvn_tone", "blue"),
            st.get("stab_tone", "emerald"),
            st.get("action_tone", "blue"),
            st.get("cmt_simple_nl") or cmt_nl_val,
            st.get("cmt_simple_action") or cmt_action_val,
        ]
        for c_i, v in enumerate(vals, start=1):
            lookup_ws.Cells(rr, c_i).Value = v

    lookup_ws.Visible = 0  # xlSheetHidden
    return lookup_ws


def _apply_tone_cf(
    cell_range,
    cond_expr: str,
    tone_lookup_expr: str,
    border_color: int = 0xF0E8E2,
    bold: Optional[bool] = None,
):
    """Attaches 4 semantic color Conditional Formatting rules (emerald/blue/amber/rose) active when cond_expr is TRUE."""
    for tone_key, (fg_bgr, bg_bgr) in TONE_BGR.items():
        fc = cell_range.FormatConditions.Add(
            2, None, f'=AND({cond_expr},{tone_lookup_expr}="{tone_key}")'
        )
        fc.Font.Color = fg_bgr
        if bold is not None:
            fc.Font.Bold = bold
        fc.Interior.Color = bg_bgr
        fc.Borders.LineStyle = 1
        fc.Borders.Color = border_color


def _attach_checkbox_and_frozen_panel(target_ws, lookup_ws, sheet_meta: Dict[str, Any]):
    """
    Attaches:
    1. Native Excel cell Checkboxes in Column A ('Chọn') for every student row.
    2. Row-focus Conditional Formatting fading unchecked rows white-on-white when >= 1 box is checked.
    3. A fully color-coded real-cell Student Summary Card pinned inside FROZEN ROWS 1..7 on the right
       so scrolling down to student #23, #38, or #200 keeps 100% of the card visible at all times.
    """
    header_row = int(sheet_meta["header_row"])
    row_count = int(sheet_meta["row_count"])
    col_count = int(sheet_meta["col_count"])
    students = sheet_meta.get("students") or []
    if row_count <= 0 or col_count <= 1 or not students:
        return

    first_data = header_row + 1
    last_data = header_row + row_count
    end_col = _col_letter(col_count)
    chk_range_abs = f"$A${first_data}:$A${last_data}"

    if target_ws.AutoFilterMode:
        target_ws.AutoFilterMode = False

    # 1. Native Excel Checkboxes in Column A
    chk_rng = target_ws.Range(f"A{first_data}:A{last_data}")
    for r in range(first_data, last_data + 1):
        target_ws.Cells(r, 1).Value = False
    try:
        chk_rng.CellControl.SetCheckbox()
    except Exception:
        pass
    chk_rng.HorizontalAlignment = -4108
    chk_rng.VerticalAlignment = -4108
    target_ws.Columns(1).ColumnWidth = 6.5

    # Ignore spurious green 'number stored as text' warning triangles on data rows
    try:
        for r in range(first_data, last_data + 1):
            for c in range(2, col_count + 1):
                target_ws.Cells(r, c).Errors(3).Ignore = True
    except Exception:
        pass

    # 2. Row-focus Conditional Formatting on student rows B..end_col
    data_rng = target_ws.Range(f"B{first_data}:{end_col}{last_data}")
    fc_hide = data_rng.FormatConditions.Add(
        2, None, f"=AND(COUNTIF({chk_range_abs},TRUE)>0,$A{first_data}=FALSE)"
    )
    fc_hide.Font.Color = 0xFFFFFF
    fc_hide.Interior.Color = 0xFFFFFF
    fc_hide.StopIfTrue = True

    fc_sel = data_rng.FormatConditions.Add(2, None, f"=$A{first_data}=TRUE")
    fc_sel.Interior.Color = 0xFFF6EF  # Soft light-blue BGR
    fc_sel.Font.Bold = True

    # Compact table column widths so Bảng Xếp Hạng + Individual Student Card fit side-by-side on screen
    compact_widths = {
        "chọn": 6.5, "stt": 7.0, "họ và tên": 19.5, "lớp": 10.5,
        "chuyên cần": 12.0, "từ vựng": 9.5, "ngữ pháp": 10.5,
        "btvn": 8.5, "btvn 2": 8.5, "luyện đề": 10.5,
        "xu hướng": 12.0, "năng lực": 10.0, "tổng điểm": 10.5, "xếp hạng": 20.5,
    }
    for c_i in range(1, col_count + 1):
        h_low = str(target_ws.Cells(header_row, c_i).Value or "").strip().lower()
        if h_low in compact_widths:
            target_ws.Columns(c_i).ColumnWidth = compact_widths[h_low]

    # 3. Color-coded real-cell summary card pinned in FROZEN ROWS 1..7 right next to the table
    p_cols = [col_count + 2 + i for i in range(5)]
    l1, l2, l3, l4, l5 = (_col_letter(c) for c in p_cols)

    target_ws.Columns(col_count + 1).ColumnWidth = 2.2
    for col_i, w_val in zip(p_cols, (16, 22, 21, 12, 27)):
        target_ws.Columns(col_i).ColumnWidth = w_val

    esc_lk = _escape_sheet(lookup_ws.Name)
    n_end = 1 + min(len(students), row_count)
    cond_one = f"COUNTIF({chk_range_abs},TRUE)=1"
    cond_multi = f"COUNTIF({chk_range_abs},TRUE)>1"
    match_expr = f"MATCH(TRUE,{chk_range_abs},0)"

    def _lk(col_ltr: str) -> str:
        return f"INDEX({esc_lk}!${col_ltr}$2:${col_ltr}${n_end},{match_expr})"

    # Ensure comfortable row heights for the 7 frozen rows (without shrinking existing taller rows)
    min_heights = {1: 28, 2: 28, 3: 19, 4: 26, 5: 26, 6: 26, 7: 30}
    for r_i, min_h in min_heights.items():
        if float(target_ws.Rows(r_i).RowHeight) < min_h:
            target_ws.Rows(r_i).RowHeight = min_h

    # Row 1: Royal Blue Student Banner (1 selected) or Amber hint (>1 selected)
    r1_rng = target_ws.Range(f"{l1}1:{l5}1")
    r1_rng.Merge()
    target_ws.Range(f"{l1}1").Formula = (
        f'=IF({cond_one},{_lk("A")}&"  —  "&{_lk("B")}&" · "&{_lk("C")},'
        f'IF({cond_multi},"Đang chọn "&COUNTIF({chk_range_abs},TRUE)&" học sinh — chỉ chọn 1 ô để xem thẻ chi tiết",""))'
    )
    target_ws.Range(f"{l1}1").Font.Name = "Segoe UI"
    target_ws.Range(f"{l1}1").Font.Size = 11
    target_ws.Range(f"{l1}1").Font.Bold = True
    target_ws.Range(f"{l1}1").HorizontalAlignment = -4131
    target_ws.Range(f"{l1}1").VerticalAlignment = -4108
    target_ws.Range(f"{l1}1").IndentLevel = 1
    fc_r1 = r1_rng.FormatConditions.Add(2, None, f"={cond_one}")
    fc_r1.Interior.Color = 0xD84E1D  # Royal Blue #1D4ED8 BGR
    fc_r1.Font.Color = 0xFFFFFF
    fc_r1_multi = r1_rng.FormatConditions.Add(2, None, f"={cond_multi}")
    fc_r1_multi.Interior.Color = 0xEBFBFF  # Soft Amber BGR
    fc_r1_multi.Font.Color = 0x0953B4      # Amber text BGR

    # Row 2: 5 Individual Semantically Colored Metric Pills
    kpi_specs = [
        (p_cols[0], f'=IF({cond_one},"Năng lực: "&{_lk("D")},"")', _lk("M")),
        (p_cols[1], f'=IF({cond_one},"Chuyên cần: "&{_lk("E")},"")', _lk("N")),
        (p_cols[2], f'=IF({cond_one},{_lk("F")},"")', _lk("M")),
        (p_cols[3], f'=IF({cond_one},"BTVN: "&{_lk("G")},"")', _lk("O")),
        (p_cols[4], f'=IF({cond_one},{_lk("H")},"")', _lk("P")),
    ]
    for col_i, formula_str, tone_expr in kpi_specs:
        cell = target_ws.Cells(2, col_i)
        cell.Formula = formula_str
        cell.Font.Name = "Segoe UI"
        cell.Font.Size = 9.5
        cell.Font.Bold = True
        cell.WrapText = True
        cell.HorizontalAlignment = -4108
        cell.VerticalAlignment = -4108
        _apply_tone_cf(cell, cond_one, tone_expr)

    # Row 3: Commentary Section Sub-Header + Native 'Chi tiết' Toggle Checkbox
    r3_hdr = target_ws.Range(f"{l1}3:{l3}3")
    r3_hdr.Merge()
    target_ws.Range(f"{l1}3").Formula = f'=IF({cond_one},"NHẬN XÉT & ĐỊNH HƯỚNG","")'
    target_ws.Range(f"{l1}3").Font.Name = "Segoe UI"
    target_ws.Range(f"{l1}3").Font.Size = 9
    target_ws.Range(f"{l1}3").Font.Bold = True
    target_ws.Range(f"{l1}3").HorizontalAlignment = -4131
    target_ws.Range(f"{l1}3").VerticalAlignment = -4108
    target_ws.Range(f"{l1}3").IndentLevel = 1

    lbl_detail = target_ws.Range(f"{l4}3")
    lbl_detail.Formula = f'=IF({cond_one},"Chi tiết","")'
    lbl_detail.Font.Name = "Segoe UI"
    lbl_detail.Font.Size = 9
    lbl_detail.Font.Bold = True
    lbl_detail.HorizontalAlignment = -4152  # xlRight
    lbl_detail.VerticalAlignment = -4108

    chk_detail = target_ws.Range(f"{l5}3")
    chk_detail.Value = False
    try:
        chk_detail.CellControl.SetCheckbox()
    except Exception:
        pass
    chk_detail.HorizontalAlignment = -4131  # xlLeft (sits snugly next to "Chi tiết")
    chk_detail.VerticalAlignment = -4108
    chk_detail.Font.Color = 0xFFFFFF  # Invisible until a student row is checked

    r3_all = target_ws.Range(f"{l1}3:{l5}3")
    fc_r3 = r3_all.FormatConditions.Add(2, None, f"={cond_one}")
    fc_r3.Interior.Color = 0xFFF2EB
    fc_r3.Font.Color = 0xAF401E

    # Rows 4-7: Simplified (Chi tiết = FALSE: 2 lines) vs Detailed (Chi tiết = TRUE: 4 lines)
    is_detail = f"${l5}$3=TRUE"
    cond_detail = f"AND({cond_one},{is_detail})"
    cond_simple = f"AND({cond_one},NOT({is_detail}))"

    # Row 4: Simplified Năng lực (no jargon) when Chi tiết=FALSE; Technical Năng lực (EMA/α/PI) when TRUE
    r4_rng = target_ws.Range(f"{l1}4:{l5}4")
    r4_rng.Merge()
    c4 = target_ws.Range(f"{l1}4")
    c4.Formula = f'=IF({cond_one},IF({is_detail},{_lk("I")},{_lk("R")}),"")'
    c4.Font.Name = "Segoe UI"
    c4.Font.Size = 9.5
    c4.WrapText = True
    c4.HorizontalAlignment = -4131
    c4.VerticalAlignment = -4108
    c4.IndentLevel = 1
    _apply_tone_cf(r4_rng, cond_one, _lk("M"), border_color=0xE1D5CB)

    # Row 5: Detailed Chuyên cần (with ω split) when Chi tiết=TRUE; plain Định hướng (bold) when FALSE
    r5_rng = target_ws.Range(f"{l1}5:{l5}5")
    r5_rng.Merge()
    c5 = target_ws.Range(f"{l1}5")
    c5.Formula = f'=IF({cond_one},IF({is_detail},{_lk("J")},{_lk("S")}),"")'
    c5.Font.Name = "Segoe UI"
    c5.Font.Size = 9.5
    c5.WrapText = True
    c5.HorizontalAlignment = -4131
    c5.VerticalAlignment = -4108
    c5.IndentLevel = 1
    _apply_tone_cf(r5_rng, cond_detail, _lk("N"), border_color=0xE1D5CB, bold=False)
    _apply_tone_cf(r5_rng, cond_simple, _lk("Q"), border_color=0xE1D5CB, bold=True)

    # Rows 6-7: Extra detail lines visible ONLY when Chi tiết=TRUE
    for r_num, text_col, tone_col, is_bold in (
        (6, "K", "P", False),  # Độ ổn định (#6 numbers)
        (7, "L", "Q", True),   # Định hướng
    ):
        row_rng = target_ws.Range(f"{l1}{r_num}:{l5}{r_num}")
        row_rng.Merge()
        cell = target_ws.Range(f"{l1}{r_num}")
        cell.Formula = f'=IF({cond_detail},{_lk(text_col)},"")'
        cell.Font.Name = "Segoe UI"
        cell.Font.Size = 9.5
        cell.Font.Bold = is_bold
        cell.WrapText = True
        cell.HorizontalAlignment = -4131
        cell.VerticalAlignment = -4108
        cell.IndentLevel = 1
        _apply_tone_cf(row_rng, cond_detail, _lk(tone_col), border_color=0xE1D5CB)


def enhance_rankings_workbook_bytes(
    xlsx_bytes: bytes,
    sheets_meta: List[Dict[str, Any]],
    scope_label: str = "",
    add_charts: bool = False,
    add_hyperlinks: bool = False,
) -> bytes:
    """
    Post-processes an ExcelJS .xlsx workbook using Windows Excel COM to attach:
    - Native per-row Excel Checkboxes (Col A) + frozen Student Summary Card with 'Chi tiết' toggle
    - Live formula-driven Chart Dashboard ('Biểu Đồ Tổng Quan')
    - Cross-sheet internal hyperlinks connecting related tabs
    """
    has_work = bool(sheets_meta or add_charts or add_hyperlinks)
    if not xlsx_bytes or not has_work:
        return xlsx_bytes

    import pythoncom
    import win32com.client

    fd, tmp_path = tempfile.mkstemp(suffix=".xlsx", prefix="cm_rank_")
    os.close(fd)
    with open(tmp_path, "wb") as f:
        f.write(xlsx_bytes)

    pythoncom.CoInitialize()
    try:
        excel = win32com.client.DispatchEx("Excel.Application")
        excel.Visible = False
        excel.DisplayAlerts = False
        excel.ScreenUpdating = False
        try:
            excel.ErrorCheckingOptions.NumberAsText = False
        except Exception:
            pass

        wb = excel.Workbooks.Open(tmp_path)
        try:
            for idx, meta in enumerate(sheets_meta or [], start=1):
                s_name = meta.get("sheet_name")
                if not s_name:
                    continue
                target_ws = None
                for w in wb.Worksheets:
                    if w.Name == s_name:
                        target_ws = w
                        break
                if target_ws is None:
                    continue

                lookup_ws = _build_lookup_sheet(wb, meta, idx)
                if lookup_ws is None:
                    continue

                _attach_checkbox_and_frozen_panel(target_ws, lookup_ws, meta)

            if add_charts and sheets_meta:
                add_dashboard_charts_sheet(
                    wb,
                    sheets_meta[0],
                    scope_label=scope_label or "Báo Cáo Học Tập",
                )

            if add_hyperlinks:
                wire_workbook_hyperlinks(wb)

            # Always activate Bảng Xếp Hạng (first visible sheet) so workbook opens directly on it
            first_visible = None
            for w in wb.Worksheets:
                if w.Visible == -1:
                    first_visible = w
                    break
            if first_visible is not None:
                try:
                    first_visible.Activate()
                except Exception:
                    pass

            excel.CalculateFull()
            wb.Save()
            wb.Close(False)
        finally:
            try:
                excel.Quit()
            except Exception:
                pass
            wb = None
            excel = None
            gc.collect()

        with open(tmp_path, "rb") as f:
            return f.read()
    finally:
        pythoncom.CoUninitialize()
        try:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
        except Exception:
            pass
