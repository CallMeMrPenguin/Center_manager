import { format1Dec, trunc1Dec } from '../../../utils';
import { ExcelCommentaryItem } from '../../../utils/excelTheme';
import { computeStudentOverallScore } from '../utils';

export {
  buildRemedialCommentary,
  buildMasteryCommentary,
  buildUnitBreakdownCommentary,
} from './reportSkillExportCommentary';

const avgPos = (vals: number[]): number => {
  const valid = vals.filter((v) => v > 0);
  if (valid.length === 0) return 0;
  return trunc1Dec(valid.reduce((a, b) => a + b, 0) / valid.length);
};

/**
 * 1. Rankings / Tổng Quan class or center-level commentary (plain Vietnamese for general staff, zero statistical jargon).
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
  const scoredRows = items
    .map((r) => ({ ...r, _sc: computeStudentOverallScore(r) }))
    .filter((r) => r._sc > 0);
  const overall = avgPos(scoredRows.map((r) => r._sc));

  const excelCount = scoredRows.filter((r) => r._sc >= 8.0).length;
  const goodCount = scoredRows.filter((r) => r._sc >= 6.5 && r._sc < 8.0).length;
  const riskRows = scoredRows.filter((r) => r._sc < 5.0).sort((a, b) => a._sc - b._sc);
  const excelPct = scoredRows.length > 0 ? Math.round((excelCount / scoredRows.length) * 100) : 0;
  const passPct = scoredRows.length > 0 ? Math.round(((scoredRows.length - riskRows.length) / scoredRows.length) * 100) : 0;

  const totalPresent = items.reduce((s, r) => s + Number(r.present_count || 0), 0);
  const totalSessions = items.reduce((s, r) => s + Number(r.total_sessions || 0), 0);
  const attendancePct = totalSessions > 0 ? Math.round((totalPresent / totalSessions) * 100) : 100;

  const slopes = items.map((r) => Number(r.trend_slope || 0)).filter((v) => !isNaN(v));
  const avgSlope = slopes.length > 0 ? trunc1Dec(slopes.reduce((a, b) => a + b, 0) / slopes.length) : 0;

  let sd = 0;
  if (scoredRows.length > 1) {
    const mean = scoredRows.reduce((a, b) => a + b._sc, 0) / scoredRows.length;
    sd = trunc1Dec(Math.sqrt(scoredRows.reduce((s, r) => s + (r._sc - mean) ** 2, 0) / scoredRows.length));
  }

  const label = isClassView ? `Lớp ${scopeLabel}` : `Toàn trung tâm (${classesCount} lớp)`;
  const pillars = [
    { name: 'Từ Vựng', score: c1 },
    { name: 'Ngữ Pháp', score: c2 },
    { name: 'Luyện Đề', score: mt },
  ].filter((p) => p.score > 0);
  const sortedPillars = [...pillars].sort((a, b) => b.score - a.score);
  const best = sortedPillars[0];
  const weak = sortedPillars[sortedPillars.length - 1];

  const out: ExcelCommentaryItem[] = [
    {
      label: 'Mặt bằng học lực',
      text:
        scoredRows.length > 0
          ? `${label} đạt điểm trung bình ${format1Dec(overall)}/10 trên ${scoredRows.length}/${items.length} học sinh có điểm: ${excelCount} em Giỏi (${excelPct}%), ${goodCount} em Khá, tỷ lệ đạt chuẩn ${passPct}%${riskRows.length > 0 ? ` và ${riskRows.length} em dưới 5.0đ cần hỗ trợ` : ''}.`
          : `${label} chưa có đủ dữ liệu điểm kiểm tra để xếp loại.`,
      tone: overall >= 8.0 ? 'emerald' : overall >= 6.5 ? 'blue' : overall >= 5.0 ? 'amber' : 'rose',
    },
  ];

  if (pillars.length > 0) {
    const listStr = pillars.map((p) => `${p.name} ${format1Dec(p.score)}`).join(', ');
    const gap = best && weak ? trunc1Dec(best.score - weak.score) : 0;
    out.push({
      label: 'Cơ cấu năng lực',
      text:
        best && weak && gap >= 0.8
          ? `Điểm năng lực: ${listStr}. Mảng mạnh nhất là ${best.name} (${format1Dec(best.score)}đ), mảng cần ưu tiên cải thiện là ${weak.name} (${format1Dec(weak.score)}đ).`
          : `Điểm năng lực: ${listStr}. Các mảng kiểm tra đang phát triển đồng đều.`,
      tone: 'blue',
    });
  }

  const spreadText =
    sd > 1.6
      ? 'Khoảng cách giữa nhóm giỏi và nhóm yếu khá rộng, nên chia bài tập theo mức độ.'
      : sd >= 0.9
      ? 'Trình độ trong lớp phân hóa ở mức vừa phải, phù hợp nhịp độ giảng dạy hiện tại.'
      : 'Mặt bằng học sinh rất đồng đều, thuận lợi nâng chuẩn đề luyện.';
  const trendText =
    avgSlope > 0.15
      ? `xu hướng chung đang tiến bộ tốt (+${format1Dec(avgSlope)}đ/buổi)`
      : avgSlope < -0.15
      ? `xu hướng điểm có dấu hiệu giảm nhẹ (${format1Dec(avgSlope)}đ/buổi)`
      : 'phong độ duy trì ổn định';
  const hwNote = hw > 0 ? `, BTVN trung bình ${format1Dec(hw)}đ` : '';
  out.push({
    label: 'Chuyên cần & Độ đồng đều',
    text: `${spreadText} Chuyên cần: tỷ lệ đi học đạt ${attendancePct}%${hwNote}; ${trendText}.`,
    tone: avgSlope < -0.15 || sd > 1.8 ? 'amber' : 'emerald',
  });

  if (riskRows.length > 0) {
    const names = riskRows.slice(0, 3).map((r) => `${r.full_name} (${format1Dec(r._sc)})`).join(', ');
    out.push({
      label: 'Trọng tâm hành động',
      text: `Ưu tiên phụ đạo sớm cho ${riskRows.length} học sinh dưới 5.0đ (${names}${riskRows.length > 3 ? ` và ${riskRows.length - 3} em khác` : ''}), tập trung củng cố ${weak?.name || 'kiến thức nền'}.`,
      tone: 'rose',
    });
  } else {
    out.push({
      label: 'Trọng tâm hành động',
      text: `Duy trì nhịp ôn tập đều đặn${weak ? `, chú trọng cải thiện thêm ${weak.name}` : ''} và giao đề nâng cao cho nhóm học sinh Giỏi.`,
      tone: 'blue',
    });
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
      text: `Đang so sánh ${active.length} lớp (${totalStudents} học sinh) với điểm phong độ trung bình ${avgEma > 0 ? `${format1Dec(avgEma)}/10` : '–'}.`,
      tone: avgEma >= 7.5 ? 'emerald' : avgEma >= 6.5 ? 'blue' : 'amber',
    },
  ];
  if (byEma.length >= 2) {
    const top = byEma[0];
    const bot = byEma[byEma.length - 1];
    items.push({
      label: 'Dẫn đầu & cần hỗ trợ',
      text: `Lớp dẫn đầu học lực: ${top.class_name} (TB gần nhất ${format1Dec(top.avgEma)}đ, ${top.attendancePct}% chuyên cần). Lớp cần tăng cường hỗ trợ: ${bot.class_name} (TB gần nhất ${format1Dec(bot.avgEma)}đ).`,
      tone: bot.avgEma < 6.0 ? 'rose' : 'blue',
    });
  }
  if (bySd[0] && Number(bySd[0].classSd || 0) >= 2.0) {
    items.push({
      label: 'Phân hóa & chuyên cần',
      text: `Lớp có mức chênh lệch học lực lớn nhất là ${bySd[0].class_name} — nên phân nhóm kèm cặp trong giờ.${lowAtt.length > 0 ? ` Chú ý chuyên cần thấp (< 85%) ở: ${lowAtt.map((c) => `${c.class_name} (${c.attendancePct}%)`).join(', ')}.` : ''}`,
      tone: 'amber',
    });
  }
  return items;
}
