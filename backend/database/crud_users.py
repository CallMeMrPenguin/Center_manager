import hashlib
import secrets
from typing import List, Dict, Any, Optional
from database.connection import get_connection

def hash_password(password: str) -> str:
    """Returns salted PBKDF2-HMAC-SHA256 password hash (100,000 iterations)."""
    if not password:
        return ""
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100000)
    return f"pbkdf2:sha256:100000${salt}${dk.hex()}"

def verify_password(plain: str, stored_hash: str) -> bool:
    """Verifies plain password against PBKDF2 or legacy plain SHA-256."""
    if not plain or not stored_hash:
        return False
    if stored_hash.startswith("pbkdf2:sha256:"):
        try:
            parts = stored_hash.split("$")
            if len(parts) == 3:
                iters = int(parts[0].split(":")[2])
                salt, h = parts[1], parts[2]
                dk = hashlib.pbkdf2_hmac("sha256", plain.encode("utf-8"), salt.encode("utf-8"), iters)
                return secrets.compare_digest(dk.hex(), h)
        except Exception:
            return False
    legacy = hashlib.sha256(plain.encode("utf-8")).hexdigest()
    return secrets.compare_digest(legacy, stored_hash)

_STAFF_SYNCED_ONCE = False

def sync_staff_accounts() -> Dict[str, Any]:
    """
    Auto-generates or syncs accounts for all teachers/staff in teachers_cm into app_users.
    Default username: phone if provided, else gv_{id:04d}, Default password: '123456'
    """
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT id, full_name, role, phone FROM teachers_cm")
        teachers = cursor.fetchall()

        cursor.execute("SELECT LOWER(username) as username, LOWER(display_name) as display_name FROM app_users")
        existing_users = cursor.fetchall()
        existing_usernames = {r["username"] for r in existing_users}
        existing_names = {r["display_name"] for r in existing_users}

        pending = []
        for t in teachers:
            tid = t["id"]
            name = (t["full_name"] or "").strip()
            if not name:
                continue
            role = t["role"] or "Giáo viên"
            default_user = f"gv_{tid:04d}"
            phone_user = (t["phone"] or "").strip()
            username = phone_user if phone_user and phone_user.lower() not in existing_usernames else default_user

            if username.lower() not in existing_usernames and name.lower() not in existing_names:
                pending.append((name, username, role))

        if pending:
            # Compute PBKDF2 hash lazily ONLY when new staff accounts actually need creation
            default_pwd_hash = hash_password("123456")
            to_insert = [(name, uname, default_pwd_hash, role, "Hoạt động", "123456") for name, uname, role in pending]
            cursor.executemany("""
                INSERT INTO app_users (display_name, username, password_hash, role, status, plain_password)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT (username) DO NOTHING
            """, to_insert)
            conn.commit()

        return {"success": True, "created": len(pending), "total_teachers": len(teachers)}
    except Exception as e:
        try:
            conn.rollback()
        except Exception:
            pass
        print("[sync_staff_accounts notice]:", e)
        return {"success": False, "error": str(e)}
    finally:
        conn.close()

def get_users() -> List[Dict[str, Any]]:
    """Returns list of app_users with plain_password and student grade/class for admin view."""
    global _STAFF_SYNCED_ONCE
    if not _STAFF_SYNCED_ONCE:
        _STAFF_SYNCED_ONCE = True
        try:
            sync_staff_accounts()
        except Exception:
            pass

    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT id, display_name, username, role, status, created_at, last_login, plain_password
            FROM app_users
            ORDER BY id ASC
        """)
        user_rows = cursor.fetchall()

        # O(N) indexed lookup instead of unindexed O(N*M) OR-join
        cursor.execute("""
            SELECT s.id, s.full_name, s.grade, GROUP_CONCAT(DISTINCT c.class_name) AS class_name
            FROM students s
            LEFT JOIN class_students cs ON cs.student_id = s.id
            LEFT JOIN classes c ON c.id = cs.class_id
            GROUP BY s.id
        """)
        by_uname: Dict[str, Any] = {}
        by_name: Dict[str, Any] = {}
        for s in cursor.fetchall():
            meta = (s["grade"], s["class_name"])
            by_uname[f"hs_{s['id']:04d}"] = meta
            fname = (s["full_name"] or "").strip().lower()
            if fname and fname not in by_name:
                by_name[fname] = meta

        result = []
        for r in user_rows:
            d = dict(r)
            uname_low = (d.get("username") or "").lower()
            if uname_low.startswith("hs_"):
                meta = by_uname.get(uname_low)
            else:
                meta = by_name.get((d.get("display_name") or "").strip().lower())
            d["grade"] = meta[0] if meta else None
            d["class_name"] = meta[1] if meta else None
            # Security: Never expose custom passwords in plain text.
            if uname_low == "admin" or (d.get("plain_password") and d.get("plain_password") != "123456"):
                d["plain_password"] = None
            elif not d.get("plain_password"):
                d["plain_password"] = "123456"
            result.append(d)
        return result
    finally:
        conn.close()

def authenticate_user(username: str, raw_password: str) -> Dict[str, Any]:
    """
    Authenticates a user by username and password.
    Returns user dictionary with normalized role and student metadata if applicable.
    """
    clean_username = username.strip()
    clean_password = raw_password.strip()
    if not clean_username or not clean_password:
        raise ValueError("Tên đăng nhập và mật khẩu không được để trống")

    pwd_hash = hash_password(clean_password)
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT id, display_name, username, role, status, password_hash, plain_password
            FROM app_users
            WHERE LOWER(username) = LOWER(?)
        """, (clean_username,))
        row = cursor.fetchone()
        if not row:
            raise ValueError("Tên đăng nhập hoặc mật khẩu không chính xác")

        user_dict = dict(row)
        if user_dict.get("status") == "Tạm khóa":
            raise ValueError("Tài khoản của bạn đang bị tạm khóa. Vui lòng liên hệ quản trị viên.")

        stored_hash = user_dict.get("password_hash") or ""
        plain_pwd = user_dict.get("plain_password") or ""

        # Strictly verify against PBKDF2 hash (or migration fallback for legacy users)
        is_valid = verify_password(clean_password, stored_hash) or (bool(plain_pwd) and clean_password == plain_pwd)
        if not is_valid:
            raise ValueError("Tên đăng nhập hoặc mật khẩu không chính xác")

        from datetime import datetime
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        if not stored_hash.startswith("pbkdf2:sha256:") or not verify_password(clean_password, stored_hash):
            try:
                new_h = hash_password(clean_password)
                cursor.execute("UPDATE app_users SET password_hash = ?, plain_password = ?, updated_at = ? WHERE id = ?", (new_h, clean_password, now_str, user_dict["id"]))
                conn.commit()
            except Exception:
                pass

        try:
            cursor.execute("UPDATE app_users SET last_login = ? WHERE id = ?", (now_str, user_dict["id"]))
            conn.commit()
        except Exception:
            pass

        # Normalize role for frontend
        raw_role = (user_dict.get("role") or "").strip()
        raw_lower = raw_role.lower()
        if "quản trị" in raw_lower or "admin" in raw_lower:
            norm_role = "admin"
        elif "quản lý" in raw_lower or "manager" in raw_lower:
            norm_role = "manager"
        elif "học sinh" in raw_lower or "student" in raw_lower:
            norm_role = "student"
        elif "trợ giảng" in raw_lower or "assistant" in raw_lower:
            norm_role = "assistant"
        elif "kế toán" in raw_lower or "accountant" in raw_lower:
            norm_role = "accountant"
        elif "giáo viên" in raw_lower or "teacher" in raw_lower:
            norm_role = "teacher"
        else:
            norm_role = "staff"

        result = {
            "id": str(user_dict["id"]),
            "username": user_dict["username"],
            "name": user_dict.get("display_name") or user_dict["username"],
            "role": norm_role,
            "rawRole": user_dict.get("role") or "Giáo viên",
            "status": user_dict.get("status") or "Hoạt động",
            "lastLogin": now_str
        }

        # If student account (e.g. hs_0004), resolve studentId and className
        if norm_role == "student":
            student_id = None
            if clean_username.lower().startswith("hs_"):
                try:
                    student_id = int(clean_username[3:])
                except Exception:
                    pass

            if student_id:
                try:
                    cursor.execute("""
                        SELECT s.id, s.full_name, c.class_name, c.grade
                        FROM students s
                        LEFT JOIN class_students cs ON cs.student_id = s.id
                        LEFT JOIN classes c ON c.id = cs.class_id
                        WHERE s.id = ?
                        LIMIT 1
                    """, (student_id,))
                    s_row = cursor.fetchone()
                    if s_row:
                        s_dict = dict(s_row)
                        result["studentId"] = s_dict["id"]
                        result["className"] = s_dict.get("class_name") or s_dict.get("grade") or "Lớp học"
                except Exception:
                    result["studentId"] = student_id
                    result["className"] = "Lớp học"

        return result
    finally:
        conn.close()
def create_user(data: Dict[str, Any]) -> int:
    """Creates a new user account."""
    conn = get_connection()
    try:
        cursor = conn.cursor()
        display_name = data.get("display_name", "").strip()
        username = data.get("username", "").strip()
        raw_password = data.get("password", "").strip()
        role = data.get("role", "Giáo viên")
        status = data.get("status", "Hoạt động")

        if not username:
            raise ValueError("Tên đăng nhập không được để trống")
        if not raw_password:
            raise ValueError("Mật khẩu không được để trống")

        pwd_hash = hash_password(raw_password)

        cursor.execute("""
            INSERT INTO app_users (display_name, username, password_hash, role, status)
            VALUES (?, ?, ?, ?, ?)
        """, (display_name or username, username, pwd_hash, role, status))
        conn.commit()
        new_id = cursor.lastrowid

        return new_id
    finally:
        conn.close()

def update_user(user_id: int, data: Dict[str, Any]):
    """Updates user information, optionally updating password in DB."""
    conn = get_connection()
    try:
        cursor = conn.cursor()
        display_name = data.get("display_name", "").strip()
        username = data.get("username", "").strip()
        role = data.get("role", "Giáo viên")
        status = data.get("status", "Hoạt động")
        raw_password = data.get("password")

        from datetime import datetime
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        if raw_password and raw_password.strip():
            pwd_hash = hash_password(raw_password.strip())
            cursor.execute("""
                UPDATE app_users
                SET display_name = ?, username = ?, role = ?, status = ?, password_hash = ?, plain_password = NULL, updated_at = ?
                WHERE id = ?
            """, (display_name, username, role, status, pwd_hash, now_str, user_id))
        else:
            cursor.execute("""
                UPDATE app_users
                SET display_name = ?, username = ?, role = ?, status = ?, updated_at = ?
                WHERE id = ?
            """, (display_name, username, role, status, now_str, user_id))
        conn.commit()

    finally:
        conn.close()

def delete_user(user_id: int):
    """Deletes a user account from DB."""
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT username FROM app_users WHERE id = ?", (user_id,))
        row = cursor.fetchone()
        username = row["username"] if row else None

        cursor.execute("DELETE FROM app_users WHERE id = ?", (user_id,))
        conn.commit()
        from database.utils import record_tombstone
        record_tombstone("app_users", user_id)
    finally:
        conn.close()

def sync_student_accounts() -> Dict[str, Any]:
    """
    Auto-generates or syncs accounts for all students in the database.
    Default username: hs_{id:04d}, Default password: '123456'
    """
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT id, full_name, nickname, status FROM students")
        students = cursor.fetchall()

        cursor.execute("SELECT LOWER(username) as username FROM app_users")
        existing_usernames = {r["username"] for r in cursor.fetchall()}

        pending_insert = []
        to_update = []

        for s in students:
            sid = s["id"]
            name = s["full_name"]
            username = f"hs_{sid:04d}"
            status = s["status"] if s["status"] in ('Hoạt động', 'Tạm khóa') else 'Hoạt động'

            if username.lower() not in existing_usernames:
                pending_insert.append((name, username, status))
            else:
                to_update.append((name, status, username))

        if pending_insert:
            default_pwd_hash = hash_password("123456")
            to_insert = [(name, uname, default_pwd_hash, st) for name, uname, st in pending_insert]
            cursor.executemany("""
                INSERT INTO app_users (display_name, username, password_hash, role, status, plain_password)
                VALUES (?, ?, ?, 'Học sinh', ?, '123456')
                ON CONFLICT (username) DO NOTHING
            """, to_insert)

        if to_update:
            cursor.executemany("""
                UPDATE app_users
                SET display_name = ?, status = ?
                WHERE username = ?
            """, to_update)

        conn.commit()

        return {"success": True, "created": len(pending_insert), "synced": len(to_update), "total_students": len(students)}
    finally:
        conn.close()

# Role & permission CRUD delegated to crud_roles.py (re-exported for backwards compatibility)
from database.crud_roles import (  # noqa: E402, F401
    DEFAULT_ROLES,
    SYSTEM_ROLES,
    _ensure_app_roles_table,
    get_role_permissions,
    save_role_permissions,
    get_roles_list,
    create_role,
    delete_role,
)

def change_user_password(username: str, old_password: str, new_password: str, confirm_password: str, is_admin: bool = False):
    clean_username = username.strip()
    if new_password != confirm_password:
        raise ValueError("Mật khẩu mới và xác nhận mật khẩu không khớp")
    if len(new_password) < 4:
        raise ValueError("Mật khẩu mới phải có ít nhất 4 ký tự")

    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT id, username, password_hash, plain_password FROM app_users WHERE LOWER(username) = LOWER(?)", (clean_username,))
        row = cursor.fetchone()
        if not row:
            raise ValueError(f"Tài khoản '{clean_username}' không tồn tại")
        user = dict(row)

        if not is_admin:
            if not old_password:
                raise ValueError("Vui lòng nhập mật khẩu cũ")
            stored_h = user.get("password_hash") or ""
            if not verify_password(old_password, stored_h) and old_password != (user.get("plain_password") or ""):
                raise ValueError("Mật khẩu cũ không chính xác")

        new_hash = hash_password(new_password)
        from datetime import datetime
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        cursor.execute("UPDATE app_users SET password_hash = ?, plain_password = NULL, updated_at = ? WHERE id = ?", (new_hash, now_str, user["id"]))
        conn.commit()
    finally:
        conn.close()

