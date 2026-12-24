from statistics import median
from typing import Dict, Any, List, Optional
from database.connection import get_connection
from database.utils import trunc_1_dec


def _safe_median(vals: List[float]) -> Optional[float]:
    cleaned = [float(v) for v in vals if v is not None and float(v) > 0]
    if not cleaned:
        return None
    return trunc_1_dec(median(cleaned))


def get_class_session_baseline(class_id: int, target_date: str, lookback_sessions: int = 12) -> Dict[str, Any]:
    """
    Computes historical class session medians (prior to target_date) for Check 1, Check 2,
    Mock Test, and overall in-class mastery. Used to give subtle test-difficulty context in Lớp học.
    """
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT date, check_1, check_2, mock_test, status
            FROM class_attendance_grades
            WHERE class_id = ? AND date < ?
            ORDER BY date DESC
            """,
            (class_id, target_date),
        )
        rows = [dict(r) for r in cursor.fetchall()]
    finally:
        conn.close()

    by_date: Dict[str, Dict[str, List[float]]] = {}
    ordered_dates: List[str] = []

    for r in rows:
        if r.get("status") in ("Vắng mặt", "Nghỉ học"):
            continue
        d = str(r.get("date") or "")
        if not d:
            continue
        if d not in by_date:
            if len(ordered_dates) >= lookback_sessions:
                continue
            ordered_dates.append(d)
            by_date[d] = {"c1": [], "c2": [], "mt": [], "overall": []}

        c1 = float(r["check_1"]) if r.get("check_1") is not None and float(r["check_1"]) > 0 else None
        c2 = float(r["check_2"]) if r.get("check_2") is not None and float(r["check_2"]) > 0 else None
        mt = float(r["mock_test"]) if r.get("mock_test") is not None and float(r["mock_test"]) > 0 else None

        if c1 is not None:
            by_date[d]["c1"].append(c1)
        if c2 is not None:
            by_date[d]["c2"].append(c2)
        if mt is not None:
            by_date[d]["mt"].append(mt)

        # Academic mastery session average (excluding BTVN)
        w_sum = 0.0
        w_tot = 0.0
        if c1 is not None:
            w_sum += c1 * 0.30
            w_tot += 0.30
        if c2 is not None:
            w_sum += c2 * 0.30
            w_tot += 0.30
        if mt is not None:
            w_sum += mt * 0.40
            w_tot += 0.40
        if w_tot > 0:
            by_date[d]["overall"].append(w_sum / w_tot)

    sess_med_c1: List[float] = []
    sess_med_c2: List[float] = []
    sess_med_mt: List[float] = []
    sess_med_ov: List[float] = []

    for d in ordered_dates:
        bucket = by_date[d]
        if len(bucket["c1"]) >= 2:
            m = _safe_median(bucket["c1"])
            if m is not None:
                sess_med_c1.append(m)
        if len(bucket["c2"]) >= 2:
            m = _safe_median(bucket["c2"])
            if m is not None:
                sess_med_c2.append(m)
        if len(bucket["mt"]) >= 2:
            m = _safe_median(bucket["mt"])
            if m is not None:
                sess_med_mt.append(m)
        if len(bucket["overall"]) >= 2:
            m = _safe_median(bucket["overall"])
            if m is not None:
                sess_med_ov.append(m)

    return {
        "prior_sessions": len(sess_med_ov),
        "median_c1": _safe_median(sess_med_c1),
        "median_c2": _safe_median(sess_med_c2),
        "median_mt": _safe_median(sess_med_mt),
        "median_overall": _safe_median(sess_med_ov),
    }
