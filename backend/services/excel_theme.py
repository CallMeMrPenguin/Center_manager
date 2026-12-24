import re
from datetime import datetime
from typing import List, Dict, Any, Optional, Tuple
import openpyxl
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
from openpyxl.utils import get_column_letter

FONT_NAME = "Segoe UI"

COLORS = {
    "ink": "0F172A",
    "body": "1E293B",
    "muted": "64748B",
    "accent": "2563EB",
    "header_bg": "F1F5F9",
    "header_border": "CBD5E1",
    "row_divider": "E2E8F0",
    "zebra_bg": "F8FAFC",
    "white": "FFFFFF",
    "summary_bg": "F8FAFC",
    "emerald_bg": "ECFDF5",
    "emerald_text": "047857",
    "blue_bg": "EFF6FF",
    "blue_text": "1D4ED8",
    "amber_bg": "FFFBEB",
    "amber_text": "B45309",
    "rose_bg": "FFF1F2",
    "rose_text": "BE123C",
    "slate_bg": "F1F5F9",
    "slate_text": "475569",
}


def solid_fill(hex_color: str) -> PatternFill:
    return PatternFill(start_color=hex_color, end_color=hex_color, fill_type="solid")


def make_font(size: int = 10, bold: bool = False, color: str = COLORS["body"]) -> Font:
    return Font(name=FONT_NAME, size=size, bold=bold, color=color)


BOTTOM_HAIRLINE = Border(bottom=Side(style="thin", color=COLORS["row_divider"]))
HEADER_BORDER = Border(
    top=Side(style="thin", color=COLORS["header_border"]),
    bottom=Side(style="medium", color=COLORS["header_border"]),
)
ACCENT_BOTTOM = Border(bottom=Side(style="medium", color=COLORS["accent"]))
KPI_TOP = Border(top=Side(style="thin", color=COLORS["row_divider"]))
KPI_BOTTOM = Border(bottom=Side(style="thin", color=COLORS["row_divider"]))


def configure_minimal_sheet(ws, freeze_row: int):
    ws.views.sheetView[0].showGridLines = False
    ws.freeze_panes = f"A{freeze_row + 1}"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.orientation = ws.ORIENTATION_LANDSCAPE
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0


def write_title_banner(ws, title: str, subtitle: str, num_cols: int) -> int:
    safe_cols = max(1, num_cols)
    last_col = get_column_letter(safe_cols)

    if safe_cols > 1:
        ws.merge_cells(f"A1:{last_col}1")
    c1 = ws["A1"]
    c1.value = title
    c1.font = make_font(15, True, COLORS["ink"])
    c1.alignment = Alignment(horizontal="left", vertical="center")
    ws.row_dimensions[1].height = 30

    if safe_cols > 1:
        ws.merge_cells(f"A2:{last_col}2")
    c2 = ws["A2"]
    c2.value = subtitle
    c2.font = make_font(10, False, COLORS["muted"])
    c2.alignment = Alignment(horizontal="left", vertical="center")
    ws.row_dimensions[2].height = 20

    for col in range(1, safe_cols + 1):
        ws.cell(row=2, column=col).border = ACCENT_BOTTOM

    ws.row_dimensions[3].height = 10
    return 4


def format_export_timestamp(dt: Optional[datetime] = None) -> str:
    """Vietnamese time_date filename suffix: HHhMM_DD-MM-YYYY (e.g. 21h12_24-12-2026)."""
    now = dt or datetime.now()
    return now.strftime("%Hh%M_%d-%m-%Y")


def format_vn_date(date_str: Optional[str]) -> str:
    """Converts YYYY-MM-DD into Vietnamese DD-MM-YYYY."""
    s = (date_str or "").strip()
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", s)
    if m:
        return f"{m.group(3)}-{m.group(2)}-{m.group(1)}"
    return re.sub(r'[\\/:*?"<>|]+', " ", s).strip()


def build_export_filename(
    topic: str,
    class_name: Optional[str] = None,
    ext: str = "xlsx",
    dt: Optional[datetime] = None,
) -> str:
    """Builds Vietnamese filename: '[Tên Lớp - ]Nội Dung Có Dấu - HHhMM_DD-MM-YYYY.ext'."""
    def _clean(val: Optional[str]) -> str:
        return re.sub(r"\s+", " ", re.sub(r'[\\/:*?"<>|]+', " ", val or "")).strip()

    clean_topic = _clean(topic) or "Báo Cáo Dữ Liệu"
    clean_class = _clean(class_name)
    ts = format_export_timestamp(dt)
    clean_ext = ext.lstrip(".").strip()
    prefix = f"{clean_class} - {clean_topic}" if clean_class else clean_topic
    return f"{prefix} - {ts}.{clean_ext}" if clean_ext else f"{prefix} - {ts}"


def write_kpi_strip(
    ws,
    start_row: int,
    items: List[Dict[str, Any]],
    num_cols: int,
    col_widths: Optional[List[float]] = None,
) -> int:
    safe_cols = max(1, num_cols)
    visible_items = items[:safe_cols]
    if not visible_items:
        return start_row

    ws.row_dimensions[start_row].height = 17
    ws.row_dimensions[start_row + 1].height = 23

    def _col_w(c_num: int) -> float:
        if col_widths and 0 <= c_num - 1 < len(col_widths) and col_widths[c_num - 1] > 0:
            return float(col_widths[c_num - 1])
        existing = ws.column_dimensions[get_column_letter(c_num)].width
        if existing and existing > 0:
            return float(existing)
        return 9.0 if c_num == 1 else 16.0

    thin_side = Side(style="thin", color=COLORS["row_divider"])
    cursor = 1
    for idx, item in enumerate(visible_items):
        if cursor > safe_cols:
            break
        remaining_after = len(visible_items) - 1 - idx
        max_allowed_end = safe_cols - remaining_after

        lbl_str = str(item["label"])
        val_str = str(item["value"])
        needed_w = min(24.0, max(16.0, len(lbl_str) + 3, len(val_str) + 4))

        c_end = cursor
        first_w = _col_w(cursor)
        if first_w < needed_w and cursor + 1 <= max_allowed_end:
            two_w = first_w + _col_w(cursor + 1)
            if two_w <= 36.0 or first_w < 13.0:
                c_end = cursor + 1

        if c_end > cursor:
            ws.merge_cells(start_row=start_row, start_column=cursor, end_row=start_row, end_column=c_end)
            ws.merge_cells(start_row=start_row + 1, start_column=cursor, end_row=start_row + 1, end_column=c_end)

        bg = item.get("bg", COLORS["summary_bg"])
        lbl = ws.cell(row=start_row, column=cursor, value=lbl_str.upper())
        lbl.font = make_font(8, True, COLORS["muted"])
        lbl.alignment = Alignment(horizontal="left", vertical="bottom", indent=1)

        val = ws.cell(row=start_row + 1, column=cursor, value=item["value"])
        val.font = make_font(11, True, item.get("color", COLORS["ink"]))
        val.alignment = Alignment(horizontal="left", vertical="top", indent=1)

        for col in range(cursor, c_end + 1):
            t_cell = ws.cell(row=start_row, column=col)
            b_cell = ws.cell(row=start_row + 1, column=col)
            t_cell.fill = solid_fill(bg)
            b_cell.fill = solid_fill(bg)
            t_cell.border = Border(
                top=thin_side,
                left=thin_side if col == cursor else None,
                right=thin_side if col == c_end else None,
            )
            b_cell.border = Border(
                bottom=thin_side,
                left=thin_side if col == cursor else None,
                right=thin_side if col == c_end else None,
            )

        cursor = c_end + 1

    ws.row_dimensions[start_row + 2].height = 10
    return start_row + 3


def style_score_cell(cell, val: float, row_bg_fill: PatternFill):
    cell.border = BOTTOM_HAIRLINE
    cell.alignment = Alignment(horizontal="center", vertical="center")
    if val > 0:
        cell.value = val
        cell.number_format = "0.0"
        if val >= 8.0:
            cell.fill, cell.font = solid_fill(COLORS["emerald_bg"]), make_font(10, True, COLORS["emerald_text"])
        elif val >= 6.5:
            cell.fill, cell.font = solid_fill(COLORS["blue_bg"]), make_font(10, True, COLORS["blue_text"])
        elif val >= 5.0:
            cell.fill, cell.font = solid_fill(COLORS["amber_bg"]), make_font(10, True, COLORS["amber_text"])
        else:
            cell.fill, cell.font = solid_fill(COLORS["rose_bg"]), make_font(10, True, COLORS["rose_text"])
    else:
        cell.value = "-"
        cell.font = make_font(10, False, COLORS["muted"])
        cell.fill = row_bg_fill


def export_test_questions_excel(filepath: str, headers: List[str], rows: List[List[Any]], title: str = "DANH SÁCH CÂU HỎI & ĐÁP ÁN ĐỀ THI"):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "CauHoi"
    num_cols = max(1, len(headers))

    header_row = write_title_banner(
        ws,
        title,
        f"Tổng số câu hỏi: {len(rows)} câu   ·   Xuất định dạng chuẩn có đáp án",
        num_cols,
    )

    ws.row_dimensions[header_row].height = 28
    left_cols = {2, 3, 5, 6, 7, 8}
    for c_idx, h in enumerate(headers, 1):
        cell = ws.cell(row=header_row, column=c_idx, value=h)
        cell.font = make_font(10, True, COLORS["body"])
        cell.fill = solid_fill(COLORS["header_bg"])
        cell.border = HEADER_BORDER
        cell.alignment = Alignment(horizontal="left" if c_idx in left_cols else "center", vertical="center", wrap_text=True)

    white_fill = solid_fill(COLORS["white"])
    zebra_fill = solid_fill(COLORS["zebra_bg"])
    ans_fill = solid_fill(COLORS["emerald_bg"])
    type_fill = solid_fill(COLORS["blue_bg"])

    for r_idx, r_vals in enumerate(rows, 1):
        curr = header_row + r_idx
        bg = white_fill if r_idx % 2 == 1 else zebra_fill
        max_len = max((len(str(v or "")) for v in r_vals), default=0)
        ws.row_dimensions[curr].height = 42 if max_len > 90 else (30 if max_len > 45 else 24)

        for c_idx, val in enumerate(r_vals, 1):
            cell = ws.cell(row=curr, column=c_idx, value=val)
            cell.fill = bg
            cell.border = BOTTOM_HAIRLINE
            cell.alignment = Alignment(horizontal="left" if c_idx in left_cols else "center", vertical="center", wrap_text=True)

            if c_idx == 1:
                cell.font = make_font(10, False, COLORS["muted"])
            elif c_idx == 3:
                cell.font = make_font(10, True, COLORS["ink"])
            elif c_idx == 4:
                cell.fill = type_fill
                cell.font = make_font(9, True, COLORS["blue_text"])
            elif c_idx == num_cols:
                cell.fill = ans_fill
                cell.font = make_font(10, True, COLORS["emerald_text"])
            else:
                cell.font = make_font(10, False, COLORS["body"])

    if rows:
        ws.auto_filter.ref = f"A{header_row}:{get_column_letter(num_cols)}{header_row + len(rows)}"

    default_widths = [7, 24, 46, 16, 22, 22, 22, 22, 16]
    for c_idx in range(1, num_cols + 1):
        ws.column_dimensions[get_column_letter(c_idx)].width = default_widths[c_idx - 1] if c_idx <= len(default_widths) else 18

    configure_minimal_sheet(ws, header_row)
    wb.save(filepath)


def flatten_exercises_for_export(exercises: List[Dict[str, Any]], mix_options: bool = True) -> List[List[Any]]:
    import copy
    import random
    import re

    cloned = copy.deepcopy(exercises or [])
    if mix_options:
        def _mix_item(item: Dict[str, Any]):
            opts = item.get("o", [])
            raw_ans = str(item.get("a", "")).strip()
            if opts and len(opts) > 1 and raw_ans:
                match = re.search(r"\b([A-Ea-e])\b", raw_ans)
                if match:
                    ans_idx = ord(match.group(1).upper()) - ord("A")
                    if 0 <= ans_idx < len(opts):
                        correct_val = opts[ans_idx]
                        shuffled = list(opts)
                        random.shuffle(shuffled)
                        item["o"] = shuffled
                        item["a"] = chr(ord("A") + shuffled.index(correct_val))

        for ex in cloned:
            _mix_item(ex)
            for sub_key in ("k", "questions"):
                sub_list = ex.get(sub_key)
                if isinstance(sub_list, list):
                    for sub in sub_list:
                        if isinstance(sub, dict):
                            _mix_item(sub)

    rows: List[List[Any]] = []
    idx = 1
    for ex in cloned:
        ex_title = ex.get("title") or ex.get("instruction") or ex.get("x") or ex.get("t", "")
        ex_type = ex.get("t", "")
        sub_items = next((ex[k] for k in ("k", "questions") if isinstance(ex.get(k), list) and ex[k]), [])
        items = [s for s in sub_items if isinstance(s, dict)] if sub_items else [ex]
        for item in items:
            opts = item.get("o") or []
            rows.append([
                idx, ex_title, item.get("x", ""), ex_type,
                opts[0] if len(opts) > 0 else "",
                opts[1] if len(opts) > 1 else "",
                opts[2] if len(opts) > 2 else "",
                opts[3] if len(opts) > 3 else "",
                item.get("a", ""),
            ])
            idx += 1
    return rows

