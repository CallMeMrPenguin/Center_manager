import { format1Dec, trunc1Dec } from '../../../utils';
import { getStudentTier } from '../types';
import { computeStudentOverallScore } from '../utils';

export function resolveGradeWeights(gradeTypesList: any[]) {
  const weightsMap: Record<string, number> = {};
  (gradeTypesList || []).forEach((gt) => {
    if (gt.id === 'homework') return;
    const w = Number(gt.weight) || 0;
    if (w > 0) weightsMap[gt.id] = w;
  });
  const raw1 = weightsMap['check_1'] ?? 30;
  const raw2 = weightsMap['check_2'] ?? 30;
  const rawMt = weightsMap['mock_test'] ?? 40;
  const sum = raw1 + raw2 + rawMt;
  if (sum <= 0) {
    return { w1: 0.30, w2: 0.30, whw: 0, wmt: 0.40 };
  }
  return {
    w1: raw1 / sum,
    w2: raw2 / sum,
    whw: 0,
    wmt: rawMt / sum,
  };
}

export function extractRecordVocab(r: any): number {
  const s1 = String(r.check_1_skill || 'vocab').toLowerCase().trim();
  const s2 = String(r.check_2_skill || 'grammar').toLowerCase().trim();
  if (Number(r.check_1) > 0 && s1 !== 'grammar' && s1 !== 'ngữ pháp') return Number(r.check_1);
  if (Number(r.check_2) > 0 && (s2 === 'vocab' || s2 === 'từ vựng')) return Number(r.check_2);
  return 0;
}

export function extractRecordGrammar(r: any): number {
  const s1 = String(r.check_1_skill || 'vocab').toLowerCase().trim();
  const s2 = String(r.check_2_skill || 'grammar').toLowerCase().trim();
  if (Number(r.check_2) > 0 && s2 !== 'vocab' && s2 !== 'từ vựng') return Number(r.check_2);
  if (Number(r.check_1) > 0 && (s1 === 'grammar' || s1 === 'ngữ pháp')) return Number(r.check_1);
  return 0;
}

export function computeOverviewStatsSummary(params: {
  records: any[];
  gradeTypesList: any[];
  selectedStudentId: string;
  selectedClassId: string;
  studentRankings: any[];
  filteredRankings: any[];
}) {
  const {
    records,
    gradeTypesList,
    selectedStudentId,
    selectedClassId,
    studentRankings,
    filteredRankings,
  } = params;

  if (!records || records.length === 0) {
    return {
      c1: '-', c2: '-', hw: '-', mockTest: '-', overall: '-',
      attendancePct: 100, sessionCount: 0,
      c1Diff: '+0.0', c2Diff: '+0.0', hwDiff: '+0.0', mockTestDiff: '+0.0', overallDiff: '+0.0',
      rank: '-', level: 'Chưa Có Điểm',
    };
  }

  let sum1 = 0, count1 = 0;
  let sum2 = 0, count2 = 0;
  let sumHw = 0, countHw = 0;
  let sumMock = 0, countMock = 0;
  let presentCount = 0;

  records.forEach((r) => {
    if (r.status === 'Có mặt' || r.attendance === 'present') presentCount++;
    const v = extractRecordVocab(r);
    const g = extractRecordGrammar(r);
    const h = Number(r.homework);
    const m = Number(r.mock_test);
    if (v > 0) { sum1 += v; count1++; }
    if (g > 0) { sum2 += g; count2++; }
    if (h > 0) { sumHw += h; countHw++; }
    if (m > 0) { sumMock += m; countMock++; }
  });

  const { w1, w2, wmt } = resolveGradeWeights(gradeTypesList);
  const c1 = count1 > 0 ? sum1 / count1 : 0;
  const c2 = count2 > 0 ? sum2 / count2 : 0;
  const hw = countHw > 0 ? sumHw / countHw : 0;
  const mockTest = countMock > 0 ? sumMock / countMock : 0;

  let overall = 0;
  let totW = 0;
  if (c1 > 0) { overall += c1 * w1; totW += w1; }
  if (c2 > 0) { overall += c2 * w2; totW += w2; }
  if (mockTest > 0) { overall += mockTest * wmt; totW += wmt; }
  if (totW > 0) overall = trunc1Dec(overall / totW);

  // Period-over-period delta: recent half vs earlier half of recorded session dates
  const sortedByDate = [...records]
    .filter((r) => r.date)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const uniqueDates = Array.from(new Set(sortedByDate.map((r) => r.date)));

  const calcHalfDiff = (extract: (r: any) => number): string => {
    if (uniqueDates.length < 2) return '+0.0';
    const midDate = uniqueDates[Math.floor(uniqueDates.length / 2)];
    const prevVals: number[] = [];
    const recentVals: number[] = [];
    sortedByDate.forEach((r) => {
      const val = extract(r);
      if (val > 0) {
        if (r.date < midDate) prevVals.push(val);
        else recentVals.push(val);
      }
    });
    if (prevVals.length === 0 || recentVals.length === 0) return '+0.0';
    const prevAvg = prevVals.reduce((a, b) => a + b, 0) / prevVals.length;
    const recAvg = recentVals.reduce((a, b) => a + b, 0) / recentVals.length;
    const diff = trunc1Dec(recAvg - prevAvg);
    return diff >= 0 ? `+${format1Dec(diff)}` : format1Dec(diff);
  };

  const getRecOverall = (r: any) => {
    const v = extractRecordVocab(r);
    const g = extractRecordGrammar(r);
    const m = Number(r.mock_test || 0);
    let ws = 0, wt = 0;
    if (v > 0) { ws += v * w1; wt += w1; }
    if (g > 0) { ws += g * w2; wt += w2; }
    if (m > 0) { ws += m * wmt; wt += wmt; }
    return wt > 0 ? ws / wt : 0;
  };

  const attPct = records.length > 0 ? Math.round((presentCount / records.length) * 100) : 100;
  const diligencePct = Math.round(hw > 0 ? attPct * 0.6 + hw * 10 * 0.4 : attPct);
  const diligenceLabel = diligencePct >= 85 ? 'Tốt' : diligencePct >= 70 ? 'Khá' : diligencePct >= 55 ? 'Cần nhắc' : 'Thấp';

  let rankStr = '-';
  if (selectedStudentId) {
    let targetClassId = selectedClassId;
    if (!targetClassId || targetClassId === 'all') {
      const enrollment = (studentRankings || []).find(
        (r) => String(r.student_id || r.id) === String(selectedStudentId) && r.class_id
      );
      if (enrollment?.class_id) targetClassId = String(enrollment.class_id);
    }

    const rawPool = targetClassId
      ? (studentRankings || []).filter((r) => String(r.class_id) === String(targetClassId))
      : (studentRankings && studentRankings.length > 0 ? studentRankings : filteredRankings) || [];

    const studentMap = new Map<string, any>();
    rawPool.forEach((r) => {
      const sid = String(r.student_id || r.id);
      if (!studentMap.has(sid)) studentMap.set(sid, r);
    });
    const pool = Array.from(studentMap.values());

    if (pool.length > 0) {
      const sorted = [...pool].sort((a, b) => {
        const scA = computeStudentOverallScore(a);
        const scB = computeStudentOverallScore(b);
        if (scB !== scA) return scB - scA;
        return (b.present_count || 0) - (a.present_count || 0);
      });
      const idx = sorted.findIndex((r) => String(r.student_id || r.id) === String(selectedStudentId));
      if (idx >= 0) rankStr = `#${idx + 1}`;
    }
  }

  return {
    c1: c1 > 0 ? format1Dec(c1) : '-',
    c2: c2 > 0 ? format1Dec(c2) : '-',
    hw: hw > 0 ? format1Dec(hw) : '-',
    mockTest: mockTest > 0 ? format1Dec(mockTest) : '-',
    overall: overall > 0 ? format1Dec(overall) : '-',
    attendancePct: attPct,
    diligencePct,
    diligenceLabel,
    sessionCount: records.length,
    c1Diff: calcHalfDiff(extractRecordVocab),
    c2Diff: calcHalfDiff(extractRecordGrammar),
    hwDiff: calcHalfDiff((r) => Number(r.homework || 0)),
    mockTestDiff: calcHalfDiff((r) => Number(r.mock_test || 0)),
    overallDiff: calcHalfDiff(getRecOverall),
    rank: rankStr,
    level: overall > 0 ? getStudentTier(overall).name : 'Chưa Có Điểm',
  };
}
