import { format1Dec, trunc1Dec } from '../../../utils';
import { ExcelCommentaryItem } from '../../../utils/excelTheme';
import { StudentRemedialSummaryRow } from './computeWeaknessRemedial';

const avgPos = (vals: number[]): number => {
  const valid = vals.filter((v) => v > 0);
  if (valid.length === 0) return 0;
  return trunc1Dec(valid.reduce((a, b) => a + b, 0) / valid.length);
};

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
