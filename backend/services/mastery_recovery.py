import math
from typing import Dict, Any, List

PASS_THRESHOLD = 6.5
MASTERED_THRESHOLD = 8.0
RECOVERY_CONSECUTIVE_TESTS = 3


def _trunc_1_dec(val: float) -> float:
    if val is None or math.isnan(val):
        return 0.0
    return math.floor(float(val) * 10.0) / 10.0


def evaluate_recency_recovery(
    scores: List[float],
    pass_threshold: float = PASS_THRESHOLD,
    mastered_threshold: float = MASTERED_THRESHOLD,
    required_streak: int = RECOVERY_CONSECUTIVE_TESTS,
) -> Dict[str, Any]:
    """
    Research-backed mastery recovery detector (Standards-Based Grading & Mastery Learning:
    Marzano Decaying/3-point pattern, Guskey reassessment cycle, Corbett & Anderson BKT 3-in-a-row).

    When early low attempts drag the historical arithmetic average or slow EMA down,
    3 consecutive passing tests (>= 6.5) on separate sessions validly confirm current mastery/passing
    (reducing false-positive guess probability below ~2-5%).
    """
    valid = [float(s) for s in scores if s is not None and not math.isnan(float(s)) and float(s) > 0]
    if not valid:
        return {
            "test_count": 0,
            "overall_avg": 0.0,
            "recent_avg": 0.0,
            "consec_pass": 0,
            "consec_mastered": 0,
            "is_recovered_pass": False,
            "is_recovered_mastered": False,
            "overcame_low_average": False,
        }

    consec_pass = 0
    for s in reversed(valid):
        if s >= pass_threshold:
            consec_pass += 1
        else:
            break

    consec_mastered = 0
    for s in reversed(valid):
        if s >= mastered_threshold:
            consec_mastered += 1
        else:
            break

    window = valid[-required_streak:]
    recent_avg = _trunc_1_dec(sum(window) / len(window))
    overall_avg = _trunc_1_dec(sum(valid) / len(valid))
    last_score = _trunc_1_dec(valid[-1])

    is_recovered_pass = consec_pass >= required_streak
    is_recovered_mastered = (
        is_recovered_pass and recent_avg >= mastered_threshold and last_score >= 7.5
    )
    overcame_low_average = is_recovered_pass and overall_avg < pass_threshold

    return {
        "test_count": len(valid),
        "overall_avg": overall_avg,
        "recent_avg": recent_avg,
        "consec_pass": consec_pass,
        "consec_mastered": consec_mastered,
        "is_recovered_pass": is_recovered_pass,
        "is_recovered_mastered": is_recovered_mastered,
        "overcame_low_average": overcame_low_average,
    }
