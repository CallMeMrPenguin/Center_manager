from typing import List, Dict, Any
from database.connection import get_connection

DEFAULT_ROLES = ["Quản trị viên", "Giáo viên", "Trợ giảng", "Học sinh", "Kế toán"]

SYSTEM_ROLES = [
    ("Quản trị viên", "Quản trị toàn quyền", 1),
    ("Quản lý", "Quản lý cơ sở & lịch học", 1),
    ("Giáo viên", "Giảng dạy & chấm điểm", 1),
    ("Trợ giảng", "Điểm danh & hỗ trợ lớp", 1),
    ("Học sinh", "Xem kết quả & làm bài", 1),
    ("Kế toán", "Học phí & tài chính", 1),
]

_ROLES_TABLE_READY = False


def _ensure_app_roles_table(conn, cursor):
    global _ROLES_TABLE_READY
    if _ROLES_TABLE_READY:
        return
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS app_roles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        role_name TEXT UNIQUE NOT NULL,
        description TEXT DEFAULT '',
        is_system INTEGER DEFAULT 0
    )
    """)
    cursor.executemany(
        "INSERT OR IGNORE INTO app_roles (role_name, description, is_system) VALUES (?, ?, ?)",
        SYSTEM_ROLES,
    )
    conn.commit()
    _ROLES_TABLE_READY = True


def get_role_permissions() -> List[Dict[str, Any]]:
    """Returns all configured permissions for each role."""
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT id, role, tab_id, can_access FROM role_permissions")
        rows = cursor.fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def save_role_permissions(permissions: List[Dict[str, Any]]):
    """Batch saves role permissions matrix."""
    conn = get_connection()
    try:
        cursor = conn.cursor()
        batch_data = []
        for p in permissions:
            role = p.get("role")
            tab_id = p.get("tab_id")
            can_access = 1 if p.get("can_access") in (1, True, "1", "true") else 0
            if role and tab_id:
                batch_data.append((role, tab_id, can_access))

        if batch_data:
            cursor.executemany("""
                INSERT INTO role_permissions (role, tab_id, can_access)
                VALUES (?, ?, ?)
                ON CONFLICT(role, tab_id) DO UPDATE SET can_access = EXCLUDED.can_access
            """, batch_data)
        conn.commit()
    finally:
        conn.close()


def get_roles_list() -> List[Dict[str, Any]]:
    conn = get_connection()
    try:
        cursor = conn.cursor()
        _ensure_app_roles_table(conn, cursor)
        cursor.execute("SELECT id, role_name, description, is_system FROM app_roles ORDER BY id ASC")
        rows = cursor.fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def create_role(role_name: str, description: str = "") -> int:
    clean_name = role_name.strip()
    if not clean_name:
        raise ValueError("Tên vai trò không được để trống")
    conn = get_connection()
    try:
        cursor = conn.cursor()
        _ensure_app_roles_table(conn, cursor)
        cursor.execute("SELECT id FROM app_roles WHERE LOWER(role_name) = LOWER(?)", (clean_name,))
        if cursor.fetchone():
            raise ValueError(f"Vai trò '{clean_name}' đã tồn tại")
        cursor.execute(
            "INSERT INTO app_roles (role_name, description, is_system) VALUES (?, ?, 0)",
            (clean_name, description.strip()),
        )
        rid = cursor.lastrowid
        default_allowed = {
            "dashboard", "students", "classes", "schedule", "reports",
            "assignments", "results", "word-editor", "canvas-board",
        }
        all_tabs = [
            "dashboard", "teachers", "students", "classes", "courses", "seating",
            "schedule", "kiemtra", "assignments", "results", "file-manager",
            "word-editor", "canvas-board", "payments", "invoices", "reports", "users-roles",
        ]
        for t_id in all_tabs:
            can_acc = 1 if t_id in default_allowed else 0
            cursor.execute(
                "INSERT INTO role_permissions (role, tab_id, can_access) VALUES (?, ?, ?) "
                "ON CONFLICT(role, tab_id) DO UPDATE SET can_access = EXCLUDED.can_access",
                (clean_name, t_id, can_acc),
            )
        conn.commit()
        return rid
    finally:
        conn.close()


def delete_role(role_name: str):
    clean_name = role_name.strip()
    if clean_name.lower() in ["quản trị viên", "admin", "administrator"]:
        raise ValueError("Không thể xóa vai trò Quản trị viên hệ thống")
    conn = get_connection()
    try:
        cursor = conn.cursor()
        _ensure_app_roles_table(conn, cursor)
        cursor.execute("DELETE FROM app_roles WHERE role_name = ?", (clean_name,))
        cursor.execute("DELETE FROM role_permissions WHERE role = ?", (clean_name,))
        conn.commit()
    finally:
        conn.close()
