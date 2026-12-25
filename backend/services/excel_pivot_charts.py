from typing import List, Dict, Any, Optional

# Excel COM BGR colors (0xBBGGRR) matching app palette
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
BGR_BORDER = 0xF0E8E2       # #E2E8F0

# Score semantic CF (fg, bg) in BGR
SCORE_CF = [
    (">=8",   0x577804, 0xF5FDEC),  # Emerald
    (">=6.5", 0xD84E1D, 0xFFF6EF),  # Blue
    (">=5",   0x0953B4, 0xEBFBFF),  # Amber
    ("<5",    0x3C12BE, 0xF2F1FF),  # Rose
]


def _col_letter(idx: int) -> str:
    out = ""
    n = idx
    while n > 0:
        n, rem = divmod(n - 1, 26)
        out = chr(65 + rem) + out
    return out


def _escape_sheet(name: str) -> str:
    return "'" + str(name).replace("'", "''") + "'"


def _find_col_by_header(ws, header_row: int, col_count: int, keywords: List[str]) -> Optional[int]:
    for c in range(1, col_count + 1):
        val = str(ws.Cells(header_row, c).Value or "").strip().lower()
        for kw in keywords:
            if kw in val:
                return c
    return None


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


def add_mastery_pivot_sheet(
    wb,
    mastery_rows: List[Dict[str, Any]],
    scope_label: str = "Lớp Học",
    insert_before_name: Optional[str] = None,
    insert_after_name: Optional[str] = None,
) -> Optional[str]:
    """
    Creates hidden normalized data sheet _Data_Mastery and a real interactive native Excel
    PivotTable ('Phân Tích Pivot') with Report Filters for Kỹ Năng (Từ Vựng / Ngữ Pháp),
    Trạng Thái, and Lớp, plus a live PivotChart updating automatically on filter change.
    """
    if not mastery_rows:
        return None

    # 1. Hidden normalized source data sheet
    data_ws = wb.Worksheets.Add(After=wb.Worksheets(wb.Worksheets.Count))
    data_ws.Name = "_Data_Mastery"
    headers = ("Học Sinh", "Lớp", "Unit", "Kỹ Năng", "Điểm", "Trạng Thái", "Số Bài KT")
    data_ws.Range("A1:G1").Value = headers

    row_tuples = []
    unique_classes = set()
    for r in mastery_rows:
        cls_v = str(r.get("class_name") or scope_label or "Lớp")
        unique_classes.add(cls_v)
        row_tuples.append((
            str(r.get("student_name") or ""),
            cls_v,
            str(r.get("unit") or ""),
            str(r.get("skill") or "Từ Vựng"),
            float(r.get("score") or 0.0),
            str(r.get("status") or "Đạt"),
            int(r.get("test_count") or 1),
        ))

    last_row = 1 + len(row_tuples)
    data_ws.Range(f"A2:G{last_row}").Value = tuple(row_tuples)

    # 2. Pivot worksheet positioned cleanly beside Ma Trận Nắm Vững
    anchor_after = None
    if insert_after_name:
        for w in wb.Worksheets:
            if w.Name == insert_after_name:
                anchor_after = w
                break
    anchor_before = None
    if anchor_after is None and insert_before_name:
        for w in wb.Worksheets:
            if w.Name == insert_before_name:
                anchor_before = w
                break

    if anchor_after is not None:
        piv_ws = wb.Worksheets.Add(After=anchor_after)
    elif anchor_before is not None:
        piv_ws = wb.Worksheets.Add(Before=anchor_before)
    else:
        piv_ws = wb.Worksheets.Add(After=wb.Worksheets(1))
    piv_ws.Name = "Phân Tích Pivot"
    try:
        piv_ws.Activate()
        wb.Application.ActiveWindow.DisplayGridlines = False
    except Exception:
        pass

    # Title banner
    piv_ws.Range("A1:J1").Merge()
    piv_ws.Range("A1").Value = f"PHÂN TÍCH KỸ NĂNG TƯƠNG TÁC (PIVOT) — {scope_label.upper()}"
    piv_ws.Range("A1").Font.Name = "Segoe UI"
    piv_ws.Range("A1").Font.Size = 13
    piv_ws.Range("A1").Font.Bold = True
    piv_ws.Range("A1").Font.Color = BGR_INK
    piv_ws.Rows(1).RowHeight = 28

    piv_ws.Range("A2:J2").Merge()
    piv_ws.Range("A2").Value = "Lọc nhanh: Kỹ Năng (Từ Vựng / Ngữ Pháp) · Trạng Thái · Lớp"
    piv_ws.Range("A2").Font.Name = "Segoe UI"
    piv_ws.Range("A2").Font.Size = 9.5
    piv_ws.Range("A2").Font.Italic = True
    piv_ws.Range("A2").Font.Color = BGR_MUTED
    piv_ws.Range("A2:J2").Borders(9).LineStyle = 1
    piv_ws.Range("A2:J2").Borders(9).Color = BGR_ROYAL_BLUE
    piv_ws.Rows(2).RowHeight = 20

    # 3. Native Excel PivotTable anchored at A8 (leaves Rows 4-6 for Page Filter dropdowns)
    src_rng = data_ws.Range(f"A1:G{last_row}")
    pc = wb.PivotCaches().Create(SourceType=1, SourceData=src_rng)
    pt = pc.CreatePivotTable(TableDestination=piv_ws.Range("A8"), TableName="PivotMastery")

    pt.PivotFields("Học Sinh").Orientation = 1  # xlRowField
    pt.PivotFields("Unit").Orientation = 2      # xlColumnField
    pt.PivotFields("Kỹ Năng").Orientation = 3   # xlPageField (1-click Vocab vs Grammar!)
    pt.PivotFields("Trạng Thái").Orientation = 3
    if len(unique_classes) > 1:
        pt.PivotFields("Lớp").Orientation = 3

    df = pt.AddDataField(pt.PivotFields("Điểm"), "TB Điểm", -4106)  # xlAverage
    df.NumberFormat = "0.0"

    try:
        pt.TableStyle2 = "PivotStyleLight16"
        pt.RowAxisLayout(1)  # xlTabularRow
        pt.NullString = "-"
    except Exception:
        pass

    # Apply semantic color Conditional Formatting on Pivot numeric cells
    try:
        body = pt.DataBodyRange
        if body is not None:
            for expr, fg_bgr, bg_bgr in (
                (8.0, 0x577804, 0xF5FDEC),
                (6.5, 0xD84E1D, 0xFFF6EF),
                (5.0, 0x0953B4, 0xEBFBFF),
            ):
                fc = body.FormatConditions.Add(1, 7, str(expr))  # xlCellValue, xlGreaterEqual
                fc.Font.Color = fg_bgr
                fc.Font.Bold = True
                fc.Interior.Color = bg_bgr
                fc.StopIfTrue = True
            fc_low = body.FormatConditions.Add(1, 6, "5.0")  # xlLess
            fc_low.Font.Color = 0x3C12BE
            fc_low.Font.Bold = True
            fc_low.Interior.Color = 0xF2F1FF
    except Exception:
        pass

    # 4. Live PivotChart placed cleanly below the PivotTable
    try:
        tbl_rng = pt.TableRange1
        chart_top = float(tbl_rng.Top) + float(tbl_rng.Height) + 22
        co = piv_ws.ChartObjects().Add(Left=12, Top=chart_top, Width=580, Height=250)
        ch = co.Chart
        ch.SetSourceData(tbl_rng)
        ch.ChartType = 51  # xlColumnClustered
        _style_chart_clean(ch, "Biểu Đồ Điểm Trung Bình Theo Unit (Tự Cập Nhật Theo Bộ Lọc)")
        ch.HasLegend = True
        try:
            ch.Legend.Position = -4107  # xlBottom
            ch.Legend.Font.Name = "Segoe UI"
            ch.Legend.Font.Size = 8.5
        except Exception:
            pass
    except Exception:
        pass

    piv_ws.Columns("A").ColumnWidth = 24
    data_ws.Visible = 0  # xlSheetHidden
    return piv_ws.Name


def add_dashboard_charts_sheet(
    wb,
    rankings_meta: Dict[str, Any],
    scope_label: str = "Báo Cáo Học Tập",
) -> Optional[str]:
    """
    Adds a 'Biểu Đồ Tổng Quan' sheet driven by LIVE Excel formulas (COUNTIFS, AVERAGEIF)
    referencing Bảng Xếp Hạng + Thống Kê Kỹ Năng & Unit, paired with 3 styled ChartObjects.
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
        elif "Thống Kê Kỹ Năng" in w.Name:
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

    dash_ws = wb.Worksheets.Add(After=rank_ws)
    dash_ws.Name = "Biểu Đồ Tổng Quan"
    try:
        dash_ws.Activate()
        wb.Application.ActiveWindow.DisplayGridlines = False
    except Exception:
        pass

    # Title banner (A1:J1 leaves K1+ clean for cross-sheet quick links)
    dash_ws.Range("A1:J1").Merge()
    dash_ws.Range("A1").Value = f"BIỂU ĐỒ & THỐNG KÊ TỔNG HỢP — {scope_label.upper()}"
    dash_ws.Range("A1").Font.Name = "Segoe UI"
    dash_ws.Range("A1").Font.Size = 13
    dash_ws.Range("A1").Font.Bold = True
    dash_ws.Range("A1").Font.Color = BGR_INK
    dash_ws.Rows(1).RowHeight = 28

    dash_ws.Range("A2:J2").Merge()
    dash_ws.Range("A2").Value = f"Liên kết trực tiếp từ {rank_name} (COUNTIFS / AVERAGEIF)"
    dash_ws.Range("A2").Font.Name = "Segoe UI"
    dash_ws.Range("A2").Font.Size = 9.5
    dash_ws.Range("A2").Font.Italic = True
    dash_ws.Range("A2").Font.Color = BGR_MUTED
    dash_ws.Range("A2:J2").Borders(9).LineStyle = 1
    dash_ws.Range("A2:J2").Borders(9).Color = BGR_ROYAL_BLUE
    dash_ws.Rows(2).RowHeight = 20

    # --- Live Formula Table 1: Phân Bố Học Lực (A4:C10) ---
    nl_rng = f"{esc_rank}!${_col_letter(col_nl)}${first_r}:${_col_letter(col_nl)}${last_r}"
    dash_ws.Range("A4:C4").Value = ("Phân Tầng Học Lực", "Số HS", "Tỷ Lệ")
    dash_ws.Range("A4:C4").Font.Name = "Segoe UI"
    dash_ws.Range("A4:C4").Font.Bold = True
    dash_ws.Range("A4:C4").Font.Size = 10
    dash_ws.Range("A4:C4").Interior.Color = BGR_HEADER_BG

    tiers = [
        (5, "Giỏi (≥ 8.0)",      f'=COUNTIFS({nl_rng},">=8")',                  BGR_EMERALD),
        (6, "Khá (6.5–7.9)",     f'=COUNTIFS({nl_rng},">=6.5",{nl_rng},"<8")',  BGR_BLUE),
        (7, "Trung Bình (5–6.4)", f'=COUNTIFS({nl_rng},">=5",{nl_rng},"<6.5")', BGR_AMBER),
        (8, "Yếu (3.5–4.9)",     f'=COUNTIFS({nl_rng},">=3.5",{nl_rng},"<5")',  BGR_ORANGE),
        (9, "Kém (< 3.5)",       f'=COUNTIFS({nl_rng},">0",{nl_rng},"<3.5")',   BGR_ROSE),
    ]
    for r_i, lbl, fml, _color in tiers:
        dash_ws.Cells(r_i, 1).Value = lbl
        dash_ws.Cells(r_i, 2).Formula = fml
        dash_ws.Cells(r_i, 3).Formula = f"=IFERROR(B{r_i}/SUM($B$5:$B$9),0)"
        dash_ws.Cells(r_i, 3).NumberFormat = "0%"
        dash_ws.Range(f"A{r_i}:C{r_i}").Font.Name = "Segoe UI"
        dash_ws.Range(f"A{r_i}:C{r_i}").Font.Size = 9.5
        dash_ws.Range(f"A{r_i}:C{r_i}").Borders(9).LineStyle = 1
        dash_ws.Range(f"A{r_i}:C{r_i}").Borders(9).Color = BGR_BORDER
    dash_ws.Cells(10, 1).Value = "Tổng có điểm"
    dash_ws.Cells(10, 2).Formula = "=SUM(B5:B9)"
    dash_ws.Cells(10, 3).Formula = "=IFERROR(SUM(C5:C9),0)"
    dash_ws.Cells(10, 3).NumberFormat = "0%"
    dash_ws.Range("A10:C10").Font.Name = "Segoe UI"
    dash_ws.Range("A10:C10").Font.Bold = True
    dash_ws.Range("A10:C10").Interior.Color = BGR_HEADER_BG

    # --- Live Formula Table 2: Điểm TB 4 Kỹ Năng (A13:B17) ---
    dash_ws.Range("A13:B13").Value = ("Đầu Điểm", "Điểm TB")
    dash_ws.Range("A13:B13").Font.Name = "Segoe UI"
    dash_ws.Range("A13:B13").Font.Bold = True
    dash_ws.Range("A13:B13").Interior.Color = BGR_HEADER_BG

    skill_specs = [
        (14, "Từ Vựng",  col_tv, BGR_BLUE),
        (15, "Ngữ Pháp", col_np, BGR_PURPLE),
        (16, "Luyện Đề", col_mt, BGR_AMBER),
        (17, "BTVN",     col_hw, BGR_EMERALD),
    ]
    for r_i, lbl, c_idx, _clr in skill_specs:
        dash_ws.Cells(r_i, 1).Value = lbl
        if c_idx:
            s_rng = f"{esc_rank}!${_col_letter(c_idx)}${first_r}:${_col_letter(c_idx)}${last_r}"
            dash_ws.Cells(r_i, 2).Formula = f'=IFERROR(INT(AVERAGEIF({s_rng},">0")*10)/10,0)'
        else:
            dash_ws.Cells(r_i, 2).Value = 0
        dash_ws.Cells(r_i, 2).NumberFormat = "0.0"
        dash_ws.Range(f"A{r_i}:B{r_i}").Font.Name = "Segoe UI"
        dash_ws.Range(f"A{r_i}:B{r_i}").Font.Size = 9.5
        dash_ws.Range(f"A{r_i}:B{r_i}").Borders(9).LineStyle = 1
        dash_ws.Range(f"A{r_i}:B{r_i}").Borders(9).Color = BGR_BORDER

    dash_ws.Columns("A").ColumnWidth = 22
    dash_ws.Columns("B").ColumnWidth = 11
    dash_ws.Columns("C").ColumnWidth = 10

    # --- Chart 1: Phân Bố Học Lực (Clustered Column, per-bar semantic colors) ---
    try:
        co1 = dash_ws.ChartObjects().Add(Left=260, Top=54, Width=420, Height=235)
        ch1 = co1.Chart
        ch1.SetSourceData(dash_ws.Range("A4:B9"))
        ch1.ChartType = 51  # xlColumnClustered
        _style_chart_clean(ch1, "Phân Bố Học Lực Theo Mức Điểm (Số HS)")
        s1 = ch1.SeriesCollection(1)
        s1.HasDataLabels = True
        for p_idx, (_r, _l, _f, color_bgr) in enumerate(tiers, start=1):
            s1.Points(p_idx).Format.Fill.ForeColor.RGB = color_bgr
    except Exception:
        pass

    # --- Chart 2: Điểm TB 4 Đầu Điểm (Clustered Column, max scale 10) ---
    try:
        co2 = dash_ws.ChartObjects().Add(Left=695, Top=54, Width=390, Height=235)
        ch2 = co2.Chart
        ch2.SetSourceData(dash_ws.Range("A13:B17"))
        ch2.ChartType = 51
        _style_chart_clean(ch2, "Điểm Trung Bình Theo Mảng Kỹ Năng (/10)")
        ch2.Axes(2).MinimumScale = 0
        ch2.Axes(2).MaximumScale = 10
        s2 = ch2.SeriesCollection(1)
        s2.HasDataLabels = True
        for p_idx, (_r, _l, _c, color_bgr) in enumerate(skill_specs, start=1):
            s2.Points(p_idx).Format.Fill.ForeColor.RGB = color_bgr
    except Exception:
        pass

    # --- Chart 3: Top Units by Avg Score (if Thống Kê Kỹ Năng & Unit exists) ---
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
                c_avg = _find_col_by_header(unit_ws, u_hdr, u_max_col, ["điểm tb", "tb"])
                if c_unit and c_avg:
                    u_rows = 0
                    while u_rows < 15:
                        v = unit_ws.Cells(u_hdr + 1 + u_rows, 1).Value
                        if v is None or str(v).strip() == "":
                            break
                        u_rows += 1
                    if u_rows > 0:
                        esc_u = _escape_sheet(unit_ws.Name)
                        dash_ws.Range("A20:B20").Value = ("Chuyên Đề / Unit", "Điểm TB")
                        dash_ws.Range("A20:B20").Font.Bold = True
                        dash_ws.Range("A20:B20").Interior.Color = BGR_HEADER_BG
                        for k in range(u_rows):
                            src_r = u_hdr + 1 + k
                            dst_r = 21 + k
                            dash_ws.Cells(dst_r, 1).Formula = f"={esc_u}!{_col_letter(c_unit)}{src_r}"
                            dash_ws.Cells(dst_r, 2).Formula = f"=IFERROR(VALUE({esc_u}!{_col_letter(c_avg)}{src_r}),0)"
                            dash_ws.Cells(dst_r, 2).NumberFormat = "0.0"
                            dash_ws.Range(f"A{dst_r}:B{dst_r}").Font.Name = "Segoe UI"
                            dash_ws.Range(f"A{dst_r}:B{dst_r}").Font.Size = 9
                        co3 = dash_ws.ChartObjects().Add(Left=260, Top=305, Width=825, Height=245)
                        ch3 = co3.Chart
                        ch3.SetSourceData(dash_ws.Range(f"A20:B{20 + u_rows}"))
                        ch3.ChartType = 57  # xlBarClustered (horizontal bar)
                        _style_chart_clean(ch3, "Điểm Trung Bình Theo Chuyên Đề / Unit (Từ Thấp Đến Cao)")
                        ch3.Axes(2).MinimumScale = 0
                        ch3.Axes(2).MaximumScale = 10
                        ch3.SeriesCollection(1).HasDataLabels = True
                        ch3.SeriesCollection(1).Format.Fill.ForeColor.RGB = BGR_BLUE
        except Exception:
            pass

    return dash_ws.Name
