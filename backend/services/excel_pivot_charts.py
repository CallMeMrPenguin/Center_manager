import re
from typing import List, Dict, Any, Optional

# Excel COM BGR colors (0xBBGGRR) matching frontend excelStyles.ts
BGR_ROYAL_BLUE = 0xD84E1D   # #1D4ED8
BGR_BLUE = 0xEB6325         # #2563EB
BGR_EMERALD = 0x699605      # #059669
BGR_PURPLE = 0xED3A7C       # #7C3AED
BGR_AMBER = 0x0677D9        # #D97706
BGR_ORANGE = 0x0C58EA       # #EA580C
BGR_ROSE = 0x481DE1         # #E11D48
BGR_INK = 0x2A170F          # #0F172A
BGR_MUTED = 0x8B7464        # #64748B
BGR_HEADER_BG = 0xF9F5F1    # #F1F5F9
BGR_ZEBRA_BG = 0xFCFAF8     # #F8FAFC
BGR_BORDER = 0xF0E8E2       # #E2E8F0
BGR_HEADER_BORDER = 0xE1D5CB  # #CBD5E1

# Semantic (text_bgr, fill_bgr) pairs matching excelStyles.ts
PAIR_EMERALD = (0x577804, 0xF5FDEC)  # #047857 / #ECFDF5
PAIR_BLUE = (0xD84E1D, 0xFFF6EF)     # #1D4ED8 / #EFF6FF
PAIR_PURPLE = (0xED3A7C, 0xFFF3F5)   # #7C3AED / #F5F3FF
PAIR_AMBER = (0x0953B4, 0xEBFBFF)    # #B45309 / #FFFBEB
PAIR_ORANGE = (0x0C41C2, 0xEDF7FF)   # #C2410C / #FFF7ED
PAIR_ROSE = (0x3C12BE, 0xF2F1FF)     # #BE123C / #FFF1F2


def _col_letter(idx: int) -> str:
    out = ""
    n = idx
    while n > 0:
        n, rem = divmod(n - 1, 26)
        out = chr(65 + rem) + out
    return out


def _escape_sheet(name: str) -> str:
    return "'" + str(name).replace("'", "''") + "'"


def _format_unit_skill_label(raw_unit: str, raw_skill: str) -> str:
    """Formats long unit strings into compact 'Unit X_Grammar' or 'Unit X_Vocab' without unit names."""
    u_txt = str(raw_unit or "").strip()
    m = re.search(r"(?:unit|bài)\s*(\d+)", u_txt, re.IGNORECASE)
    if m:
        unit_part = f"Unit {m.group(1)}"
    else:
        unit_part = re.split(r"[:\-–—]", u_txt, maxsplit=1)[0].strip() or "Unit"

    sk_low = f"{raw_skill or ''} {u_txt}".lower()
    if "ngữ pháp" in sk_low or "grammar" in sk_low:
        skill_tag = "Grammar"
    elif "từ vựng" in sk_low or "vocab" in sk_low:
        skill_tag = "Vocab"
    else:
        skill_tag = "Mixed"
    return f"{unit_part}_{skill_tag}"


def _score_bar_bgr(score: float) -> int:
    if score >= 8.0:
        return BGR_EMERALD
    if score >= 6.5:
        return BGR_BLUE
    if score >= 5.0:
        return BGR_AMBER
    return BGR_ROSE


def _find_col_by_header(ws, header_row: int, col_count: int, keywords: List[str]) -> Optional[int]:
    for c in range(1, col_count + 1):
        val = str(ws.Cells(header_row, c).Value or "").strip().lower()
        for kw in keywords:
            if kw in val:
                return c
    return None


def _apply_score_cf(rng):
    """Applies live 4-tier semantic score colors (emerald / blue / amber / rose) via Conditional Formatting."""
    try:
        for threshold, (fg_bgr, bg_bgr) in (
            ("8", PAIR_EMERALD),
            ("6.5", PAIR_BLUE),
            ("5", PAIR_AMBER),
        ):
            fc = rng.FormatConditions.Add(1, 7, threshold)  # xlCellValue, xlGreaterEqual
            fc.Font.Color = fg_bgr
            fc.Font.Bold = True
            fc.Interior.Color = bg_bgr
            fc.StopIfTrue = True

        fc_low = rng.FormatConditions.Add(1, 1, "0.01", "4.99")  # xlBetween (>0 and <5)
        fc_low.Font.Color = PAIR_ROSE[0]
        fc_low.Font.Bold = True
        fc_low.Interior.Color = PAIR_ROSE[1]
        fc_low.StopIfTrue = True
    except Exception:
        pass


def _style_table_header(rng, left_cols: Optional[List[int]] = None):
    rng.Font.Name = "Segoe UI"
    rng.Font.Size = 10
    rng.Font.Bold = True
    rng.Font.Color = BGR_INK
    rng.Interior.Color = BGR_HEADER_BG
    rng.VerticalAlignment = -4108
    rng.HorizontalAlignment = -4108
    if left_cols:
        for col_off in left_cols:
            c = rng.Cells(1, col_off)
            c.HorizontalAlignment = -4131
            c.IndentLevel = 1
    rng.Borders(8).LineStyle = 1
    rng.Borders(8).Color = BGR_HEADER_BORDER
    rng.Borders(9).LineStyle = 1
    rng.Borders(9).Weight = -4138  # xlMedium
    rng.Borders(9).Color = BGR_HEADER_BORDER


def _style_chart_clean(chart, title: str):
    """Applies flat modern Light UI styling to an Excel ChartObject."""
    chart.HasTitle = True
    chart.ChartTitle.Text = title
    chart.ChartTitle.Font.Name = "Segoe UI"
    chart.ChartTitle.Font.Size = 11
    chart.ChartTitle.Font.Bold = True
    chart.ChartTitle.Font.Color = BGR_INK
    chart.HasLegend = False
    try:
        chart.ChartArea.Format.Line.Visible = True
        chart.ChartArea.Format.Line.ForeColor.RGB = BGR_BORDER
        chart.ChartArea.Format.Fill.ForeColor.RGB = 0xFFFFFF
        chart.PlotArea.Format.Fill.ForeColor.RGB = 0xFFFFFF
        chart.PlotArea.Format.Line.Visible = False
    except Exception:
        pass
    try:
        ax_val = chart.Axes(2)  # xlValue
        ax_val.MajorGridlines.Format.Line.ForeColor.RGB = BGR_BORDER
        ax_val.TickLabels.Font.Name = "Segoe UI"
        ax_val.TickLabels.Font.Size = 8.5
        ax_val.TickLabels.Font.Color = BGR_MUTED
    except Exception:
        pass
    try:
        ax_cat = chart.Axes(1)  # xlCategory
        ax_cat.TickLabels.Font.Name = "Segoe UI"
        ax_cat.TickLabels.Font.Size = 9
        ax_cat.TickLabels.Font.Color = BGR_INK
    except Exception:
        pass


def add_dashboard_charts_sheet(
    wb,
    rankings_meta: Dict[str, Any],
    scope_label: str = "Báo Cáo Học Tập",
) -> Optional[str]:
    """
    Adds a styled 'Biểu Đồ Tổng Quan' sheet driven by live Excel formulas (COUNTIFS / AVERAGEIF)
    with full semantic text/background coloring and 3 clean native charts.
    """
    rank_name = rankings_meta.get("sheet_name")
    header_row = int(rankings_meta.get("header_row", 7))
    row_count = int(rankings_meta.get("row_count", 0))
    col_count = int(rankings_meta.get("col_count", 0))
    if not rank_name or row_count <= 0:
        return None

    rank_ws = None
    unit_ws = None
    for w in wb.Worksheets:
        if w.Name == rank_name:
            rank_ws = w
        elif "Thống Kê Kỹ Năng" in w.Name or "Thống Kê Unit" in w.Name:
            unit_ws = w
    if rank_ws is None:
        return None

    first_r = header_row + 1
    last_r = header_row + row_count
    esc_rank = _escape_sheet(rank_name)

    col_nl = _find_col_by_header(rank_ws, header_row, col_count, ["năng lực", "tổng điểm"])
    col_tv = _find_col_by_header(rank_ws, header_row, col_count, ["từ vựng"])
    col_np = _find_col_by_header(rank_ws, header_row, col_count, ["ngữ pháp"])
    col_hw = _find_col_by_header(rank_ws, header_row, col_count, ["btvn"])
    col_mt = _find_col_by_header(rank_ws, header_row, col_count, ["luyện đề"])
    if not col_nl:
        return None

    dash_ws = wb.Worksheets.Add(Before=None, After=rank_ws)
    dash_ws.Name = "Biểu Đồ Tổng Quan"
    try:
        dash_ws.Activate()
        wb.Application.ActiveWindow.DisplayGridlines = False
    except Exception:
        pass

    # Clean Title Banner (no subtitle note; K1+ left open for quick links)
    dash_ws.Range("A1:J1").Merge()
    dash_ws.Range("A1").Value = f"BIỂU ĐỒ TỔNG QUAN — {scope_label.upper()}"
    dash_ws.Range("A1").Font.Name = "Segoe UI"
    dash_ws.Range("A1").Font.Size = 13
    dash_ws.Range("A1").Font.Bold = True
    dash_ws.Range("A1").Font.Color = BGR_INK
    dash_ws.Range("A1").VerticalAlignment = -4108
    dash_ws.Range("A1:J1").Borders(9).LineStyle = 1
    dash_ws.Range("A1:J1").Borders(9).Weight = -4138
    dash_ws.Range("A1:J1").Borders(9).Color = BGR_ROYAL_BLUE
    dash_ws.Rows(1).RowHeight = 30
    dash_ws.Rows(2).RowHeight = 10

    # --- Table 1: Học Lực (A3:C9) ---
    nl_rng = f"{esc_rank}!${_col_letter(col_nl)}${first_r}:${_col_letter(col_nl)}${last_r}"
    dash_ws.Range("A3:C3").Value = ("Học Lực", "Số HS", "Tỷ Lệ")
    dash_ws.Rows(3).RowHeight = 26
    _style_table_header(dash_ws.Range("A3:C3"), left_cols=[1])

    tiers = [
        (4, "Giỏi (≥ 8.0)",       f'=COUNTIFS({nl_rng},">=8")',                  BGR_EMERALD, PAIR_EMERALD),
        (5, "Khá (6.5–7.9)",      f'=COUNTIFS({nl_rng},">=6.5",{nl_rng},"<8")',  BGR_BLUE,    PAIR_BLUE),
        (6, "Trung Bình (5–6.4)", f'=COUNTIFS({nl_rng},">=5",{nl_rng},"<6.5")',  BGR_AMBER,   PAIR_AMBER),
        (7, "Yếu (3.5–4.9)",      f'=COUNTIFS({nl_rng},">=3.5",{nl_rng},"<5")',  BGR_ORANGE,  PAIR_ORANGE),
        (8, "Kém (< 3.5)",        f'=COUNTIFS({nl_rng},">0",{nl_rng},"<3.5")',   BGR_ROSE,    PAIR_ROSE),
    ]
    for r_i, lbl, fml, _bar_clr, (fg_bgr, bg_bgr) in tiers:
        dash_ws.Rows(r_i).RowHeight = 23
        dash_ws.Cells(r_i, 1).Value = lbl
        dash_ws.Cells(r_i, 2).Formula = fml
        dash_ws.Cells(r_i, 3).Formula = f"=IFERROR(B{r_i}/SUM($B$4:$B$8),0)"
        dash_ws.Cells(r_i, 3).NumberFormat = "0%"

        row_rng = dash_ws.Range(f"A{r_i}:C{r_i}")
        row_rng.Font.Name = "Segoe UI"
        row_rng.Font.Size = 9.5
        row_rng.Font.Bold = True
        row_rng.Font.Color = fg_bgr
        row_rng.Interior.Color = bg_bgr
        row_rng.VerticalAlignment = -4108
        dash_ws.Cells(r_i, 1).HorizontalAlignment = -4131
        dash_ws.Cells(r_i, 1).IndentLevel = 1
        dash_ws.Cells(r_i, 2).HorizontalAlignment = -4108
        dash_ws.Cells(r_i, 3).HorizontalAlignment = -4108
        row_rng.Borders(9).LineStyle = 1
        row_rng.Borders(9).Color = BGR_BORDER

    # Total row: "Tổng"
    dash_ws.Rows(9).RowHeight = 25
    dash_ws.Cells(9, 1).Value = "Tổng"
    dash_ws.Cells(9, 2).Formula = "=SUM(B4:B8)"
    dash_ws.Cells(9, 3).Formula = "=IFERROR(SUM(C4:C8),0)"
    dash_ws.Cells(9, 3).NumberFormat = "0%"
    tot_rng = dash_ws.Range("A9:C9")
    tot_rng.Font.Name = "Segoe UI"
    tot_rng.Font.Size = 10
    tot_rng.Font.Bold = True
    tot_rng.Font.Color = BGR_INK
    tot_rng.Interior.Color = BGR_HEADER_BG
    tot_rng.VerticalAlignment = -4108
    dash_ws.Cells(9, 1).HorizontalAlignment = -4131
    dash_ws.Cells(9, 1).IndentLevel = 1
    dash_ws.Cells(9, 2).HorizontalAlignment = -4108
    dash_ws.Cells(9, 3).HorizontalAlignment = -4108
    tot_rng.Borders(8).LineStyle = 1
    tot_rng.Borders(8).Color = BGR_HEADER_BORDER
    tot_rng.Borders(9).LineStyle = 1
    tot_rng.Borders(9).Weight = -4138
    tot_rng.Borders(9).Color = BGR_HEADER_BORDER

    # --- Table 2: Kỹ Năng (A12:B16) ---
    dash_ws.Range("A12:B12").Value = ("Kỹ Năng", "Điểm TB")
    dash_ws.Rows(12).RowHeight = 26
    _style_table_header(dash_ws.Range("A12:B12"), left_cols=[1])

    skill_specs = [
        (13, "Từ Vựng",  col_tv, BGR_BLUE,    PAIR_BLUE),
        (14, "Ngữ Pháp", col_np, BGR_PURPLE,  PAIR_PURPLE),
        (15, "Luyện Đề", col_mt, BGR_AMBER,   PAIR_AMBER),
        (16, "BTVN",     col_hw, BGR_EMERALD, PAIR_EMERALD),
    ]
    for r_i, lbl, c_idx, _bar_clr, (fg_bgr, bg_bgr) in skill_specs:
        dash_ws.Rows(r_i).RowHeight = 23
        c_lbl = dash_ws.Cells(r_i, 1)
        c_val = dash_ws.Cells(r_i, 2)
        c_lbl.Value = lbl
        c_lbl.Font.Name = "Segoe UI"
        c_lbl.Font.Size = 9.5
        c_lbl.Font.Bold = True
        c_lbl.Font.Color = fg_bgr
        c_lbl.Interior.Color = bg_bgr
        c_lbl.HorizontalAlignment = -4131
        c_lbl.VerticalAlignment = -4108
        c_lbl.IndentLevel = 1

        if c_idx:
            s_rng = f"{esc_rank}!${_col_letter(c_idx)}${first_r}:${_col_letter(c_idx)}${last_r}"
            c_val.Formula = f'=IFERROR(INT(AVERAGEIF({s_rng},">0")*10)/10,0)'
        else:
            c_val.Value = 0
        c_val.NumberFormat = "0.0"
        c_val.Font.Name = "Segoe UI"
        c_val.Font.Size = 10
        c_val.Font.Bold = True
        c_val.Font.Color = BGR_INK
        c_val.HorizontalAlignment = -4108
        c_val.VerticalAlignment = -4108

        r_line = dash_ws.Range(f"A{r_i}:B{r_i}")
        r_line.Borders(9).LineStyle = 1
        r_line.Borders(9).Color = BGR_BORDER

    _apply_score_cf(dash_ws.Range("B13:B16"))

    dash_ws.Columns("A").ColumnWidth = 23
    dash_ws.Columns("B").ColumnWidth = 11
    dash_ws.Columns("C").ColumnWidth = 10

    # --- Chart 1: Phân Bố Học Lực ---
    try:
        co1 = dash_ws.ChartObjects().Add(Left=268, Top=42, Width=420, Height=235)
        ch1 = co1.Chart
        ch1.SetSourceData(dash_ws.Range("A3:B8"))
        ch1.ChartType = 51  # xlColumnClustered
        _style_chart_clean(ch1, "Phân Bố Học Lực")
        s1 = ch1.SeriesCollection(1)
        s1.HasDataLabels = True
        for p_idx, (_r, _l, _f, color_bgr, _pair) in enumerate(tiers, start=1):
            s1.Points(p_idx).Format.Fill.ForeColor.RGB = color_bgr
    except Exception:
        pass

    # --- Chart 2: Điểm Trung Bình Kỹ Năng ---
    try:
        co2 = dash_ws.ChartObjects().Add(Left=704, Top=42, Width=390, Height=235)
        ch2 = co2.Chart
        ch2.SetSourceData(dash_ws.Range("A12:B16"))
        ch2.ChartType = 51
        _style_chart_clean(ch2, "Điểm Trung Bình Kỹ Năng")
        ch2.Axes(2).MinimumScale = 0
        ch2.Axes(2).MaximumScale = 10
        s2 = ch2.SeriesCollection(1)
        s2.HasDataLabels = True
        for p_idx, (_r, _l, _c, color_bgr, _pair) in enumerate(skill_specs, start=1):
            s2.Points(p_idx).Format.Fill.ForeColor.RGB = color_bgr
    except Exception:
        pass

    # --- Table 3 & Chart 3: Điểm Trung Bình Chuyên Đề (ranked lowest first, compact Unit X_Grammar/Vocab) ---
    if unit_ws is not None:
        try:
            u_hdr = None
            for r_scan in range(1, 12):
                if str(unit_ws.Cells(r_scan, 1).Value or "").strip().upper() == "STT":
                    u_hdr = r_scan
                    break
            if u_hdr:
                u_max_col = unit_ws.UsedRange.Columns.Count
                c_unit = _find_col_by_header(unit_ws, u_hdr, u_max_col, ["unit", "chuyên đề"])
                c_skill = _find_col_by_header(unit_ws, u_hdr, u_max_col, ["kỹ năng"])
                c_avg = _find_col_by_header(unit_ws, u_hdr, u_max_col, ["điểm tb", "tb"])
                if c_unit and c_avg:
                    collected = []
                    for r_off in range(0, 120):
                        src_r = u_hdr + 1 + r_off
                        stt_v = unit_ws.Cells(src_r, 1).Value
                        if stt_v is None or str(stt_v).strip() == "":
                            break
                        if str(stt_v).strip().upper().startswith("NHẬN XÉT"):
                            break
                        raw_u = str(unit_ws.Cells(src_r, c_unit).Value or "").strip()
                        raw_sk = str(unit_ws.Cells(src_r, c_skill).Value or "").strip() if c_skill else ""
                        raw_sc = unit_ws.Cells(src_r, c_avg).Value
                        try:
                            sc_num = float(str(raw_sc).replace(",", "."))
                        except Exception:
                            continue
                        label = _format_unit_skill_label(raw_u, raw_sk)
                        collected.append((sc_num, label, src_r))

                    # Always rank lowest score first
                    collected.sort(key=lambda item: (item[0], item[1]))
                    top_units = collected[:15]

                    if top_units:
                        esc_u = _escape_sheet(unit_ws.Name)
                        dash_ws.Range("A19:B19").Value = ("Chuyên Đề", "Điểm TB")
                        dash_ws.Rows(19).RowHeight = 26
                        _style_table_header(dash_ws.Range("A19:B19"), left_cols=[1])
                        for k, (_sc_num, label, src_r) in enumerate(top_units):
                            dst_r = 20 + k
                            dash_ws.Rows(dst_r).RowHeight = 22
                            c_u = dash_ws.Cells(dst_r, 1)
                            c_s = dash_ws.Cells(dst_r, 2)
                            c_u.Value = label
                            c_u.Font.Name = "Segoe UI"
                            c_u.Font.Size = 9.5
                            c_u.Font.Bold = True
                            is_gram = label.endswith("_Grammar")
                            c_u.Font.Color = PAIR_PURPLE[0] if is_gram else PAIR_BLUE[0]
                            c_u.Interior.Color = PAIR_PURPLE[1] if is_gram else PAIR_BLUE[1]
                            c_u.HorizontalAlignment = -4131
                            c_u.VerticalAlignment = -4108
                            c_u.IndentLevel = 1

                            c_s.Formula = f"=IFERROR(VALUE({esc_u}!{_col_letter(c_avg)}{src_r}),0)"
                            c_s.NumberFormat = "0.0"
                            c_s.Font.Name = "Segoe UI"
                            c_s.Font.Size = 9.5
                            c_s.Font.Bold = True
                            c_s.Font.Color = BGR_INK
                            c_s.HorizontalAlignment = -4108
                            c_s.VerticalAlignment = -4108

                            u_line = dash_ws.Range(f"A{dst_r}:B{dst_r}")
                            u_line.Borders(9).LineStyle = 1
                            u_line.Borders(9).Color = BGR_BORDER

                        _apply_score_cf(dash_ws.Range(f"B20:B{19 + len(top_units)}"))

                        chart_h = max(240, 62 + len(top_units) * 20)
                        co3 = dash_ws.ChartObjects().Add(Left=268, Top=292, Width=826, Height=chart_h)
                        ch3 = co3.Chart
                        ch3.SetSourceData(dash_ws.Range(f"A19:B{19 + len(top_units)}"))
                        ch3.ChartType = 57  # xlBarClustered
                        _style_chart_clean(ch3, "Điểm Trung Bình Chuyên Đề")
                        try:
                            # Put lowest score at TOP of chart while keeping value axis at bottom
                            ch3.Axes(1).ReversePlotOrder = True
                            ch3.Axes(1).Crosses = -4127  # xlAxisCrossesMaximum
                        except Exception:
                            pass
                        ch3.Axes(2).MinimumScale = 0
                        ch3.Axes(2).MaximumScale = 10
                        s3 = ch3.SeriesCollection(1)
                        s3.HasDataLabels = True
                        for p_idx, (sc_num, _lbl, _sr) in enumerate(top_units, start=1):
                            try:
                                s3.Points(p_idx).Format.Fill.ForeColor.RGB = _score_bar_bgr(sc_num)
                            except Exception:
                                pass
        except Exception:
            pass

    return dash_ws.Name
