import { getUnitCurriculum } from '../../../config/moetCurriculum';
import { trunc1Dec } from '../../../utils';

export * from './masteryRateColorConfig';

export interface HeatmapUnit {
  unit_key: string;
  unit_name?: string;
  grammar_topic?: string;
  skill: string;
  unit_id?: string;
  avg_score: number;
  mastery_pct?: number;
  mastered_count?: number;
  student_count?: number;
}

export interface StudentUnitData {
  skill: string;
  unit_name?: string;
  grammar_topic?: string;
  ema_score: number;
  recent_avg?: number;
  consec_pass?: number;
  last_score?: number;
  test_count: number;
  mastery_status: 'mastered' | 'recovered' | 'partial' | 'regressed' | 'not_yet';
  last_tested?: string;
}

export interface HeatmapStudent {
  student_id: number;
  student_name: string;
  nickname: string;
  class_name: string;
  grade?: string;
  units: Record<string, StudentUnitData>;
}

export interface FormattedUnitInfo {
  unitKey: string;
  unitName: string;
  vietnameseTitle: string;
  displayTitle: string;
  fullTitle: string;
  grammarTopic: string;
  grammarTopics: string[];
  grammarSummaryVi: string;
  vocabularyTheme: string;
}

/**
 * Resolves full unit title, English name, specific grammar topic,
 * and Vietnamese title from unitKey, curriculum, and grade.
 */
export function resolveFullUnitInfo(
  unitKey: string,
  backendUnitName?: string,
  grade?: number | string,
  skill?: string,
  backendGrammarTopic?: string
): FormattedUnitInfo {
  const uMatch = unitKey.match(/(?:Unit|Bài)\s*(\d+)/i);
  const uNum = uMatch ? parseInt(uMatch[1], 10) : 0;

  const gMatch = unitKey.match(/\[K?(\d+)\]/i);
  const resolvedGrade = gMatch ? gMatch[1] : (grade ? String(grade).replace(/\D/g, '') : '6');

  const curr = uNum > 0 ? getUnitCurriculum(resolvedGrade || 6, uNum) : null;

  const unitName = backendUnitName || curr?.title || '';
  const vietnameseTitle = curr?.vietnameseTitle || '';

  const grammarTopic = backendGrammarTopic || curr?.grammarTopics?.[0] || curr?.grammarSummaryVi || '';
  const grammarTopics = curr?.grammarTopics || (grammarTopic ? [grammarTopic] : []);
  const grammarSummaryVi = curr?.grammarSummaryVi || grammarTopic || '';
  const vocabularyTheme = curr?.vocabularyTheme || unitName || '';

  // Clean key without [K6] for cleaner inline reading
  const cleanKey = unitKey.replace(/\[K?\d+\]\s*/i, '').trim();

  let displayTitle = cleanKey;
  if (skill === 'grammar' && grammarTopic) {
    displayTitle = `${cleanKey}: ${grammarTopic}`;
  } else if (unitName && !cleanKey.toLowerCase().includes(unitName.toLowerCase())) {
    displayTitle = `${cleanKey}: ${unitName}`;
  }

  let fullTitle = displayTitle;
  if (skill === 'grammar') {
    const detailGrammar = grammarTopic || grammarSummaryVi;
    fullTitle = `${cleanKey} [Ngữ pháp: ${detailGrammar || 'Cốt lõi'}]${vietnameseTitle ? ` (${vietnameseTitle})` : ''}`;
  } else if (vietnameseTitle && !displayTitle.toLowerCase().includes(vietnameseTitle.toLowerCase())) {
    fullTitle = `${displayTitle} (${vietnameseTitle})`;
  }

  return {
    unitKey,
    unitName,
    vietnameseTitle,
    displayTitle,
    fullTitle,
    grammarTopic,
    grammarTopics,
    grammarSummaryVi,
    vocabularyTheme,
  };
}

/**
 * Flat Light UI badges aligned with the 4-tier score palette across the app
 */
export function getBadgeStyle(ema?: number) {
  if (ema === undefined || ema === null || ema < 0) {
    return {
      badgeClass: 'text-slate-300 font-semibold hover:bg-slate-100/80',
      label: '-',
      textColor: 'text-slate-400',
    };
  }
  const score = Number(ema);
  if (score >= 8.0) {
    return {
      badgeClass: 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-black',
      label: trunc1Dec(score),
      textColor: 'text-emerald-700',
    };
  }
  if (score >= 6.5) {
    return {
      badgeClass: 'bg-blue-50 text-blue-700 hover:bg-blue-100 font-extrabold',
      label: trunc1Dec(score),
      textColor: 'text-blue-700',
    };
  }
  if (score >= 5.0) {
    return {
      badgeClass: 'bg-amber-50 text-amber-700 hover:bg-amber-100 font-extrabold',
      label: trunc1Dec(score),
      textColor: 'text-amber-700',
    };
  }
  return {
    badgeClass: 'bg-rose-50 text-rose-700 hover:bg-rose-100 font-black',
    label: trunc1Dec(score),
    textColor: 'text-rose-700',
  };
}

export function getStatusBadge(status?: string, score?: number) {
  if (score === undefined || score === null || score < 0) {
    return {
      label: 'Chưa kiểm tra',
      className: 'bg-slate-100 text-slate-500',
    };
  }
  if (status === 'mastered' || score >= 8.0) {
    return {
      label: 'Nắm Vững',
      className: 'bg-emerald-50 text-emerald-700',
    };
  }
  if (status === 'recovered') {
    return {
      label: 'Đã Đạt (Cải Thiện)',
      className: 'bg-teal-50 text-teal-700',
    };
  }
  if (status === 'regressed') {
    return {
      label: 'Giảm Phong Độ',
      className: 'bg-rose-50 text-rose-700',
    };
  }
  if (status === 'partial' || score >= 6.5) {
    return {
      label: 'Khá Ổn Định',
      className: 'bg-blue-50 text-blue-700',
    };
  }
  if (score >= 5.0) {
    return {
      label: 'Cần Củng Cố',
      className: 'bg-amber-50 text-amber-700',
    };
  }
  return {
    label: 'Cần Phụ Đạo Gấp',
    className: 'bg-rose-50 text-rose-700',
  };
}

export interface ParsedHeatmapUnit {
  unit: HeatmapUnit;
  colKey: string;
  isGrammar: boolean;
  unitLabel: string;
  topicLabel: string;
}

export function parseHeatmapUnits(units: HeatmapUnit[], grade?: string): ParsedHeatmapUnit[] {
  return units.map((u) => {
    const colKey = u.unit_id || `${u.unit_key}__${u.skill}`;
    const info = resolveFullUnitInfo(u.unit_key, u.unit_name, grade, u.skill, u.grammar_topic);
    const isGrammar = u.skill === 'grammar';
    const cleanKey = u.unit_key.replace(/\[K?\d+\]\s*/i, '').trim();
    let unitLabel = cleanKey;
    let topicLabel = u.grammar_topic || '';
    if (cleanKey.includes(':')) {
      const [uPart, gPart] = cleanKey.split(':');
      unitLabel = uPart.trim();
      if (!topicLabel) topicLabel = gPart.trim();
    }
    topicLabel = isGrammar
      ? topicLabel || info.grammarTopic || info.grammarSummaryVi || 'Ngữ pháp'
      : info.unitName || 'Từ vựng';
    return { unit: u, colKey, isGrammar, unitLabel, topicLabel };
  });
}
