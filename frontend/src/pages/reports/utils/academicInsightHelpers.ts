import { format1Dec, trunc1Dec } from '../../../utils';
import { InsightMetricItem, AcademicInsightReport } from './academicInsightEngine';

export interface SkillPillar {
  id: 'check_1' | 'check_2' | 'homework' | 'mock_test';
  label: string;
  score: number;
  ema: number;
  sd: number;
  pred: number;
  weight: number;
  color: string;
}

export interface GroupInsightContext {
  className: string;
  isClassView: boolean;
  pillars: SkillPillar[];
  overall: number;
  ema: number;
  trend: number;
  sd: number;
  pi: number;
  attPct: number;
  sessions: number;
  predNext: number;
  predModel: string;
  filteredRankings: any[];
  classes: any[];
  distributionStats?: any;
  weightLabel: string;
}

const scoreOf = (r: any): number => {
  const explicit = Number(r.overallAvg || r.overall_avg || r.ema_level || 0);
  if (explicit > 0) return explicit;
  const c1 = Number(r.avg_vocab ?? r.avg_check_1 ?? 0);
  const c2 = Number(r.avg_grammar ?? r.avg_check_2 ?? 0);
  const hw = Number(r.avg_homework ?? 0);
  const mt = Number(r.avg_mock_test ?? r.mock_test ?? 0);
  let ws = 0, wt = 0;
  if (c1 > 0) { ws += c1 * 0.30; wt += 0.30; }
  if (c2 > 0) { ws += c2 * 0.30; wt += 0.30; }
  if (hw > 0) { ws += hw * 0.05; wt += 0.05; }
  if (mt > 0) { ws += mt * 0.35; wt += 0.35; }
  return wt > 0 ? trunc1Dec(ws / wt) : 0;
};

export function buildGroupInsights(ctx: GroupInsightContext): AcademicInsightReport {
  const {
    className, isClassView, pillars, overall, ema, trend, sd, pi,
    attPct, sessions, predNext, predModel, filteredRankings, classes,
    distributionStats, weightLabel,
  } = ctx;

  const activePillars = pillars.filter((p) => p.score > 0);
  const sortedPillars = [...activePillars].sort((a, b) => b.score - a.score);
  const bestPillar = sortedPillars[0];
  const weakPillar = sortedPillars[sortedPillars.length - 1];
  const mtPillar = pillars.find((p) => p.id === 'mock_test');
  const vocabPillar = pillars.find((p) => p.id === 'check_1');
  const gramPillar = pillars.find((p) => p.id === 'check_2');

  const n = filteredRankings.length;
  const scoredStudents = filteredRankings.map((r) => ({ ...r, _sc: scoreOf(r) })).filter((r) => r._sc > 0);
  const excelCount = scoredStudents.filter((r) => r._sc >= 8.0).length;
  const goodCount = scoredStudents.filter((r) => r._sc >= 6.5 && r._sc < 8.0).length;
  const riskCount = scoredStudents.filter((r) => r._sc < 5.0).length;
  const excelPct = scoredStudents.length > 0 ? Math.round((excelCount / scoredStudents.length) * 100) : 0;
  const riskPct = scoredStudents.length > 0 ? Math.round((riskCount / scoredStudents.length) * 100) : 0;
  const passPct = scoredStudents.length > 0
    ? Math.round(((scoredStudents.length - riskCount) / scoredStudents.length) * 100)
    : 0;

  const scopeLabel = isClassView ? `Lớp ${className}` : `Toàn trung tâm (${classes.length} lớp)`;
  const metrics: InsightMetricItem[] = [];

  // 1. Mặt bằng học lực & cơ cấu phân tầng
  const tierText = scoredStudents.length > 0
    ? `${scopeLabel} đạt bình quân ${format1Dec(overall)}/10 (EMA ${format1Dec(ema > 0 ? ema : overall)}đ) trên ${scoredStudents.length}/${n} học sinh có điểm: ${excelPct}% Giỏi trở lên (${excelCount} em), ${goodCount} em Khá, tỷ lệ đạt chuẩn ${passPct}%${riskCount > 0 ? ` và ${riskCount} em dưới 5.0đ (${riskPct}%) cần bổ trợ` : ''}.`
    : `${scopeLabel} hiện ghi nhận ${sessions} lượt buổi học nhưng chưa đủ dữ liệu điểm kiểm tra để phân tầng.`;

  metrics.push({
    id: 'group_baseline',
    label: 'Mặt bằng học lực',
    dotColor: overall >= 8.0 ? '#10b981' : overall >= 6.5 ? '#2563eb' : overall >= 5.0 ? '#f59e0b' : '#e11d48',
    text: tierText,
    tooltipTitle: 'Mặt Bằng & Cơ Cấu Học Lực',
    tooltipDesc: `Tổng hợp học lực thực chất tính theo trọng số hiện hành (${weightLabel}) kết hợp phân tầng Giỏi / Khá / Cần bổ trợ.`,
    tooltipFormula: weightLabel,
    tooltipImpact: 'Cho thấy chất lượng đào tạo tổng thể và quy mô nhóm cần kèm sát.',
  });

  // 2. Phân tích 4 trụ cột kỹ năng (bao gồm Luyện Đề)
  if (activePillars.length > 0) {
    const summaryList = activePillars.map((p) => `${p.label} ${format1Dec(p.score)}`).join(', ');
    const spread = bestPillar && weakPillar ? trunc1Dec(bestPillar.score - weakPillar.score) : 0;
    let skillComment = `Cơ cấu điểm theo kỹ năng: ${summaryList}. `;
    if (bestPillar && weakPillar && spread >= 0.8) {
      skillComment += `Thế mạnh rõ nhất là ${bestPillar.label} (${format1Dec(bestPillar.score)}đ), điểm nghẽn tập trung ở ${weakPillar.label} (${format1Dec(weakPillar.score)}đ, thấp hơn ${format1Dec(spread)}đ).`;
    } else {
      skillComment += 'Các đầu điểm phát triển cân đối, không có kỹ năng bị hụt sâu.';
    }

    metrics.push({
      id: 'group_pillars',
      label: 'Cân bằng 4 trụ cột',
      dotColor: '#2563eb',
      text: skillComment,
      tooltipTitle: 'Phân Tích 4 Trụ Cột Kỹ Năng',
      tooltipDesc: 'So sánh đồng thời Từ Vựng, Ngữ Pháp, BTVN và Luyện Đề để nhận diện chính xác nội dung cần tăng cường trên lớp.',
      tooltipFormula: 'Chênh lệch = Kỹ năng mạnh nhất − Kỹ năng yếu nhất',
      tooltipImpact: 'Giúp giáo viên phân bổ thời lượng ôn tập vào đúng mảng yếu.',
    });
  }

  // 3. Năng lực Luyện Đề & Thực chiến thi cử
  if (mtPillar && mtPillar.score > 0) {
    const theoryVals = [vocabPillar?.score || 0, gramPillar?.score || 0].filter((v) => v > 0);
    const theoryAvg = theoryVals.length > 0 ? trunc1Dec(theoryVals.reduce((a, b) => a + b, 0) / theoryVals.length) : 0;
    const examGap = theoryAvg > 0 ? trunc1Dec(mtPillar.score - theoryAvg) : 0;

    let examText = '';
    if (theoryAvg > 0 && examGap <= -0.8) {
      examText = `Điểm Luyện Đề (${format1Dec(mtPillar.score)}đ, trọng số ${mtPillar.weight}%) thấp hơn nền tảng Từ vựng – Ngữ pháp (${format1Dec(theoryAvg)}đ) là ${format1Dec(Math.abs(examGap))}đ: Học sinh nắm lý thuyết rời rạc nhưng lúng túng khi tổng hợp làm đề dưới áp lực thời gian.`;
    } else if (theoryAvg > 0 && examGap >= 0.7) {
      examText = `Luyện Đề đạt ${format1Dec(mtPillar.score)}đ (cao hơn lý thuyết +${format1Dec(examGap)}đ): Phản xạ giải đề thực chiến tốt, là động lực chính nâng điểm tổng kết của ${isClassView ? 'lớp' : 'trung tâm'}.`;
    } else {
      examText = `Luyện Đề đạt ${format1Dec(mtPillar.score)}đ (chiếm ${mtPillar.weight}% trọng số tổng), tương đồng với nền tảng kiến thức (${theoryAvg > 0 ? `${format1Dec(theoryAvg)}đ` : 'đang cập nhật'}), phản ánh năng lực chuyển hóa bài học vào đề thi khá sát thực tế.`;
    }

    metrics.push({
      id: 'group_exam_readiness',
      label: 'Thực chiến Luyện Đề',
      dotColor: mtPillar.score >= 8.0 ? '#10b981' : mtPillar.score >= 6.5 ? '#d97706' : '#e11d48',
      text: examText,
      tooltipTitle: 'Độ Sẵn Sàng Thi Cử (Luyện Đề)',
      tooltipDesc: 'Đối chiếu điểm Luyện Đề (trọng số lớn nhất) với trung bình Từ Vựng & Ngữ Pháp để đánh giá kỹ năng làm bài tổng hợp.',
      tooltipFormula: 'Chênh lệch thực chiến = Luyện Đề − TB(Từ Vựng, Ngữ Pháp)',
      tooltipImpact: 'Phát hiện sớm tình trạng học thuộc lý thuyết nhưng mất điểm khi làm đề thật.',
    });
  } else {
    metrics.push({
      id: 'group_exam_missing',
      label: 'Dữ liệu Luyện Đề',
      dotColor: '#f59e0b',
      text: `Chưa ghi nhận điểm Luyện Đề (trọng số ${mtPillar?.weight ?? 35}%) trong kỳ này — tổng điểm hiện tính quy đổi từ các đầu điểm còn lại. Nên bổ sung tối thiểu 1–2 bài luyện đề định kỳ để phản ánh đúng năng lực thi cử.`,
      tooltipTitle: 'Thiếu Đầu Điểm Luyện Đề',
      tooltipDesc: 'Luyện Đề là trụ cột quan trọng kiểm chứng khả năng vận dụng kiến thức tổng hợp.',
      tooltipImpact: 'Bổ sung luyện đề định kỳ giúp dự đoán kết quả thi sát thực tế hơn.',
    });
  }

  // 4. Phân hóa nội bộ & Xu hướng
  const distSd = distributionStats?.sd ? trunc1Dec(Number(distributionStats.sd)) : sd;
  const distIqr = distributionStats?.iqr ? trunc1Dec(Number(distributionStats.iqr)) : 0;
  const trendPhrase = trend > 0.15
    ? `xu hướng đang đi lên (+${format1Dec(trend)}đ/buổi)`
    : trend < -0.15
    ? `xu hướng giảm nhẹ (${format1Dec(trend)}đ/buổi)`
    : 'đà học tập giữ nhịp ổn định';

  const spreadPhrase = distSd > 1.6
    ? `Phân hóa học lực rõ rệt (σ = ${format1Dec(distSd)}${distIqr > 0 ? `, IQR = ${format1Dec(distIqr)}đ` : ''}), cần phân nhóm bài tập nâng cao và phụ đạo song song.`
    : distSd >= 0.9
    ? `Độ phân tán ở mức lành mạnh (σ = ${format1Dec(distSd)}), nhịp độ giảng dạy hiện tại phù hợp với đa số học sinh.`
    : `Mặt bằng rất đồng đều (σ = ${format1Dec(distSd)}), thuận lợi nâng chuẩn đề luyện và tăng tốc độ chương trình.`;

  metrics.push({
    id: 'group_trend_dispersion',
    label: 'Xu hướng & Phân hóa',
    dotColor: trend < -0.15 || distSd > 1.8 ? '#f59e0b' : '#0891b2',
    text: `${spreadPhrase} Chuyên cần đạt ${attPct}%, ${trendPhrase}${predNext > 0 ? `, dự báo buổi tới đạt khoảng ${format1Dec(predNext)}đ (${predModel})` : ''}.`,
    tooltipTitle: 'Độ Phân Hóa & Nhịp Tiến Bộ',
    tooltipDesc: 'Kết hợp độ lệch chuẩn (σ), xu hướng điểm theo buổi và tỷ lệ chuyên cần để đánh giá sức khỏe lớp học.',
    tooltipFormula: 'SD (σ) + Trend Slope (đ/buổi) + Chuyên cần (%)',
    tooltipImpact: 'Giúp quyết định nên tăng tốc chương trình hay chia nhóm phụ đạo.',
  });

  // Badge & Conclusions
  let overallBadge = 'Đạt Chuẩn Tốt';
  let badgeColor = '#2563eb';
  if (overall === 0) { overallBadge = 'Chưa Có Dữ Liệu'; badgeColor = '#64748b'; }
  else if (overall >= 8.2 && riskPct <= 5) { overallBadge = 'Xuất Sắc Vượt Trội'; badgeColor = '#059669'; }
  else if (overall >= 7.0 && riskPct <= 15) { overallBadge = 'Chất Lượng Tốt'; badgeColor = '#2563eb'; }
  else if (overall >= 5.5) { overallBadge = 'Cần Củng Cố'; badgeColor = '#d97706'; }
  else { overallBadge = 'Cần Can Thiệp'; badgeColor = '#e11d48'; }

  const overviewSummary = overall > 0
    ? `${scopeLabel} đang duy trì mặt bằng ${format1Dec(overall)}/10 (PI ${format1Dec(pi)}/100, ${passPct}% đạt chuẩn, ${excelPct}% Giỏi)${weakPillar ? `, điểm yếu nhất cần ưu tiên cải thiện là ${weakPillar.label} (${format1Dec(weakPillar.score)}đ)` : ''}.`
    : `${scopeLabel} chưa có đủ dữ liệu điểm số trong khoảng thời gian đang chọn.`;

  let riskAlert = '';
  if (riskCount > 0) {
    const riskNames = scoredStudents
      .filter((r) => r._sc < 5.0)
      .sort((a, b) => a._sc - b._sc)
      .slice(0, 3)
      .map((r) => `${r.full_name} (${format1Dec(r._sc)})`)
      .join(', ');
    riskAlert = `Ưu tiên can thiệp: Có ${riskCount} học sinh dưới 5.0đ (${riskNames}${riskCount > 3 ? ` và ${riskCount - 3} em khác` : ''}). Đề xuất phụ đạo tập trung vào ${weakPillar?.label || 'kiến thức nền'} và kiểm tra lại độ hoàn thành BTVN.`;
  } else if (mtPillar && mtPillar.score > 0 && mtPillar.score < 6.5) {
    riskAlert = `Trọng tâm sắp tới: Tăng cường sửa chi tiết đề luyện và rèn kỹ năng phân bổ thời gian làm bài để kéo điểm Luyện Đề từ ${format1Dec(mtPillar.score)}đ vượt ngưỡng 7.0đ.`;
  } else if (attPct < 88) {
    riskAlert = `Lưu ý chuyên cần: Tỷ lệ tham gia chỉ đạt ${attPct}%. Cần phối hợp phụ huynh nhắc lịch học đều để tránh đứt mạch kiến thức.`;
  } else {
    riskAlert = `Định hướng phát huy: Duy trì chuẩn giảng dạy hiện tại, bổ sung bài tập phân hóa và bộ đề thử thách cho nhóm ${excelCount} học sinh đạt mức Giỏi để tạo đột phá điểm số.`;
  }

  return {
    subjectTitle: isClassView ? `ĐÁNH GIÁ HỌC THUẬT — ${className.toUpperCase()}` : 'ĐÁNH GIÁ TỔNG THỂ TRUNG TÂM',
    overallBadge,
    badgeColor,
    metrics,
    conclusion: { overviewSummary, riskAlert },
  };
}
