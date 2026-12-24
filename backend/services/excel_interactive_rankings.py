import os
import tempfile
from typing import List, Dict, Any


def _col_letter(idx: int) -> str:
    """Converts 1-based column index to Excel column letters (e.g., 1 -> A, 27 -> AA)."""
    out = ""
    n = idx
    while n > 0:
        n, rem = divmod(n - 1, 26)
        out = chr(65 + rem) + out
    return out


def _escape_sheet(name: str) -> str:
    return "'" + str(name).replace("'", "''") + "'"


def _build_hidden_card_sheet(wb, target_ws, sheet_meta: Dict[str, Any], card_idx: int):
    """
    Builds a hidden companion sheet holding each student's full summary & commentary plus
    a styled formula-driven Phiếu Tổng Hợp card linked via xlFreeFloating Picture.
    """
    sheet_name = target_ws.Name
    esc_sheet = _escape_sheet(sheet_name)
    header_row = int(sheet_meta["header_row"])
    row_count = int(sheet_meta["row_count"])
    name_col_idx = int(sheet_meta.get("name_col_index", 2))
    students = sheet_meta.get("students") or []
    if row_count <= 0 or not students:
        return None

    first_data = header_row + 1
    last_data = header_row + row_count
    vis_col_idx = 27  # Column AA (hidden helper)
    vis_col = _col_letter(vis_col_idx)
    name_col = _col_letter(name_col_idx)

    # Populate SUBTOTAL(103, ...) visibility flags in column AA
    for r in range(first_data, last_data + 1):
        target_ws.Cells(r, vis_col_idx).Formula = f"=SUBTOTAL(103,{name_col}{r})"
    target_ws.Columns(vis_col_idx).Hidden = True

    card_ws = wb.Worksheets.Add(After=wb.Worksheets(wb.Worksheets.Count))
    card_ws.Name = f"_HS_{card_idx}"

    # Write lookup data table in columns H..S (rows 2..row_count+1)
    headers_lookup = [
        "name", "class_name", "rank_str", "nang_luc", "chuyen_can",
        "vocab", "grammar", "btvn", "mock_test", "trend", "volatility", "comment"
    ]
    for c_i, h in enumerate(headers_lookup, start=8):
        card_ws.Cells(1, c_i).Value = h

    for r_offset, st in enumerate(students[:row_count]):
        rr = 2 + r_offset
        vals = [
            st.get("name", ""),
            st.get("class_name", "-"),
            st.get("rank_str", "-"),
            st.get("nang_luc", "-"),
            st.get("chuyen_can", "-"),
            st.get("vocab", "-"),
            st.get("grammar", "-"),
            st.get("btvn", "-"),
            st.get("mock_test", "-"),
            st.get("trend", "-"),
            st.get("volatility", "-"),
            st.get("comment", ""),
        ]
        for c_i, v in enumerate(vals, start=8):
            card_ws.Cells(rr, c_i).Value = v

    vis_range = f"{esc_sheet}!${vis_col}${first_data}:${vis_col}${last_data}"
    n_end = 1 + min(len(students), row_count)

    def _lookup(col_ltr: str, default_str: str = "-") -> str:
        return (
            f'=IF(SUM({vis_range})=1,'
            f'INDEX(${col_ltr}$2:${col_ltr}${n_end},MATCH(1,{vis_range},0)),'
            f'"{default_str}")'
        )

    # Style card layout in A1:D14
    card_ws.Columns("A").ColumnWidth = 14
    card_ws.Columns("B").ColumnWidth = 18
    card_ws.Columns("C").ColumnWidth = 14
    card_ws.Columns("D").ColumnWidth = 18

    # White clean card backdrop + subtle outer border
    card_range = card_ws.Range("A1:D14")
    card_range.Interior.Color = 0xFFFFFF  # White
    card_range.Font.Name = "Calibri"
    card_range.Font.Size = 10
    card_range.Font.Color = 0x2A170F  # Slate-900 BGR

    # Row 1: Title banner (#1D4ED8 -> BGR 0xD84E1D)
    card_ws.Range("A1:D1").Merge()
    card_ws.Range("A1").Value = "PHIẾU TỔNG HỢP HỌC SINH"
    card_ws.Range("A1:D1").Interior.Color = 0xD84E1D
    card_ws.Range("A1").Font.Color = 0xFFFFFF
    card_ws.Range("A1").Font.Bold = True
    card_ws.Range("A1").Font.Size = 11
    card_ws.Range("A1").HorizontalAlignment = -4108  # xlCenter
    card_ws.Range("A1").VerticalAlignment = -4108
    card_ws.Rows(1).RowHeight = 26

    # Row 2: Selected student name
    card_ws.Range("A2:D2").Merge()
    card_ws.Range("A2").Formula = _lookup("H", "Chọn 1 học sinh ở bộ lọc bên trái")
    card_ws.Range("A2:D2").Interior.Color = 0xFCF8F1  # Soft light slate tint
    card_ws.Range("A2").Font.Bold = True
    card_ws.Range("A2").Font.Size = 12
    card_ws.Range("A2").Font.Color = 0x2A170F
    card_ws.Range("A2").HorizontalAlignment = -4108
    card_ws.Range("A2").VerticalAlignment = -4108
    card_ws.Rows(2).RowHeight = 26

    # Row 3: Class & Rank
    card_ws.Range("A3:D3").Merge()
    card_ws.Range("A3").Formula = (
        f'=IF(SUM({vis_range})=1,'
        f'"Lớp: "&INDEX($I$2:$I${n_end},MATCH(1,{vis_range},0))&"   ·   Hạng: "&INDEX($J$2:$J${n_end},MATCH(1,{vis_range},0)),'
        f'"Click tên học sinh để lọc & xem chi tiết (bấm Xóa bộ lọc để hiện lại tất cả)")'
    )
    card_ws.Range("A3:D3").Interior.Color = 0xFCF8F1
    card_ws.Range("A3").Font.Size = 9.5
    card_ws.Range("A3").Font.Color = 0x8B7464  # Muted slate
    card_ws.Range("A3").HorizontalAlignment = -4108
    card_ws.Range("A3").VerticalAlignment = -4108
    card_ws.Range("A3").WrapText = True
    card_ws.Rows(3).RowHeight = 22

    # Rows 4-7: 2-column KPI pairs
    metric_rows = [
        (4, "Năng lực", "K", "Chuyên cần", "L"),
        (5, "Từ Vựng", "M", "Ngữ Pháp", "N"),
        (6, "Luyện Đề", "P", "BTVN", "O"),
        (7, "Xu hướng", "Q", "Độ ổn định", "R"),
    ]
    for r_num, lbl1, col1, lbl2, col2 in metric_rows:
        card_ws.Rows(r_num).RowHeight = 22
        card_ws.Cells(r_num, 1).Value = lbl1
        card_ws.Cells(r_num, 2).Formula = _lookup(col1, "-")
        card_ws.Cells(r_num, 3).Value = lbl2
        card_ws.Cells(r_num, 4).Formula = _lookup(col2, "-")
        for lbl_c in (1, 3):
            cell = card_ws.Cells(r_num, lbl_c)
            cell.Font.Bold = True
            cell.Font.Color = 0x695547
            cell.Interior.Color = 0xF9F5F1
            cell.HorizontalAlignment = -4131  # xlLeft
            cell.VerticalAlignment = -4108
        for val_c in (2, 4):
            cell = card_ws.Cells(r_num, val_c)
            cell.Font.Bold = True
            cell.Font.Color = 0x2A170F
            cell.HorizontalAlignment = -4108
            cell.VerticalAlignment = -4108
        card_ws.Range(f"A{r_num}:D{r_num}").Borders(9).LineStyle = 1  # Bottom thin border
        card_ws.Range(f"A{r_num}:D{r_num}").Borders(9).Color = 0xF0E8E2

    # Highlight Row 4 (Năng lực & Chuyên cần)
    card_ws.Cells(4, 2).Interior.Color = 0xFEF2E6  # Light blue-tint BGR
    card_ws.Cells(4, 2).Font.Color = 0xD84E1D
    card_ws.Cells(4, 4).Interior.Color = 0xE8FAEC  # Light emerald-tint BGR
    card_ws.Cells(4, 4).Font.Color = 0x4E7806

    # Row 8: Comment section banner
    card_ws.Range("A8:D8").Merge()
    card_ws.Range("A8").Value = "NHẬN XÉT & ĐỊNH HƯỚNG"
    card_ws.Range("A8:D8").Interior.Color = 0xFFF2EB
    card_ws.Range("A8").Font.Bold = True
    card_ws.Range("A8").Font.Size = 9.5
    card_ws.Range("A8").Font.Color = 0xAF401E
    card_ws.Range("A8").HorizontalAlignment = -4131
    card_ws.Range("A8").VerticalAlignment = -4108
    card_ws.Rows(8).RowHeight = 20

    # Rows 9-14: Merged personalized commentary box
    card_ws.Range("A9:D14").Merge()
    card_ws.Range("A9").Formula = _lookup(
        "S",
        "Hãy chọn một học sinh ở cột lọc 'Chọn Học Sinh' để hiển thị đầy đủ điểm năng lực, chuyên cần, độ ổn định và nhận xét chi tiết của học sinh đó."
    )
    card_ws.Range("A9").WrapText = True
    card_ws.Range("A9").HorizontalAlignment = -4131  # xlLeft
    card_ws.Range("A9").VerticalAlignment = -4160    # xlTop
    card_ws.Range("A9").Font.Size = 9.5
    card_ws.Range("A9").Font.Color = 0x3B291E
    for rr in range(9, 15):
        card_ws.Rows(rr).RowHeight = 22

    # Crisp thin outer border around card A1:D14
    for edge in (7, 8, 9, 10):
        card_range.Borders(edge).LineStyle = 1
        card_range.Borders(edge).Color = 0xE1D5CB

    return card_ws


def enhance_rankings_workbook_bytes(
    xlsx_bytes: bytes,
    sheets_meta: List[Dict[str, Any]],
) -> bytes:
    """
    Post-processes an ExcelJS .xlsx workbook using Windows Excel COM to attach:
    1. Native Excel Table (ListObject) on each ranking sheet (preserving cell styling)
    2. Free-floating Slicer ('Chọn Học Sinh') that hides all other student rows on click
    3. Free-floating live Linked Picture showing the selected student's full summary & comment
    Zero VBA macros, 100% pure .xlsx.
    """
    if not xlsx_bytes or not sheets_meta:
        return xlsx_bytes

    import pythoncom
    import win32com.client

    fd, tmp_path = tempfile.mkstemp(suffix=".xlsx", prefix="cm_rank_")
    os.close(fd)
    with open(tmp_path, "wb") as f:
        f.write(xlsx_bytes)

    pythoncom.CoInitialize()
    excel = None
    try:
        excel = win32com.client.DispatchEx("Excel.Application")
        excel.Visible = False
        excel.DisplayAlerts = False
        excel.ScreenUpdating = False

        wb = excel.Workbooks.Open(tmp_path)
        try:
            for idx, meta in enumerate(sheets_meta, start=1):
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

                header_row = int(meta["header_row"])
                row_count = int(meta["row_count"])
                col_count = int(meta["col_count"])
                name_col_idx = int(meta.get("name_col_index", 2))
                if row_count <= 0 or col_count <= 0:
                    continue

                # Clear any ExcelJS AutoFilter before converting table range to ListObject
                if target_ws.AutoFilterMode:
                    target_ws.AutoFilterMode = False

                end_col_ltr = _col_letter(col_count)
                tbl_addr = f"A{header_row}:{end_col_ltr}{header_row + row_count}"
                lo = target_ws.ListObjects.Add(1, target_ws.Range(tbl_addr), None, 1)
                lo.Name = f"BangXepHang_{idx}"
                lo.TableStyle = ""  # Preserve custom ExcelJS styling & semantic colors
                lo.ShowTableStyleRowStripes = False

                # Build hidden summary sheet + formula card
                card_ws = _build_hidden_card_sheet(wb, target_ws, meta, idx)
                if card_ws is None:
                    continue

                # Compute exact right edge of table in points
                anchor_right = target_ws.Range(f"{end_col_ltr}{header_row}")
                table_right_pt = float(anchor_right.Left) + float(anchor_right.Width)
                table_top_pt = float(target_ws.Rows(header_row).Top)

                # Add xlFreeFloating Slicer on student name column
                name_header = str(target_ws.Cells(header_row, name_col_idx).Value or "Họ và Tên")
                sc = wb.SlicerCaches.Add2(lo, name_header)
                slicer = sc.Slicers.Add(
                    target_ws,
                    Name=f"ChonHocSinh_{idx}",
                    Caption="Chọn Học Sinh",
                    Top=table_top_pt,
                    Left=table_right_pt + 16,
                    Width=175,
                    Height=315,
                )
                slicer.Shape.Placement = 3  # xlFreeFloating (never hides when rows collapse)

                # Paste live Linked Picture of the styled card right beside the Slicer
                card_ws.Range("A1:D14").Copy()
                target_ws.Activate()
                try:
                    target_ws.Cells(header_row, col_count + 2).Select()
                except Exception:
                    pass
                pic = target_ws.Pictures().Paste(Link=True)
                pic.Placement = 3  # xlFreeFloating (never hides when rows collapse)
                pic.Left = float(slicer.Left) + float(slicer.Width) + 14
                pic.Top = table_top_pt

                # Hide helper sheet cleanly
                card_ws.Visible = 0  # xlSheetHidden

            # Keep first sheet active on open
            if wb.Worksheets.Count > 0:
                try:
                    wb.Worksheets(1).Activate()
                except Exception:
                    pass

            excel.CalculateFull()
            wb.Save()
            wb.Close(False)
        finally:
            excel.Quit()

        with open(tmp_path, "rb") as f:
            return f.read()
    finally:
        pythoncom.CoUninitialize()
        try:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
        except Exception:
            pass
