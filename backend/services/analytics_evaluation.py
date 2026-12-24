from typing import List, Dict, Any
from database.utils import trunc_1_dec


def compute_diligence_metrics(
    present_count: int,
    total_sessions: int,
    hw_list: List[float],
) -> Dict[str, Any]:
    """
    Part 2 grading (Chuyên cần): combines attendance rate with BTVN completion & average score.
    Kept strictly separate from Part 1 (Năng lực — timed/independent tests).
    """
    att_pct = (present_count / total_sessions * 100.0) if total_sessions > 0 else 100.0
    avg_hw = (sum(hw_list) / len(hw_list)) if hw_list else 0.0
    hw_completion_pct = (
        min(100.0, (len(hw_list) / present_count) * 100.0)
        if present_count > 0
        else 0.0
    )

    if hw_list:
        diligence_score = (att_pct * 0.60) + (avg_hw * 10.0 * 0.40)
    else:
        diligence_score = att_pct

    diligence_score = max(0.0, min(100.0, diligence_score))

    if diligence_score >= 85.0:
        diligence_label = "Tốt"
    elif diligence_score >= 70.0:
        diligence_label = "Khá"
    elif diligence_score >= 55.0:
        diligence_label = "Cần nhắc"
    else:
        diligence_label = "Thấp"

    return {
        "att_pct": trunc_1_dec(att_pct),
        "avg_homework": trunc_1_dec(avg_hw),
        "hw_completion_pct": trunc_1_dec(hw_completion_pct),
        "diligence_score": trunc_1_dec(diligence_score),
        "diligence_label": diligence_label,
    }


def compute_volatility_metrics(
    valid_overall: List[float],
    std_dev: float,
    pred_overall: float,
) -> Dict[str, Any]:
    """
    Computes #6 score stability numbers for evaluation commentary (no dedicated UI section):
    - Recent 4-session range (floor / ceiling)
    - Forecast band (pred_overall ± std_dev)
    - Plain-language stability classification
    """
    recent = valid_overall[-4:] if valid_overall else []
    score_floor = trunc_1_dec(min(recent)) if recent else 0.0
    score_ceil = trunc_1_dec(max(recent)) if recent else 0.0
    score_spread = trunc_1_dec(max(0.0, score_ceil - score_floor)) if recent else 0.0

    pred_low = trunc_1_dec(max(0.0, pred_overall - std_dev)) if pred_overall > 0 else 0.0
    pred_high = trunc_1_dec(min(10.0, pred_overall + std_dev)) if pred_overall > 0 else 0.0

    if len(valid_overall) < 2:
        volatility_eval = "Chưa đủ dữ liệu"
    elif std_dev <= 0.8:
        volatility_eval = "Rất ổn định"
    elif std_dev <= 1.3:
        volatility_eval = "Ổn định"
    elif std_dev <= 2.0:
        volatility_eval = "Dao động nhẹ"
    else:
        volatility_eval = "Dao động cao"

    return {
        "score_floor": score_floor,
        "score_ceil": score_ceil,
        "score_spread": score_spread,
        "pred_low": pred_low,
        "pred_high": pred_high,
        "volatility_eval": volatility_eval,
    }


def build_analytics_recommendations(
    *,
    slope_overall: float,
    std_dev: float,
    mt_list: List[float],
    avg_mt: float,
    hw_list: List[float],
    avg_hw: float,
    att_pct: float,
    diligence: Dict[str, Any],
    volatility: Dict[str, Any],
    pillar_recovery: Dict[str, Any],
    pred_c1: float,
    pred_c2: float,
    pred_mt: float,
    c1_list: List[float],
    c2_list: List[float],
) -> List[str]:
    """Builds concise Vietnamese commentary covering Năng lực, Chuyên cần, and #6 volatility numbers."""
    recs: List[str] = []

    if slope_overall < -0.1:
        recs.append("Xu hướng năng lực đang giảm, cần rà soát lại kiến thức các buổi gần đây.")

    if mt_list and avg_mt < 6.5:
        if pillar_recovery.get("mock_test", {}).get("overcame_low_average"):
            rec_mt = pillar_recovery["mock_test"]
            recs.append(
                f"Luyện Đề đã vượt chuẩn: Đạt {rec_mt['consec_pass']} buổi liên tiếp ≥ 6.5đ "
                f"(TB 3 buổi gần nhất {rec_mt['recent_avg']:.1f}đ) dù trung bình cả kỳ còn thấp ({avg_mt:.1f}đ)."
            )
        else:
            recs.append(
                f"Luyện Đề trung bình đạt {avg_mt:.1f}đ, cần chữa lỗi sai và rèn tốc độ giải đề."
            )

    recovered_subjects = [
        label
        for key, label in (("vocab", "Từ Vựng"), ("grammar", "Ngữ Pháp"))
        if pillar_recovery.get(key, {}).get("overcame_low_average")
    ]
    if recovered_subjects:
        recs.append(
            f"Công nhận cải thiện: {', '.join(recovered_subjects)} đã đạt chuẩn qua ≥ 3 bài liên tiếp gần nhất dù điểm cũ còn thấp."
        )

    # Part 2: Chuyên cần (Attendance + BTVN)
    if att_pct < 85.0 or (hw_list and avg_hw < 7.0):
        hw_part = f", BTVN TB {avg_hw:.1f}đ" if hw_list else ""
        recs.append(
            f"Chuyên cần ({diligence['diligence_label']} — {diligence['diligence_score']:.0f}%): "
            f"đi học {att_pct:.0f}%{hw_part}, cần duy trì đều nhịp học và làm bài về nhà."
        )

    # #6 Volatility & Forecast Range inside commentary (numbers + direct evaluation)
    if volatility["score_floor"] > 0 and volatility["volatility_eval"] != "Chưa đủ dữ liệu":
        floor_v = volatility["score_floor"]
        ceil_v = volatility["score_ceil"]
        p_low = volatility["pred_low"]
        p_high = volatility["pred_high"]
        v_eval = volatility["volatility_eval"]
        range_part = (
            f"biên độ 4 buổi gần nhất {floor_v:.1f}–{ceil_v:.1f}đ"
            if ceil_v > floor_v
            else f"quanh mức {floor_v:.1f}đ"
        )
        pred_part = f", dự báo buổi tới {p_low:.1f}–{p_high:.1f}đ" if p_high > 0 else ""

        if std_dev > 2.0:
            recs.append(
                f"Độ ổn định: {v_eval} (σ = {std_dev:.1f}, {range_part}{pred_part}) — điểm trồi sụt mạnh, dễ hụt khi gặp dạng bài lạ."
            )
        elif std_dev > 1.3:
            recs.append(
                f"Độ ổn định: {v_eval} (σ = {std_dev:.1f}, {range_part}{pred_part}) — phong độ chưa hoàn toàn đều giữa các buổi."
            )
        else:
            recs.append(
                f"Độ ổn định: {v_eval} (σ = {std_dev:.1f}, {range_part}{pred_part}) — phong độ chắc chắn, ít rủi ro bất thường."
            )

    if not recs:
        recs.append("Năng lực và chuyên cần duy trì ổn định, tiếp tục giữ nhịp ôn tập hiện tại.")

    pred_parts = []
    if c1_list:
        pred_parts.append(f"Từ Vựng {pred_c1:.1f}")
    if c2_list:
        pred_parts.append(f"Ngữ Pháp {pred_c2:.1f}")
    if mt_list:
        pred_parts.append(f"Luyện Đề {pred_mt:.1f}")
    if pred_parts:
        recs.append("Dự báo năng lực buổi tới: " + ", ".join(pred_parts) + ".")

    return recs
