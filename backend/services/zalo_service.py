import base64
import io
import os
import re
import subprocess
import time
from datetime import datetime
from typing import List, Dict, Any, Optional

from config.settings import get_setting
from database.connection import get_connection


def init_zalo_db(conn=None):
    """Ensures zalo_contacts table exists in SQLite."""
    close_after = False
    if conn is None:
        conn = get_connection()
        close_after = True
    try:
        cur = conn.cursor()
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS zalo_contacts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                phone TEXT DEFAULT '',
                contact_type TEXT CHECK(contact_type IN ('phone', 'group')) DEFAULT 'phone',
                class_id INTEGER DEFAULT NULL,
                notes TEXT DEFAULT '',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        cur.execute(
            "CREATE INDEX IF NOT EXISTS idx_zalo_contacts_class ON zalo_contacts(class_id);"
        )
        conn.commit()
    finally:
        if close_after:
            conn.close()


def normalize_vn_phone(raw: str) -> str:
    digits = re.sub(r"[^\d+]", "", str(raw or "").strip())
    if digits.startswith("+84"):
        digits = "0" + digits[3:]
    elif digits.startswith("84") and len(digits) >= 10:
        digits = "0" + digits[2:]
    return re.sub(r"\D", "", digits)


def list_zalo_contacts(class_id: Optional[int] = None) -> List[Dict[str, Any]]:
    init_zalo_db()
    conn = get_connection()
    try:
        cur = conn.cursor()
        if class_id:
            cur.execute(
                """
                SELECT * FROM zalo_contacts
                WHERE class_id IS NULL OR class_id = ?
                ORDER BY CASE WHEN class_id = ? THEN 0 ELSE 1 END, name ASC
                """,
                (class_id, class_id),
            )
        else:
            cur.execute("SELECT * FROM zalo_contacts ORDER BY name ASC")
        return [dict(r) for r in cur.fetchall()]
    finally:
        conn.close()


def create_zalo_contact(data: Dict[str, Any]) -> Dict[str, Any]:
    init_zalo_db()
    name = str(data.get("name") or "").strip()
    if not name:
        raise ValueError("Tên liên hệ không được để trống")
    contact_type = "group" if data.get("contact_type") == "group" else "phone"
    raw_phone = str(data.get("phone") or "").strip()
    phone = normalize_vn_phone(raw_phone) if contact_type == "phone" else raw_phone
    class_id = data.get("class_id")
    notes = str(data.get("notes") or "").strip()

    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO zalo_contacts (name, phone, contact_type, class_id, notes)
            VALUES (?, ?, ?, ?, ?)
            """,
            (name, phone, contact_type, class_id, notes),
        )
        conn.commit()
        cid = cur.lastrowid
        cur.execute("SELECT * FROM zalo_contacts WHERE id = ?", (cid,))
        return dict(cur.fetchone())
    finally:
        conn.close()


def update_zalo_contact(contact_id: int, data: Dict[str, Any]) -> Dict[str, Any]:
    init_zalo_db()
    name = str(data.get("name") or "").strip()
    if not name:
        raise ValueError("Tên liên hệ không được để trống")
    contact_type = "group" if data.get("contact_type") == "group" else "phone"
    raw_phone = str(data.get("phone") or "").strip()
    phone = normalize_vn_phone(raw_phone) if contact_type == "phone" else raw_phone
    class_id = data.get("class_id")
    notes = str(data.get("notes") or "").strip()

    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute(
            """
            UPDATE zalo_contacts
            SET name = ?, phone = ?, contact_type = ?, class_id = ?, notes = ?
            WHERE id = ?
            """,
            (name, phone, contact_type, class_id, notes, contact_id),
        )
        conn.commit()
        cur.execute("SELECT * FROM zalo_contacts WHERE id = ?", (contact_id,))
        row = cur.fetchone()
        if not row:
            raise ValueError("Không tìm thấy liên hệ Zalo")
        return dict(row)
    finally:
        conn.close()


def delete_zalo_contact(contact_id: int) -> bool:
    init_zalo_db()
    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute("DELETE FROM zalo_contacts WHERE id = ?", (contact_id,))
        conn.commit()
        return cur.rowcount > 0
    finally:
        conn.close()


def import_class_parents_to_zalo(class_id: int) -> Dict[str, Any]:
    """Imports parent phone numbers from enrolled students of a class into zalo_contacts."""
    init_zalo_db()
    conn = get_connection()
    added = 0
    try:
        cur = conn.cursor()
        cur.execute(
            """
            SELECT s.full_name, s.father_name, s.father_phone, s.mother_name, s.mother_phone
            FROM class_students cs
            JOIN students s ON cs.student_id = s.id
            WHERE cs.class_id = ?
            """,
            (class_id,),
        )
        students = [dict(r) for r in cur.fetchall()]
        cur.execute("SELECT phone FROM zalo_contacts WHERE phone != ''")
        existing_phones = {normalize_vn_phone(r["phone"]) for r in cur.fetchall()}

        for st in students:
            st_name = str(st.get("full_name") or "").strip()
            candidates = [
                (st.get("mother_name") or f"PH {st_name}", st.get("mother_phone"), f"Mẹ của {st_name}"),
                (st.get("father_name") or f"PH {st_name}", st.get("father_phone"), f"Bố của {st_name}"),
            ]
            for p_name, p_phone, note in candidates:
                norm = normalize_vn_phone(p_phone or "")
                if len(norm) >= 9 and norm not in existing_phones:
                    label = str(p_name).strip()
                    if st_name and st_name.lower() not in label.lower():
                        label = f"{label} ({st_name})"
                    cur.execute(
                        """
                        INSERT INTO zalo_contacts (name, phone, contact_type, class_id, notes)
                        VALUES (?, ?, 'phone', ?, ?)
                        """,
                        (label, norm, class_id, note),
                    )
                    existing_phones.add(norm)
                    added += 1
        conn.commit()
        return {"added": added, "contacts": list_zalo_contacts(class_id)}
    finally:
        conn.close()


def get_zalo_desktop_status() -> Dict[str, Any]:
    from services.zalo_desktop_driver import find_zalo_exe, find_main_zalo_hwnd

    exe = find_zalo_exe()
    running = bool(find_main_zalo_hwnd(require_full_ui=False))
    return {"installed": bool(exe), "running": running, "exe_path": exe or ""}


def send_session_jpg_via_zalo(
    contact_ids: List[int],
    image_base64: str,
    filename_hint: str = "Bao_Cao_Buoi_Hoc",
    caption: str = "",
    auto_send: bool = True,
) -> Dict[str, Any]:
    """
    Saves the session JPG, waits until Zalo PC's full Electron renderer is loaded & responsive,
    opens each selected recipient's chat, copies the JPG to clipboard (CF_DIB), and optionally
    clicks the composer + pastes + sends using hardware-level keystrokes.
    """
    import win32con
    from services.zalo_desktop_driver import (
        ensure_zalo_fully_open,
        find_main_zalo_hwnd,
        force_foreground,
        copy_image_to_clipboard,
        copy_text_to_clipboard,
        press_ctrl_combo,
        press_key,
        click_chat_composer,
    )

    if not image_base64:
        raise ValueError("Thiếu ảnh báo cáo buổi học để gửi")

    raw_b64 = image_base64.split(",", 1)[1] if "," in image_base64 else image_base64
    jpg_bytes = base64.b64decode(raw_b64)

    files_dir = get_setting("files_dir") or os.path.join(os.getcwd(), "workspace_files")
    out_dir = os.path.join(files_dir, "zalo_exports")
    os.makedirs(out_dir, exist_ok=True)
    safe_hint = re.sub(r"[^a-zA-Z0-9_\-\u00C0-\u1EF9]+", "_", filename_hint).strip("_") or "Bao_Cao"
    ts = datetime.now().strftime("%Hh%M_%d-%m-%Y")
    filename = f"{safe_hint}_{ts}.jpg"
    filepath = os.path.join(out_dir, filename)
    with open(filepath, "wb") as f:
        f.write(jpg_bytes)

    # Resolve selected recipients
    init_zalo_db()
    contacts: List[Dict[str, Any]] = []
    if contact_ids:
        conn = get_connection()
        try:
            cur = conn.cursor()
            placeholders = ",".join("?" for _ in contact_ids)
            cur.execute(f"SELECT * FROM zalo_contacts WHERE id IN ({placeholders})", contact_ids)
            contacts = [dict(r) for r in cur.fetchall()]
        finally:
            conn.close()

    zalo_hwnd, launch_mode = ensure_zalo_fully_open()
    zalo_ready = zalo_hwnd is not None
    clipboard_ok = copy_image_to_clipboard(jpg_bytes)

    if not contacts:
        return {
            "success": True,
            "filename": filename,
            "filepath": filepath,
            "zalo_opened": zalo_ready,
            "launch_mode": launch_mode,
            "clipboard_ready": clipboard_ok,
            "results": [],
        }

    results: List[Dict[str, Any]] = []
    for idx, c in enumerate(contacts):
        c_name = c.get("name", "")
        c_type = c.get("contact_type", "phone")
        c_phone = normalize_vn_phone(c.get("phone", "")) if c_type == "phone" else ""
        status = "opened_clipboard_ready"
        detail = "Đã mở Zalo và sao chép ảnh sẵn (Ctrl+V để dán)."

        try:
            if c_type == "phone" and len(c_phone) >= 9:
                try:
                    os.startfile(f"zalo://conversation?phone={c_phone}")
                except Exception:
                    os.startfile(f"https://zalo.me/{c_phone}")
                # Give Zalo sufficient time to load the conversation pane
                time.sleep(3.0 if idx == 0 else 2.2)
                hwnd = find_main_zalo_hwnd(require_full_ui=True) or zalo_hwnd
                if hwnd:
                    force_foreground(hwnd)
                    time.sleep(0.45)
            else:
                hwnd = find_main_zalo_hwnd(require_full_ui=True) or zalo_hwnd
                if hwnd:
                    force_foreground(hwnd)
                    time.sleep(0.4)
                    search_term = str(c.get("phone") or c_name).strip()
                    copy_text_to_clipboard(search_term)
                    press_ctrl_combo("F")
                    time.sleep(0.55)
                    press_ctrl_combo("A")
                    time.sleep(0.15)
                    press_ctrl_combo("V")
                    time.sleep(1.5)
                    press_key(win32con.VK_RETURN)
                    time.sleep(1.3)

            # Put JPG onto clipboard for pasting into chat
            clipboard_ok = copy_image_to_clipboard(jpg_bytes)

            if auto_send and zalo_ready and clipboard_ok:
                hwnd = find_main_zalo_hwnd(require_full_ui=True) or zalo_hwnd
                if hwnd:
                    force_foreground(hwnd)
                    time.sleep(0.25)
                    click_chat_composer(hwnd)
                    time.sleep(0.3)
                press_ctrl_combo("V")
                # Wait for Zalo Electron to finish rendering the pasted image preview
                time.sleep(1.6)
                press_key(win32con.VK_RETURN)
                time.sleep(0.9)
                if caption.strip():
                    copy_text_to_clipboard(caption.strip())
                    time.sleep(0.15)
                    press_ctrl_combo("V")
                    time.sleep(0.35)
                    press_key(win32con.VK_RETURN)
                    time.sleep(0.6)
                status = "auto_sent"
                detail = "Đã tự động dán và gửi ảnh JPG qua Zalo."
        except Exception as exc:
            status = "error"
            detail = str(exc)

        results.append(
            {
                "contact_id": c["id"],
                "name": c_name,
                "phone": c.get("phone", ""),
                "status": status,
                "detail": detail,
            }
        )

    # Keep the JPG on clipboard at the end as a fallback
    copy_image_to_clipboard(jpg_bytes)

    return {
        "success": True,
        "filename": filename,
        "filepath": filepath,
        "zalo_opened": zalo_ready,
        "launch_mode": launch_mode,
        "clipboard_ready": clipboard_ok,
        "results": results,
    }
