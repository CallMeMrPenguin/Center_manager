import type ExcelJS from 'exceljs';
import { API_BASE } from '../../../api';
import { format1Dec, trunc1Dec } from '../../../utils';
import { downloadExcelWorkbook } from '../../../utils/excelTheme';
import { getStudentTier } from '../types';
import { computeStudentOverallScore, computeStudentDiligence } from '../utils';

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
  cmt_simple_nl: string;
  cmt_simple_action: string;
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

export interface EnhanceExcelOptions {
  scopeLabel?: string;
  addCharts?: boolean;
  addHyperlinks?: boolean;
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
  const ema = trunc1Dec(Number(r.ema_level || overall || 0));
  const pi = Math.round(Number(r.performance_index || 0));
  const sd = trunc1Dec(Number(r.std_dev || 0));
  const floorV = trunc1Dec(Number(r.score_floor || 0));
  const ceilV = trunc1Dec(Number(r.score_ceil || 0));
  const predLow = trunc1Dec(Number(r.pred_low || 0));
  const predHigh = trunc1Dec(Number(r.pred_high || 0));
  const predModel = String(r.prediction_model || '').trim();
  const recOverall = Boolean(r.pillar_recovery?.overall?.overcame_low_average);

  // 1. Năng lực: Simplified (no jargon) vs Detailed (EMA, α, PI)
  let cmt_simple_nl = `Năng lực: ${name} chưa có đủ bài kiểm tra trên lớp.`;
  let cmt_nl = cmt_simple_nl;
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
    cmt_simple_nl = `Năng lực: ${format1Dec(overall)}/10 (${tier.title})${skillNote}`;
    const techParts = [
      ema > 0 ? `EMA ${format1Dec(ema)} (α=0.5)` : null,
      pi > 0 ? `PI ${pi}/100` : null,
    ].filter(Boolean);
    const techTag = techParts.length > 0 ? ` · ${techParts.join(' · ')}` : '';
    cmt_nl = `Năng lực: ${format1Dec(overall)}/10 (${tier.title})${techTag}${skillNote}`;
  }

  // 2. Chuyên cần (Detailed mode includes ω weight split)
  const hwPart = diligence.avgHw > 0 ? `, BTVN ${format1Dec(diligence.avgHw)}đ` : '';
  const cmt_cc = `Chuyên cần: ${diligence.label} (${diligence.score}% — đi học ${diligence.attPct}%${hwPart}) · Trọng số Năng lực ω = 30/30/40 (tách BTVN).`;
  const cc_tone: SemanticTone =
    diligence.attPct < 55 || diligence.score < 55
      ? 'rose'
      : diligence.attPct < 80 || diligence.score < 70
      ? 'amber'
      : diligence.score >= 85
      ? 'emerald'
      : 'blue';

  const btvn_tone: SemanticTone = hw > 0 ? scoreTone(hw) : 'blue';

  // 3. Thống kê & Độ ổn định (Detailed mode with σ/SD, Slope, 4-session range, forecast interval & recovery)
  const vEval = r.volatility_eval || (sd <= 1.0 ? 'Ổn định' : sd <= 1.8 ? 'Dao động nhẹ' : 'Dao động cao');
  const slopeStr = slope > 0 ? `+${format1Dec(slope)}` : format1Dec(slope);
  const rangePart =
    floorV > 0 && ceilV > 0
      ? ` · 4 buổi gần nhất ${ceilV > floorV ? `${format1Dec(floorV)}–${format1Dec(ceilV)}đ` : `${format1Dec(floorV)}đ`}`
      : '';
  const predPart =
    predHigh > 0 ? ` · Dự báo ${format1Dec(predLow)}–${format1Dec(predHigh)}đ` : '';
  const recPart = recOverall ? ' · Recovery 3/3 đạt chuẩn' : '';
  const cmt_stab = `Thống kê: σ (SD) = ${format1Dec(sd)} (${vEval}) · Slope ${slopeStr}đ/buổi${rangePart}${predPart}${recPart}.`;
  const stab_tone: SemanticTone =
    sd > 1.8 || slope <= -0.25 ? 'rose' : sd > 1.1 || slope < -0.05 ? 'amber' : 'emerald';

  // 4. Định hướng: Simplified (plain) vs Detailed (with model/recovery tag)
  let actionBody = 'Duy trì luyện đề đều và sửa kỹ các lỗi sai thường gặp.';
  let action_tone: SemanticTone = 'blue';
  if (recOverall) {
    actionBody = 'Đã vượt chuẩn 3 buổi liên tiếp gần nhất — tiếp tục giữ vững phong độ.';
    action_tone = 'emerald';
  } else if (overall > 0 && overall < 5.0) {
    actionBody = 'Ưu tiên phụ đạo nền tảng và trao đổi sớm về lộ trình ôn tập.';
    action_tone = 'rose';
  } else if (slope <= -0.2) {
    actionBody = 'Xu hướng điểm đang giảm — cần kiểm tra lại kiến thức 2–3 buổi gần đây.';
    action_tone = 'rose';
  } else if (diligence.attPct < 85) {
    actionBody = 'Cần khắc phục tình trạng nghỉ học để giữ nhịp ôn tập.';
    action_tone = 'amber';
  } else if (overall >= 8.0) {
    actionBody = 'Phong độ tốt — có thể tăng cường bài tập vận dụng cao.';
    action_tone = 'emerald';
  }
  const cmt_simple_action = `Định hướng: ${actionBody}`;
  const detailTag = recOverall ? 'Recovery 3/3' : predModel || '';
  const cmt_action = detailTag ? `Định hướng (${detailTag}): ${actionBody}` : cmt_simple_action;

  return {
    cmt_nl,
    cmt_cc,
    cmt_stab,
    cmt_action,
    cmt_simple_nl,
    cmt_simple_action,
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
 * frozen student summary card with Chi tiết toggle, live formula Dashboard Charts,
 * and cross-sheet internal hyperlinks).
 * Seamlessly falls back to direct ExcelJS download when outside local desktop mode.
 */
export async function downloadInteractiveRankingsWorkbook(
  workbook: ExcelJS.Workbook,
  filename: string,
  sheets: InteractiveRankingSheetMeta[],
  options?: EnhanceExcelOptions
): Promise<void> {
  const addCharts = Boolean(options?.addCharts);
  const addHyperlinks = Boolean(options?.addHyperlinks);
  const hasWork = (sheets && sheets.length > 0) || addCharts || addHyperlinks;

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
