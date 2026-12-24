import type ExcelJS from 'exceljs';
import { API_BASE } from '../../../api';
import { format1Dec, trunc1Dec } from '../../../utils';
import { downloadExcelWorkbook } from '../../../utils/excelTheme';
import { getStudentTier } from '../types';
import { computeStudentOverallScore, computeStudentDiligence } from '../utils';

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

function buildStudentPlainComment(r: any, overall: number, diligence: ReturnType<typeof computeStudentDiligence>): string {
  const name = r.full_name || 'Học sinh';
  const c1 = trunc1Dec(Number(r.avg_vocab ?? r.avg_check_1 ?? 0));
  const c2 = trunc1Dec(Number(r.avg_grammar ?? r.avg_check_2 ?? 0));
  const mt = trunc1Dec(Number(r.avg_mock_test ?? r.mock_test ?? 0));
  const slope = trunc1Dec(Number(r.trend_slope || 0));
  const sd = trunc1Dec(Number(r.std_dev || 0));
  const floorV = trunc1Dec(Number(r.score_floor || 0));
  const ceilV = trunc1Dec(Number(r.score_ceil || 0));
  const predLow = trunc1Dec(Number(r.pred_low || 0));
  const predHigh = trunc1Dec(Number(r.pred_high || 0));

  const lines: string[] = [];

  if (overall > 0) {
    const tier = getStudentTier(overall);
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
        ? ` Nổi bật ${best.k} (${format1Dec(best.v)}đ), cần củng cố ${weak.k} (${format1Dec(weak.v)}đ).`
        : '';
    lines.push(`- Năng lực: ${format1Dec(overall)}/10 (${tier.title}).${skillNote}`);
  } else {
    lines.push(`- Năng lực: ${name} chưa có đủ bài kiểm tra trên lớp.`);
  }

  // Part 2: Chuyên cần (Attendance + BTVN)
  const hwPart = diligence.avgHw > 0 ? `, BTVN ${format1Dec(diligence.avgHw)}đ` : '';
  lines.push(`- Chuyên cần: ${diligence.label} (${diligence.score}% — đi học ${diligence.attPct}%${hwPart}).`);

  // #6 Volatility & range inside comment
  if (floorV > 0 && ceilV > 0) {
    const rangeTxt = ceilV > floorV ? `${format1Dec(floorV)}–${format1Dec(ceilV)}đ` : `${format1Dec(floorV)}đ`;
    const predTxt = predHigh > 0 ? `, dự báo ${format1Dec(predLow)}–${format1Dec(predHigh)}đ` : '';
    const vEval = r.volatility_eval || (sd <= 1.0 ? 'Ổn định' : sd <= 1.8 ? 'Dao động nhẹ' : 'Dao động cao');
    lines.push(`- Độ ổn định: ${vEval} (lệch chuẩn ${format1Dec(sd)}, 4 buổi gần nhất ${rangeTxt}${predTxt}).`);
  }

  // Action recommendation
  const recOverall = r.pillar_recovery?.overall?.overcame_low_average;
  if (recOverall) {
    lines.push('- Định hướng: Đã vượt chuẩn 3 buổi liên tiếp gần nhất — tiếp tục giữ vững phong độ.');
  } else if (overall > 0 && overall < 5.0) {
    lines.push('- Định hướng: Ưu tiên phụ đạo nền tảng và trao đổi trực tiếp với phụ huynh.');
  } else if (slope <= -0.2) {
    lines.push('- Định hướng: Xu hướng điểm đang giảm — cần kiểm tra lại kiến thức 2–3 buổi gần đây.');
  } else if (diligence.attPct < 85) {
    lines.push('- Định hướng: Cần khắc phục tình trạng nghỉ học để giữ nhịp ôn tập.');
  } else if (overall >= 8.0) {
    lines.push('- Định hướng: Phong độ tốt — có thể tăng cường bài tập vận dụng cao.');
  } else {
    lines.push('- Định hướng: Duy trì luyện đề đều và sửa kỹ các lỗi sai thường gặp.');
  }

  return lines.join('\n');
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

    return {
      name: `${r.full_name}${r.nickname ? ` (${r.nickname})` : ''}`,
      class_name: r.class_name || '-',
      rank_str: overall > 0 ? `#${idx + 1} · ${tier?.title || ''}` : `#${idx + 1}`,
      nang_luc: overall > 0 ? `${format1Dec(overall)} / 10` : '-',
      chuyen_can: `${diligence.attPct}% (${diligence.label})`,
      vocab: c1 > 0 ? format1Dec(c1) : '-',
      grammar: c2 > 0 ? format1Dec(c2) : '-',
      btvn: hw > 0 ? format1Dec(hw) : '-',
      mock_test: mt > 0 ? format1Dec(mt) : '-',
      trend: slope > 0 ? `+${format1Dec(slope)}/buổi` : `${format1Dec(slope)}/buổi`,
      volatility: sd > 0 ? `${vEval} (${format1Dec(sd)})` : vEval,
      comment: buildStudentPlainComment(r, overall, diligence),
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
 * Enhances an ExcelJS workbook on the local desktop backend (adds native Table + Slicer +
 * free-floating live Linked Picture Student Summary Card) and downloads the .xlsx file.
 * Seamlessly falls back to direct ExcelJS download when running outside local desktop mode.
 */
export async function downloadInteractiveRankingsWorkbook(
  workbook: ExcelJS.Workbook,
  filename: string,
  sheets: InteractiveRankingSheetMeta[]
): Promise<void> {
  if (!sheets || sheets.length === 0) {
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
        sheets,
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
    console.warn('Interactive Excel slicer enhancement unavailable, using standard ExcelJS export:', err);
    await downloadExcelWorkbook(workbook, filename);
  }
}
