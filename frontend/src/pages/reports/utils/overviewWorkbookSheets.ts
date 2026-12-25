import type ExcelJS from 'exceljs';
import { format1Dec, trunc1Dec } from '../../../utils';
import { computeStudentOverallScore } from '../utils';
import { getStudentTier } from '../types';
import {
  EXCEL_FONT,
  EXCEL_COLORS,
  safeWorksheetName,
  solidFill,
  bottomHairline,
  configureMinimalSheet,
  writeTitleBanner,
  writeKpiStrip,
  styleTableHeaderRow,
  applyScoreCellStyle,
  applySemanticTextStyle,
  applyTrendCellStyle,
  writeCommentaryBlock,
} from '../../../utils/excelTheme';
import {
  buildRankingsCommentary,
  buildGroupingCommentary,
} from './reportExportCommentary';
import {
  buildInteractiveStudentCardRows,
  InteractiveRankingSheetMeta,
} from './buildStudentExcelSummary';

export { appendFluctuationsSheet, appendHistorySheet } from './overviewHistorySheets';

const GROUP_TIERS = [
  { id: 'tier-gioi', title: 'Giỏi', subtitle: '≥ 8.0 điểm', advice: 'Luyện đề phân hóa chuyên sâu & nâng cao tư duy.', bg: EXCEL_COLORS.emeraldBg, text: EXCEL_COLORS.emeraldText, match: (s: number) => s >= 8.0 },
  { id: 'tier-kha', title: 'Khá', subtitle: '6.5 – 7.9 điểm', advice: 'Rèn tốc độ giải đề & củng cố kiến thức vững chắc.', bg: EXCEL_COLORS.blueBg, text: EXCEL_COLORS.blueText, match: (s: number) => s >= 6.5 && s < 8.0 },
  { id: 'tier-tb', title: 'Trung Bình', subtitle: '5.0 – 6.4 điểm', advice: 'Sửa lỗi sai cơ bản & tăng cường bài tập nền tảng.', bg: EXCEL_COLORS.amberBg, text: EXCEL_COLORS.amberText, match: (s: number) => s >= 5.0 && s < 6.5 },
  { id: 'tier-yeu', title: 'Yếu', subtitle: '3.5 – 4.9 điểm', advice: 'Giảng lại lý thuyết cốt lõi & kèm sát từng buổi.', bg: EXCEL_COLORS.orangeBg, text: EXCEL_COLORS.orangeText, match: (s: number) => s >= 3.5 && s < 5.0 },
  { id: 'tier-kem', title: 'Kém', subtitle: '< 3.5 điểm', advice: 'Trao đổi phụ huynh & lên lộ trình phụ đạo khẩn cấp.', bg: EXCEL_COLORS.roseBg, text: EXCEL_COLORS.roseText, match: (s: number) => s < 3.5 },
];

export function appendRankingsSheet(
  workbook: ExcelJS.Workbook,
  usedNames: Set<string>,
  opts: { titleScope: string; items: any[]; includeClassCol: boolean; nowStr: string }
): InteractiveRankingSheetMeta | null {
  const { titleScope, items, includeClassCol, nowStr } = opts;
  if (!items || items.length === 0) return null;

  const sheetName = safeWorksheetName('Bảng Xếp Hạng', usedNames);
  const ws = workbook.addWorksheet(sheetName);
  const headers = includeClassCol
    ? ['Chọn', 'STT', 'Họ và Tên', 'Lớp', 'Chuyên cần', 'Từ Vựng', 'Ngữ Pháp', 'BTVN', 'Luyện Đề', 'Xu Hướng', 'Năng lực', 'Xếp Hạng']
    : ['Chọn', 'STT', 'Họ và Tên', 'Chuyên cần', 'Từ Vựng', 'Ngữ Pháp', 'BTVN', 'Luyện Đề', 'Xu Hướng', 'Năng lực', 'Xếp Hạng'];

  const sorted = [...items].sort((a, b) => {
    const sa = computeStudentOverallScore(a);
    const sb = computeStudentOverallScore(b);
    return sb !== sa ? sb - sa : (b.present_count || 0) - (a.present_count || 0);
  });

  const rowsData = sorted.map((r, idx) => {
    const total = r.total_sessions ?? 0;
    const present = r.present_count ?? 0;
    const pct = total > 0 ? `${Math.round((present / total) * 100)}%` : '100%';
    const c1 = Number(r.avg_vocab ?? r.avg_check_1 ?? 0);
    const c2 = Number(r.avg_grammar ?? r.avg_check_2 ?? 0);
    const hw = Number(r.avg_homework ?? r.avg_homework_1 ?? 0);
    const mt = Number(r.avg_mock_test ?? 0);
    const slope = Number(r.trend_slope || 0);
    const avg = computeStudentOverallScore(r);
    const tier = avg > 0 ? getStudentTier(avg) : null;
    return [
      false,
      idx + 1,
      `${r.full_name}${r.nickname ? ` (${r.nickname})` : ''}`,
      ...(includeClassCol ? [r.class_name || '-'] : []),
      pct,
      c1 > 0 ? trunc1Dec(c1) : '-',
      c2 > 0 ? trunc1Dec(c2) : '-',
      hw > 0 ? trunc1Dec(hw) : '-',
      mt > 0 ? trunc1Dec(mt) : '-',
      slope > 0 ? `+${format1Dec(slope)}/buổi` : `${format1Dec(slope)}/buổi`,
      avg > 0 ? trunc1Dec(avg) : '-',
      tier ? `${tier.name} (${tier.title})` : 'Chưa xếp hạng',
    ];
  });

  const colCount = headers.length;
  const colWidths = headers.map((h) => {
    const k = h.toLowerCase();
    if (k === 'chọn') return 6.5;
    if (k === 'stt') return 7.5;
    if (k === 'họ và tên') return 20;
    if (k === 'lớp') return 11;
    if (k === 'chuyên cần') return 12;
    if (k === 'xu hướng') return 12.5;
    if (k === 'xếp hạng') return 21;
    if (k === 'btvn') return 9;
    return 10.5;
  });
  colWidths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  const scored = sorted.map((r) => computeStudentOverallScore(r)).filter((v) => v > 0);
  const avgAll = scored.length > 0 ? trunc1Dec(scored.reduce((a, b) => a + b, 0) / scored.length) : 0;
  const gioiCnt = scored.filter((v) => v >= 8.0).length;
  const riskCnt = scored.filter((v) => v < 5.0).length;

  const kpiStart = writeTitleBanner(
    ws,
    `BẢNG XẾP HẠNG HỌC SINH — ${titleScope.toUpperCase()}`,
    `Xuất lúc ${nowStr}   ·   Tổng: ${sorted.length} học sinh`,
    colCount
  );
  const headerRowNum = writeKpiStrip(
    ws,
    kpiStart,
    [
      { label: 'Tổng học sinh', value: `${sorted.length} HS`, color: EXCEL_COLORS.ink },
      { label: 'Điểm TB chung', value: avgAll > 0 ? `${format1Dec(avgAll)} / 10` : '-', color: EXCEL_COLORS.blueText, bg: EXCEL_COLORS.blueBg },
      { label: 'Giỏi (≥ 8.0)', value: `${gioiCnt} HS`, color: EXCEL_COLORS.emeraldText, bg: EXCEL_COLORS.emeraldBg },
      { label: 'Cần bổ trợ (<5.0)', value: `${riskCnt} HS`, color: riskCnt > 0 ? EXCEL_COLORS.roseText : EXCEL_COLORS.muted, bg: riskCnt > 0 ? EXCEL_COLORS.roseBg : EXCEL_COLORS.summaryBg },
    ],
    colCount,
    colWidths
  );

  const hRow = ws.getRow(headerRowNum);
  headers.forEach((h, i) => { hRow.getCell(i + 1).value = h; });
  styleTableHeaderRow(hRow, colCount, new Set([3]));

  const scoreStartIdx = includeClassCol ? 5 : 4;
  const pctIdx = includeClassCol ? 4 : 3;
  const trendIdx = includeClassCol ? 9 : 8;
  const avgIdx = includeClassCol ? 10 : 9;
  const tierIdx = includeClassCol ? 11 : 10;

  rowsData.forEach((vals, rIdx) => {
    const row = ws.getRow(headerRowNum + 1 + rIdx);
    row.height = 24;
    const rowBg = rIdx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;
    vals.forEach((v, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = v;
      cell.fill = solidFill(rowBg);
      cell.border = bottomHairline();
      cell.font = {
        name: EXCEL_FONT,
        size: 10,
        bold: cIdx === 2,
        color: { argb: cIdx === 2 ? EXCEL_COLORS.ink : cIdx === 1 ? EXCEL_COLORS.muted : EXCEL_COLORS.body },
      };
      cell.alignment = { vertical: 'middle', horizontal: cIdx === 2 ? 'left' : 'center' };

      if (cIdx === 0) return;
      if (includeClassCol && cIdx === 3 && v && v !== '-') {
        cell.fill = solidFill(EXCEL_COLORS.blueBg);
        cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.blueText } };
      } else if (cIdx === pctIdx) {
        const pctNum = parseFloat(String(v));
        if (!isNaN(pctNum)) {
          cell.fill = solidFill(pctNum >= 90 ? EXCEL_COLORS.emeraldBg : pctNum >= 75 ? EXCEL_COLORS.amberBg : EXCEL_COLORS.roseBg);
          cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: pctNum >= 90 ? EXCEL_COLORS.emeraldText : pctNum >= 75 ? EXCEL_COLORS.amberText : EXCEL_COLORS.roseText } };
        }
      } else if (((cIdx >= scoreStartIdx && cIdx < trendIdx) || cIdx === avgIdx) && typeof v === 'number' && v > 0) {
        applyScoreCellStyle(cell, v);
      } else if (cIdx === trendIdx) {
        applyTrendCellStyle(cell, String(v));
      } else if (cIdx === tierIdx) {
        applySemanticTextStyle(cell, String(v));
      }
    });
  });

  writeCommentaryBlock(
    ws,
    headerRowNum + 1 + rowsData.length,
    'Nhận Xét & Đánh Giá — Bảng Xếp Hạng',
    buildRankingsCommentary(sorted, titleScope, !includeClassCol),
    colCount,
    colWidths
  );

  configureMinimalSheet(ws, headerRowNum);

  return {
    sheet_name: sheetName,
    header_row: headerRowNum,
    row_count: rowsData.length,
    col_count: colCount,
    name_col_index: 3,
    students: buildInteractiveStudentCardRows(sorted),
  };
}

export function appendGroupingSheet(
  workbook: ExcelJS.Workbook,
  usedNames: Set<string>,
  opts: { titleScope: string; students: any[]; includeClassCol: boolean; nowStr: string }
) {
  const { titleScope, students, includeClassCol, nowStr } = opts;
  if (!students || students.length === 0) return;

  const ws = workbook.addWorksheet(safeWorksheetName('Phân Nhóm Học Lực', usedNames));
  const headers = includeClassCol
    ? ['STT', 'Họ và Tên', 'Lớp', 'Từ Vựng', 'Ngữ Pháp', 'BTVN', 'Luyện Đề', 'Năng lực', 'Xu Hướng', 'Xếp Hạng']
    : ['STT', 'Họ và Tên', 'Từ Vựng', 'Ngữ Pháp', 'BTVN', 'Luyện Đề', 'Năng lực', 'Xu Hướng', 'Chỉ số PI', 'Xếp Hạng'];
  const widths = includeClassCol ? [10, 26, 14, 12, 12, 11, 12, 13, 14, 22] : [10, 28, 12, 12, 11, 12, 13, 14, 16, 22];
  widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });

  const getScore = (s: any) => computeStudentOverallScore(s) || Number(s.ema_level || 0);
  const groups = GROUP_TIERS.map((g) => {
    const list = students.filter((s) => g.match(getScore(s))).sort((a, b) => getScore(b) - getScore(a));
    const avg = list.length > 0 ? trunc1Dec(list.reduce((sum, s) => sum + getScore(s), 0) / list.length) : 0;
    return { ...g, students: list, avg };
  });

  const colCount = headers.length;
  const kpiStart = writeTitleBanner(
    ws,
    `PHÂN NHÓM HỌC LỰC — ${titleScope.toUpperCase()}`,
    `Xuất lúc ${nowStr}   ·   Tổng: ${students.length} học sinh`,
    colCount
  );
  const headerRowNum = writeKpiStrip(
    ws,
    kpiStart,
    groups.map((g) => ({
      label: `${g.title} (${g.subtitle})`,
      value: `${g.students.length} HS`,
      color: g.students.length > 0 ? g.text : EXCEL_COLORS.muted,
      bg: g.students.length > 0 ? g.bg : EXCEL_COLORS.summaryBg,
    })),
    colCount,
    widths
  );

  const hRow = ws.getRow(headerRowNum);
  headers.forEach((h, i) => { hRow.getCell(i + 1).value = h; });
  styleTableHeaderRow(hRow, colCount, new Set([2]));

  let currRow = headerRowNum + 1;
  groups.filter((g) => g.students.length > 0).forEach((g) => {
    ws.mergeCells(currRow, 1, currRow, colCount);
    const bCell = ws.getCell(currRow, 1);
    bCell.value = `NHÓM ${g.title.toUpperCase()} (${g.subtitle}) — ${g.students.length} HS · TB: ${format1Dec(g.avg)} · Định hướng: ${g.advice}`;
    bCell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: g.text } };
    bCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
    ws.getRow(currRow).height = 26;
    for (let c = 1; c <= colCount; c++) {
      ws.getCell(currRow, c).fill = solidFill(g.bg);
      ws.getCell(currRow, c).border = bottomHairline(EXCEL_COLORS.headerBorder);
    }
    currRow++;

    g.students.forEach((s: any, idx: number) => {
      const row = ws.getRow(currRow++);
      row.height = 24;
      const rowBg = idx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;
      const c1 = Number(s.avg_vocab ?? s.avg_check_1 ?? 0);
      const c2 = Number(s.avg_grammar ?? s.avg_check_2 ?? 0);
      const hw = Number(s.avg_homework ?? 0);
      const mt = Number(s.avg_mock_test ?? s.mock_test ?? 0);
      const overall = getScore(s);
      const slope = Number(s.trend_slope || 0);
      const trend = slope > 0 ? `+${format1Dec(slope)}/buổi` : `${format1Dec(slope)}/buổi`;
      const tier = getStudentTier(overall);
      const pi = Number(s.performance_index || 0);

      const vals = includeClassCol
        ? [idx + 1, `${s.full_name}${s.nickname ? ` (${s.nickname})` : ''}`, s.class_name || '-', c1 > 0 ? trunc1Dec(c1) : '-', c2 > 0 ? trunc1Dec(c2) : '-', hw > 0 ? trunc1Dec(hw) : '-', mt > 0 ? trunc1Dec(mt) : '-', overall > 0 ? trunc1Dec(overall) : '-', trend, overall > 0 ? `${tier.name} (${tier.title})` : '-']
        : [idx + 1, `${s.full_name}${s.nickname ? ` (${s.nickname})` : ''}`, c1 > 0 ? trunc1Dec(c1) : '-', c2 > 0 ? trunc1Dec(c2) : '-', hw > 0 ? trunc1Dec(hw) : '-', mt > 0 ? trunc1Dec(mt) : '-', overall > 0 ? trunc1Dec(overall) : '-', trend, pi > 0 ? trunc1Dec(pi) : '-', overall > 0 ? `${tier.name} (${tier.title})` : '-'];

      const sStart = includeClassCol ? 3 : 2;
      const sEnd = includeClassCol ? 7 : 6;
      const tIdx = includeClassCol ? 8 : 7;

      vals.forEach((v, cIdx) => {
        const cell = row.getCell(cIdx + 1);
        cell.value = v;
        cell.fill = solidFill(rowBg);
        cell.border = bottomHairline();
        cell.font = { name: EXCEL_FONT, size: 10, bold: cIdx === 1, color: { argb: cIdx === 1 ? EXCEL_COLORS.ink : cIdx === 0 ? EXCEL_COLORS.muted : EXCEL_COLORS.body } };
        cell.alignment = { vertical: 'middle', horizontal: cIdx === 1 ? 'left' : 'center' };
        if (cIdx >= sStart && cIdx <= sEnd && typeof v === 'number' && v > 0) applyScoreCellStyle(cell, v);
        else if (cIdx === tIdx) applyTrendCellStyle(cell, String(v));
        else if (cIdx === colCount - 1) applySemanticTextStyle(cell, String(v));
      });
    });
  });

  writeCommentaryBlock(
    ws,
    currRow,
    'Nhận Xét & Đánh Giá — Phân Nhóm Học Lực',
    buildGroupingCommentary(groups, titleScope),
    colCount,
    widths
  );

  configureMinimalSheet(ws, headerRowNum);
}
