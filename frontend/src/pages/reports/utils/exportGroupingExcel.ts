import { format1Dec, trunc1Dec } from '../../../utils';
import { computeStudentOverallScore } from '../utils';
import { getStudentTier } from '../types';
import {
  EXCEL_FONT,
  EXCEL_COLORS,
  createExcelWorkbook,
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
  buildTimestampedExportFilename,
  downloadExcelWorkbook,
  appendReportGlossarySheet,
} from '../../../utils/excelTheme';
import { buildGroupingCommentary } from './reportExportCommentary';

const GROUP_THEME: Record<string, { bg: string; text: string }> = {
  'tier-gioi': { bg: EXCEL_COLORS.emeraldBg, text: EXCEL_COLORS.emeraldText },
  'tier-kha': { bg: EXCEL_COLORS.blueBg, text: EXCEL_COLORS.blueText },
  'tier-tb': { bg: EXCEL_COLORS.amberBg, text: EXCEL_COLORS.amberText },
  'tier-yeu': { bg: EXCEL_COLORS.orangeBg, text: EXCEL_COLORS.orangeText },
  'tier-kem': { bg: EXCEL_COLORS.roseBg, text: EXCEL_COLORS.roseText },
};

export async function exportGroupingExcel(smartGroups: any[], className: string) {
  const workbook = await createExcelWorkbook();
  const safeClassName = className.replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 22) || 'Lop';
  const ws = workbook.addWorksheet(safeWorksheetName(`Phân Nhóm ${safeClassName}`));

  const headers = [
    'STT', 'Họ và Tên', 'Từ Vựng', 'Ngữ Pháp', 'BTVN', 'Luyện Đề',
    'Tổng Điểm', 'Xu Hướng', 'Phong Độ (/100)', 'Xếp Hạng',
  ];
  const colCount = headers.length;
  const totalStudents = smartGroups.reduce((sum, g) => sum + g.students.length, 0);
  const nowStr = new Date().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

  const kpiStart = writeTitleBanner(
    ws,
    `PHÂN NHÓM HỌC TẬP THEO HỌC LỰC — ${className.toUpperCase()}`,
    `Ngày xuất: ${nowStr}   ·   Tổng số: ${totalStudents} học sinh`,
    colCount
  );

  const widths = [10, 28, 12, 12, 11, 12, 13, 14, 16, 22];
  widths.forEach((w, idx) => { ws.getColumn(idx + 1).width = w; });

  const headerRowNum = writeKpiStrip(
    ws,
    kpiStart,
    smartGroups.map((g) => {
      const theme = GROUP_THEME[g.id] || { bg: EXCEL_COLORS.summaryBg, text: EXCEL_COLORS.ink };
      return {
        label: `${g.title} (${g.subtitle})`,
        value: `${g.students.length} HS`,
        color: g.students.length > 0 ? theme.text : EXCEL_COLORS.muted,
        bg: g.students.length > 0 ? theme.bg : EXCEL_COLORS.summaryBg,
      };
    }),
    colCount,
    widths
  );

  const hRow = ws.getRow(headerRowNum);
  headers.forEach((h, i) => { hRow.getCell(i + 1).value = h; });
  styleTableHeaderRow(hRow, colCount, new Set([2]));

  let currRow = headerRowNum + 1;
  const populatedGroups = smartGroups.filter((g) => g.students.length > 0);

  populatedGroups.forEach((g) => {
    const theme = GROUP_THEME[g.id] || { bg: EXCEL_COLORS.headerBg, text: EXCEL_COLORS.ink };

    // Clean colored group section banner (includes pedagogy advice ONCE per group)
    ws.mergeCells(currRow, 1, currRow, colCount);
    const bannerCell = ws.getCell(currRow, 1);
    bannerCell.value = `NHÓM ${g.title.toUpperCase()} (${g.subtitle})  —  ${g.students.length} HS  ·  TB: ${format1Dec(g.avgEma)}  ·  Định hướng: ${g.pedagogyAdvice}`;
    bannerCell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: theme.text } };
    bannerCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
    ws.getRow(currRow).height = 26;
    for (let c = 1; c <= colCount; c++) {
      ws.getCell(currRow, c).fill = solidFill(theme.bg);
      ws.getCell(currRow, c).border = bottomHairline(EXCEL_COLORS.headerBorder);
    }
    currRow++;

    g.students.forEach((s: any, idx: number) => {
      const row = ws.getRow(currRow);
      row.height = 24;
      const rowBg = idx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;

      const c1 = Number(s.avg_vocab ?? s.avg_check_1 ?? 0);
      const c2 = Number(s.avg_grammar ?? s.avg_check_2 ?? 0);
      const hw = Number(s.avg_homework ?? 0);
      const mt = Number(s.avg_mock_test ?? s.mock_test ?? 0);
      const overall = computeStudentOverallScore(s) || Number(s.ema_level || 0);
      const slope = Number(s.trend_slope || 0);
      const trendStr = slope > 0 ? `+${format1Dec(slope)}/buổi` : `${format1Dec(slope)}/buổi`;
      const pi = Number(s.performance_index || 0);
      const tier = getStudentTier(overall);

      const vals = [
        idx + 1,
        `${s.full_name}${s.nickname ? ` (${s.nickname})` : ''}`,
        c1 > 0 ? trunc1Dec(c1) : '-',
        c2 > 0 ? trunc1Dec(c2) : '-',
        hw > 0 ? trunc1Dec(hw) : '-',
        mt > 0 ? trunc1Dec(mt) : '-',
        overall > 0 ? trunc1Dec(overall) : '-',
        trendStr,
        pi > 0 ? trunc1Dec(pi) : '-',
        overall > 0 ? `${tier.name} (${tier.title})` : '-',
      ];

      vals.forEach((v, cIdx) => {
        const cell = row.getCell(cIdx + 1);
        cell.value = v;
        cell.fill = solidFill(rowBg);
        cell.border = bottomHairline();
        cell.font = {
          name: EXCEL_FONT,
          size: 10,
          bold: cIdx === 1,
          color: { argb: cIdx === 1 ? EXCEL_COLORS.ink : cIdx === 0 ? EXCEL_COLORS.muted : EXCEL_COLORS.body },
        };
        cell.alignment = { vertical: 'middle', horizontal: cIdx === 1 ? 'left' : 'center' };

        if (cIdx >= 2 && cIdx <= 6 && typeof v === 'number' && v > 0) {
          applyScoreCellStyle(cell, v);
        } else if (cIdx === 7) {
          applyTrendCellStyle(cell, String(v));
        } else if (cIdx === 9) {
          applySemanticTextStyle(cell, String(v));
        }
      });

      currRow++;
    });
  });

  writeCommentaryBlock(
    ws,
    currRow,
    'Nhận Xét & Đánh Giá — Phân Nhóm Học Tập',
    buildGroupingCommentary(smartGroups, `Lớp ${className}`),
    colCount,
    widths
  );
  configureMinimalSheet(ws, headerRowNum);
  appendReportGlossarySheet(workbook);

  await downloadExcelWorkbook(
    workbook,
    buildTimestampedExportFilename('Phân Nhóm Học Tập', className, 'xlsx')
  );
}
