import { format1Dec, trunc1Dec } from '../../../utils';
import { ExcelCommentaryItem } from '../../../utils/excelTheme';
import { computeStudentOverallScore } from '../utils';
import { generateAcademicInsights } from './academicInsightEngine';
import { StudentRemedialSummaryRow } from './computeWeaknessRemedial';

const avgPos = (vals: number[]): number => {
  const valid = vals.filter((v) => v > 0);
  if (valid.length === 0) return 0;
  return trunc1Dec(valid.reduce((a, b) => a + b, 0) / valid.length);
};

const dotToTone = (color?: string): ExcelCommentaryItem['tone'] => {
  const c = (color || '').toLowerCase();
  if (c.includes('10b981') || c.includes('059669')) return 'emerald';
  if (c.includes('f59e0b') || c.includes('d97706')) return 'amber';
  if (c.includes('e11d48') || c.includes('ef4444')) return 'rose';
  if (c.includes('7c3aed') || c.includes('a855f7')) return 'purple';
  if (c.includes('2563eb') || c.includes('3b82f6')) return 'blue';
  return 'neutral';
};

/**
 * 1. Rankings / Tổng Quan class or center-level commentary (reuses modern 4-pillar insight engine).
 */
export function buildRankingsCommentary(
  items: any[],
  scopeLabel: string,
  isClassView: boolean,
  classesCount = 1
): ExcelCommentaryItem[] {
  if (!items || items.length === 0) return [];

  const c1 = avgPos(items.map((r) => Number(r.avg_vocab ?? r.avg_check_1 ?? 0)));
  const c2 = avgPos(items.map((r) => Number(r.avg_grammar ?? r.avg_check_2 ?? 0)));
  const hw = avgPos(items.map((r) => Number(r.avg_homework ?? r.avg_homework_1 ?? 0)));
  const mt = avgPos(items.map((r) => Number(r.avg_mock_test ?? r.mock_test ?? 0)));
  const scored = items.map((r) => computeStudentOverallScore(r)).filter((v) => v > 0);
  const overall = avgPos(scored);
  const ema = avgPos(items.map((r) => Number(r.ema_level || 0))) || overall;

  const totalPresent = items.reduce((s, r) => s + Number(r.present_count || 0), 0);
  const totalSessions = items.reduce((s, r) => s + Number(r.total_sessions || 0), 0);
  const attendancePct = totalSessions > 0 ? Math.round((totalPresent / totalSessions) * 100) : 100;

  const slopes = items.map((r) => Number(r.trend_slope || 0)).filter((v) => !isNaN(v));
  const avgSlope = slopes.length > 0 ? trunc1Dec(slopes.reduce((a, b) => a + b, 0) / slopes.length) : 0;

  let sd = 0;
  if (scored.length > 1) {
    const mean = scored.reduce((a, b) => a + b, 0) / scored.length;
    sd = trunc1Dec(Math.sqrt(scored.reduce((s, v) => s + (v - mean) ** 2, 0) / scored.length));
  }

  const report = generateAcademicInsights({
    stats: { c1, c2, hw, mockTest: mt, overall, attendancePct, sessionCount: totalSessions },
    engine: { ema_level: ema, trend_slope: avgSlope, std_dev: sd, performance_index: trunc1Dec(overall * 10) },
    hasSelectedStudent: false,
    selectedClassId: isClassView ? 'selected' : '',
    classes: isClassView ? [{ id: 'selected', class_name: scopeLabel }] : Array.from({ length: classesCount }, (_, i) => ({ id: i, class_name: `Lớp ${i + 1}` })),
    filteredRankings: items,
  });

  const out: ExcelCommentaryItem[] = report.metrics.map((m) => ({
    label: m.label,
    text: m.text,
    tone: dotToTone(m.dotColor),
  }));

  if (report.conclusion?.overviewSummary) {
    out.push({ label: 'Kết luận chung', text: report.conclusion.overviewSummary, tone: 'blue' });
  }
  if (report.conclusion?.riskAlert) {
    out.push({ label: 'Trọng tâm hành động', text: report.conclusion.riskAlert, tone: 'amber' });
  }
  return out;
}

/**
 * 2. Smart Grouping (Phân Nhóm Học Lực) commentary.
 */
export function buildGroupingCommentary(
  groups: Array<{ id: string; title: string; students: any[]; avgEma?: number; avg?: number }>,
  scopeLabel: string
): ExcelCommentaryItem[] {
  const total = groups.reduce((s, g) => s + g.students.length, 0);
  if (total === 0) return [];

  const countOf = (id: string) => groups.find((g) => g.id === id)?.students.length || 0;
  const gioi = countOf('tier-gioi');
  const kha = countOf('tier-kha');
  const tb = countOf('tier-tb');
  const yeu = countOf('tier-yeu');
  const kem = countOf('tier-kem');
  const highPct = Math.round(((gioi + kha) / total) * 100);
  const lowCount = yeu + kem;
  const lowPct = Math.round((lowCount / total) * 100);

  const populated = groups.filter((g) => g.students.length > 0);
  const largest = [...populated].sort((a, b) => b.students.length - a.students.length)[0];
  const topAvg = populated[0]?.avgEma ?? populated[0]?.avg ?? 0;
  const botAvg = populated[populated.length - 1]?.avgEma ?? populated[populated.length - 1]?.avg ?? 0;
  const spread = populated.length >= 2 ? trunc1Dec(Math.abs(topAvg - botAvg)) : 0;

  const items: ExcelCommentaryItem[] = [
    {
      label: 'Cơ cấu phân tầng',
      text: `${scopeLabel} có ${total} học sinh: ${gioi} Giỏi, ${kha} Khá (${highPct}% đạt Khá trở lên), ${tb} Trung Bình và ${lowCount} em thuộc nhóm Yếu/Kém (${lowPct}%). Nhóm chiếm tỷ trọng lớn nhất là ${largest.title} (${largest.students.length} HS).`,
      tone: highPct >= 65 ? 'emerald' : lowPct >= 25 ? 'rose' : 'blue',
    },
    {
      label: 'Mức độ phân hóa',
      text:
        populated.length <= 1
          ? 'Trình độ trong lớp rất đồng đều (tập trung trong 1 phân tầng duy nhất), thuận lợi triển khai bài giảng đồng loạt.'
          : spread >= 3.0
          ? `Biên độ chênh lệch giữa nhóm cao nhất và thấp nhất lớn (${format1Dec(spread)}đ): Cần chia bài tập 2–3 mức độ và bố trí kèm cặp chéo.`
          : `Biên độ phân hóa ở mức kiểm soát (${format1Dec(spread)}đ): Có thể giảng dạy chung kết hợp bài nâng cao cuối giờ cho nhóm Giỏi.`,
      tone: spread >= 3.0 ? 'amber' : 'emerald',
    },
    {
      label: 'Định hướng giảng dạy',
      text:
        lowCount > 0
          ? `Ưu tiên tổ chức phụ đạo sớm cho ${lowCount} học sinh nhóm Yếu/Kém để thu hẹp khoảng cách nền tảng, đồng thời giao đề mở rộng cho ${gioi} học sinh Giỏi.`
          : `Duy trì nhịp luyện đề tổng hợp và nâng dần tốc độ giải bài để đẩy nhóm Khá (${kha} HS) lên nhóm Giỏi.`,
      tone: lowCount > 0 ? 'rose' : 'blue',
    },
  ];
  return items;
}

/**
 * 3. Score Fluctuations (Biến Động Điểm Số) commentary.
 */
export function buildFluctuationsCommentary(
  rows: Array<{ full_name: string; delta: number; current: number }>,
  scopeLabel: string
): ExcelCommentaryItem[] {
  if (!rows || rows.length === 0) return [];
  const total = rows.length;
  const up = rows.filter((r) => r.delta >= 0.5);
  const down = rows.filter((r) => r.delta <= -0.5);
  const critical = rows.filter((r) => r.delta <= -1.5);
  const avgDelta = trunc1Dec(rows.reduce((s, r) => s + r.delta, 0) / total);

  const items: ExcelCommentaryItem[] = [
    {
      label: 'Xu hướng biến động chung',
      text: `${scopeLabel} ghi nhận biến động bình quân ${avgDelta >= 0 ? `+${format1Dec(avgDelta)}` : format1Dec(avgDelta)}đ (3 buổi gần nhất so với 3 buổi đầu): ${up.length}/${total} HS tiến bộ rõ rệt (${Math.round((up.length / total) * 100)}%) và ${down.length}/${total} HS có chiều hướng giảm (${Math.round((down.length / total) * 100)}%).`,
      tone: avgDelta >= 0.3 ? 'emerald' : avgDelta <= -0.3 ? 'rose' : 'blue',
    },
  ];

  if (up.length > 0) {
    const topNames = up.slice(0, 3).map((r) => `${r.full_name} (+${format1Dec(r.delta)})`).join(', ');
    items.push({ label: 'Điểm sáng tiến bộ', text: `Khen thưởng và nhân rộng phương pháp học tập của nhóm bứt phá dẫn đầu: ${topNames}.`, tone: 'emerald' });
  }
  if (down.length > 0) {
    const dropNames = [...down].sort((a, b) => a.delta - b.delta).slice(0, 3).map((r) => `${r.full_name} (${format1Dec(r.delta)})`).join(', ');
    items.push({
      label: 'Cảnh báo sụt giảm',
      text: `${critical.length > 0 ? `Có ${critical.length} HS sụt giảm nghiêm trọng (≤ -1.5đ). ` : ''}Cần kiểm tra nguyên nhân và trao đổi phụ huynh sớm với: ${dropNames}.`,
      tone: critical.length > 0 ? 'rose' : 'amber',
    });
  } else {
    items.push({ label: 'Độ ổn định', text: 'Không có học sinh nào bị tụt điểm đáng kể so với giai đoạn đầu.', tone: 'emerald' });
  }
  return items;
}

/**
 * 4. Remedial Weakness Diagnosis (Cần Phụ Đạo) commentary.
 */
export function buildRemedialCommentary(
  rows: StudentRemedialSummaryRow[],
  scopeLabel: string
): ExcelCommentaryItem[] {
  if (!rows || rows.length === 0) return [];
  const urgent = rows.filter((r) => r.urgent_count > 0);
  const totalG = rows.reduce((s, r) => s + r.weak_units.filter((u) => u.skill === 'grammar').length, 0);
  const totalV = rows.reduce((s, r) => s + r.weak_units.filter((u) => u.skill === 'vocab').length, 0);

  const topicFreq = new Map<string, { label: string; count: number; sum: number }>();
  rows.forEach((r) => {
    r.weak_units.forEach((u) => {
      const k = `${u.skill}::${u.topic_name}`;
      const prev = topicFreq.get(k) || { label: `${u.skill === 'grammar' ? 'NP' : 'TV'} ${u.topic_name}`, count: 0, sum: 0 };
      prev.count += 1;
      prev.sum += u.avg_score;
      topicFreq.set(k, prev);
    });
  });
  const topTopics = Array.from(topicFreq.values())
    .sort((a, b) => b.count - a.count || a.sum / a.count - b.sum / b.count)
    .slice(0, 3);

  const dominantSkill =
    totalG > totalV * 1.2
      ? `Lỗ hổng tập trung chủ yếu ở Ngữ Pháp (${totalG} lượt yếu so với ${totalV} lượt Từ Vựng): Cần tăng cường bài tập chia động từ / cấu trúc câu kèm chữa lỗi trực tiếp.`
      : totalV > totalG * 1.2
      ? `Lỗ hổng tập trung chủ yếu ở Từ Vựng (${totalV} lượt yếu so với ${totalG} lượt Ngữ Pháp): Cần kiểm tra ngắn đầu giờ bằng flashcard & đọc hiểu ngữ cảnh.`
      : `Lỗ hổng phân bố tương đương giữa Ngữ Pháp (${totalG} lượt) và Từ Vựng (${totalV} lượt): Cần ôn song song cả từ vựng lẫn cấu trúc trọng tâm.`;

  const items: ExcelCommentaryItem[] = [
    {
      label: 'Quy mô phụ đạo',
      text: `${scopeLabel} hiện có ${rows.length} học sinh có chuyên đề dưới 6.5đ, trong đó ${urgent.length} em ở mức Cần Phụ Đạo Gấp (< 5.0đ).`,
      tone: urgent.length > 0 ? 'rose' : 'amber',
    },
    { label: 'Phân bổ lỗ hổng kỹ năng', text: dominantSkill, tone: 'purple' },
  ];

  if (topTopics.length > 0) {
    const summary = topTopics
      .map((t) => `${t.label} (${t.count} HS, TB ${format1Dec(t.sum / t.count)}đ)`)
      .join('; ');
    items.push({
      label: 'Chuyên đề ưu tiên ôn tập đồng loạt',
      text: `Các điểm nghẽn có nhiều học sinh vướng nhất: ${summary}. Nên dành 15–20 phút đầu buổi để củng cố tập thể trước khi kèm riêng.`,
      tone: 'amber',
    });
  }
  return items;
}

/**
 * 5. Mastery Heatmap (Ma Trận Nắm Vững) commentary.
 */
export function buildMasteryCommentary(opts: {
  scopeLabel: string;
  overallAvg: number;
  masteredPct: number;
  unitStats: Array<{ label: string; isGrammar: boolean; avg: number; count: number }>;
}): ExcelCommentaryItem[] {
  const { scopeLabel, overallAvg, masteredPct, unitStats } = opts;
  const valid = unitStats.filter((u) => u.count > 0).sort((a, b) => a.avg - b.avg);
  if (valid.length === 0) return [];

  const weakUnits = valid.filter((u) => u.avg < 6.5);
  const lowest = valid[0];
  const highest = valid[valid.length - 1];
  const vocabAvg = avgPos(valid.filter((u) => !u.isGrammar).map((u) => u.avg));
  const gramAvg = avgPos(valid.filter((u) => u.isGrammar).map((u) => u.avg));

  const items: ExcelCommentaryItem[] = [
    {
      label: 'Tổng quan nắm vững',
      text: `${scopeLabel} đạt điểm TB toàn ma trận ${format1Dec(overallAvg)}/10 với tỷ lệ ô đạt nắm vững (≥ 8.0đ) là ${masteredPct}%. Có ${weakUnits.length}/${valid.length} chuyên đề có điểm TB lớp dưới 6.5đ.`,
      tone: masteredPct >= 60 ? 'emerald' : masteredPct >= 40 ? 'blue' : 'amber',
    },
    {
      label: 'Chuyên đề mạnh & yếu nhất',
      text: `Làm tốt nhất: ${highest.label} (TB ${format1Dec(highest.avg)}đ). Cần củng cố ưu tiên nhất: ${lowest.label} (TB ${format1Dec(lowest.avg)}đ).`,
      tone: lowest.avg < 5.0 ? 'rose' : 'amber',
    },
  ];

  if (vocabAvg > 0 && gramAvg > 0) {
    const diff = trunc1Dec(vocabAvg - gramAvg);
    items.push({
      label: 'Cân bằng Từ Vựng vs Ngữ Pháp',
      text:
        Math.abs(diff) < 0.5
          ? `Từ Vựng (${format1Dec(vocabAvg)}đ) và Ngữ Pháp (${format1Dec(gramAvg)}đ) nắm vững cân bằng.`
          : diff > 0
          ? `Lớp tiếp thu Từ Vựng (${format1Dec(vocabAvg)}đ) tốt hơn Ngữ Pháp (${format1Dec(gramAvg)}đ) +${format1Dec(diff)}đ — cần tăng thời lượng thực hành bài tập ngữ pháp.`
          : `Lớp chắc Ngữ Pháp (${format1Dec(gramAvg)}đ) hơn Từ Vựng (${format1Dec(vocabAvg)}đ) +${format1Dec(Math.abs(diff))}đ — cần tăng kiểm tra từ vựng định kỳ.`,
      tone: 'blue',
    });
  }
  return items;
}

/**
 * 6. Unit Breakdown (Thống Kê Kỹ Năng & Unit) commentary.
 */
export function buildUnitBreakdownCommentary(units: any[], scopeLabel: string): ExcelCommentaryItem[] {
  if (!units || units.length === 0) return [];
  const avgScore = avgPos(units.map((u) => Number(u.avg_score || 0)));
  const avgMastery = Math.round(units.reduce((s, u) => s + Number(u.mastery_pct || 0), 0) / units.length);
  const weakList = [...units].filter((u) => Number(u.avg_score || 0) < 6.5).sort((a, b) => Number(a.avg_score) - Number(b.avg_score));
  const best = [...units].sort((a, b) => Number(b.avg_score || 0) - Number(a.avg_score || 0))[0];

  const items: ExcelCommentaryItem[] = [
    {
      label: 'Mặt bằng chuyên đề',
      text: `${scopeLabel} đã thống kê ${units.length} chuyên đề với điểm TB ${format1Dec(avgScore)}/10 và tỷ lệ nắm vững bình quân ${avgMastery}%.`,
      tone: avgScore >= 7.5 ? 'emerald' : avgScore >= 6.0 ? 'blue' : 'amber',
    },
  ];
  if (best) {
    items.push({
      label: 'Chuyên đề đạt hiệu quả cao nhất',
      text: `${best.unit_key} (${best.skill === 'grammar' ? 'Ngữ Pháp' : 'Từ Vựng'}) đạt TB ${format1Dec(Number(best.avg_score || 0))}đ (${best.mastery_pct ?? 0}% HS nắm vững).`,
      tone: 'emerald',
    });
  }
  if (weakList.length > 0) {
    const topWeak = weakList.slice(0, 3).map((u) => `${u.unit_key} (${format1Dec(Number(u.avg_score || 0))}đ, ${u.weak_count ?? 0} HS yếu)`).join('; ');
    items.push({
      label: 'Chuyên đề cần ưu tiên ôn lại',
      text: `Có ${weakList.length} chuyên đề dưới 6.5đ — trọng tâm cần củng cố trước: ${topWeak}.`,
      tone: 'rose',
    });
  } else {
    items.push({ label: 'Chất lượng tiếp thu', text: 'Tất cả chuyên đề đã kiểm tra đều đạt mức trung bình khá trở lên (≥ 6.5đ).', tone: 'emerald' });
  }
  return items;
}

/**
 * 7. Grade History (Lịch Sử Điểm Số) — class/center-level ONLY (never called for individual student).
 */
export function buildHistoryCommentary(records: any[], scopeLabel: string): ExcelCommentaryItem[] {
  if (!records || records.length === 0) return [];
  const total = records.length;
  const absent = records.filter((r) => String(r.status || '').includes('Vắng') || String(r.status || '').includes('Nghỉ')).length;
  const attPct = Math.round(((total - absent) / total) * 100);
  const c1 = avgPos(records.map((r) => Number(r.check_1 || 0)));
  const c2 = avgPos(records.map((r) => Number(r.check_2 || 0)));
  const hw = avgPos(records.map((r) => Number(r.homework || 0)));
  const mt = avgPos(records.map((r) => Number(r.mock_test || 0)));

  const parts = [
    c1 > 0 ? `Check 1: ${format1Dec(c1)}` : null,
    c2 > 0 ? `Check 2: ${format1Dec(c2)}` : null,
    hw > 0 ? `BTVN: ${format1Dec(hw)}` : null,
    mt > 0 ? `Luyện Đề: ${format1Dec(mt)}` : null,
  ].filter(Boolean);

  return [
    {
      label: 'Tình hình chuyên cần',
      text: `${scopeLabel} ghi nhận ${total} lượt học sinh tham gia, tỷ lệ đi học đạt ${attPct}% (${absent} lượt vắng/nghỉ).`,
      tone: attPct >= 90 ? 'emerald' : attPct >= 80 ? 'amber' : 'rose',
    },
    {
      label: 'Bình quân các đầu điểm',
      text: parts.length > 0 ? `Điểm trung bình toàn bộ bản ghi: ${parts.join(' · ')}.` : 'Chưa có đầu điểm số được ghi nhận trong giai đoạn này.',
      tone: 'blue',
    },
  ];
}

/**
 * 8. Class Benchmark (So Sánh Các Lớp) commentary.
 */
export function buildClassBenchmarkCommentary(rows: any[]): ExcelCommentaryItem[] {
  const active = (rows || []).filter((r) => Number(r.studentCount || 0) > 0);
  if (active.length === 0) return [];

  const totalStudents = active.reduce((s, r) => s + Number(r.studentCount || 0), 0);
  const avgEma = avgPos(active.map((r) => Number(r.avgEma || 0)));
  const byEma = [...active].filter((r) => Number(r.avgEma || 0) > 0).sort((a, b) => b.avgEma - a.avgEma);
  const bySd = [...active].sort((a, b) => Number(b.classSd || 0) - Number(a.classSd || 0));
  const lowAtt = active.filter((r) => Number(r.attendancePct || 0) < 85);

  const items: ExcelCommentaryItem[] = [
    {
      label: 'Bức tranh toàn trung tâm',
      text: `Đang so sánh ${active.length} lớp (${totalStudents} học sinh) với điểm EMA bình quân ${avgEma > 0 ? `${format1Dec(avgEma)}/10` : '–'}.`,
      tone: avgEma >= 7.5 ? 'emerald' : avgEma >= 6.5 ? 'blue' : 'amber',
    },
  ];
  if (byEma.length >= 2) {
    const top = byEma[0];
    const bot = byEma[byEma.length - 1];
    items.push({
      label: 'Dẫn đầu & cần hỗ trợ',
      text: `Lớp dẫn đầu học lực: ${top.class_name} (EMA ${format1Dec(top.avgEma)}đ, ${top.attendancePct}% chuyên cần). Lớp cần tăng cường hỗ trợ: ${bot.class_name} (EMA ${format1Dec(bot.avgEma)}đ).`,
      tone: bot.avgEma < 6.0 ? 'rose' : 'blue',
    });
  }
  if (bySd[0] && Number(bySd[0].classSd || 0) >= 2.0) {
    items.push({
      label: 'Phân hóa & chuyên cần',
      text: `Lớp có độ phân hóa lớn nhất là ${bySd[0].class_name} (σ = ${format1Dec(bySd[0].classSd)}) — nên phân nhóm kèm cặp trong giờ.${lowAtt.length > 0 ? ` Chú ý chuyên cần thấp (< 85%) ở: ${lowAtt.map((c) => `${c.class_name} (${c.attendancePct}%)`).join(', ')}.` : ''}`,
      tone: 'amber',
    });
  }
  return items;
}
