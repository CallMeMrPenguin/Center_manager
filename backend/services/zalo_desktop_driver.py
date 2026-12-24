import ctypes
import io
import os
import subprocess
import time
from typing import List, Optional, Tuple


def find_zalo_exe() -> Optional[str]:
    local_app = os.environ.get("LOCALAPPDATA", "")
    candidates = [
        os.path.join(local_app, "Programs", "Zalo", "Zalo.exe"),
        os.path.join(os.environ.get("PROGRAMFILES", ""), "Zalo", "Zalo.exe"),
        os.path.join(os.environ.get("PROGRAMFILES(X86)", ""), "Zalo", "Zalo.exe"),
    ]
    for path in candidates:
        if path and os.path.exists(path):
            return path
    return None


def _is_zalo_process_running() -> bool:
    try:
        out = subprocess.check_output(
            ["tasklist", "/FI", "IMAGENAME eq Zalo.exe", "/NH"],
            stderr=subprocess.DEVNULL,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            text=True,
            timeout=3,
        )
        return "zalo.exe" in out.lower()
    except Exception:
        return False


def _has_chrome_renderer_child(hwnd: int) -> bool:
    try:
        import win32gui

        found: List[int] = []

        def _child_cb(child_hwnd, acc):
            cls = win32gui.GetClassName(child_hwnd) or ""
            if "chrome_renderwidgethosthwnd" in cls.lower():
                acc.append(child_hwnd)

        win32gui.EnumChildWindows(hwnd, _child_cb, found)
        return len(found) > 0
    except Exception:
        return False


def _is_hwnd_responsive(hwnd: int, timeout_ms: int = 1200) -> bool:
    try:
        import win32con
        import win32gui

        win32gui.SendMessageTimeout(
            hwnd, win32con.WM_NULL, 0, 0, win32con.SMTO_ABORTIFHUNG, timeout_ms
        )
        return True
    except Exception:
        return False


def find_main_zalo_hwnd(require_full_ui: bool = True) -> Optional[int]:
    """
    Finds the real, loaded Zalo Electron main window (ignores tiny splash screens,
    tray tooltips, and hung startup frames).
    """
    try:
        import win32gui

        candidates: List[Tuple[int, int]] = []

        def _enum_cb(hwnd, acc):
            if not win32gui.IsWindowVisible(hwnd):
                return
            title = (win32gui.GetWindowText(hwnd) or "").strip()
            cls = (win32gui.GetClassName(hwnd) or "").lower()
            if not title.lower().startswith("zalo"):
                return
            if require_full_ui and "chrome_widgetwin" not in cls:
                return
            try:
                left, top, right, bottom = win32gui.GetWindowRect(hwnd)
                w, h = right - left, bottom - top
            except Exception:
                return
            # Splash/updater popups are small; real Zalo desktop app is >= 550x400
            if require_full_ui and (w < 550 or h < 400):
                return
            acc.append((w * h, hwnd))

        win32gui.EnumWindows(_enum_cb, candidates)
        if not candidates:
            return None

        candidates.sort(reverse=True)
        for _area, hwnd in candidates:
            if not require_full_ui:
                return hwnd
            if _has_chrome_renderer_child(hwnd) and _is_hwnd_responsive(hwnd):
                return hwnd
    except Exception:
        pass
    return None


def force_foreground(hwnd: int) -> bool:
    """Reliably restores and brings Zalo to the foreground even from a background server thread."""
    try:
        import win32api
        import win32con
        import win32gui
        import win32process

        if win32gui.IsIconic(hwnd):
            win32gui.ShowWindow(hwnd, win32con.SW_RESTORE)
        else:
            win32gui.ShowWindow(hwnd, win32con.SW_SHOW)

        fg_hwnd = win32gui.GetForegroundWindow()
        cur_tid = win32api.GetCurrentThreadId()
        fg_tid = win32process.GetWindowThreadProcessId(fg_hwnd)[0] if fg_hwnd else 0
        target_tid = win32process.GetWindowThreadProcessId(hwnd)[0]

        attached_fg = False
        attached_target = False
        try:
            if fg_tid and fg_tid != cur_tid:
                win32process.AttachThreadInput(cur_tid, fg_tid, True)
                attached_fg = True
            if target_tid and target_tid != cur_tid:
                win32process.AttachThreadInput(cur_tid, target_tid, True)
                attached_target = True

            # Send a brief Alt keystroke to satisfy Windows foreground lock heuristics
            win32api.keybd_event(win32con.VK_MENU, 0, 0, 0)
            win32api.keybd_event(win32con.VK_MENU, 0, win32con.KEYEVENTF_KEYUP, 0)
            win32gui.BringWindowToTop(hwnd)
            win32gui.SetForegroundWindow(hwnd)
        finally:
            if attached_target:
                try:
                    win32process.AttachThreadInput(cur_tid, target_tid, False)
                except Exception:
                    pass
            if attached_fg:
                try:
                    win32process.AttachThreadInput(cur_tid, fg_tid, False)
                except Exception:
                    pass
        return True
    except Exception:
        return False


def ensure_zalo_fully_open() -> Tuple[Optional[int], str]:
    """
    Waits until Zalo PC is genuinely loaded (full Electron window + Chrome renderer child +
    consecutive responsive pings) before returning (hwnd, launch_mode).
    """
    existing_hwnd = find_main_zalo_hwnd(require_full_ui=True)
    if existing_hwnd:
        force_foreground(existing_hwnd)
        time.sleep(0.6)
        return existing_hwnd, "already_open"

    was_running = _is_zalo_process_running()
    exe = find_zalo_exe()
    if not exe:
        return None, "not_installed"

    try:
        subprocess.Popen([exe], close_fds=True)
    except Exception:
        return None, "launch_failed"

    # Cold start takes much longer for Electron to boot & hydrate chats than waking from tray
    max_wait = 16.0 if was_running else 28.0
    deadline = time.time() + max_wait
    stable_hits = 0
    ready_hwnd: Optional[int] = None

    while time.time() < deadline:
        hwnd = find_main_zalo_hwnd(require_full_ui=True)
        if hwnd:
            stable_hits += 1
            ready_hwnd = hwnd
            if stable_hits >= 2:
                break
            time.sleep(1.2)
        else:
            stable_hits = 0
            time.sleep(0.5)

    if not ready_hwnd:
        ready_hwnd = find_main_zalo_hwnd(require_full_ui=False)

    if ready_hwnd:
        force_foreground(ready_hwnd)
        # Extra hydration buffer so Zalo finishes rendering the chat sidebar & input composer
        time.sleep(2.2 if was_running else 4.5)
        _is_hwnd_responsive(ready_hwnd, timeout_ms=2000)
        return ready_hwnd, ("woke_from_tray" if was_running else "cold_started")

    return None, "timeout"


def copy_image_to_clipboard(jpg_bytes: bytes) -> bool:
    try:
        from PIL import Image
        import win32clipboard

        img = Image.open(io.BytesIO(jpg_bytes)).convert("RGB")
        bmp_buf = io.BytesIO()
        img.save(bmp_buf, format="BMP")
        dib_data = bmp_buf.getvalue()[14:]  # Strip 14-byte BITMAPFILEHEADER for CF_DIB

        for _ in range(5):
            try:
                win32clipboard.OpenClipboard()
                try:
                    win32clipboard.EmptyClipboard()
                    win32clipboard.SetClipboardData(win32clipboard.CF_DIB, dib_data)
                finally:
                    win32clipboard.CloseClipboard()
                return True
            except Exception:
                time.sleep(0.15)
        return False
    except Exception as e:
        print("[Zalo clipboard image error]:", e)
        return False


def copy_text_to_clipboard(text: str) -> bool:
    try:
        import win32clipboard
        import win32con

        for _ in range(5):
            try:
                win32clipboard.OpenClipboard()
                try:
                    win32clipboard.EmptyClipboard()
                    win32clipboard.SetClipboardData(win32con.CF_UNICODETEXT, text)
                finally:
                    win32clipboard.CloseClipboard()
                return True
            except Exception:
                time.sleep(0.15)
        return False
    except Exception:
        return False


def press_key(vk_code: int):
    import win32api
    import win32con

    win32api.keybd_event(vk_code, 0, 0, 0)
    time.sleep(0.05)
    win32api.keybd_event(vk_code, 0, win32con.KEYEVENTF_KEYUP, 0)


def press_ctrl_combo(char_upper: str):
    """Hardware-level Ctrl+<KEY> unaffected by Vietnamese IME (Unikey/EVKey)."""
    import win32api
    import win32con

    vk = ord(char_upper.upper())
    win32api.keybd_event(win32con.VK_CONTROL, 0, 0, 0)
    time.sleep(0.04)
    win32api.keybd_event(vk, 0, 0, 0)
    time.sleep(0.05)
    win32api.keybd_event(vk, 0, win32con.KEYEVENTF_KEYUP, 0)
    time.sleep(0.04)
    win32api.keybd_event(win32con.VK_CONTROL, 0, win32con.KEYEVENTF_KEYUP, 0)


def click_chat_composer(hwnd: int):
    """Clicks inside Zalo's bottom-right chat input box to guarantee paste focus."""
    try:
        import win32api
        import win32con
        import win32gui

        left, top, right, bottom = win32gui.GetWindowRect(hwnd)
        w = right - left
        h = bottom - top
        if w < 500 or h < 350:
            return
        x = max(left + int(w * 0.58), right - 240)
        y = bottom - 46
        ctypes.windll.user32.SetCursorPos(x, y)
        time.sleep(0.05)
        win32api.mouse_event(win32con.MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
        time.sleep(0.04)
        win32api.mouse_event(win32con.MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)
        time.sleep(0.15)
    except Exception:
        pass
