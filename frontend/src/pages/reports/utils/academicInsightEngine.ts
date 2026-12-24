import { format1Dec, trunc1Dec } from '../../../utils';
import { getStudentTier } from '../types';
import { buildGroupInsights, SkillPillar } from './academicInsightHelpers';

export interface InsightMetricItem {
  id: string;
  label: string;
  dotColor: string;
  text: string;
  tooltipTitle: string;
  tooltipDesc: string;
  tooltipFormula?: string;
  tooltipImpact?: string;
}

export interface AcademicInsightReport {
  subjectTitle: string;
  overallBadge: string;
  badgeColor: string;
  metrics: InsightMetricItem[];
  conclusion: {
    overviewSummary: string;
    riskAlert: string;
  };
}

const n = (v: any): number => (v === '-' || v === undefined || v === null || isNaN(Number(v)) ? 0 : Number(v));

export function generateAcademicInsights(params: {
  stats: any;
  engine: any;
  hasSelectedStudent: boolean;
  selectedStudentObj?: any;
  selectedClassId: string;
  classes?: any[];
  filteredRankings: any[];
  distributionStats?: any;
  gradeTypesList?: any[];
}): AcademicInsightReport {
  const {
    stats,
    engine,
    hasSelectedStudent,
    selectedStudentObj,
    selectedClassId,
    classes = [],
    filteredRankings = [],
    distributionStats,
    gradeTypesList = [],
  } = params;

  const weightOf = (id: string, fallback: number) => {
    const found = gradeTypesList.find((g: any) => g.id === id);
    return found?.weight != null ? Number(found.weight) : fallback;
  };
  const labelOf = (id: string, fallback: string) => {
    const found = gradeTypesList.find((g: any) => g.id === id);
    return found?.label || fallback;
  };

  const c1 = n(stats?.c1);
  const c2 = n(stats?.c2);
  const hw = n(stats?.hw);
  const mt = n(stats?.mockTest);
  const overall = n(stats?.overall);
  const attPct = stats?.attendancePct ?? 100;
  const sessions = stats?.sessionCount ?? 0;

  const ema = n(engine?.ema_level);
  const emaC1 = n(engine?.ema_c1 ?? engine?.ema_vocab);
  const emaC2 = n(engine?.ema_c2 ?? engine?.ema_grammar);
  const emaHw = n(engine?.ema_hw ?? engine?.ema_homework);
  const emaMt = n(engine?.ema_mt ?? engine?.ema_mock_test);

  const sd = trunc1Dec(n(engine?.std_dev));
  const sdC1 = trunc1Dec(n(engine?.std_dev_c1 ?? engine?.std_dev_check_1));
  const sdC2 = trunc1Dec(n(engine?.std_dev_c2 ?? engine?.std_dev_check_2));
  const sdHw = trunc1Dec(n(engine?.std_dev_hw ?? engine?.std_dev_homework));
  const sdMt = trunc1Dec(n(engine?.std_dev_mt ?? engine?.std_dev_mock_test));

  const predNext = n(engine?.predicted_next);
  const predModel = engine?.prediction_model ?? 'Smart Predict';
  const predC1 = n(engine?.pred_c1 ?? engine?.pred_vocab);
  const predC2 = n(engine?.pred_c2 ?? engine?.pred_grammar);
  const predHw = n(engine?.pred_hw ?? engine?.pred_homework);
  const predMt = n(engine?.pred_mt ?? engine?.pred_mock_test);

  const trend = trunc1Dec(n(engine?.trend_slope));
  const pi = n(engine?.performance_index) || (overall > 0 ? trunc1Dec(overall * 10) : 0);

  const pillars: SkillPillar[] = [
    { id: 'check_1', label: labelOf('check_1', 'Từ Vựng'), score: c1, ema: emaC1, sd: sdC1, pred: predC1, weight: weightOf('check_1', 30), color: '#2563eb' },
    { id: 'check_2', label: labelOf('check_2', 'Ngữ Pháp'), score: c2, ema: emaC2, sd: sdC2, pred: predC2, weight: weightOf('check_2', 30), color: '#7c3aed' },
    { id: 'mock_test', label: labelOf('mock_test', 'Luyện Đề'), score: mt, ema: emaMt, sd: sdMt, pred: predMt, weight: weightOf('mock_test', 40), color: '#d97706' },
  ];
  const weightLabel = pillars.map((p) => `${p.weight}% ${p.label}`).join(' + ');
  const floorScore = trunc1Dec(n(engine?.score_floor));
  const ceilScore = trunc1Dec(n(engine?.score_ceil));
  const predLow = trunc1Dec(n(engine?.pred_low));
  const predHigh = trunc1Dec(n(engine?.pred_high));
  const diligencePct = stats?.diligencePct ?? Math.round(hw > 0 ? attPct * 0.6 + hw * 10 * 0.4 : attPct);
  const diligenceLabel = stats?.diligenceLabel ?? (diligencePct >= 85 ? 'Tốt' : diligencePct >= 70 ? 'Khá' : diligencePct >= 55 ? 'Cần nhắc' : 'Thấp');

  const selectedClass = classes.find((c) => String(c.id) === String(selectedClassId));
  const className = selectedClass?.class_name ?? 'Lớp Học';

  // ───────────────────────────────────────────────────────────────────────────
  // 1. INDIVIDUAL STUDENT VIEW (4-Pillar Modern Evaluation)
  // ───────────────────────────────────────────────────────────────────────────
  if (hasSelectedStudent && selectedStudentObj) {
    const studentName = selectedStudentObj.full_name || 'Học sinh';
    const currentLevel = ema > 0 ? ema : overall;
    const tier = getStudentTier(overall > 0 ? overall : currentLevel);
    const activePillars = pillars.filter((p) => p.score > 0);
    const sortedPillars = [...activePillars].sort((a, b) => b.score - a.score);
    const best = sortedPillars[0];
    const weak = sortedPillars[sortedPillars.length - 1];
    const metrics: InsightMetricItem[] = [];

    // 1. Năng lực hiện tại & Nhịp phong độ gần nhất
    const emaDiff = ema > 0 && overall > 0 ? trunc1Dec(ema - overall) : 0;
    const baselineText = overall === 0
      ? `${studentName} chưa có dữ liệu điểm số trong kỳ đã chọn (${sessions} buổi điểm danh).`
      : emaDiff >= 0.3
      ? `${studentName} đang đạt hạng ${tier.name} (${tier.title}) với bình quân ${format1Dec(overall)}đ và EMA gần nhất tăng vọt lên ${format1Dec(ema)}đ (+${format1Dec(emaDiff)}đ): Phong độ các buổi gần đây cải thiện rõ rệt.`
      : emaDiff <= -0.3
      ? `${studentName} có bình quân kỳ ${format1Dec(overall)}đ (Hạng ${tier.name}) nhưng EMA gần nhất lùi về ${format1Dec(ema)}đ (${format1Dec(emaDiff)}đ): Dấu hiệu giảm nhiệt ở các buổi kiểm tra gần đây, cần kiểm tra lại kiến thức vừa học.`
      : `${studentName} giữ vững hạng ${tier.name} (${tier.title}) với điểm tổng ${format1Dec(overall)}đ và EMA gần nhất ${format1Dec(currentLevel)}đ (PI ${format1Dec(pi)}/100): Phong độ thực chất nhất quán với mặt bằng cả kỳ.`;

    metrics.push({
      id: 'student_level',
      label: 'Năng lực & Phong độ gần nhất',
      dotColor: tier.color,
      text: baselineText,
      tooltipTitle: 'Năng Lực Thực Chất (EMA vs TB Kỳ)',
      tooltipDesc: 'So sánh điểm trung bình cả kỳ (tính theo 4 trụ cột) với EMA 3–4 buổi gần nhất để phát hiện sớm đà bứt phá hoặc hụt hơi.',
      tooltipFormula: `Tổng điểm: ${weightLabel}`,
      tooltipImpact: 'EMA phản ứng nhạy hơn trung bình cộng khi học sinh thay đổi phong độ.',
    });

    // 2. Hồ sơ năng lực (3 đầu điểm kiểm tra: Từ Vựng · Ngữ Pháp · Luyện Đề — không tính BTVN)
    if (activePillars.length > 0) {
      const scoreList = activePillars.map((p) => `${p.label} ${format1Dec(p.score)}`).join(', ');
      const gap = best && weak ? trunc1Dec(best.score - weak.score) : 0;
      let pillarText = `Năng lực kiểm tra: ${scoreList}. `;
      if (best && weak && gap >= 1.0) {
        pillarText += `Điểm mạnh là ${best.label} (${format1Dec(best.score)}đ), trong khi ${weak.label} thấp hơn ${format1Dec(gap)}đ (${format1Dec(weak.score)}đ) — ưu tiên cải thiện mảng này để tăng điểm nhanh nhất.`;
      } else {
        pillarText += 'Các kỹ năng kiểm tra đồng đều, không bị lệch mảng.';
      }

      metrics.push({
        id: 'student_pillars',
        label: 'Hồ sơ năng lực',
        dotColor: '#2563eb',
        text: pillarText,
        tooltipTitle: 'Năng lực thuần kiểm tra',
        tooltipDesc: 'Tính riêng từ Từ Vựng, Ngữ Pháp và Luyện Đề; BTVN được tách sang phần Chuyên cần.',
        tooltipFormula: weightLabel,
        tooltipImpact: 'Phản ánh đúng năng lực làm bài độc lập của học sinh.',
      });
    }

    // 3. Khả năng thực chiến Luyện Đề & Tính thực chất BTVN
    const theoryScores = [c1, c2].filter((v) => v > 0);
    const theoryAvg = theoryScores.length > 0 ? trunc1Dec(theoryScores.reduce((a, b) => a + b, 0) / theoryScores.length) : 0;
    const inClassScores = [c1, c2, mt].filter((v) => v > 0);
    const inClassAvg = inClassScores.length > 0 ? trunc1Dec(inClassScores.reduce((a, b) => a + b, 0) / inClassScores.length) : 0;

    const readinessParts: string[] = [];
    if (mt > 0 && theoryAvg > 0) {
      const mtGap = trunc1Dec(mt - theoryAvg);
      if (mtGap <= -0.9) {
        readinessParts.push(`Luyện Đề (${format1Dec(mt)}đ, trọng số ${weightOf('mock_test', 35)}%) đang thấp hơn nền tảng Từ vựng – Ngữ pháp (${format1Dec(theoryAvg)}đ) là ${format1Dec(Math.abs(mtGap))}đ: Cần rèn kỹ năng đọc đề, xử lý bẫy và quản lý thời gian thi.`);
      } else if (mtGap >= 0.8) {
        readinessParts.push(`Luyện Đề đạt ${format1Dec(mt)}đ (vượt nền tảng lý thuyết +${format1Dec(mtGap)}đ): Học sinh có bản lĩnh phòng thi và tư duy suy luận tổng hợp rất tốt.`);
      } else {
        readinessParts.push(`Luyện Đề (${format1Dec(mt)}đ) bám sát năng lực lý thuyết (${format1Dec(theoryAvg)}đ), chuyển hóa kiến thức bài học sang đề thi hiệu quả.`);
      }
    } else if (mt > 0) {
      readinessParts.push(`Luyện Đề đạt ${format1Dec(mt)}đ (chiếm ${weightOf('mock_test', 35)}% trọng số tổng).`);
    }

    if (hw > 0 && inClassAvg > 0) {
      const hwDiff = trunc1Dec(hw - inClassAvg);
      if (hwDiff >= 1.5) {
        readinessParts.push(`Cần lưu ý BTVN (${format1Dec(hw)}đ) cao hơn kiểm tra trên lớp (${format1Dec(inClassAvg)}đ) tới +${format1Dec(hwDiff)}đ — có khả năng tham khảo tài liệu khi làm ở nhà nhưng chưa tự nhớ sâu khi thi thật.`);
      } else if (hwDiff <= -1.5) {
        readinessParts.push(`Kiểm tra trên lớp (${format1Dec(inClassAvg)}đ) vượt xa BTVN (${format1Dec(hw)}đ): Tố chất tiếp thu nhanh nhưng còn chủ quan khâu làm bài về nhà.`);
      }
    }

    if (readinessParts.length > 0) {
      metrics.push({
        id: 'student_readiness',
        label: 'Thực chiến đề thi & BTVN',
        dotColor: mt > 0 && mt < 6.0 ? '#e11d48' : '#d97706',
        text: readinessParts.join(' '),
        tooltipTitle: 'Thực Chiến Luyện Đề & Độ Thực Chất BTVN',
        tooltipDesc: 'Đối chiếu điểm Luyện Đề với Từ Vựng/Ngữ Pháp và so sánh BTVN với kiểm tra trực tiếp trên lớp.',
        tooltipFormula: 'Lệch thực chiến = Luyện Đề − TB(TV, NP) ; Lệch BTVN = BTVN − TB trên lớp',
        tooltipImpact: 'Nhận diện sớm áp lực phòng thi hoặc sự phụ thuộc tài liệu ở nhà.',
      });
    }

    // 4. Đà tiến bộ & Độ ổn định (#6 numbers + evaluation directly inside comment)
    const volatilePillar = [...activePillars].filter((p) => p.sd > 0).sort((a, b) => b.sd - a.sd)[0];
    const rangeDetail = floorScore > 0 && ceilScore > floorScore
      ? `biên độ 4 buổi gần nhất ${format1Dec(floorScore)}–${format1Dec(ceilScore)}đ`
      : floorScore > 0
      ? `mức sàn gần nhất ${format1Dec(floorScore)}đ`
      : '';
    const forecastBand = predHigh > 0 && predLow > 0
      ? `, vùng dự báo buổi tới ${format1Dec(predLow)}–${format1Dec(predHigh)}đ`
      : '';
    const stabilityBracket = [
      `σ = ${format1Dec(sd)}`,
      rangeDetail,
    ].filter(Boolean).join(', ');

    let momentumText = '';
    if (trend >= 0.15 && sd <= 1.2) {
      momentumText = `Tiến bộ vững (+${format1Dec(trend)}đ/buổi) và ổn định (${stabilityBracket}${forecastBand}): kết quả chắc chắn, ít rủi ro hụt điểm bất thường.`;
    } else if (trend >= 0.15 && sd > 1.2) {
      momentumText = `Xu hướng tăng (+${format1Dec(trend)}đ/buổi) nhưng dao động cao (${stabilityBracket}${forecastBand}${volatilePillar ? `, biến động nhất ở ${volatilePillar.label} σ = ${format1Dec(volatilePillar.sd)}` : ''}): cần ôn đều tay thay vì học dồn.`;
    } else if (trend <= -0.15) {
      momentumText = `Xu hướng giảm (${format1Dec(trend)}đ/buổi, ${stabilityBracket}${forecastBand}${volatilePillar ? `, trồi sụt ở ${volatilePillar.label}` : ''}): cần rà soát lại phần kiến thức mới bị hổng trong 2–3 buổi gần đây.`;
    } else if (sd > 1.5) {
      momentumText = `Điểm trung bình đi ngang (${format1Dec(trend)}đ/buổi) nhưng phong độ dao động cao (${stabilityBracket}${forecastBand}${volatilePillar ? `, mạnh nhất ở ${volatilePillar.label}` : ''}): kết quả phụ thuộc nhiều vào dạng bài hoặc tâm lý làm bài, dễ tụt về mức sàn ${format1Dec(floorScore)}đ khi gặp đề lạ.`;
    } else {
      momentumText = `Phong độ ổn định (${trend >= 0 ? `+${format1Dec(trend)}` : format1Dec(trend)}đ/buổi, ${stabilityBracket}${forecastBand}).`;
    }

    metrics.push({
      id: 'student_momentum',
      label: 'Độ ổn định & Xu hướng',
      dotColor: trend <= -0.15 ? '#e11d48' : sd > 1.5 ? '#f59e0b' : '#7c3aed',
      text: momentumText,
      tooltipTitle: 'Độ ổn định & Biên độ dự báo',
      tooltipDesc: 'Đánh giá mức trồi sụt điểm số, biên độ 4 buổi gần nhất và khoảng dự báo buổi tới.',
      tooltipFormula: 'σ (độ lệch chuẩn dư) + Biên độ 4 buổi + Dự báo ± σ',
      tooltipImpact: 'Phân biệt học sinh điểm đều chắc với học sinh điểm trồi sụt rủi ro.',
    });

    // 5. Phần 2: Chuyên cần (Đi học + BTVN) & Dự báo
    const predParts = pillars
      .filter((p) => p.pred > 0)
      .map((p) => `${p.label} ${format1Dec(p.pred)}`);
    const hwPart = hw > 0 ? `, BTVN ${format1Dec(hw)}đ` : ', chưa có điểm BTVN';
    const attStatus = `Chuyên cần mức ${diligenceLabel} (${diligencePct}% — đi học ${attPct}% qua ${sessions} buổi${hwPart})`;

    metrics.push({
      id: 'student_attendance_forecast',
      label: 'Chuyên cần & Dự báo',
      dotColor: diligencePct < 70 || attPct < 85 ? '#e11d48' : '#059669',
      text: `${attStatus}.${predNext > 0 ? ` Dự báo buổi tới khoảng ${format1Dec(predNext)}đ${predParts.length > 0 ? ` (${predParts.join(', ')})` : ''}.` : ''}`,
      tooltipTitle: 'Chuyên cần (Đi học + BTVN) & Dự báo',
      tooltipDesc: 'Đánh giá riêng thói quen đi học và làm BTVN, tách biệt khỏi điểm năng lực.',
      tooltipFormula: 'Chuyên cần = 60% Đi học + 40% BTVN',
      tooltipImpact: 'Nhận rõ học sinh thiếu kiến thức hay thiếu thói quen học tập.',
    });

    // Check 3-consecutive-test recovery override on individual pillars
    const pillarRecovery = engine?.pillar_recovery || {};
    const recoveredPillars = [
      { key: 'vocab', label: labelOf('check_1', 'Từ Vựng') },
      { key: 'grammar', label: labelOf('check_2', 'Ngữ Pháp') },
      { key: 'mock_test', label: labelOf('mock_test', 'Luyện Đề') },
    ].filter((p) => pillarRecovery[p.key]?.overcame_low_average);

    if (recoveredPillars.length > 0) {
      const recDetails = recoveredPillars
        .map((p) => `${p.label} (${pillarRecovery[p.key].consec_pass} buổi gần nhất ≥ 6.5đ, TB ${format1Dec(pillarRecovery[p.key].recent_avg)}đ)`)
        .join(', ');
      metrics.push({
        id: 'student_recovery',
        label: 'Công nhận vượt chuẩn gần đây',
        dotColor: '#0d9488',
        text: `Đã vượt qua giai đoạn điểm thấp ban đầu ở ${recDetails}: Theo chuẩn đánh giá năng lực hiện tại (≥ 3 bài kiểm tra liên tiếp đạt chuẩn), học sinh được công nhận đã vượt qua mảng kiến thức này dù trung bình cả kỳ bị điểm cũ kéo xuống.`,
        tooltipTitle: 'Quy Tắc Công Nhận Tiến Bộ (3 Bài Liên Tiếp)',
        tooltipDesc: 'Theo chuẩn đánh giá năng lực (Mastery Learning), 3 bài kiểm tra liên tiếp đạt ≥ 6.5đ ở các buổi riêng biệt đủ độ tin cậy để xác nhận học sinh đã vượt qua lỗ hổng trước đó.',
        tooltipFormula: '3 bài gần nhất liên tiếp ≥ 6.5đ → Đạt chuẩn',
        tooltipImpact: 'Không để điểm yếu giai đoạn đầu khóa chặt xếp loại khi học sinh đã thực sự tiến bộ.',
      });
    }

    // Executive Summary + Priority Action
    const overviewSummary = overall > 0
      ? `${studentName} hiện xếp hạng ${tier.name} (${tier.title}) với điểm tổng ${format1Dec(overall)}/10, chỉ số phong độ PI ${format1Dec(pi)}/100${weak && best && weak.id !== best.id ? `, nổi trội ở ${best.label} (${format1Dec(best.score)}đ) và cần củng cố thêm ${weak.label} (${format1Dec(weak.score)}đ)` : ''}.`
      : `${studentName} chưa có đủ điểm kiểm tra để tổng kết xếp loại trong giai đoạn này.`;

    const overallRecovered = Boolean(pillarRecovery.overall?.overcame_low_average);
    let riskAlert = '';
    if (overall > 0 && overall < 5.0 && !overallRecovered) {
      riskAlert = `Hành động ưu tiên: Học sinh thuộc nhóm cần phụ đạo sát (TB ${format1Dec(overall)}đ). Đề xuất củng cố lại kiến thức cốt lõi phần ${weak?.label || 'nền tảng'}, kiểm tra bài cũ từng buổi và trao đổi trực tiếp với phụ huynh.`;
    } else if (overallRecovered) {
      riskAlert = `Ghi nhận tiến bộ: Tuy trung bình cả kỳ còn thấp (${format1Dec(overall)}đ) do các bài đầu khóa, học sinh đã đạt chuẩn trong ${pillarRecovery.overall.consec_pass} buổi liên tiếp gần nhất (TB ${format1Dec(pillarRecovery.overall.recent_avg)}đ) — tiếp tục giữ vững phong độ hiện tại.`;
    } else if (mt > 0 && mt < 6.0 && mt < overall - 0.5 && !pillarRecovery.mock_test?.overcame_low_average) {
      riskAlert = `Hành động ưu tiên: Tập trung nâng điểm Luyện Đề (hiện ${format1Dec(mt)}đ, trọng số ${weightOf('mock_test', 35)}%) bằng cách chữa kỹ các câu sai mẫu và bấm giờ luyện đề ngắn để tăng tốc điểm tổng.`;
    } else if (trend <= -0.25) {
      riskAlert = `Hành động ưu tiên: Chặn đà giảm điểm (${format1Dec(trend)}đ/buổi) ngay từ buổi tới bằng bài ôn nhanh nội dung ${weak?.label || 'chuyên đề gần nhất'} và kiểm tra lại việc tự học ở nhà.`;
    } else if (attPct < 85) {
      riskAlert = `Hành động ưu tiên: Khắc phục tình trạng nghỉ học (chuyên cần ${attPct}%) và bù lại kiến thức các buổi đã vắng trước kỳ luyện đề tiếp theo.`;
    } else if (overall >= 8.5) {
      const nextTarget = overall >= 9.6 ? 'duy trì vị thế Quán Quân' : 'bứt phá lên mốc Xuất Sắc/Quán Quân';
      riskAlert = `Định hướng phát triển: Phong độ rất tích cực — giao thêm dạng câu hỏi vận dụng cao ở mảng ${weak?.label || 'Luyện Đề'} để ${nextTarget}.`;
    } else {
      riskAlert = `Định hướng cải thiện: Củng cố đều ${weak?.label || 'kỹ năng yếu nhất'} (mục tiêu +0.5 đến +1.0đ trong 3 buổi tới) và duy trì hoàn thành 100% BTVN trước khi lên lớp.`;
    }

    return {
      subjectTitle: `ĐÁNH GIÁ CÁ NHÂN — ${studentName.toUpperCase()}`,
      overallBadge: overall > 0 ? `${tier.name} · ${tier.title}` : 'Chưa Xếp Loại',
      badgeColor: tier.color,
      metrics,
      conclusion: { overviewSummary, riskAlert },
    };
  }

  // ───────────────────────────────────────────────────────────────────────────
  // 2 & 3. CLASS VIEW & CENTER-WIDE VIEW
  // ───────────────────────────────────────────────────────────────────────────
  return buildGroupInsights({
    className,
    isClassView: Boolean(selectedClassId && selectedClassId !== 'all'),
    pillars,
    overall,
    ema,
    trend,
    sd,
    pi,
    attPct,
    sessions,
    predNext,
    predModel,
    filteredRankings,
    classes,
    distributionStats,
    weightLabel,
  });
}
