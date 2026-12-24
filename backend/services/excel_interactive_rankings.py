import os
import tempfile
from typing import List, Dict, Any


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
    """Creates a hidden lookup worksheet holding each student's full summary & commentary."""
    students = sheet_meta.get("students") or []
    row_count = int(sheet_meta["row_count"])
    if row_count <= 0 or not students:
        return None

    lookup_ws = wb.Worksheets.Add(After=wb.Worksheets(wb.Worksheets.Count))
    lookup_ws.Name = f"_HS_{idx}"

    headers = [
        "name", "class_name", "rank_str", "nang_luc", "chuyen_can",
        "vocab", "grammar", "btvn", "mock_test", "trend", "volatility", "comment",
    ]
    for c_i, h in enumerate(headers, start=1):
        lookup_ws.Cells(1, c_i).Value = h

    for r_off, st in enumerate(students[:row_count]):
        rr = 2 + r_off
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
        for c_i, v in enumerate(vals, start=1):
            lookup_ws.Cells(rr, c_i).Value = v

    lookup_ws.Visible = 0  # xlSheetHidden
    return lookup_ws


def _attach_checkbox_and_real_cell_panel(target_ws, lookup_ws, sheet_meta: Dict[str, Any]):
    """
    Replaces any floating Slicer/Picture with:
    1. Native Excel cell Checkboxes in Column A ('Chọn') for every student row.
    2. Conditional Formatting that hides (white-on-white) unchecked rows whenever >= 1 checkbox
       is ticked, and highlights checked row(s) cleanly until unchecked.
    3. Real, copyable Excel cells to the right of the table (zero floating Picture!) that stay
       completely blank/invisible until a single student checkbox is ticked.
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

    # Remove AutoFilter dropdown arrows so there is no ugly filter popup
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
    chk_rng.HorizontalAlignment = -4108  # xlCenter
    chk_rng.VerticalAlignment = -4108
    target_ws.Columns(1).ColumnWidth = 6.5

    # 2. Conditional Formatting on student rows B..end_col
    # Hide unchecked rows visually (white text + white fill) whenever any checkbox is checked
    data_rng = target_ws.Range(f"B{first_data}:{end_col}{last_data}")
    fc_hide = data_rng.FormatConditions.Add(
        2, None, f"=AND(COUNTIF({chk_range_abs},TRUE)>0,$A{first_data}=FALSE)"
    )
    fc_hide.Font.Color = 0xFFFFFF
    fc_hide.Interior.Color = 0xFFFFFF
    fc_hide.StopIfTrue = True

    # Highlight checked row(s) cleanly
    fc_sel = data_rng.FormatConditions.Add(2, None, f"=$A{first_data}=TRUE")
    fc_sel.Interior.Color = 0xFFF2E6  # Soft light-blue BGR
    fc_sel.Font.Bold = True

    # 3. Real Excel cells on the right (NO floating Picture, completely blank when unchecked)
    p_c1 = col_count + 2
    p_c2 = col_count + 3
    p_c3 = col_count + 4
    p_c4 = col_count + 5
    l1, l2, l3, l4 = (_col_letter(c) for c in (p_c1, p_c2, p_c3, p_c4))

    target_ws.Columns(col_count + 1).ColumnWidth = 3
    target_ws.Columns(p_c1).ColumnWidth = 13
    target_ws.Columns(p_c2).ColumnWidth = 18
    target_ws.Columns(p_c3).ColumnWidth = 13
    target_ws.Columns(p_c4).ColumnWidth = 18

    esc_lk = _escape_sheet(lookup_ws.Name)
    n_end = 1 + min(len(students), row_count)
    cond_one = f"COUNTIF({chk_range_abs},TRUE)=1"
    match_expr = f"MATCH(TRUE,{chk_range_abs},0)"

    def _lk(col_ltr: str) -> str:
        return f"INDEX({esc_lk}!${col_ltr}$2:${col_ltr}${n_end},{match_expr})"

    # Ensure rows header_row .. header_row + 11 have generous height for readable text
    panel_top = header_row
    panel_bot = header_row + 11
    for rr in range(panel_top, panel_bot + 1):
        if float(target_ws.Rows(rr).RowHeight) < 23:
            target_ws.Rows(rr).RowHeight = 23

    # Row 0: Title bar with student name + class + rank
    r0 = panel_top
    target_ws.Range(f"{l1}{r0}:{l4}{r0}").Merge()
    target_ws.Range(f"{l1}{r0}").Formula = (
        f'=IF({cond_one},{_lk("A")}&"  —  "&{_lk("B")}&" · "&{_lk("C")},"")'
    )
    target_ws.Range(f"{l1}{r0}").Font.Name = "Segoe UI"
    target_ws.Range(f"{l1}{r0}").Font.Size = 11
    target_ws.Range(f"{l1}{r0}").Font.Bold = True
    target_ws.Range(f"{l1}{r0}").HorizontalAlignment = -4131
    target_ws.Range(f"{l1}{r0}").VerticalAlignment = -4108
    target_ws.Range(f"{l1}{r0}").IndentLevel = 1

    # Rows 1-4: Real-cell metric pairs (blank when nothing checked)
    pairs = [
        (panel_top + 1, "Năng lực", "D", "Chuyên cần", "E"),
        (panel_top + 2, "Từ Vựng", "F", "Ngữ Pháp", "G"),
        (panel_top + 3, "Luyện Đề", "I", "BTVN", "H"),
        (panel_top + 4, "Xu hướng", "J", "Độ ổn định", "K"),
    ]
    for r_num, lbl1, lk1, lbl2, lk2 in pairs:
        target_ws.Cells(r_num, p_c1).Formula = f'=IF({cond_one},"{lbl1}","")'
        target_ws.Cells(r_num, p_c2).Formula = f"=IF({cond_one},{_lk(lk1)},\"\")"
        target_ws.Cells(r_num, p_c3).Formula = f'=IF({cond_one},"{lbl2}","")'
        target_ws.Cells(r_num, p_c4).Formula = f"=IF({cond_one},{_lk(lk2)},\"\")"
        for c_idx in (p_c1, p_c3):
            cell = target_ws.Cells(r_num, c_idx)
            cell.Font.Name = "Segoe UI"
            cell.Font.Size = 9.5
            cell.Font.Bold = True
            cell.Font.Color = 0x695547
            cell.HorizontalAlignment = -4131
            cell.VerticalAlignment = -4108
            cell.IndentLevel = 1
        for c_idx in (p_c2, p_c4):
            cell = target_ws.Cells(r_num, c_idx)
            cell.Font.Name = "Segoe UI"
            cell.Font.Size = 10
            cell.Font.Bold = True
            cell.Font.Color = 0x2A170F
            cell.HorizontalAlignment = -4108
            cell.VerticalAlignment = -4108

    # Row 5: Commentary sub-header
    r5 = panel_top + 5
    target_ws.Range(f"{l1}{r5}:{l4}{r5}").Merge()
    target_ws.Range(f"{l1}{r5}").Formula = f'=IF({cond_one},"NHẬN XÉT & ĐỊNH HƯỚNG","")'
    target_ws.Range(f"{l1}{r5}").Font.Name = "Segoe UI"
    target_ws.Range(f"{l1}{r5}").Font.Size = 9.5
    target_ws.Range(f"{l1}{r5}").Font.Bold = True
    target_ws.Range(f"{l1}{r5}").HorizontalAlignment = -4131
    target_ws.Range(f"{l1}{r5}").VerticalAlignment = -4108
    target_ws.Range(f"{l1}{r5}").IndentLevel = 1

    # Rows 6-11: Full personalized comment in real merged cells (selectable/copyable!)
    r6 = panel_top + 6
    target_ws.Range(f"{l1}{r6}:{l4}{panel_bot}").Merge()
    target_ws.Range(f"{l1}{r6}").Formula = f'=IF({cond_one},{_lk("L")},"")'
    target_ws.Range(f"{l1}{r6}").Font.Name = "Segoe UI"
    target_ws.Range(f"{l1}{r6}").Font.Size = 9.5
    target_ws.Range(f"{l1}{r6}").Font.Color = 0x3B291E
    target_ws.Range(f"{l1}{r6}").WrapText = True
    target_ws.Range(f"{l1}{r6}").HorizontalAlignment = -4131
    target_ws.Range(f"{l1}{r6}").VerticalAlignment = -4160

    # Conditional Formatting: panel styling appears ONLY when 1 student is checked!
    hdr_rng = target_ws.Range(f"{l1}{r0}:{l4}{r0}")
    fc_hdr = hdr_rng.FormatConditions.Add(2, None, f"={cond_one}")
    fc_hdr.Interior.Color = 0xD84E1D  # Royal blue BGR
    fc_hdr.Font.Color = 0xFFFFFF

    body_rng = target_ws.Range(f"{l1}{panel_top + 1}:{l4}{panel_top + 4}")
    fc_body = body_rng.FormatConditions.Add(2, None, f"={cond_one}")
    fc_body.Interior.Color = 0xFCF8F1
    fc_body.Borders.LineStyle = 1
    fc_body.Borders.Color = 0xF0E8E2

    sub_rng = target_ws.Range(f"{l1}{r5}:{l4}{r5}")
    fc_sub = sub_rng.FormatConditions.Add(2, None, f"={cond_one}")
    fc_sub.Interior.Color = 0xFFF2EB
    fc_sub.Font.Color = 0xAF401E

    cmt_rng = target_ws.Range(f"{l1}{r6}:{l4}{panel_bot}")
    fc_cmt = cmt_rng.FormatConditions.Add(2, None, f"={cond_one}")
    fc_cmt.Interior.Color = 0xFFFFFF
    fc_cmt.Borders.LineStyle = 1
    fc_cmt.Borders.Color = 0xE1D5CB


def enhance_rankings_workbook_bytes(
    xlsx_bytes: bytes,
    sheets_meta: List[Dict[str, Any]],
) -> bytes:
    """
    Post-processes an ExcelJS .xlsx workbook using Windows Excel COM to attach native per-row
    Excel Checkboxes (Column A), row-focus Conditional Formatting, and clean invisible-until-checked
    real-cell student summary & commentary (zero Slicer popups, zero floating Picture objects, zero VBA).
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

                lookup_ws = _build_lookup_sheet(wb, meta, idx)
                if lookup_ws is None:
                    continue

                _attach_checkbox_and_real_cell_panel(target_ws, lookup_ws, meta)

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
