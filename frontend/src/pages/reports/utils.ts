import { WarningSettings } from './types';
import { trunc1Dec } from '../../utils';

export interface StandardMoetPhase {
  id: string;
  db_id?: number;
  phase_name: string;
  from_date: string;
  to_date: string;
  is_standard: boolean;
}

export const DEFAULT_WARNING_SETTINGS: WarningSettings = {
  absentPct: 15,
  consecutiveAbsent: 2,
  trendThreshold: -0.2
};

export const getSavedWarningSettings = (): WarningSettings => {
  try {
    const raw = localStorage.getItem('cm_reports_warning_settings');
    if (raw) return { ...DEFAULT_WARNING_SETTINGS, ...JSON.parse(raw) };
  } catch { }
  return DEFAULT_WARNING_SETTINGS;
};

// Academic year starts on June 1st (01/06)
export const getCurrentAcademicYear = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  if (month >= 6) {
    return `${year}-${year + 1}`;
  } else {
    return `${year - 1}-${year}`;
  }
};

// Only generate existing/historical academic years up to current year, no future placeholder years
export const generateAcademicYears = (sessionRecords?: any[]): string[] => {
  const current = getCurrentAcademicYear();
  const yearsSet = new Set<string>();
  yearsSet.add(current);

  if (sessionRecords && sessionRecords.length > 0) {
    sessionRecords.forEach(r => {
      if (r.date) {
        const parts = r.date.split(/[-\/]/);
        if (parts.length >= 2) {
          const y = parseInt(parts[0], 10);
          const m = parseInt(parts[1], 10);
          if (y && m) {
            const acad = m >= 6 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
            yearsSet.add(acad);
          }
        }
      }
    });
  }

  return Array.from(yearsSet).sort();
};

export const getStandardMoetPhases = (academicYear: string): StandardMoetPhase[] => {
  let startYear = 2026;
  try {
    const parts = academicYear.split('-');
    if (parts.length >= 2) startYear = parseInt(parts[0], 10);
  } catch { }
  const endYear = startYear + 1;

  const defaultPhases: StandardMoetPhase[] = [
    {
      id: `moet-full-${academicYear}`,
      phase_name: `Cả Năm Học (${academicYear})`,
      from_date: `${startYear}-06-01`,
      to_date: `${endYear}-05-31`,
      is_standard: true,
    },
    {
      id: `moet-hk1-${academicYear}`,
      phase_name: 'Học Kỳ I',
      from_date: `${startYear}-09-05`,
      to_date: `${endYear}-01-15`,
      is_standard: true,
    },
    {
      id: `moet-mid-hk1-${academicYear}`,
      phase_name: 'Giữa Học Kỳ I',
      from_date: `${startYear}-09-05`,
      to_date: `${startYear}-11-05`,
      is_standard: true,
    },
    {
      id: `moet-end-hk1-${academicYear}`,
      phase_name: 'Cuối Học Kỳ I',
      from_date: `${startYear}-11-06`,
      to_date: `${endYear}-01-15`,
      is_standard: true,
    },
    {
      id: `moet-hk2-${academicYear}`,
      phase_name: 'Học Kỳ II',
      from_date: `${endYear}-01-16`,
      to_date: `${endYear}-05-31`,
      is_standard: true,
    },
    {
      id: `moet-mid-hk2-${academicYear}`,
      phase_name: 'Giữa Học Kỳ II',
      from_date: `${endYear}-01-16`,
      to_date: `${endYear}-03-31`,
      is_standard: true,
    },
    {
      id: `moet-end-hk2-${academicYear}`,
      phase_name: 'Cuối Học Kỳ II',
      from_date: `${endYear}-04-01`,
      to_date: `${endYear}-05-31`,
      is_standard: true,
    },
  ];

  try {
    const raw = localStorage.getItem(`cm_phase_overrides_${academicYear}`);
    if (raw) {
      const overrides = JSON.parse(raw);
      return defaultPhases.map(p => {
        if (overrides[p.id]) {
          return { ...p, ...overrides[p.id] };
        }
        return p;
      });
    }
  } catch { }

  return defaultPhases;
};

export const savePhaseOverride = (
  academicYear: string,
  phaseId: string,
  data: { from_date: string; to_date: string; phase_name?: string }
) => {
  try {
    const key = `cm_phase_overrides_${academicYear}`;
    const raw = localStorage.getItem(key);
    const overrides = raw ? JSON.parse(raw) : {};
    overrides[phaseId] = { ...overrides[phaseId], ...data };
    localStorage.setItem(key, JSON.stringify(overrides));
  } catch { }
};

export const resetPhaseOverride = (academicYear: string, phaseId: string) => {
  try {
    const key = `cm_phase_overrides_${academicYear}`;
    const raw = localStorage.getItem(key);
    if (raw) {
      const overrides = JSON.parse(raw);
      delete overrides[phaseId];
      localStorage.setItem(key, JSON.stringify(overrides));
    }
  } catch { }
};

export const formatFullDate = (dStr: string): string => {
  if (!dStr) return '';
  const parts = dStr.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return dStr;
};

export const formatSessionDate = (fullDateStr: string): string => {
  if (!fullDateStr) return '';
  try {
    const trimmed = fullDateStr.trim();
    if (trimmed.includes('-')) {
      const parts = trimmed.split(/[\sT]+/);
      const dateParts = parts[0].split('-');
      if (dateParts.length >= 3) {
        const dd = dateParts[2].padStart(2, '0');
        const mm = dateParts[1].padStart(2, '0');
        const yy = dateParts[0].slice(-2);
        const dateFormatted = `${dd}/${mm}/${yy}`;
        if (parts[1]) {
          const timeParts = parts[1].split(':');
          const hh = (timeParts[0] || '00').padStart(2, '0');
          const min = (timeParts[1] || '00').padStart(2, '0');
          const ss = (timeParts[2] || '00').split('.')[0].padStart(2, '0');
          return `${hh}:${min}:${ss} ${dateFormatted}`;
        }
        return dateFormatted;
      }
    }
    if (trimmed.includes('/')) {
      const parts = trimmed.split('/');
      if (parts.length === 3) {
        return `${parts[0].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[2].slice(-2)}`;
      }
    }
  } catch {
    // fallback
  }
  return fullDateStr;
};

export const computeClassAnalyticsSd = (records: any[]): number => {
  if (!records || records.length === 0) return 0.0;
  const c1_list: number[] = [];
  const c2_list: number[] = [];
  const hw_list: number[] = [];
  const mt_list: number[] = [];

  records.forEach(r => {
    const st = r.status || 'Có mặt';
    if (st === 'Vắng mặt' || st === 'Nghỉ học') return;
    const c1 = Number(r.check_1 || 0);
    const c2 = Number(r.check_2 || 0);
    const hw = Number(r.homework || 0);
    const mt = Number(r.mock_test || 0);
    if (c1 > 0) c1_list.push(c1);
    if (c2 > 0) c2_list.push(c2);
    if (hw > 0) hw_list.push(hw);
    if (mt > 0) mt_list.push(mt);
  });

  const getFittedEma = (vals: number[]): number[] => {
    if (vals.length === 0) return [];
    let ema = vals[0];
    return vals.map(v => {
      ema = 0.5 * v + 0.5 * ema;
      return trunc1Dec(Math.max(0, Math.min(10, ema)));
    });
  };

  const calcResidualSd = (vals: number[]): number => {
    if (vals.length < 2) return 0.0;
    const fitted = getFittedEma(vals);
    const v = vals.reduce((sum, val, idx) => sum + Math.pow(val - fitted[idx], 2), 0) / vals.length;
    return Math.sqrt(v);
  };

  const sd_c1 = calcResidualSd(c1_list);
  const sd_c2 = calcResidualSd(c2_list);
  const sd_hw = calcResidualSd(hw_list);
  const sd_mt = calcResidualSd(mt_list);

  let w_sum = 0.0;
  let w_tot = 0.0;
  if (c1_list.length > 0) { w_sum += sd_c1 * 0.30; w_tot += 0.30; }
  if (c2_list.length > 0) { w_sum += sd_c2 * 0.30; w_tot += 0.30; }
  if (mt_list.length > 0) { w_sum += sd_mt * 0.40; w_tot += 0.40; }

  return w_tot > 0 ? trunc1Dec(w_sum / w_tot) : 0.0;
};

/**
 * Part 1 (Năng lực): purely timed/independent checks (Từ Vựng 30%, Ngữ Pháp 30%, Luyện Đề 40%).
 * BTVN is excluded from Năng lực and tracked under Part 2 (Chuyên cần).
 */
export const computeStudentOverallScore = (r: any): number => {
  if (!r) return 0;
  const v = Number(r.avg_vocab ?? r.avg_check_1 ?? 0);
  const g = Number(r.avg_grammar ?? r.avg_check_2 ?? 0);
  const mt = Number(r.avg_mock_test ?? r.mock_test ?? 0);

  let wSum = 0;
  let wTot = 0;
  if (v > 0) { wSum += v * 0.30; wTot += 0.30; }
  if (g > 0) { wSum += g * 0.30; wTot += 0.30; }
  if (mt > 0) { wSum += mt * 0.40; wTot += 0.40; }

  if (wTot === 0) {
    if (r.academic_score !== undefined && Number(r.academic_score) > 0) {
      return trunc1Dec(Number(r.academic_score));
    }
    if (r.overallAvg !== undefined && Number(r.overallAvg) > 0) {
      return trunc1Dec(Number(r.overallAvg));
    }
    if (r.overall_avg !== undefined && Number(r.overall_avg) > 0) {
      return trunc1Dec(Number(r.overall_avg));
    }
    if (r.ema_level !== undefined && Number(r.ema_level) > 0) {
      return trunc1Dec(Number(r.ema_level));
    }
    return 0;
  }

  return trunc1Dec(wSum / wTot);
};

/**
 * Part 2 (Chuyên cần): attendance rate + BTVN average (separate from Năng lực).
 */
export const computeStudentDiligence = (r: any): {
  attPct: number;
  avgHw: number;
  score: number;
  label: string;
} => {
  const total = Number(r?.total_sessions ?? 0);
  const present = Number(r?.present_count ?? 0);
  const attPct = total > 0 ? Math.round((present / total) * 100) : 100;
  const avgHw = trunc1Dec(Number(r?.avg_homework ?? r?.avg_homework_1 ?? 0));
  const rawScore = r?.diligence_score != null
    ? Number(r.diligence_score)
    : (avgHw > 0 ? attPct * 0.6 + avgHw * 10 * 0.4 : attPct);
  const score = Math.round(Math.max(0, Math.min(100, rawScore)));
  const label = r?.diligence_label || (
    score >= 85 ? 'Tốt' : score >= 70 ? 'Khá' : score >= 55 ? 'Cần nhắc' : 'Thấp'
  );
  return { attPct, avgHw, score, label };
};
