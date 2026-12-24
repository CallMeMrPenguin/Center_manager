import os
import re
from datetime import datetime
from typing import Dict, Any, List, Optional
import openpyxl
from openpyxl.styles import Alignment, Border, Side
from openpyxl.utils import get_column_letter

from config.settings import get_setting
from database.db_manager import get_classes, get_class_attendance_grades
from database.utils import trunc_1_dec
from services.excel_theme import (
    COLORS,
    BOTTOM_HAIRLINE,
    HEADER_BORDER,
    solid_fill,
    make_font,
    configure_minimal_sheet,
    write_title_banner,
    write_kpi_strip,
    style_score_cell,
    format_vn_date,
    build_export_filename,
)


def export_class_excel(
    class_id: int,
    date_str: Optional[str] = None,
    records: Optional[List[Dict[str, Any]]] = None,
    thresholds: Optional[Dict[str, Any]] = None,
    test_config: Optional[Dict[str, Any]] = None,
    visible_columns: Optional[List[str]] = None,
    format_check_content_fn=None,
    get_session_test_config_fn=None,
    clean_num_fn=None,
) -> Dict[str, Any]:
    if not date_str:
        date_str = datetime.now().strftime("%Y-%m-%d")
    vn_date = format_vn_date(date_str)

    cls_list = get_classes()
    cls_info = next((c for c in cls_list if c["id"] == class_id), None)
    class_name = cls_info["class_name"] if cls_info else f"Class_{class_id}"
    teacher_name = (cls_info.get("teacher_name") or "").strip() if cls_info else ""

    attendance = records if records is not None else get_class_attendance_grades(class_id, date_str)

    get_test_cfg = get_session_test_config_fn or (lambda cid, d: None)
    fmt_check = format_check_content_fn or (lambda cfg: "")
    c_num = clean_num_fn or (lambda v: float(v) if v else 0.0)

    session_cfg = test_config if test_config else get_test_cfg(class_id, date_str)
    c1_content = fmt_check(session_cfg.get("check_1") if session_cfg else None)
    c2_content = fmt_check(session_cfg.get("check_2") if session_cfg else None)

    present_rows = [r for r in attendance if str(r.get("status")) != "Vắng mặt"]
    absent_count = len(attendance) - len(present_rows)

    c1_vals = [c_num(r.get("check_1")) for r in present_rows if c_num(r.get("check_1")) > 0]
    c2_vals = [c_num(r.get("check_2")) for r in present_rows if c_num(r.get("check_2")) > 0]
    hw1_vals = [c_num(r.get("homework")) for r in present_rows if c_num(r.get("homework")) > 0]
    hw2_vals = [c_num(r.get("homework_2")) for r in present_rows if c_num(r.get("homework_2")) > 0]
    mt_vals = [c_num(r.get("mock_test")) for r in present_rows if c_num(r.get("mock_test")) > 0]

    calc_avg_1 = trunc_1_dec(sum(c1_vals) / len(c1_vals)) if c1_vals else 0.0
    calc_avg_2 = trunc_1_dec(sum(c2_vals) / len(c2_vals)) if c2_vals else 0.0
    calc_avg_hw1 = trunc_1_dec(sum(hw1_vals) / len(hw1_vals)) if hw1_vals else 0.0
    calc_avg_hw2 = trunc_1_dec(sum(hw2_vals) / len(hw2_vals)) if hw2_vals else 0.0
    calc_avg_mt = trunc_1_dec(sum(mt_vals) / len(mt_vals)) if mt_vals else 0.0

    th = thresholds or {}

    def _pick_thresh(key: str, calc_val: float) -> float:
        if key in th and th[key] is not None and str(th[key]).strip() != "":
            try:
                v = float(th[key])
                if v > 0:
                    return trunc_1_dec(v)
            except (ValueError, TypeError):
                pass
        return calc_val

    t_c1 = _pick_thresh("check_1", calc_avg_1)
    t_c2 = _pick_thresh("check_2", calc_avg_2)
    t_hw1 = _pick_thresh("homework", calc_avg_hw1)
    t_hw2 = _pick_thresh("homework_2", calc_avg_hw2)
    t_mt = _pick_thresh("mock_test", calc_avg_mt)

    inclass_avgs = [a for a in (t_c1, t_c2, t_mt) if a > 0]
    inclass_combined = sum(inclass_avgs) / len(inclass_avgs) if inclass_avgs else 0.0
    avg_diff = trunc_1_dec(abs(t_hw1 - inclass_combined)) if (t_hw1 > 0 and inclass_combined > 0) else 0.0

    white_fill = solid_fill(COLORS["white"])
    zebra_fill = solid_fill(COLORS["zebra_bg"])
    c1_hdr = f"Check 1\n({c1_content})" if c1_content else "Check 1"
    c2_hdr = f"Check 2\n({c2_content})" if c2_content else "Check 2"

    ALL_COLUMNS_CONFIG = {
        "stt": {"id": "stt", "header": "STT", "width": 7, "align": "center", "avg_value": ""},
        "student_name": {"id": "student_name", "header": "Họ và Tên", "width": 27, "align": "left", "avg_value": "Trung bình buổi học"},
        "status": {"id": "status", "header": "Điểm Danh", "width": 14, "align": "center", "avg_value": f"{len(present_rows)}/{len(attendance)}"},
        "check_1": {"id": "check_1", "header": c1_hdr, "width": 30 if c1_content else 13, "align": "center", "avg_value": t_c1 if t_c1 > 0 else "-"},
        "check_2": {"id": "check_2", "header": c2_hdr, "width": 30 if c2_content else 13, "align": "center", "avg_value": t_c2 if t_c2 > 0 else "-"},
        "homework": {"id": "homework", "header": "BTVN", "width": 12, "align": "center", "avg_value": t_hw1 if t_hw1 > 0 else "-"},
        "homework_2": {"id": "homework_2", "header": "BTVN 2", "width": 12, "align": "center", "avg_value": t_hw2 if t_hw2 > 0 else "-"},
        "mock_test": {"id": "mock_test", "header": "Luyện Đề", "width": 13, "align": "center", "avg_value": t_mt if t_mt > 0 else "-"},
        "score_discrepancy": {"id": "score_discrepancy", "header": "Độ Lệch", "width": 13, "align": "center", "avg_value": avg_diff if avg_diff > 0 else "-"},
        "need_improvement": {"id": "need_improvement", "header": "Đánh Giá Buổi Học", "width": 38, "align": "left", "avg_value": "Chuẩn TB lớp"},
    }

    COLUMN_ALIASES = {
        "stt": "stt", "student_name": "student_name", "full_name": "student_name", "name": "student_name",
        "status": "status", "attendance": "status",
        "check_1": "check_1", "vocab": "check_1",
        "check_2": "check_2", "grammar": "check_2",
        "homework": "homework", "homework_1": "homework", "btvn_1": "homework", "btvn1": "homework", "hw1": "homework",
        "homework_2": "homework_2", "btvn_2": "homework_2", "btvn2": "homework_2", "hw2": "homework_2",
        "mock_test": "mock_test", "luyen_de": "mock_test", "mock": "mock_test",
        "score_discrepancy": "score_discrepancy", "do_lech": "score_discrepancy", "divergence": "score_discrepancy", "diff": "score_discrepancy",
        "need_improvement": "need_improvement", "can_co_gang": "need_improvement", "evaluation": "need_improvement",
    }

    active_columns = []
    if visible_columns:
        for cid in visible_columns:
            canonical = COLUMN_ALIASES.get(str(cid).lower().strip())
            if canonical and canonical in ALL_COLUMNS_CONFIG:
                cfg = ALL_COLUMNS_CONFIG[canonical]
                if cfg not in active_columns:
                    active_columns.append(cfg)
    if not active_columns:
        default_order = ["stt", "student_name", "status", "check_1", "check_2", "homework", "mock_test", "need_improvement"]
        active_columns = [ALL_COLUMNS_CONFIG[k] for k in default_order]

    num_cols = len(active_columns)
    last_col_letter = get_column_letter(num_cols)

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "DiemDanh"

    # Title + Metadata subtitle
    meta_parts = [f"Ngày học: {date_str}"]
    if teacher_name:
        meta_parts.append(f"GV: {teacher_name}")
    if c1_content:
        meta_parts.append(f"Check 1: {c1_content}")
    if c2_content:
        meta_parts.append(f"Check 2: {c2_content}")

    kpi_start = write_title_banner(
        ws,
        f"BÁO CÁO ĐIỂM DANH & ĐIỂM BÀI HỌC — {class_name.upper()}",
        "   ·   ".join(meta_parts),
        num_cols,
    )

    kpi_items = [
        {"label": "Sĩ số có mặt", "value": f"{len(present_rows)}/{len(attendance)} HS", "color": COLORS["emerald_text"], "bg": COLORS["emerald_bg"]},
        {"label": "Vắng mặt", "value": f"{absent_count} HS", "color": COLORS["rose_text"] if absent_count > 0 else COLORS["muted"], "bg": COLORS["rose_bg"] if absent_count > 0 else COLORS["summary_bg"]},
        {"label": "TB Check 1", "value": f"{t_c1:.1f}" if t_c1 > 0 else "-", "color": COLORS["blue_text"], "bg": COLORS["blue_bg"]},
        {"label": "TB Check 2", "value": f"{t_c2:.1f}" if t_c2 > 0 else "-", "color": COLORS["blue_text"], "bg": COLORS["blue_bg"]},
        {"label": "TB BTVN", "value": f"{t_hw1:.1f}" if t_hw1 > 0 else "-", "color": COLORS["emerald_text"], "bg": COLORS["summary_bg"]},
    ]
    if t_mt > 0 or len(mt_vals) > 0:
        kpi_items.append({"label": "TB Luyện Đề", "value": f"{t_mt:.1f}" if t_mt > 0 else "-", "color": COLORS["amber_text"], "bg": COLORS["amber_bg"]})

    col_widths = [cfg["width"] for cfg in active_columns]
    for col_idx, cfg in enumerate(active_columns, 1):
        ws.column_dimensions[get_column_letter(col_idx)].width = cfg["width"]

    header_row = write_kpi_strip(ws, kpi_start, kpi_items, num_cols, col_widths)

    # Table Header
    max_topic_len = max(len(c1_content or ""), len(c2_content or ""))
    ws.row_dimensions[header_row].height = 46 if max_topic_len > 30 else (38 if max_topic_len > 0 else 28)
    for col_idx, cfg in enumerate(active_columns, 1):
        cell = ws.cell(row=header_row, column=col_idx, value=cfg["header"])
        cell.fill = solid_fill(COLORS["header_bg"])
        cell.font = make_font(10, True, COLORS["body"])
        cell.alignment = Alignment(horizontal=cfg["align"], vertical="center", wrap_text=True)
        cell.border = HEADER_BORDER

    start_row = header_row + 1
    for idx, r in enumerate(attendance, 1):
        curr_row = start_row + idx - 1
        st_name = str(r.get("student_name", ""))
        status_val = str(r.get("status", "Có mặt"))
        c1, c2 = c_num(r.get("check_1")), c_num(r.get("check_2"))
        hw1, hw2 = c_num(r.get("homework")), c_num(r.get("homework_2"))
        mt = c_num(r.get("mock_test"))

        ws.row_dimensions[curr_row].height = 24
        row_bg = white_fill if idx % 2 == 1 else zebra_fill

        diff_val = None
        if status_val != "Vắng mặt" and hw1 > 0:
            c_scores = [s for s in (c1, c2, mt) if s > 0]
            if c_scores:
                diff_val = trunc_1_dec(abs(hw1 - sum(c_scores) / len(c_scores)))

        below_subs = []
        if c1 > 0 and t_c1 > 0 and c1 < t_c1 and c1 <= 8.0:
            below_subs.append("Check 1")
        if c2 > 0 and t_c2 > 0 and c2 < t_c2 and c2 <= 8.0:
            below_subs.append("Check 2")
        if hw1 > 0 and t_hw1 > 0 and hw1 < t_hw1 and hw1 <= 8.0:
            below_subs.append("BTVN")
        if hw2 > 0 and t_hw2 > 0 and hw2 < t_hw2 and hw2 <= 8.0:
            below_subs.append("BTVN 2")
        if mt > 0 and t_mt > 0 and mt < t_mt and mt <= 8.0:
            below_subs.append("Luyện Đề")

        for col_idx, cfg in enumerate(active_columns, 1):
            cid = cfg["id"]
            cell = ws.cell(row=curr_row, column=col_idx)
            if cid == "stt":
                cell.value, cell.fill, cell.border = idx, row_bg, BOTTOM_HAIRLINE
                cell.font = make_font(10, False, COLORS["muted"])
                cell.alignment = Alignment(horizontal="center", vertical="center")
            elif cid == "student_name":
                cell.value, cell.fill, cell.border = st_name, row_bg, BOTTOM_HAIRLINE
                cell.font = make_font(10, True, COLORS["ink"])
                cell.alignment = Alignment(horizontal="left", vertical="center")
            elif cid == "status":
                _render_status_cell(cell, status_val)
            elif cid == "check_1":
                style_score_cell(cell, c1, row_bg)
            elif cid == "check_2":
                style_score_cell(cell, c2, row_bg)
            elif cid == "homework":
                style_score_cell(cell, hw1, row_bg)
            elif cid == "homework_2":
                style_score_cell(cell, hw2, row_bg)
            elif cid == "mock_test":
                style_score_cell(cell, mt, row_bg)
            elif cid == "score_discrepancy":
                _render_diff_cell(cell, diff_val, row_bg)
            elif cid == "need_improvement":
                _render_eval_cell(cell, status_val, below_subs)

    end_row = start_row + len(attendance) - 1 if attendance else start_row
    if attendance:
        ws.auto_filter.ref = f"A{header_row}:{last_col_letter}{end_row}"

    # Clean Average Row
    avg_row_idx = end_row + 1
    avg_border = Border(
        top=Side(style="medium", color=COLORS["header_border"]),
        bottom=Side(style="medium", color=COLORS["header_border"]),
    )
    ws.row_dimensions[avg_row_idx].height = 26
    for col_idx, cfg in enumerate(active_columns, 1):
        val = cfg["avg_value"]
        cell = ws.cell(row=avg_row_idx, column=col_idx, value=val)
        if isinstance(val, (int, float)) and val > 0:
            cell.number_format = "0.0"
        cell.font = make_font(10, True, COLORS["blue_text"])
        cell.fill = solid_fill(COLORS["blue_bg"])
        cell.border = avg_border
        cell.alignment = Alignment(horizontal=cfg["align"], vertical="center")

    # Below-Threshold Summary Block
    ws.row_dimensions[avg_row_idx + 1].height = 14
    summary_header_row = avg_row_idx + 2
    if num_cols > 1:
        ws.merge_cells(f"A{summary_header_row}:{last_col_letter}{summary_header_row}")
    sh = ws.cell(row=summary_header_row, column=1, value="DANH SÁCH CẦN LƯU Ý (DƯỚI CHUẨN BUỔI HỌC)")
    sh.font = make_font(10, True, COLORS["ink"])
    sh.alignment = Alignment(horizontal="left", vertical="center")
    ws.row_dimensions[summary_header_row].height = 22

    candidate_labels = [
        ("Check 1", t_c1, [r.get("student_name") for r in present_rows if 0 < c_num(r.get("check_1")) < t_c1 and c_num(r.get("check_1")) <= 8.0]),
        ("Check 2", t_c2, [r.get("student_name") for r in present_rows if 0 < c_num(r.get("check_2")) < t_c2 and c_num(r.get("check_2")) <= 8.0]),
        ("BTVN", t_hw1, [r.get("student_name") for r in present_rows if 0 < c_num(r.get("homework")) < t_hw1 and c_num(r.get("homework")) <= 8.0]),
    ]
    if t_hw2 > 0 or hw2_vals:
        candidate_labels.append(("BTVN 2", t_hw2, [r.get("student_name") for r in present_rows if 0 < c_num(r.get("homework_2")) < t_hw2 and c_num(r.get("homework_2")) <= 8.0]))
    if t_mt > 0 or mt_vals:
        candidate_labels.append(("Luyện Đề", t_mt, [r.get("student_name") for r in present_rows if 0 < c_num(r.get("mock_test")) < t_mt and c_num(r.get("mock_test")) <= 8.0]))

    for offset, (m_label, thresh_val, below_list) in enumerate(candidate_labels):
        r_idx = summary_header_row + 1 + offset
        ws.row_dimensions[r_idx].height = 24
        title_text = f"{m_label} (< {thresh_val:.1f})" if thresh_val > 0 else m_label
        has_below = bool(below_list)
        names_text = ", ".join(str(n) for n in below_list if n) if has_below else "Tất cả đạt chuẩn"

        if num_cols >= 3:
            ws.merge_cells(f"A{r_idx}:B{r_idx}")
            t_cell = ws.cell(row=r_idx, column=1, value=title_text)
            t_cell.font = make_font(10, True, COLORS["rose_text"] if has_below else COLORS["emerald_text"])
            t_cell.fill = solid_fill(COLORS["rose_bg"] if has_below else COLORS["emerald_bg"])
            t_cell.alignment = Alignment(horizontal="left", vertical="center", indent=1)
            t_cell.border = BOTTOM_HAIRLINE
            ws.cell(row=r_idx, column=2).fill = solid_fill(COLORS["rose_bg"] if has_below else COLORS["emerald_bg"])
            ws.cell(row=r_idx, column=2).border = BOTTOM_HAIRLINE

            ws.merge_cells(f"C{r_idx}:{last_col_letter}{r_idx}")
            v_cell = ws.cell(row=r_idx, column=3, value=names_text)
            v_cell.font = make_font(10, has_below, COLORS["body"] if has_below else COLORS["muted"])
            v_cell.fill = white_fill
            v_cell.alignment = Alignment(horizontal="left", vertical="center", indent=1, wrap_text=True)
            for cn in range(3, num_cols + 1):
                ws.cell(row=r_idx, column=cn).border = BOTTOM_HAIRLINE
        else:
            ws.cell(row=r_idx, column=1, value=f"{title_text}: {names_text}").font = make_font(10, False, COLORS["body"])

    configure_minimal_sheet(ws, header_row)

    files_dir = get_setting("files_dir")
    if not files_dir or not os.path.exists(files_dir):
        files_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "workspace_files")
    os.makedirs(files_dir, exist_ok=True)
    filename = build_export_filename(f"Điểm Danh & Điểm Số ({vn_date})", class_name, "xlsx")
    filepath = os.path.join(files_dir, filename)
    wb.save(filepath)
    return {"status": "success", "filename": filename, "filepath": filepath}


def _render_status_cell(cell, status_val: str):
    cell.value = status_val
    cell.border = BOTTOM_HAIRLINE
    cell.alignment = Alignment(horizontal="center", vertical="center")
    if status_val == "Vắng mặt":
        cell.fill, cell.font = solid_fill(COLORS["rose_bg"]), make_font(10, True, COLORS["rose_text"])
    elif "muộn" in status_val.lower():
        cell.fill, cell.font = solid_fill(COLORS["amber_bg"]), make_font(10, True, COLORS["amber_text"])
    else:
        cell.fill, cell.font = solid_fill(COLORS["emerald_bg"]), make_font(10, True, COLORS["emerald_text"])


def _render_diff_cell(cell, diff_val, row_bg):
    cell.border = BOTTOM_HAIRLINE
    cell.alignment = Alignment(horizontal="center", vertical="center")
    if diff_val is not None:
        cell.value = diff_val
        cell.number_format = "0.0"
        if diff_val >= 2.0:
            cell.fill, cell.font = solid_fill(COLORS["rose_bg"]), make_font(10, True, COLORS["rose_text"])
        elif diff_val >= 1.0:
            cell.fill, cell.font = solid_fill(COLORS["amber_bg"]), make_font(10, True, COLORS["amber_text"])
        else:
            cell.fill, cell.font = solid_fill(COLORS["emerald_bg"]), make_font(10, True, COLORS["emerald_text"])
    else:
        cell.value = "-"
        cell.font = make_font(10, False, COLORS["muted"])
        cell.fill = row_bg


def _render_eval_cell(cell, status_val: str, below_subs: List[str]):
    cell.border = BOTTOM_HAIRLINE
    cell.alignment = Alignment(horizontal="left", vertical="center", indent=1, wrap_text=True)
    if status_val == "Vắng mặt":
        cell.value = "Vắng mặt"
        cell.fill, cell.font = solid_fill(COLORS["slate_bg"]), make_font(10, True, COLORS["slate_text"])
    elif below_subs:
        cell.value = f"Cần cố gắng ({', '.join(below_subs)})"
        cell.fill, cell.font = solid_fill(COLORS["rose_bg"]), make_font(10, True, COLORS["rose_text"])
    else:
        cell.value = "Đạt yêu cầu"
        cell.fill, cell.font = solid_fill(COLORS["emerald_bg"]), make_font(10, True, COLORS["emerald_text"])
