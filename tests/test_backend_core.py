import os
import sys
import pytest

# Ensure backend can be imported
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "backend"))

from database.utils import trunc_1_dec
from database.crud_scores_attendance import _parse_score
from database.crud_users import hash_password, verify_password
from services.auth_security import create_access_token, verify_access_token

def test_trunc_1_dec_strictly_no_rounding():
    """Verify single decimal truncation without rounding up or down (Rule 17)."""
    assert trunc_1_dec(6.21) == 6.2
    assert trunc_1_dec(6.28) == 6.2
    assert trunc_1_dec(8.89) == 8.8
    assert trunc_1_dec(8.81) == 8.8
    assert trunc_1_dec(0) == 0.0
    assert trunc_1_dec(10.0) == 10.0
    assert trunc_1_dec(None) == 0.0
    assert trunc_1_dec(None, allow_none=True) is None

def test_parse_score_rules():
    """Verify missing/absent grades return None (NULL) and valid scores are truncated."""
    # When present:
    assert _parse_score(8.89, is_present=True) == 8.8
    assert _parse_score("6,75", is_present=True) == 6.7
    assert _parse_score("", is_present=True) is None
    assert _parse_score(None, is_present=True) is None
    assert _parse_score("nan", is_present=True) is None
    assert _parse_score("null", is_present=True) is None

    # When absent:
    assert _parse_score(8.5, is_present=False) is None
    assert _parse_score("", is_present=False) is None

    # Out of bounds [0, 10]:
    assert _parse_score(10.5, is_present=True) is None
    assert _parse_score(-1.0, is_present=True) is None

def test_password_hashing_and_verification():
    """Verify PBKDF2 salt and hash generation."""
    pwd = "SecurePassword2026!"
    hashed = hash_password(pwd)
    assert hashed.startswith("pbkdf2:sha256:100000$")
    assert verify_password(pwd, hashed) is True
    assert verify_password("WrongPassword", hashed) is False

def test_jwt_token_security():
    """Verify token generation, signature integrity, and tampering detection."""
    user = {"id": 1, "username": "teacher_01", "role": "teacher"}
    token = create_access_token(user, expires_in=3600)
    assert isinstance(token, str)

    payload = verify_access_token(token)
    assert payload["username"] == "teacher_01"
    assert payload["role"] == "teacher"

    # Tampered token must fail
    tampered = token[:-4] + "ABCD"
    with pytest.raises(ValueError):
        verify_access_token(tampered)

def test_admin_password_and_users_isolation():
    """Verify admin plaintext password is never leaked and backdoor is removed."""
    from database.crud_users import get_users, authenticate_user

    # 1. Backdoor password 'admin123' must be rejected
    with pytest.raises(ValueError):
        authenticate_user("admin", "admin123")

    # 2. Check get_users output: admin plain_password must be None
    users = get_users()
    admin_user = next((u for u in users if (u.get("username") or "").lower() == "admin"), None)
    if admin_user:
        assert admin_user.get("plain_password") is None

def test_api_endpoints_and_rbac():
    """Verify FastAPI integration: role authorization and data sanitization on /api/users."""
    from fastapi.testclient import TestClient
    from main import app
    from services.auth_security import create_access_token

    client = TestClient(app)

    # 1. Student token accessing /api/users must return 403 Forbidden
    student_token = create_access_token({"id": 99, "username": "student_01", "role": "student"})
    res = client.get("/api/users", headers={"Authorization": f"Bearer {student_token}"})
    assert res.status_code == 403

    # 2. Admin token accessing /api/users must return 200 OK
    admin_token = create_access_token({"id": 1, "username": "admin", "role": "admin"})
    res = client.get("/api/users", headers={"Authorization": f"Bearer {admin_token}"})
    assert res.status_code == 200
    data = res.json()
    assert isinstance(data, list)
    for u in data:
        if (u.get("username") or "").lower() == "admin":
            assert u.get("plain_password") is None

def test_modular_compiler_import_and_helpers():
    """Verify that the modularized compiler package exports classes and functions seamlessly."""
    from services.compiler import (
        WordDocumentCompiler,
        get_instruction_map,
        normalize_input_exercises,
        clean_option_text,
        cm_to_pt
    )
    assert WordDocumentCompiler is not None
    instructions = get_instruction_map()
    assert isinstance(instructions, dict)
    assert "pr" in instructions
    assert cm_to_pt(2.54) > 0
    assert clean_option_text("A. Hello world") == "Hello world"
    normalized = normalize_input_exercises([{"t": "mcq", "q": "1", "o": ["A", "B"]}])
    assert isinstance(normalized, list)
    assert len(normalized) == 1

def test_system_and_compiler_routes():
    """Verify that system.py and system_compiler.py routes are reachable via FastAPI client."""
    from fastapi.testclient import TestClient
    from main import app

    client = TestClient(app)
    # Check version endpoint
    res = client.get("/api/system/version")
    assert res.status_code == 200
    assert "boot_time" in res.json()

    # Check profiles endpoint
    res_prof = client.get("/api/profiles")
    assert res_prof.status_code == 200
    assert isinstance(res_prof.json(), dict)

def test_assignment_and_analytics_decimal_truncation():
    """Verify that assignment metrics and analytics attendance/performance never round up."""
    from database.crud_assignments import get_assignments
    from database.analytics_engine import calculate_performance_analytics

    # 1. Check trunc_1_dec on edge score calculations
    assert trunc_1_dec(6.28) == 6.2
    assert trunc_1_dec(7.89) == 7.8
    assert trunc_1_dec(9.99) == 9.9
    assert trunc_1_dec(85.67) == 85.6

    # 2. Check analytics engine output on sample records
    res = calculate_performance_analytics([])
    assert res["att_pct"] == 100.0
    assert res["performance_index"] == 0.0

    # 2. Check get_assignments runs cleanly
    assignments = get_assignments()
    assert isinstance(assignments, list)
    for a in assignments:
        if a.get("avg_score") is not None:
            # Must have at most 1 decimal place and match trunc_1_dec
            assert a["avg_score"] == trunc_1_dec(a["avg_score"])
        if a.get("submission_rate") is not None:
            assert a["submission_rate"] == trunc_1_dec(a["submission_rate"])

def test_security_hardening():
    """Verify security controls: 401 on unauthenticated access, 403 on student access, and tombstone table whitelist."""
    from fastapi.testclient import TestClient
    from main import app
    from services.http_sync import ALLOWED_SYNC_TABLES

    client = TestClient(app)

    # 1. Unauthenticated GET /api/users MUST return 401 Unauthorized
    res = client.get("/api/users")
    assert res.status_code == 401

    # 2. Tombstone table whitelist must contain valid tables and reject malicious injection attempts
    assert "students" in ALLOWED_SYNC_TABLES
    assert "classes" in ALLOWED_SYNC_TABLES
    assert "sqlite_master" not in ALLOWED_SYNC_TABLES
    assert "app_users; DROP TABLE students;" not in ALLOWED_SYNC_TABLES

def test_tombstone_engine_composite_keys():
    """Verify that sync_tombstones engine correctly applies deletions for composite keys and protects against resurrection."""
    import sqlite3
    from services.sync_tombstones import apply_tombstone, is_row_tombstoned, load_tombstone_set

    conn = sqlite3.connect(":memory:")
    cur = conn.cursor()

    cur.execute("CREATE TABLE class_sessions (id INTEGER PRIMARY KEY, class_id INT, date TEXT, start_time TEXT)")
    cur.execute("CREATE TABLE class_attendance_grades (class_id INT, student_id INT, date TEXT, status TEXT)")
    cur.execute("CREATE TABLE class_schedule_weekly (id INTEGER PRIMARY KEY, class_id INT, day_of_week TEXT)")
    cur.execute("CREATE TABLE class_students (class_id INT, student_id INT, seat_color TEXT)")
    cur.execute("CREATE TABLE _sync_tombstones (table_name TEXT, record_id TEXT, deleted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (table_name, record_id))")

    # Insert test data
    cur.execute("INSERT INTO class_sessions VALUES (10, 5, '2026-10-21', '06:00')")
    cur.execute("INSERT INTO class_attendance_grades VALUES (5, 1, '2026-10-21', 'Có mặt')")
    cur.execute("INSERT INTO class_schedule_weekly VALUES (20, 5, 'Thứ 4')")
    cur.execute("INSERT INTO class_students VALUES (5, 99, '#ff0000')")
    conn.commit()

    # 1. Apply composite tombstone on class_sessions
    assert apply_tombstone(cur, "class_sessions", "5:2026-10-21") is True
    cur.execute("SELECT COUNT(*) FROM class_sessions WHERE class_id = 5 AND date = '2026-10-21'")
    assert cur.fetchone()[0] == 0

    # 2. Apply composite tombstone on class_attendance_grades
    assert apply_tombstone(cur, "class_attendance_grades", "5:2026-10-21") is True
    cur.execute("SELECT COUNT(*) FROM class_attendance_grades WHERE class_id = 5 AND date = '2026-10-21'")
    assert cur.fetchone()[0] == 0

    # 3. Apply composite tombstone on class_schedule_weekly
    assert apply_tombstone(cur, "class_schedule_weekly", "5:Thứ 4") is True
    cur.execute("SELECT COUNT(*) FROM class_schedule_weekly WHERE class_id = 5 AND day_of_week = 'Thứ 4'")
    assert cur.fetchone()[0] == 0

    # 4. Apply composite tombstone on class_students
    assert apply_tombstone(cur, "class_students", "5:99") is True
    cur.execute("SELECT COUNT(*) FROM class_students WHERE class_id = 5 AND student_id = 99")
    assert cur.fetchone()[0] == 0

    # 5. Anti-resurrection guard test
    cur.execute("INSERT INTO _sync_tombstones (table_name, record_id) VALUES ('class_sessions', '5:2026-10-21')")
    cur.execute("INSERT INTO _sync_tombstones (table_name, record_id) VALUES ('class_schedule_weekly', '5:Thứ 4')")
    conn.commit()

    ts_set = load_tombstone_set(cur)
    assert is_row_tombstoned("class_sessions", {"id": 10, "class_id": 5, "date": "2026-10-21"}, ts_set) is True
    assert is_row_tombstoned("class_sessions", {"id": 11, "class_id": 5, "date": "2026-10-22"}, ts_set) is False
    assert is_row_tombstoned("class_schedule_weekly", {"id": 20, "class_id": 5, "day_of_week": "Thứ 4"}, ts_set) is True
    assert is_row_tombstoned("class_schedule_weekly", {"id": 21, "class_id": 5, "day_of_week": "Thứ 5"}, ts_set) is False


def test_mastery_recovery_3_consecutive_tests():
    """Verify research-backed 3-consecutive-test recovery rule overrides early low scores validly."""
    from services.mastery_recovery import evaluate_recency_recovery
    from services.skill_mastery_service import evaluate_mastery_timeline
    from database.analytics_engine import calculate_performance_analytics

    # 1 or 2 recent passing tests after early failures should NOT yet override mastery
    res_1 = evaluate_mastery_timeline([2.5, 3.0, 7.5])
    assert res_1["mastery_status"] == "not_yet"
    assert res_1["consec_pass"] == 1

    res_2 = evaluate_mastery_timeline([2.5, 3.0, 7.5, 8.0])
    assert res_2["mastery_status"] == "not_yet"
    assert res_2["consec_pass"] == 2

    # 3 consecutive passing tests (>= 6.5) validly confirm recovery even when overall mean < 6.5
    rec_pass = evaluate_recency_recovery([2.0, 2.5, 3.0, 7.0, 7.2, 7.4])
    assert rec_pass["overall_avg"] < 6.5
    assert rec_pass["is_recovered_pass"] is True
    assert rec_pass["overcame_low_average"] is True
    assert rec_pass["consec_pass"] == 3

    res_3_pass = evaluate_mastery_timeline([2.0, 2.5, 3.0, 7.0, 7.2, 7.4])
    assert res_3_pass["mastery_status"] == "recovered"
    assert res_3_pass["recovered_override"] is True
    assert res_3_pass["ema_score"] >= 7.0

    # 3 consecutive high tests (recent-3 avg >= 8.0, last >= 7.5) promote straight to 'mastered'
    res_3_master = evaluate_mastery_timeline([2.0, 2.0, 8.0, 8.5, 9.0])
    assert res_3_master["mastery_status"] == "mastered"
    assert res_3_master["ema_score"] >= 8.0

    # Analytics engine pillar_recovery reflects overcoming low early average
    sessions = [
        {"date": "2026-10-01", "status": "Có mặt", "check_1": 2.0, "check_2": 7.0},
        {"date": "2026-10-03", "status": "Có mặt", "check_1": 2.5, "check_2": 7.5},
        {"date": "2026-10-05", "status": "Có mặt", "check_1": 3.0, "check_2": 7.5},
        {"date": "2026-10-07", "status": "Có mặt", "check_1": 7.0, "check_2": 8.0},
        {"date": "2026-10-09", "status": "Có mặt", "check_1": 7.5, "check_2": 8.0},
        {"date": "2026-10-11", "status": "Có mặt", "check_1": 8.0, "check_2": 8.5},
    ]
    analytics = calculate_performance_analytics(sessions)
    assert analytics["pillar_recovery"]["vocab"]["overcame_low_average"] is True
    assert analytics["pillar_recovery"]["vocab"]["consec_pass"] == 3


def test_two_part_grading_excludes_btvn_from_nang_luc_and_adds_volatility_comment():
    """Verify BTVN is excluded from Năng lực total, tracked in Chuyên cần, and #6 volatility appears in comments."""
    from database.analytics_engine import calculate_performance_analytics

    sessions_low_hw = [
        {"date": "2026-10-01", "status": "Có mặt", "check_1": 8.0, "check_2": 8.0, "homework": 2.0, "mock_test": 8.0},
        {"date": "2026-10-03", "status": "Có mặt", "check_1": 5.5, "check_2": 5.5, "homework": 2.0, "mock_test": 5.5},
        {"date": "2026-10-05", "status": "Có mặt", "check_1": 9.5, "check_2": 9.5, "homework": 2.0, "mock_test": 9.5},
        {"date": "2026-10-07", "status": "Có mặt", "check_1": 7.0, "check_2": 7.0, "homework": 2.0, "mock_test": 7.0},
    ]
    sessions_high_hw = [{**s, "homework": 10.0} for s in sessions_low_hw]

    a_low = calculate_performance_analytics(sessions_low_hw)
    a_high = calculate_performance_analytics(sessions_high_hw)

    # Part 1 (Năng lực) MUST be identical regardless of BTVN
    assert a_low["academic_score"] == a_high["academic_score"]
    assert a_low["ema_level"] == a_high["ema_level"]
    assert a_low["performance_index"] == a_high["performance_index"]
    assert a_low["std_dev"] == a_high["std_dev"]

    # Part 2 (Chuyên cần) MUST differ cleanly because BTVN changed
    assert a_high["diligence_score"] > a_low["diligence_score"]
    assert a_high["avg_homework"] == 10.0
    assert a_low["avg_homework"] == 2.0

    # #6 Volatility metrics & evaluation comment must contain real floor/ceil & SD
    assert a_low["score_floor"] == 5.5
    assert a_low["score_ceil"] == 9.5
    assert any("Độ ổn định:" in rec and "5.5–9.5đ" in rec for rec in a_low["recommendations"])


def test_zalo_contacts_crud_and_interactive_excel_slicer():
    """Verify Zalo contact CRUD and native Excel Slicer + Linked Picture post-processor."""
    import io
    import openpyxl
    from services.zalo_service import (
        create_zalo_contact,
        list_zalo_contacts,
        update_zalo_contact,
        delete_zalo_contact,
    )
    from services.excel_interactive_rankings import enhance_rankings_workbook_bytes

    # 1. Zalo CRUD round-trip
    created = create_zalo_contact({
        "name": "PH Test Auto",
        "phone": "+84 912 345 678",
        "contact_type": "phone",
        "notes": "Unit test",
    })
    assert created["phone"] == "0912345678"
    cid = created["id"]
    try:
        all_c = list_zalo_contacts()
        assert any(c["id"] == cid for c in all_c)
        updated = update_zalo_contact(cid, {
            "name": "PH Test Updated",
            "phone": "0912345678",
            "contact_type": "phone",
            "notes": "Updated",
        })
        assert updated["name"] == "PH Test Updated"
    finally:
        assert delete_zalo_contact(cid) is True

    # 2. Interactive Excel native checkbox + Chi tiết toggle + Styled Charts + Cross-Sheet Hyperlinks
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Bảng Xếp Hạng"
    ws.append(["", "", "", "", "", "", ""])
    ws.append(["Chọn", "STT", "Họ và Tên", "Từ Vựng", "Ngữ Pháp", "Năng lực", "Chuyên cần"])
    ws.append([False, 1, "Nguyễn Minh An", 8.5, 8.2, 8.5, "100%"])
    ws.append([False, 2, "Trần Gia Bảo", 6.0, 6.2, 6.2, "80%"])

    ws_m = wb.create_sheet("Ma Trận Nắm Vững")
    ws_m.append(["MA TRẬN NẮM VỮNG", "", "", ""])
    ws_m.append(["STT", "Học Sinh", "TB Cá Nhân", "Unit 1\nTừ Vựng"])
    ws_m.append([1, "Nguyễn Minh An", 8.5, 8.5])
    ws_m.append([2, "Trần Gia Bảo", 6.0, 6.0])

    ws_u = wb.create_sheet("Thống Kê Unit")
    ws_u.append(["THỐNG KÊ KỸ NĂNG & UNIT", "", "", ""])
    ws_u.append(["STT", "Unit & Chủ Đề", "Kỹ Năng", "Điểm TB"])
    ws_u.append([1, "Unit 5 - Ethnic Groups of Viet Nam, Lifestyles", "Từ Vựng", 6.8])
    ws_u.append([2, "Unit 2: Comparative Forms - Leisure Time", "Ngữ Pháp", 3.6])
    ws_u.append([3, "Unit 6: Future Simple - Our Customs", "Ngữ Pháp", 4.5])

    buf = io.BytesIO()
    wb.save(buf)

    enhanced = enhance_rankings_workbook_bytes(
        buf.getvalue(),
        [{
            "sheet_name": "Bảng Xếp Hạng",
            "header_row": 2,
            "row_count": 2,
            "col_count": 7,
            "name_col_index": 3,
            "students": [
                {
                    "name": "Nguyễn Minh An", "class_name": "Kid 8.1", "rank_str": "#1",
                    "nang_luc": "8.5 / 10", "chuyen_can": "100% (Tốt)",
                    "vocab": "8.5", "grammar": "8.2", "btvn": "9.0", "mock_test": "8.5",
                    "trend": "+0.2/buổi", "volatility": "Ổn định (0.4)",
                    "cmt_nl": "Năng lực: 8.5/10 (Giỏi) · EMA 8.5 (α=0.5) · PI 86/100.",
                    "cmt_simple_nl": "Năng lực: 8.5/10 (Giỏi) — Các mảng đồng đều.",
                    "cmt_cc": "Chuyên cần: Tốt (96%) — đi học 100% (10/10 buổi), BTVN 9.0đ.",
                    "cmt_simple_cc": "Chuyên cần: Tốt (96%) — đi học 100% (10/10 buổi), BTVN 9.0đ.",
                    "cmt_stab": "Thống kê: σ (SD) = 0.4 (Ổn định) · Slope +0.2đ/buổi.",
                    "cmt_simple_stab": "Phong độ: Ổn định, đang tiến bộ (+0.2đ/buổi).",
                    "cmt_action": "Định hướng (Decay Weighted): Tiếp tục nâng cao.",
                    "cmt_simple_action": "Định hướng: Tiếp tục nâng cao.",
                },
                {
                    "name": "Trần Gia Bảo", "class_name": "Kid 8.1", "rank_str": "#2",
                    "nang_luc": "6.2 / 10", "chuyen_can": "80% (Khá)",
                    "vocab": "6.0", "grammar": "6.2", "btvn": "7.0", "mock_test": "6.3",
                    "trend": "-0.1/buổi", "volatility": "Dao động nhẹ (1.4)",
                    "comment": "Cần củng cố.",
                },
            ],
        }],
        scope_label="Lớp Kid 8.1",
        add_charts=True,
        add_hyperlinks=True,
    )
    assert len(enhanced) > len(buf.getvalue())
    wb_out = openpyxl.load_workbook(io.BytesIO(enhanced))
    assert "_HS_1" in wb_out.sheetnames
    assert wb_out["_HS_1"].sheet_state == "hidden"
    assert "Phân Tích Pivot" not in wb_out.sheetnames
    assert "_Data_Mastery" not in wb_out.sheetnames
    assert "Biểu Đồ Tổng Quan" in wb_out.sheetnames
    # Bảng Xếp Hạng MUST remain Tab 1 (active on open), Biểu Đồ Tổng Quan Tab 2, hidden _HS_1 at end
    assert wb_out.sheetnames[0] == "Bảng Xếp Hạng"
    assert wb_out.sheetnames[1] == "Biểu Đồ Tổng Quan"
    assert wb_out.sheetnames[-1] == "_HS_1"
    assert wb_out.active.title == "Bảng Xếp Hạng"

    ws_out = wb_out["Bảng Xếp Hạng"]
    # Frozen summary card starts at col_count + 2 = 9 (I), with Chi tiết label at L3 (12) and checkbox at M3 (13)
    assert "COUNTIF($A$3:$A$4,TRUE)=1" in str(ws_out.cell(row=1, column=9).value or "")
    assert "Năng lực:" in str(ws_out.cell(row=2, column=9).value or "")
    assert "NHẬN XÉT" in str(ws_out.cell(row=3, column=9).value or "")
    assert "Chi tiết" in str(ws_out.cell(row=3, column=12).value or "")
    assert ws_out.cell(row=3, column=13).value is False
    # All 4 rows (4..7) switch cleanly between Detailed tech (I..L) and Simplified plain (R..U)
    for r_i, s_col in ((4, "R"), (5, "S"), (6, "T"), (7, "U")):
        fml = str(ws_out.cell(row=r_i, column=9).value or "")
        assert "$M$3=TRUE" in fml
        assert f"${s_col}$2:${s_col}$" in fml
    assert len(ws_out._images) == 0

    # Cross-sheet hyperlinks wired between Bảng Xếp Hạng and Ma Trận Nắm Vững
    assert ws_out.cell(row=3, column=3).hyperlink is not None
    assert "Ma Trận Nắm Vững" in str(ws_out.cell(row=3, column=3).hyperlink.location or "")
    ws_m_out = wb_out["Ma Trận Nắm Vững"]
    assert ws_m_out.cell(row=3, column=2).hyperlink is not None
    assert "Bảng Xếp Hạng" in str(ws_m_out.cell(row=3, column=2).hyperlink.location or "")

    # Styled Biểu Đồ Tổng Quan: no subtitle note, concise "Tổng", colored rows, lowest-first Unit X_Grammar/Vocab
    ws_dash = wb_out["Biểu Đồ Tổng Quan"]
    assert ws_dash["A2"].value is None
    assert ws_dash["A3"].value == "Học Lực"
    assert ws_dash["A9"].value == "Tổng"
    assert ws_dash["A12"].value == "Kỹ Năng"
    assert ws_dash["A4"].fill.fill_type == "solid"
    assert ws_dash["A13"].fill.fill_type == "solid"
    assert "COUNTIFS(" in str(ws_dash["B4"].value or "")
    assert "AVERAGEIF(" in str(ws_dash["B13"].value or "")
    # Lowest-first sorted Chuyên Đề table with unit names stripped
    assert ws_dash["A20"].value == "Unit 2_Grammar"
    assert ws_dash["A21"].value == "Unit 6_Grammar"
    assert ws_dash["A22"].value == "Unit 5_Vocab"
    assert len(ws_dash._charts) >= 3





