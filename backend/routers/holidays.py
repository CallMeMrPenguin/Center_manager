import json
import os
import re
import time
import urllib.request
from typing import Optional, List, Dict, Any
from fastapi import APIRouter

router = APIRouter(tags=["holidays"])

CACHE_TTL_SECONDS = 24 * 60 * 60  # Refresh from Google Calendar / Nager.Date once per 24h
_CACHE_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "temp")
_CACHE_FILE = os.path.join(_CACHE_DIR, "vn_holidays_cache.json")

_LIVE_HOLIDAYS_CACHE: Dict[str, Any] = {
    "events": [],
    "last_fetched": 0.0,
    "nager_years": {},
}

# Verified Vietnam official state holidays (2024 - 2030) for reliable offline baseline
OFFICIAL_VN_HOLIDAYS: List[Dict[str, Any]] = [
    # 2024
    {"date": "2024-01-01", "name": "Tết Dương lịch", "is_public": True},
    {"date": "2024-02-08", "name": "29 Tết Giáp Thìn", "is_public": True},
    {"date": "2024-02-09", "name": "30 Tết (Giao thừa)", "is_public": True},
    {"date": "2024-02-10", "name": "Mùng 1 Tết Giáp Thìn", "is_public": True},
    {"date": "2024-02-11", "name": "Mùng 2 Tết Giáp Thìn", "is_public": True},
    {"date": "2024-02-12", "name": "Mùng 3 Tết Giáp Thìn", "is_public": True},
    {"date": "2024-02-13", "name": "Mùng 4 Tết Giáp Thìn", "is_public": True},
    {"date": "2024-02-14", "name": "Mùng 5 Tết Giáp Thìn", "is_public": True},
    {"date": "2024-04-18", "name": "Giỗ Tổ Hùng Vương (10/3 AL)", "is_public": True},
    {"date": "2024-04-30", "name": "Ngày Giải phóng Miền Nam", "is_public": True},
    {"date": "2024-05-01", "name": "Quốc tế Lao động", "is_public": True},
    {"date": "2024-09-02", "name": "Quốc khánh nước CHXHCN Việt Nam", "is_public": True},
    {"date": "2024-09-03", "name": "Nghỉ Lễ Quốc khánh", "is_public": True},
    # 2025
    {"date": "2025-01-01", "name": "Tết Dương lịch", "is_public": True},
    {"date": "2025-01-25", "name": "26 Tết Ất Tỵ", "is_public": True},
    {"date": "2025-01-26", "name": "27 Tết Ất Tỵ", "is_public": True},
    {"date": "2025-01-27", "name": "28 Tết Ất Tỵ", "is_public": True},
    {"date": "2025-01-28", "name": "29 Tết (Giao thừa)", "is_public": True},
    {"date": "2025-01-29", "name": "Mùng 1 Tết Ất Tỵ", "is_public": True},
    {"date": "2025-01-30", "name": "Mùng 2 Tết Ất Tỵ", "is_public": True},
    {"date": "2025-01-31", "name": "Mùng 3 Tết Ất Tỵ", "is_public": True},
    {"date": "2025-02-01", "name": "Mùng 4 Tết (Nghỉ Tết)", "is_public": True},
    {"date": "2025-02-02", "name": "Mùng 5 Tết (Nghỉ Tết)", "is_public": True},
    {"date": "2025-04-07", "name": "Giỗ Tổ Hùng Vương (10/3 AL)", "is_public": True},
    {"date": "2025-04-30", "name": "Ngày Giải phóng Miền Nam", "is_public": True},
    {"date": "2025-05-01", "name": "Quốc tế Lao động", "is_public": True},
    {"date": "2025-09-01", "name": "Nghỉ Lễ Quốc khánh", "is_public": True},
    {"date": "2025-09-02", "name": "Quốc khánh nước CHXHCN Việt Nam", "is_public": True},
    # 2026
    {"date": "2026-01-01", "name": "Tết Dương lịch", "is_public": True},
    {"date": "2026-02-14", "name": "27 Tết Bính Ngọ", "is_public": True},
    {"date": "2026-02-15", "name": "28 Tết Bính Ngọ", "is_public": True},
    {"date": "2026-02-16", "name": "29 Tết (Giao thừa)", "is_public": True},
    {"date": "2026-02-17", "name": "Mùng 1 Tết Bính Ngọ", "is_public": True},
    {"date": "2026-02-18", "name": "Mùng 2 Tết Bính Ngọ", "is_public": True},
    {"date": "2026-02-19", "name": "Mùng 3 Tết Bính Ngọ", "is_public": True},
    {"date": "2026-02-20", "name": "Mùng 4 Tết (Nghỉ bù)", "is_public": True},
    {"date": "2026-02-21", "name": "Mùng 5 Tết (Nghỉ bù)", "is_public": True},
    {"date": "2026-02-22", "name": "Mùng 6 Tết (Nghỉ Tết)", "is_public": True},
    {"date": "2026-04-26", "name": "Giỗ Tổ Hùng Vương (10/3 AL)", "is_public": True},
    {"date": "2026-04-27", "name": "Nghỉ bù Giỗ Tổ Hùng Vương", "is_public": True},
    {"date": "2026-04-30", "name": "Ngày Giải phóng Miền Nam", "is_public": True},
    {"date": "2026-05-01", "name": "Quốc tế Lao động", "is_public": True},
    {"date": "2026-09-01", "name": "Nghỉ Lễ Quốc khánh", "is_public": True},
    {"date": "2026-09-02", "name": "Quốc khánh nước CHXHCN Việt Nam", "is_public": True},
    # 2027
    {"date": "2027-01-01", "name": "Tết Dương lịch", "is_public": True},
    {"date": "2027-02-05", "name": "29 Tết Đinh Mùi (Giao thừa)", "is_public": True},
    {"date": "2027-02-06", "name": "Mùng 1 Tết Đinh Mùi", "is_public": True},
    {"date": "2027-02-07", "name": "Mùng 2 Tết Đinh Mùi", "is_public": True},
    {"date": "2027-02-08", "name": "Mùng 3 Tết Đinh Mùi", "is_public": True},
    {"date": "2027-02-09", "name": "Mùng 4 Tết Đinh Mùi", "is_public": True},
    {"date": "2027-02-10", "name": "Mùng 5 Tết Đinh Mùi", "is_public": True},
    {"date": "2027-04-16", "name": "Giỗ Tổ Hùng Vương (10/3 AL)", "is_public": True},
    {"date": "2027-04-30", "name": "Ngày Giải phóng Miền Nam", "is_public": True},
    {"date": "2027-05-01", "name": "Quốc tế Lao động", "is_public": True},
    {"date": "2027-09-02", "name": "Quốc khánh nước CHXHCN Việt Nam", "is_public": True},
    {"date": "2027-09-03", "name": "Nghỉ Lễ Quốc khánh", "is_public": True},
    # 2028
    {"date": "2028-01-01", "name": "Tết Dương lịch", "is_public": True},
    {"date": "2028-01-25", "name": "30 Tết Mậu Thân (Giao thừa)", "is_public": True},
    {"date": "2028-01-26", "name": "Mùng 1 Tết Mậu Thân", "is_public": True},
    {"date": "2028-01-27", "name": "Mùng 2 Tết Mậu Thân", "is_public": True},
    {"date": "2028-01-28", "name": "Mùng 3 Tết Mậu Thân", "is_public": True},
    {"date": "2028-01-29", "name": "Mùng 4 Tết Mậu Thân", "is_public": True},
    {"date": "2028-01-30", "name": "Mùng 5 Tết Mậu Thân", "is_public": True},
    {"date": "2028-04-04", "name": "Giỗ Tổ Hùng Vương (10/3 AL)", "is_public": True},
    {"date": "2028-04-30", "name": "Ngày Giải phóng Miền Nam", "is_public": True},
    {"date": "2028-05-01", "name": "Quốc tế Lao động", "is_public": True},
    {"date": "2028-09-02", "name": "Quốc khánh nước CHXHCN Việt Nam", "is_public": True},
    # 2029
    {"date": "2029-01-01", "name": "Tết Dương lịch", "is_public": True},
    {"date": "2029-02-12", "name": "30 Tết Kỷ Dậu (Giao thừa)", "is_public": True},
    {"date": "2029-02-13", "name": "Mùng 1 Tết Kỷ Dậu", "is_public": True},
    {"date": "2029-02-14", "name": "Mùng 2 Tết Kỷ Dậu", "is_public": True},
    {"date": "2029-02-15", "name": "Mùng 3 Tết Kỷ Dậu", "is_public": True},
    {"date": "2029-02-16", "name": "Mùng 4 Tết Kỷ Dậu", "is_public": True},
    {"date": "2029-04-23", "name": "Giỗ Tổ Hùng Vương (10/3 AL)", "is_public": True},
    {"date": "2029-04-30", "name": "Ngày Giải phóng Miền Nam", "is_public": True},
    {"date": "2029-05-01", "name": "Quốc tế Lao động", "is_public": True},
    {"date": "2029-09-02", "name": "Quốc khánh nước CHXHCN Việt Nam", "is_public": True},
    # 2030
    {"date": "2030-01-01", "name": "Tết Dương lịch", "is_public": True},
    {"date": "2030-02-02", "name": "30 Tết Canh Tuất (Giao thừa)", "is_public": True},
    {"date": "2030-02-03", "name": "Mùng 1 Tết Canh Tuất", "is_public": True},
    {"date": "2030-02-04", "name": "Mùng 2 Tết Canh Tuất", "is_public": True},
    {"date": "2030-02-05", "name": "Mùng 3 Tết Canh Tuất", "is_public": True},
    {"date": "2030-02-06", "name": "Mùng 4 Tết Canh Tuất", "is_public": True},
    {"date": "2030-04-12", "name": "Giỗ Tổ Hùng Vương (10/3 AL)", "is_public": True},
    {"date": "2030-04-30", "name": "Ngày Giải phóng Miền Nam", "is_public": True},
    {"date": "2030-05-01", "name": "Quốc tế Lao động", "is_public": True},
    {"date": "2030-09-02", "name": "Quốc khánh nước CHXHCN Việt Nam", "is_public": True},
]


def _classify_is_public(name: str, description: str = "") -> bool:
    low = f"{name} {description}".lower()
    if any(k in low for k in ["ngày làm việc", "working day", "kỷ niệm", "observance"]):
        return False
    public_keywords = [
        "tết dương lịch",
        "tết nguyên đán",
        "mùng 1 tết",
        "mùng 2 tết",
        "mùng 3 tết",
        "mùng 4 tết",
        "mùng 5 tết",
        "giao thừa",
        "giỗ tổ hùng vương",
        "giải phóng miền nam",
        "thống nhất đất nước",
        "quốc tế lao động",
        "quốc khánh",
        "nghỉ bù",
        "nghỉ tết",
    ]
    return any(k in low for k in public_keywords)


def _normalize_item(date_str: str, name: str, is_public: bool, source: str = "official") -> Dict[str, Any]:
    clean_name = name.replace("\\,", ",").replace("\\;", ";").strip()
    return {
        "date": date_str,
        "name": clean_name,
        "shortName": clean_name,
        "is_public": bool(is_public),
        "isPublicHoliday": bool(is_public),
        "source": source,
    }


def _load_disk_cache() -> None:
    if _LIVE_HOLIDAYS_CACHE["last_fetched"] > 0:
        return
    try:
        if os.path.isfile(_CACHE_FILE):
            with open(_CACHE_FILE, "r", encoding="utf-8") as f:
                saved = json.load(f)
            if isinstance(saved, dict):
                _LIVE_HOLIDAYS_CACHE["events"] = saved.get("events", [])
                _LIVE_HOLIDAYS_CACHE["last_fetched"] = float(saved.get("last_fetched", 0))
                _LIVE_HOLIDAYS_CACHE["nager_years"] = saved.get("nager_years", {})
    except Exception:
        pass


def _save_disk_cache() -> None:
    try:
        os.makedirs(_CACHE_DIR, exist_ok=True)
        with open(_CACHE_FILE, "w", encoding="utf-8") as f:
            json.dump(_LIVE_HOLIDAYS_CACHE, f, ensure_ascii=False)
    except Exception:
        pass


def fetch_google_calendar_holidays() -> List[Dict[str, Any]]:
    """Fetches official Vietnamese holidays feed from Google Calendar iCal (with 24h cache)."""
    _load_disk_cache()
    now = time.time()
    if _LIVE_HOLIDAYS_CACHE["events"] and (now - _LIVE_HOLIDAYS_CACHE["last_fetched"]) < CACHE_TTL_SECONDS:
        return _LIVE_HOLIDAYS_CACHE["events"]

    url = "https://calendar.google.com/calendar/ical/vi.vietnamese%23holiday%40group.v.calendar.google.com/public/basic.ics"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "CenterManagerApp/2.0"})
        with urllib.request.urlopen(req, timeout=6) as response:
            raw_content = response.read().decode("utf-8", errors="ignore")

        # Unfold RFC 5545 folded iCal lines (\r\n followed by space or tab)
        content = re.sub(r"\r?\n[ \t]", "", raw_content)

        events: List[Dict[str, Any]] = []
        for ev in content.split("BEGIN:VEVENT")[1:]:
            summary_match = re.search(r"SUMMARY(?:;[^:]*)?:(.*?)(?:\r?\n)", ev)
            desc_match = re.search(r"DESCRIPTION(?:;[^:]*)?:(.*?)(?:\r?\n)", ev)
            dt_match = re.search(r"DTSTART(?:;[^:]*)?:(\d{4})(\d{2})(\d{2})", ev)
            if summary_match and dt_match:
                name = summary_match.group(1).strip()
                desc = desc_match.group(1).strip() if desc_match else ""
                date_str = f"{dt_match.group(1)}-{dt_match.group(2)}-{dt_match.group(3)}"
                events.append(_normalize_item(date_str, name, _classify_is_public(name, desc), "google"))

        if events:
            _LIVE_HOLIDAYS_CACHE["events"] = events
            _LIVE_HOLIDAYS_CACHE["last_fetched"] = now
            _save_disk_cache()
        return _LIVE_HOLIDAYS_CACHE["events"]
    except Exception as e:
        print("Notice: Could not fetch Google Calendar holidays iCal:", e)
        return _LIVE_HOLIDAYS_CACHE["events"]


def fetch_nager_vn_holidays(year: int) -> List[Dict[str, Any]]:
    """Secondary live source (Nager.Date Public Holidays API for VN) cached per year."""
    _load_disk_cache()
    y_key = str(year)
    now = time.time()
    cached_yr = _LIVE_HOLIDAYS_CACHE.get("nager_years", {}).get(y_key)
    if isinstance(cached_yr, dict) and (now - float(cached_yr.get("ts", 0))) < CACHE_TTL_SECONDS:
        return cached_yr.get("events", [])

    url = f"https://date.nager.at/api/v3/PublicHolidays/{year}/VN"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "CenterManagerApp/2.0"})
        with urllib.request.urlopen(req, timeout=5) as response:
            payload = json.loads(response.read().decode("utf-8", errors="ignore"))
        events: List[Dict[str, Any]] = []
        if isinstance(payload, list):
            for row in payload:
                dt = str(row.get("date") or "").strip()
                nm = str(row.get("localName") or row.get("name") or "").strip()
                if dt and nm:
                    events.append(_normalize_item(dt, nm, True, "nager"))
        _LIVE_HOLIDAYS_CACHE.setdefault("nager_years", {})[y_key] = {"ts": now, "events": events}
        _save_disk_cache()
        return events
    except Exception:
        return cached_yr.get("events", []) if isinstance(cached_yr, dict) else []


@router.get("/api/center/holidays")
def api_get_holidays(year: Optional[int] = None, sync_google: bool = True) -> List[Dict[str, Any]]:
    """Returns official Vietnam state holidays auto-synced with Google Calendar & Nager.Date (24h cached)."""
    holidays_map: Dict[str, Dict[str, Any]] = {}

    # 1. Populate verified Vietnam official baseline
    for h in OFFICIAL_VN_HOLIDAYS:
        holidays_map[h["date"]] = _normalize_item(h["date"], h["name"], h["is_public"], "official")

    # 2. Merge live Google Calendar Vietnam iCal feed (cached 24h in memory + disk)
    if sync_google:
        for ev in fetch_google_calendar_holidays():
            existing = holidays_map.get(ev["date"])
            if not existing:
                holidays_map[ev["date"]] = ev
            elif ev["is_public"] and not existing["is_public"]:
                holidays_map[ev["date"]] = ev

        # 3. Also enrich requested year via Nager.Date VN API if Google lacks entries for that year
        if year:
            for ev in fetch_nager_vn_holidays(year):
                if ev["date"] not in holidays_map:
                    holidays_map[ev["date"]] = ev

    result = list(holidays_map.values())
    if year:
        y_prefix = f"{year}-"
        result = [h for h in result if h["date"].startswith(y_prefix)]

    result.sort(key=lambda x: x["date"])
    return result
