import { useMemo, useState } from 'react';
import { AttendanceRecord, SessionBaseline } from '../../types';
import { trunc1Dec, format1Dec } from '../../../../utils';

function calcMedian(vals: number[]): number | null {
  if (vals.length === 0) return null;
  const sorted = [...vals].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const m = sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return trunc1Dec(m);
}

export interface SessionDifficultyContext {
  medC1: number | null;
  medC2: number | null;
  medMt: number | null;
  medOverall: number | null;
  baselineOverall: number | null;
  deltaOverall: number | null;
  deltaC1: number | null;
  deltaC2: number | null;
  deltaMt: number | null;
  priorSessions: number;
  tone: 'hard' | 'easy' | 'normal';
  shortLabel: string;
  tooltip: string;
}

export interface DiscrepancyStudent {
  student_id: number;
  student_name: string;
  homework: number;
  checkAvg: number;
  diff: number;
  rawDiff?: number;
  c1: number | null;
  c2: number | null;
}

export function useSessionOverview(
  attendanceRecords: AttendanceRecord[],
  sessionBaseline?: SessionBaseline | null
) {
  const [customC1, setCustomC1] = useState<string>('');
  const [customC2, setCustomC2] = useState<string>('');
  const [customHw, setCustomHw] = useState<string>('');
  const [customMt, setCustomMt] = useState<string>('');
  const [customDiv, setCustomDiv] = useState<string>('');

  const divergenceMin = useMemo(() => {
    if (customDiv.trim() !== '') {
      const n = parseFloat(customDiv);
      return isNaN(n) ? 1.5 : n;
    }
    return 1.5;
  }, [customDiv]);

  const divInput = customDiv !== '' ? customDiv : '1.5';
  const handleDivChange = (val: string) => setCustomDiv(val);

  // 1. Calculate class statistics across all 4 active grade columns
  const stats = useMemo(() => {
    let sumC1 = 0, countC1 = 0;
    let sumC2 = 0, countC2 = 0;
    let sumHw = 0, countHw = 0;
    let sumMt = 0, countMt = 0;

    attendanceRecords.forEach((rec) => {
      if (rec.status === 'Vắng mặt') return;

      if (rec.check_1 !== null && rec.check_1 !== undefined && rec.check_1 !== '') {
        const val = Number(rec.check_1);
        if (!isNaN(val)) { sumC1 += val; countC1++; }
      }
      if (rec.check_2 !== null && rec.check_2 !== undefined && rec.check_2 !== '') {
        const val = Number(rec.check_2);
        if (!isNaN(val)) { sumC2 += val; countC2++; }
      }
      if (rec.homework !== null && rec.homework !== undefined && rec.homework !== '') {
        const val = Number(rec.homework);
        if (!isNaN(val)) { sumHw += val; countHw++; }
      }
      if (rec.mock_test !== null && rec.mock_test !== undefined && rec.mock_test !== '') {
        const val = Number(rec.mock_test);
        if (!isNaN(val)) { sumMt += val; countMt++; }
      }
    });

    const avgC1 = countC1 > 0 ? sumC1 / countC1 : 0;
    const avgC2 = countC2 > 0 ? sumC2 / countC2 : 0;
    const avgHw = countHw > 0 ? sumHw / countHw : 0;
    const avgMt = countMt > 0 ? sumMt / countMt : 0;

    return { avgC1, avgC2, avgHw, avgMt, countC1, countC2, countHw, countMt };
  }, [attendanceRecords]);

  const avgC1Trunc = trunc1Dec(stats.avgC1);
  const avgC2Trunc = trunc1Dec(stats.avgC2);
  const avgHwTrunc = trunc1Dec(stats.avgHw);
  const avgMtTrunc = trunc1Dec(stats.avgMt);

  const parseThresh = (custom: string, fallback: number) => {
    if (custom.trim() !== '') {
      const n = parseFloat(custom);
      return isNaN(n) ? fallback : n;
    }
    return fallback;
  };

  const threshC1 = useMemo(() => parseThresh(customC1, avgC1Trunc), [avgC1Trunc, customC1]);
  const threshC2 = useMemo(() => parseThresh(customC2, avgC2Trunc), [avgC2Trunc, customC2]);
  const threshHw = useMemo(() => parseThresh(customHw, avgHwTrunc), [avgHwTrunc, customHw]);
  const threshMt = useMemo(() => parseThresh(customMt, avgMtTrunc), [avgMtTrunc, customMt]);

  const threshC1Input = customC1 !== '' ? customC1 : (avgC1Trunc > 0 ? format1Dec(avgC1Trunc) : '');
  const threshC2Input = customC2 !== '' ? customC2 : (avgC2Trunc > 0 ? format1Dec(avgC2Trunc) : '');
  const threshHwInput = customHw !== '' ? customHw : (avgHwTrunc > 0 ? format1Dec(avgHwTrunc) : '');
  const threshMtInput = customMt !== '' ? customMt : (avgMtTrunc > 0 ? format1Dec(avgMtTrunc) : '');

  const handleC1Change = (val: string) => setCustomC1(val);
  const handleC2Change = (val: string) => setCustomC2(val);
  const handleHwChange = (val: string) => setCustomHw(val);
  const handleMtChange = (val: string) => setCustomMt(val);

  // 2. Identify students below threshold (scores > 8.0 are always passing)
  const belowAvgData = useMemo(() => {
    const belowC1: { student_id: number; student_name: string; score: number }[] = [];
    const belowC2: { student_id: number; student_name: string; score: number }[] = [];
    const belowHw: { student_id: number; student_name: string; score: number }[] = [];
    const belowMt: { student_id: number; student_name: string; score: number }[] = [];

    attendanceRecords.forEach((rec) => {
      if (rec.status === 'Vắng mặt') return;

      if (rec.check_1 !== null && rec.check_1 !== undefined && rec.check_1 !== '') {
        const val = Number(rec.check_1);
        if (!isNaN(val) && val < threshC1 && val <= 8.0) {
          belowC1.push({ student_id: rec.student_id, student_name: rec.student_name, score: val });
        }
      }
      if (rec.check_2 !== null && rec.check_2 !== undefined && rec.check_2 !== '') {
        const val = Number(rec.check_2);
        if (!isNaN(val) && val < threshC2 && val <= 8.0) {
          belowC2.push({ student_id: rec.student_id, student_name: rec.student_name, score: val });
        }
      }
      if (rec.homework !== null && rec.homework !== undefined && rec.homework !== '') {
        const val = Number(rec.homework);
        if (!isNaN(val) && val < threshHw && val <= 8.0) {
          belowHw.push({ student_id: rec.student_id, student_name: rec.student_name, score: val });
        }
      }
      if (rec.mock_test !== null && rec.mock_test !== undefined && rec.mock_test !== '') {
        const val = Number(rec.mock_test);
        if (!isNaN(val) && val < threshMt && val <= 8.0) {
          belowMt.push({ student_id: rec.student_id, student_name: rec.student_name, score: val });
        }
      }
    });

    belowC1.sort((a, b) => a.score - b.score);
    belowC2.sort((a, b) => a.score - b.score);
    belowHw.sort((a, b) => a.score - b.score);
    belowMt.sort((a, b) => a.score - b.score);

    return { belowC1, belowC2, belowHw, belowMt, threshC1, threshC2, threshHw, threshMt };
  }, [attendanceRecords, threshC1, threshC2, threshHw, threshMt]);

  // 3. Identify students with large divergence between BTVN and in-class checks (Check 1, Check 2, Luyện Đề)
  const divergenceStudents = useMemo<DiscrepancyStudent[]>(() => {
    const list: DiscrepancyStudent[] = [];

    attendanceRecords.forEach((rec) => {
      if (rec.status === 'Vắng mặt') return;
      if (rec.homework === null || rec.homework === undefined || rec.homework === '') return;
      const hwVal = Number(rec.homework);
      if (isNaN(hwVal) || hwVal <= 0) return;

      const c1Val = rec.check_1 !== null && rec.check_1 !== undefined && rec.check_1 !== '' ? Number(rec.check_1) : null;
      const c2Val = rec.check_2 !== null && rec.check_2 !== undefined && rec.check_2 !== '' ? Number(rec.check_2) : null;
      const mtVal = rec.mock_test !== null && rec.mock_test !== undefined && rec.mock_test !== '' ? Number(rec.mock_test) : null;

      const inClassVals = [c1Val, c2Val, mtVal].filter((v): v is number => v !== null && !isNaN(v));
      if (inClassVals.length === 0) return;

      const checkAvg = inClassVals.reduce((a, b) => a + b, 0) / inClassVals.length;
      const rawDiff = hwVal - checkAvg;
      const diff = Math.abs(rawDiff);
      if (diff >= divergenceMin) {
        list.push({
          student_id: rec.student_id,
          student_name: rec.student_name,
          homework: hwVal,
          checkAvg,
          diff,
          rawDiff,
          c1: c1Val !== null && !isNaN(c1Val) ? c1Val : null,
          c2: c2Val !== null && !isNaN(c2Val) ? c2Val : null,
        });
      }
    });

    list.sort((a, b) => b.diff - a.diff);
    return list;
  }, [attendanceRecords, divergenceMin]);

  const hasAlerts =
    belowAvgData.belowC1.length > 0 ||
    belowAvgData.belowC2.length > 0 ||
    belowAvgData.belowHw.length > 0 ||
    belowAvgData.belowMt.length > 0 ||
    divergenceStudents.length > 0;

  // 4. Subtle session difficulty context (#1: current class median vs prior sessions baseline)
  const difficultyContext = useMemo<SessionDifficultyContext | null>(() => {
    const c1Vals: number[] = [];
    const c2Vals: number[] = [];
    const mtVals: number[] = [];
    const ovVals: number[] = [];

    attendanceRecords.forEach((rec) => {
      if (rec.status === 'Vắng mặt') return;
      const c1 = rec.check_1 !== null && rec.check_1 !== undefined && rec.check_1 !== '' ? Number(rec.check_1) : null;
      const c2 = rec.check_2 !== null && rec.check_2 !== undefined && rec.check_2 !== '' ? Number(rec.check_2) : null;
      const mt = rec.mock_test !== null && rec.mock_test !== undefined && rec.mock_test !== '' ? Number(rec.mock_test) : null;

      if (c1 !== null && !isNaN(c1) && c1 > 0) c1Vals.push(c1);
      if (c2 !== null && !isNaN(c2) && c2 > 0) c2Vals.push(c2);
      if (mt !== null && !isNaN(mt) && mt > 0) mtVals.push(mt);

      let ws = 0;
      let wt = 0;
      if (c1 !== null && !isNaN(c1) && c1 > 0) { ws += c1 * 0.30; wt += 0.30; }
      if (c2 !== null && !isNaN(c2) && c2 > 0) { ws += c2 * 0.30; wt += 0.30; }
      if (mt !== null && !isNaN(mt) && mt > 0) { ws += mt * 0.40; wt += 0.40; }
      if (wt > 0) ovVals.push(ws / wt);
    });

    if (ovVals.length < 3) return null;

    const medC1 = calcMedian(c1Vals);
    const medC2 = calcMedian(c2Vals);
    const medMt = calcMedian(mtVals);
    const medOverall = calcMedian(ovVals);
    const baseOv = sessionBaseline?.median_overall ?? null;
    const priorSessions = sessionBaseline?.prior_sessions ?? 0;

    const deltaOverall = medOverall !== null && baseOv !== null ? trunc1Dec(medOverall - baseOv) : null;
    const deltaC1 = medC1 !== null && sessionBaseline?.median_c1 != null ? trunc1Dec(medC1 - sessionBaseline.median_c1) : null;
    const deltaC2 = medC2 !== null && sessionBaseline?.median_c2 != null ? trunc1Dec(medC2 - sessionBaseline.median_c2) : null;
    const deltaMt = medMt !== null && sessionBaseline?.median_mt != null ? trunc1Dec(medMt - sessionBaseline.median_mt) : null;

    let tone: 'hard' | 'easy' | 'normal' = 'normal';
    let shortLabel = 'Vừa sức';
    if (deltaOverall !== null && deltaOverall <= -0.8) {
      tone = 'hard';
      shortLabel = 'Đề khó hơn thường lệ';
    } else if (deltaOverall !== null && deltaOverall >= 0.8) {
      tone = 'easy';
      shortLabel = 'Đề dễ hơn thường lệ';
    }

    const deltaStr = deltaOverall !== null
      ? `${deltaOverall >= 0 ? '+' : ''}${format1Dec(deltaOverall)}đ`
      : '';
    const tooltip = baseOv !== null && priorSessions > 0
      ? `Trung vị buổi này: ${format1Dec(medOverall || 0)}đ · Mặt bằng ${priorSessions} buổi trước: ${format1Dec(baseOv)}đ (${deltaStr} — ${shortLabel})`
      : `Trung vị buổi này: ${format1Dec(medOverall || 0)}đ (chưa có buổi trước để so sánh độ khó)`;

    return {
      medC1,
      medC2,
      medMt,
      medOverall,
      baselineOverall: baseOv,
      deltaOverall,
      deltaC1,
      deltaC2,
      deltaMt,
      priorSessions,
      tone,
      shortLabel,
      tooltip,
    };
  }, [attendanceRecords, sessionBaseline]);

  return {
    stats,
    belowAvgData,
    divergenceStudents,
    hasAlerts,
    difficultyContext,
    divInput,
    handleDivChange,
    threshC1Input,
    threshC2Input,
    threshHwInput,
    threshMtInput,
    handleC1Change,
    handleC2Change,
    handleHwChange,
    handleMtChange,
    threshC1,
    threshC2,
    threshHw,
    threshMt,
    divergenceMin,
  };
}
