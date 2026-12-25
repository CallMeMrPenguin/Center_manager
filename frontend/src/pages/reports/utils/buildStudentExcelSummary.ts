import type ExcelJS from 'exceljs';
import { API_BASE } from '../../../api';
import { format1Dec, trunc1Dec } from '../../../utils';
import { downloadExcelWorkbook } from '../../../utils/excelTheme';
import { getStudentTier } from '../types';
import { computeStudentOverallScore, computeStudentDiligence } from '../utils';
import type { HeatmapUnit, HeatmapStudent } from '../components/heatmapUtils';

export type SemanticTone = 'emerald' | 'blue' | 'amber' | 'rose';

export interface InteractiveStudentCardRow {
  name: string;
  class_name: string;
  rank_str: string;
  nang_luc: string;
  chuyen_can: string;
  vocab: string;
  grammar: string;
  btvn: string;
  mock_test: string;
  trend: string;
  volatility: string;
  skills_summary: string;
  cmt_nl: string;
  cmt_cc: string;
  cmt_stab: string;
  cmt_action: string;
  nl_tone: SemanticTone;
  cc_tone: SemanticTone;
  btvn_tone: SemanticTone;
  stab_tone: SemanticTone;
  action_tone: SemanticTone;
  comment: string;
}

export interface InteractiveRankingSheetMeta {
  sheet_name: string;
  header_row: number;
  row_count: number;
  col_count: number;
  name_col_index: number;
  students: InteractiveStudentCardRow[];
}

export interface MasteryPivotRow {
  student_name: string;
  class_name: string;
  unit: string;
  skill: string;
  score: number;
  status: string;
  test_count: number;
}

export interface EnhanceExcelOptions {
  masteryPivotRows?: MasteryPivotRow[];
  scopeLabel?: string;
  addCharts?: boolean;
  addHyperlinks?: boolean;
}

const MASTERY_STATUS_VI: Record<string, string> = {
  mastered: 'Nắm vững',
  recovered: 'Đã phục hồi',
  partial: 'Cần củng cố',
  regressed: 'Giảm sút',
  not_yet: 'Chưa đạt',
};

export function buildMasteryPivotRows(
  units: HeatmapUnit[],
  students: HeatmapStudent[],
  fallbackClassName?: string
): MasteryPivotRow[] {
  const rows: MasteryPivotRow[] = [];
  if (!units || !students) return rows;

  for (const st of students) {
    const stName = `${st.student_name}${st.nickname ? ` (${st.nickname})` : ''}`;
    const clsName = st.class_name || fallbackClassName || 'Lớp Học';
    for (const u of units) {
      const colKey = u.unit_id || `${u.unit_key}__${u.skill}`;
      const uData = st.units?.[colKey] || st.units?.[u.unit_key];
      const ema = uData?.ema_score;
      if (ema === undefined || ema === null || ema < 0) continue;

      const score = trunc1Dec(Number(ema));
      const cleanUnit = (u.unit_key || '').replace(/\[K?\d+\]\s*/i, '').trim() || u.unit_name || 'Unit';
      const skillLabel = u.skill === 'grammar' ? 'Ngữ Pháp' : 'Từ Vựng';
      const rawStatus = uData?.mastery_status || '';
      const status =
        MASTERY_STATUS_VI[rawStatus] ||
        (score >= 8.0 ? 'Nắm vững' : score >= 6.5 ? 'Đạt' : score >= 5.0 ? 'Cần củng cố' : 'Chưa đạt');

      rows.push({
        student_name: stName,
        class_name: clsName,
        unit: cleanUnit,
        skill: skillLabel,
        score,
        status,
        test_count: Number(uData?.test_count || 1),
      });
    }
  }
  return rows;
}

function scoreTone(val: number): SemanticTone {
  if (val >= 8.0) return 'emerald';
  if (val >= 6.5) return 'blue';
  if (val >= 5.0) return 'amber';
  return 'rose';
}

function buildStudentStructuredSummary(
  r: any,
  overall: number,
  diligence: ReturnType<typeof computeStudentDiligence>
) {
  const name = r.full_name || 'Học sinh';
  const c1 = trunc1Dec(Number(r.avg_vocab ?? r.avg_check_1 ?? 0));
  const c2 = trunc1Dec(Number(r.avg_grammar ?? r.avg_check_2 ?? 0));
  const hw = trunc1Dec(Number(r.avg_homework ?? r.avg_homework_1 ?? 0));
  const mt = trunc1Dec(Number(r.avg_mock_test ?? r.mock_test ?? 0));
  const slope = trunc1Dec(Number(r.trend_slope || 0));
  const sd = trunc1Dec(Number(r.std_dev || 0));
  const floorV = trunc1Dec(Number(r.score_floor || 0));
  const ceilV = trunc1Dec(Number(r.score_ceil || 0));
  const predLow = trunc1Dec(Number(r.pred_low || 0));
  const predHigh = trunc1Dec(Number(r.pred_high || 0));

  // 1. Năng lực line + tone
  let cmt_nl = `Năng lực: ${name} chưa có đủ bài kiểm tra trên lớp.`;
  let nl_tone: SemanticTone = 'blue';
  if (overall > 0) {
    const tier = getStudentTier(overall);
    nl_tone = scoreTone(overall);
    const parts = [
      c1 > 0 ? { k: 'Từ Vựng', v: c1 } : null,
      c2 > 0 ? { k: 'Ngữ Pháp', v: c2 } : null,
      mt > 0 ? { k: 'Luyện Đề', v: mt } : null,
    ].filter((x): x is { k: string; v: number } => Boolean(x));
    const sorted = [...parts].sort((a, b) => b.v - a.v);
    const best = sorted[0];
    const weak = sorted[sorted.length - 1];
    const skillNote =
      best && weak && best.k !== weak.k && best.v - weak.v >= 0.8
        ? ` — Mạnh ${best.k} (${format1Dec(best.v)}đ), cần củng cố ${weak.k} (${format1Dec(weak.v)}đ).`
        : ' — Các mảng kiểm tra đồng đều.';
    cmt_nl = `Năng lực: ${format1Dec(overall)}/10 (${tier.title})${skillNote}`;
  }

  // 2. Chuyên cần line + tone
  const hwPart = diligence.avgHw > 0 ? `, BTVN ${format1Dec(diligence.avgHw)}đ` : '';
  const cmt_cc = `Chuyên cần: ${diligence.label} (${diligence.score}% — đi học ${diligence.attPct}%${hwPart}).`;
  const cc_tone: SemanticTone =
    diligence.attPct < 55 || diligence.score < 55
      ? 'rose'
      : diligence.attPct < 80 || diligence.score < 70
      ? 'amber'
      : diligence.score >= 85
      ? 'emerald'
      : 'blue';

  const btvn_tone: SemanticTone = hw > 0 ? scoreTone(hw) : 'blue';

  // 3. Độ ổn định (#6 numbers + evaluation) + tone
  const vEval = r.volatility_eval || (sd <= 1.0 ? 'Ổn định' : sd <= 1.8 ? 'Dao động nhẹ' : 'Dao động cao');
  let cmt_stab = `Độ ổn định: ${vEval}${sd > 0 ? ` (lệch chuẩn ${format1Dec(sd)})` : ''}.`;
  if (floorV > 0 && ceilV > 0) {
    const rangeTxt = ceilV > floorV ? `${format1Dec(floorV)}–${format1Dec(ceilV)}đ` : `${format1Dec(floorV)}đ`;
    const predTxt = predHigh > 0 ? `, dự báo ${format1Dec(predLow)}–${format1Dec(predHigh)}đ` : '';
    cmt_stab = `Độ ổn định: ${vEval} (lệch chuẩn ${format1Dec(sd)}, 4 buổi gần nhất ${rangeTxt}${predTxt}).`;
  }
  const stab_tone: SemanticTone =
    sd > 1.8 || slope <= -0.25 ? 'rose' : sd > 1.1 || slope < -0.05 ? 'amber' : 'emerald';

  // 4. Định hướng action line + tone
  const recOverall = r.pillar_recovery?.overall?.overcame_low_average;
  let cmt_action = 'Định hướng: Duy trì luyện đề đều và sửa kỹ các lỗi sai thường gặp.';
  let action_tone: SemanticTone = 'blue';
  if (recOverall) {
    cmt_action = 'Định hướng: Đã vượt chuẩn 3 buổi liên tiếp gần nhất — tiếp tục giữ vững phong độ.';
    action_tone = 'emerald';
  } else if (overall > 0 && overall < 5.0) {
    cmt_action = 'Định hướng: Ưu tiên phụ đạo nền tảng và trao đổi sớm về lộ trình ôn tập.';
    action_tone = 'rose';
  } else if (slope <= -0.2) {
    cmt_action = 'Định hướng: Xu hướng điểm đang giảm — cần kiểm tra lại kiến thức 2–3 buổi gần đây.';
    action_tone = 'rose';
  } else if (diligence.attPct < 85) {
    cmt_action = 'Định hướng: Cần khắc phục tình trạng nghỉ học để giữ nhịp ôn tập.';
    action_tone = 'amber';
  } else if (overall >= 8.0) {
    cmt_action = 'Định hướng: Phong độ tốt — có thể tăng cường bài tập vận dụng cao.';
    action_tone = 'emerald';
  }

  return {
    cmt_nl,
    cmt_cc,
    cmt_stab,
    cmt_action,
    nl_tone,
    cc_tone,
    btvn_tone,
    stab_tone,
    action_tone,
    comment: [cmt_nl, cmt_cc, cmt_stab, cmt_action].join('\n'),
  };
}

export function buildInteractiveStudentCardRows(items: any[]): InteractiveStudentCardRow[] {
  return items.map((r, idx) => {
    const overall = computeStudentOverallScore(r);
    const tier = overall > 0 ? getStudentTier(overall) : null;
    const diligence = computeStudentDiligence(r);
    const c1 = Number(r.avg_vocab ?? r.avg_check_1 ?? 0);
    const c2 = Number(r.avg_grammar ?? r.avg_check_2 ?? 0);
    const hw = Number(r.avg_homework ?? r.avg_homework_1 ?? 0);
    const mt = Number(r.avg_mock_test ?? r.mock_test ?? 0);
    const slope = Number(r.trend_slope || 0);
    const sd = trunc1Dec(Number(r.std_dev || 0));
    const vEval = r.volatility_eval || (sd <= 1.0 ? 'Ổn định' : sd <= 1.8 ? 'Dao động nhẹ' : 'Dao động cao');
    const structured = buildStudentStructuredSummary(r, overall, diligence);

    const skillChips = [
      c1 > 0 ? `TV ${format1Dec(c1)}` : null,
      c2 > 0 ? `NP ${format1Dec(c2)}` : null,
      mt > 0 ? `LĐ ${format1Dec(mt)}` : null,
    ].filter(Boolean);

    return {
      name: `${r.full_name}${r.nickname ? ` (${r.nickname})` : ''}`,
      class_name: r.class_name || '-',
      rank_str: overall > 0 ? `#${idx + 1} · ${tier?.title || ''}` : `#${idx + 1}`,
      nang_luc: overall > 0 ? `${format1Dec(overall)}/10` : '-',
      chuyen_can: `${diligence.attPct}% (${diligence.label})`,
      vocab: c1 > 0 ? format1Dec(c1) : '-',
      grammar: c2 > 0 ? format1Dec(c2) : '-',
      btvn: hw > 0 ? format1Dec(hw) : '-',
      mock_test: mt > 0 ? format1Dec(mt) : '-',
      trend: slope > 0 ? `+${format1Dec(slope)}/buổi` : `${format1Dec(slope)}/buổi`,
      volatility: sd > 0 ? `${vEval} (${format1Dec(sd)})` : vEval,
      skills_summary: skillChips.length > 0 ? skillChips.join(' · ') : '-',
      ...structured,
    };
  });
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Enhances an ExcelJS workbook on the local desktop backend (native per-row checkboxes,
 * frozen student summary card with Chi tiết toggle, Mastery PivotTable + PivotChart,
 * live formula Dashboard Charts, and cross-sheet internal hyperlinks).
 * Seamlessly falls back to direct ExcelJS download when outside local desktop mode.
 */
export async function downloadInteractiveRankingsWorkbook(
  workbook: ExcelJS.Workbook,
  filename: string,
  sheets: InteractiveRankingSheetMeta[],
  options?: EnhanceExcelOptions
): Promise<void> {
  const masteryPivotRows = options?.masteryPivotRows || [];
  const addCharts = Boolean(options?.addCharts);
  const addHyperlinks = Boolean(options?.addHyperlinks);
  const hasWork =
    (sheets && sheets.length > 0) ||
    masteryPivotRows.length > 0 ||
    addCharts ||
    addHyperlinks;

  if (!hasWork) {
    await downloadExcelWorkbook(workbook, filename);
    return;
  }
  try {
    const rawBuffer = await workbook.xlsx.writeBuffer();
    const bytes = new Uint8Array(rawBuffer as ArrayBuffer);
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('cm_auth_token') : null;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${API_BASE}/api/reports/enhance-rankings-excel`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        xlsx_base64: uint8ToBase64(bytes),
        sheets: sheets || [],
        mastery_pivot_rows: masteryPivotRows,
        scope_label: options?.scopeLabel || '',
        add_charts: addCharts,
        add_hyperlinks: addHyperlinks,
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    console.warn('Interactive Excel enhancement unavailable, using standard ExcelJS export:', err);
    await downloadExcelWorkbook(workbook, filename);
  }
}
