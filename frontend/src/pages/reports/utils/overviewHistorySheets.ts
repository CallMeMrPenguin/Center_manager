import type ExcelJS from 'exceljs';
import { format1Dec, trunc1Dec } from '../../../utils';
import { formatFullDate } from '../utils';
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
  autoFitColumns,
  computeAutoRowHeight,
  writeCommentaryBlock,
} from '../../../utils/excelTheme';
import {
  buildFluctuationsCommentary,
  buildHistoryCommentary,
} from './reportExportCommentary';

export function appendFluctuationsSheet(
  workbook: ExcelJS.Workbook,
  usedNames: Set<string>,
  opts: { titleScope: string; rankings: any[]; sessionRecords: any[]; includeClassCol: boolean; nowStr: string }
) {
  const { titleScope, rankings, sessionRecords, includeClassCol, nowStr } = opts;
  if (!rankings || rankings.length === 0) return;

  const sMap: Record<number, any[]> = {};
  sessionRecords.forEach((r) => {
    if (r.student_id) (sMap[r.student_id] ||= []).push(r);
  });

  const scoreOf = (r: any) => {
    const parts: [number, number][] = [
      [Number(r.check_1 || 0), 0.3],
      [Number(r.check_2 || 0), 0.3],
      [Number(r.homework || 0), 0.05],
      [Number(r.mock_test || 0), 0.35],
    ];
    let wS = 0;
    let wT = 0;
    parts.forEach(([v, w]) => {
      if (v > 0) {
        wS += v * w;
        wT += w;
      }
    });
    return wT > 0 ? wS / wT : 0;
  };

  const rows = rankings
    .map((s) => {
      const sess = (sMap[s.student_id] || [])
        .filter((r) => scoreOf(r) > 0)
        .sort((a, b) => (a.date > b.date ? 1 : -1));
      let base = trunc1Dec(Number(s.ema_level || 0));
      let curr = base;
      if (sess.length > 0) {
        const k = Math.min(3, sess.length);
        base = trunc1Dec(sess.slice(0, k).reduce((a, r) => a + scoreOf(r), 0) / k);
        curr = trunc1Dec(sess.slice(-k).reduce((a, r) => a + scoreOf(r), 0) / k);
      }
      const delta = trunc1Dec(curr - base);
      const label =
        delta >= 1.5
          ? 'Bứt phá mạnh'
          : delta >= 0.5
          ? 'Tiến bộ tốt'
          : delta <= -1.5
          ? 'Sụt giảm nghiêm trọng'
          : delta <= -0.5
          ? 'Có chiều hướng giảm'
          : 'Duy trì ổn định';
      return { s, sessCount: sess.length, base, curr, delta, label };
    })
    .sort((a, b) => b.delta - a.delta);

  const ws = workbook.addWorksheet(safeWorksheetName('Biến Động Điểm Số', usedNames));
  const headers = includeClassCol
    ? ['STT', 'Họ và Tên', 'Lớp', 'Số Buổi', 'Đầu Vào', 'Hiện Tại', 'Biến Động', 'Đánh Giá']
    : ['STT', 'Họ và Tên', 'Số Buổi', 'Đầu Vào', 'Hiện Tại', 'Biến Động', 'Đánh Giá'];
  const rowsData = rows.map((r, i) => [
    i + 1,
    `${r.s.full_name}${r.s.nickname ? ` (${r.s.nickname})` : ''}`,
    ...(includeClassCol ? [r.s.class_name || '-'] : []),
    r.sessCount,
    r.base > 0 ? r.base : '-',
    r.curr > 0 ? r.curr : '-',
    r.delta > 0 ? `+${format1Dec(r.delta)}` : format1Dec(r.delta),
    r.label,
  ]);

  const colWidths = autoFitColumns(ws, headers, rowsData, 10, 32);
  const kpiStart = writeTitleBanner(
    ws,
    `BIẾN ĐỘNG ĐIỂM SỐ — ${titleScope.toUpperCase()}`,
    `Xuất lúc ${nowStr}   ·   So sánh trung bình 3 buổi đầu vs 3 buổi gần nhất`,
    headers.length
  );
  const upCnt = rows.filter((r) => r.delta >= 0.5).length;
  const downCnt = rows.filter((r) => r.delta <= -0.5).length;
  const headerRowNum = writeKpiStrip(
    ws,
    kpiStart,
    [
      { label: 'Tổng học sinh', value: `${rows.length} HS`, color: EXCEL_COLORS.ink },
      { label: 'Tiến bộ (≥ +0.5)', value: `${upCnt} HS`, color: EXCEL_COLORS.emeraldText, bg: EXCEL_COLORS.emeraldBg },
      {
        label: 'Sụt giảm (≤ -0.5)',
        value: `${downCnt} HS`,
        color: downCnt > 0 ? EXCEL_COLORS.roseText : EXCEL_COLORS.muted,
        bg: downCnt > 0 ? EXCEL_COLORS.roseBg : EXCEL_COLORS.summaryBg,
      },
    ],
    headers.length,
    colWidths
  );

  const hRow = ws.getRow(headerRowNum);
  headers.forEach((h, i) => { hRow.getCell(i + 1).value = h; });
  styleTableHeaderRow(hRow, headers.length, new Set([2]));

  const baseIdx = includeClassCol ? 4 : 3;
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
        bold: cIdx === 1,
        color: { argb: cIdx === 1 ? EXCEL_COLORS.ink : cIdx === 0 ? EXCEL_COLORS.muted : EXCEL_COLORS.body },
      };
      cell.alignment = { vertical: 'middle', horizontal: cIdx === 1 ? 'left' : 'center' };
      if ((cIdx === baseIdx || cIdx === baseIdx + 1) && typeof v === 'number' && v > 0) applyScoreCellStyle(cell, v);
      else if (cIdx === baseIdx + 2) applyTrendCellStyle(cell, String(v));
      else if (cIdx === baseIdx + 3) applySemanticTextStyle(cell, String(v));
    });
  });

  writeCommentaryBlock(
    ws,
    headerRowNum + 1 + rowsData.length,
    'Nhận Xét & Đánh Giá — Biến Động Điểm Số',
    buildFluctuationsCommentary(
      rows.map((r) => ({ full_name: r.s.full_name, delta: r.delta, current: r.curr })),
      titleScope
    ),
    headers.length,
    colWidths
  );

  ws.autoFilter = { from: { row: headerRowNum, column: 1 }, to: { row: headerRowNum + rowsData.length, column: headers.length } };
  configureMinimalSheet(ws, headerRowNum);
}

export function appendHistorySheet(
  workbook: ExcelJS.Workbook,
  usedNames: Set<string>,
  opts: {
    titleScope: string;
    sessionRecords: any[];
    includeClassCol: boolean;
    nowStr: string;
    skipCommentary?: boolean;
  }
) {
  const { titleScope, sessionRecords, includeClassCol, nowStr, skipCommentary = false } = opts;
  if (!sessionRecords || sessionRecords.length === 0) return;

  const ws = workbook.addWorksheet(safeWorksheetName('Lịch Sử Điểm Số', usedNames));
  const sorted = [...sessionRecords].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const headers = includeClassCol
    ? ['STT', 'Ngày Học', 'Học Sinh', 'Lớp', 'Điểm Danh', 'Check 1', 'Check 2', 'BTVN 1', 'Luyện Đề', 'Ghi Chú']
    : ['STT', 'Ngày Học', 'Học Sinh', 'Điểm Danh', 'Check 1', 'Check 2', 'BTVN 1', 'Luyện Đề', 'Ghi Chú'];

  const rowsData = sorted.map((r, i) => [
    i + 1,
    formatFullDate(r.date),
    `${r.student_name || r.full_name || 'Học sinh'}${r.nickname ? ` (${r.nickname})` : ''}`,
    ...(includeClassCol ? [r.class_name || '-'] : []),
    r.status || 'Có mặt',
    Number(r.check_1) > 0 ? trunc1Dec(Number(r.check_1)) : '-',
    Number(r.check_2) > 0 ? trunc1Dec(Number(r.check_2)) : '-',
    Number(r.homework) > 0 ? trunc1Dec(Number(r.homework)) : '-',
    Number(r.mock_test) > 0 ? trunc1Dec(Number(r.mock_test)) : '-',
    r.notes || '-',
  ]);

  const colWidths = autoFitColumns(ws, headers, rowsData, 10, 36);
  const headerRowNum = writeTitleBanner(
    ws,
    `LỊCH SỬ ĐIỂM SỐ — ${titleScope.toUpperCase()}`,
    `Xuất lúc ${nowStr}   ·   Tổng: ${sorted.length} bản ghi`,
    headers.length
  );
  const leftCols = new Set([3, headers.length]);
  const hRow = ws.getRow(headerRowNum);
  headers.forEach((h, i) => { hRow.getCell(i + 1).value = h; });
  styleTableHeaderRow(hRow, headers.length, leftCols);

  const statusIdx = includeClassCol ? 4 : 3;
  rowsData.forEach((vals, rIdx) => {
    const row = ws.getRow(headerRowNum + 1 + rIdx);
    row.height = computeAutoRowHeight(vals, colWidths, 23, 80);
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
        color: { argb: cIdx === 2 ? EXCEL_COLORS.ink : cIdx === 0 ? EXCEL_COLORS.muted : EXCEL_COLORS.body },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: leftCols.has(cIdx + 1) ? 'left' : 'center',
        wrapText: cIdx === headers.length - 1,
      };
      if (cIdx === statusIdx) applySemanticTextStyle(cell, String(v));
      else if (cIdx > statusIdx && cIdx < headers.length - 1 && typeof v === 'number' && v > 0) {
        applyScoreCellStyle(cell, v);
      }
    });
  });

  if (!skipCommentary) {
    writeCommentaryBlock(
      ws,
      headerRowNum + 1 + rowsData.length,
      'Nhận Xét Tổng Kết — Lịch Sử Điểm Số',
      buildHistoryCommentary(sorted, titleScope),
      headers.length,
      colWidths
    );
  }

  ws.autoFilter = { from: { row: headerRowNum, column: 1 }, to: { row: headerRowNum + rowsData.length, column: headers.length } };
  configureMinimalSheet(ws, headerRowNum);
}
