import type ExcelJS from 'exceljs';
import { EXCEL_FONT, EXCEL_COLORS, solidFill } from './excelStyles';

export {
  EXCEL_FONT,
  EXCEL_COLORS,
  solidFill,
  bottomHairline,
  applyScoreCellStyle,
  applyPercentCellStyle,
  applySemanticTextStyle,
  applyTrendCellStyle,
} from './excelStyles';

export {
  sanitizeFilenamePart,
  formatVnDateForFilename,
  buildExportFilename,
  buildTimestampedExportFilename,
  appendClassToFilename,
} from './exportFilename';

export { appendReportGlossarySheet } from './excelGlossary';

export interface KpiStripItem {
  label: string;
  value: string | number;
  color?: string;
  bg?: string;
}

export interface ExcelCommentaryItem {
  label: string;
  text: string;
  tone?: 'emerald' | 'blue' | 'amber' | 'rose' | 'purple' | 'neutral';
}

export function configureMinimalSheet(ws: ExcelJS.Worksheet, freezeRow: number, freezeCols = 0) {
  ws.views = [
    {
      showGridLines: false,
      state: 'frozen',
      ySplit: freezeRow,
      ...(freezeCols > 0 ? { xSplit: freezeCols } : {}),
    },
  ];
  ws.pageSetup = {
    paperSize: 9,
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.25, footer: 0.25 },
  };
}

export function writeTitleBanner(
  ws: ExcelJS.Worksheet,
  title: string,
  subtitle: string,
  colCount: number
): number {
  const safeCols = Math.max(1, colCount);

  if (safeCols > 1) ws.mergeCells(1, 1, 1, safeCols);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { name: EXCEL_FONT, size: 15, bold: true, color: { argb: EXCEL_COLORS.ink } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  ws.getRow(1).height = 30;

  if (safeCols > 1) ws.mergeCells(2, 1, 2, safeCols);
  const subCell = ws.getCell(2, 1);
  subCell.value = subtitle;
  subCell.font = { name: EXCEL_FONT, size: 9.5, color: { argb: EXCEL_COLORS.muted } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left' };
  ws.getRow(2).height = 20;

  for (let c = 1; c <= safeCols; c++) {
    ws.getCell(2, c).border = {
      bottom: { style: 'medium', color: { argb: EXCEL_COLORS.accent } },
    };
  }

  ws.getRow(3).height = 10;
  return 4;
}

export async function createExcelWorkbook(): Promise<ExcelJS.Workbook> {
  const mod: any = await import('exceljs');
  const ExcelJSLib = mod?.default?.Workbook ? mod.default : mod?.Workbook ? mod : (globalThis as any).ExcelJS;
  if (!ExcelJSLib || !ExcelJSLib.Workbook) {
    throw new Error('Không thể khởi tạo thư viện ExcelJS');
  }
  return new ExcelJSLib.Workbook();
}

export function safeWorksheetName(rawName: string, usedNames?: Set<string>): string {
  const cleaned = (rawName || 'Sheet')
    .replace(/[\*\?:\/\\\[\]]/g, '')
    .replace(/^'+|'+$/g, '')
    .trim()
    .slice(0, 31) || 'Sheet';
  if (!usedNames) return cleaned;
  let candidate = cleaned;
  let suffix = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const tag = ` (${suffix++})`;
    candidate = `${cleaned.slice(0, Math.max(1, 31 - tag.length))}${tag}`;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

/**
 * Writes compact, scannable KPI cards left-aligned above the table.
 * Each card takes only 1–2 columns (~16–26 chars wide) instead of stretching across wide sheets.
 */
export function writeKpiStrip(
  ws: ExcelJS.Worksheet,
  startRow: number,
  items: KpiStripItem[],
  colCount: number,
  colWidths?: number[]
): number {
  const safeCols = Math.max(1, colCount);
  const visibleItems = items.slice(0, safeCols);
  if (visibleItems.length === 0) return startRow;

  const labelRow = ws.getRow(startRow);
  const valueRow = ws.getRow(startRow + 1);
  labelRow.height = 17;
  valueRow.height = 23;

  const getColWidth = (colNum: number): number => {
    const provided = colWidths?.[colNum - 1];
    if (typeof provided === 'number' && provided > 0) return provided;
    const existing = ws.getColumn(colNum).width;
    if (typeof existing === 'number' && existing > 0) return existing;
    return colNum === 1 ? 9 : 16;
  };

  let cursor = 1;
  visibleItems.forEach((item, idx) => {
    if (cursor > safeCols) return;
    const remainingAfter = visibleItems.length - 1 - idx;
    const maxAllowedEnd = safeCols - remainingAfter;

    const neededWidth = Math.min(
      24,
      Math.max(16, item.label.length + 3, String(item.value).length + 4)
    );

    let cEnd = cursor;
    const firstWidth = getColWidth(cursor);
    if (firstWidth < neededWidth && cursor + 1 <= maxAllowedEnd) {
      const twoColWidth = firstWidth + getColWidth(cursor + 1);
      if (twoColWidth <= 36 || firstWidth < 13) {
        cEnd = cursor + 1;
      }
    }

    if (cEnd > cursor) {
      ws.mergeCells(startRow, cursor, startRow, cEnd);
      ws.mergeCells(startRow + 1, cursor, startRow + 1, cEnd);
    }

    const bg = item.bg || EXCEL_COLORS.summaryBg;
    const lCell = ws.getCell(startRow, cursor);
    lCell.value = item.label.toUpperCase();
    lCell.font = { name: EXCEL_FONT, size: 8, bold: true, color: { argb: EXCEL_COLORS.muted } };
    lCell.alignment = { vertical: 'bottom', horizontal: 'left', indent: 1 };

    const vCell = ws.getCell(startRow + 1, cursor);
    vCell.value = item.value;
    vCell.font = { name: EXCEL_FONT, size: 11.5, bold: true, color: { argb: item.color || EXCEL_COLORS.ink } };
    vCell.alignment = { vertical: 'top', horizontal: 'left', indent: 1 };

    const thinSide = { style: 'thin' as const, color: { argb: EXCEL_COLORS.rowDivider } };
    for (let c = cursor; c <= cEnd; c++) {
      const topCell = ws.getCell(startRow, c);
      const botCell = ws.getCell(startRow + 1, c);
      topCell.fill = solidFill(bg);
      botCell.fill = solidFill(bg);
      topCell.border = {
        top: thinSide,
        ...(c === cursor ? { left: thinSide } : {}),
        ...(c === cEnd ? { right: thinSide } : {}),
      };
      botCell.border = {
        bottom: thinSide,
        ...(c === cursor ? { left: thinSide } : {}),
        ...(c === cEnd ? { right: thinSide } : {}),
      };
    }

    cursor = cEnd + 1;
  });

  ws.getRow(startRow + 2).height = 10;
  return startRow + 3;
}

export function styleTableHeaderRow(row: ExcelJS.Row, colCount: number, leftAlignCols: Set<number> = new Set()) {
  row.height = 30;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.body } };
    cell.fill = solidFill(EXCEL_COLORS.headerBg);
    cell.alignment = {
      vertical: 'middle',
      horizontal: leftAlignCols.has(c) ? 'left' : 'center',
      wrapText: true,
    };
    cell.border = {
      top: { style: 'thin', color: { argb: EXCEL_COLORS.headerBorder } },
      bottom: { style: 'medium', color: { argb: EXCEL_COLORS.headerBorder } },
    };
  }
}

export function autoFitColumns(
  ws: ExcelJS.Worksheet,
  headers: string[],
  rows: any[][],
  minWidth = 11,
  maxWidth = 48
): number[] {
  const widths: number[] = [];
  headers.forEach((rawHeaderRaw, idx) => {
    const col = ws.getColumn(idx + 1);
    const rawHeader = String(rawHeaderRaw || '');
    const headerMaxLine = rawHeader.split('\n').reduce((m, s) => Math.max(m, s.length), 0);
    let dataMaxLine = 0;
    rows.forEach((r) => {
      const text = String(r[idx] ?? '');
      const lineLen = text.split('\n').reduce((m, s) => Math.max(m, s.length), 0);
      if (lineLen > dataMaxLine) dataMaxLine = lineLen;
    });
    const isStt = rawHeader.trim().toUpperCase() === 'STT';
    const targetLen = Math.max(headerMaxLine + 5, dataMaxLine);
    const width = isStt
      ? 10
      : Math.min(maxWidth, Math.max(minWidth, Math.ceil(targetLen * 1.15) + 4));
    col.width = width;
    widths.push(width);
  });
  return widths;
}

export function computeAutoRowHeight(
  rowValues: any[],
  colWidths: number[],
  minHeight = 24,
  maxHeight = 260
): number {
  let maxLines = 1;
  rowValues.forEach((val, idx) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (!str) return;
    const usableChars = Math.max(10, Math.floor((colWidths[idx] || 18) - 3));
    const segments = str.split('\n');
    let totalLines = 0;
    for (const seg of segments) {
      totalLines += Math.max(1, Math.ceil(seg.length / usableChars));
    }
    if (totalLines > maxLines) maxLines = totalLines;
  });
  if (maxLines <= 1) return minHeight;
  return Math.min(maxHeight, Math.max(minHeight, Math.ceil(maxLines * 15.5) + 10));
}

const COMMENTARY_TONE: Record<NonNullable<ExcelCommentaryItem['tone']>, { bg: string; accent: string; label: string }> = {
  emerald: { bg: EXCEL_COLORS.emeraldBg, accent: EXCEL_COLORS.emeraldText, label: EXCEL_COLORS.emeraldText },
  blue: { bg: EXCEL_COLORS.blueBg, accent: EXCEL_COLORS.blueText, label: EXCEL_COLORS.blueText },
  amber: { bg: EXCEL_COLORS.amberBg, accent: EXCEL_COLORS.amberText, label: EXCEL_COLORS.amberText },
  rose: { bg: EXCEL_COLORS.roseBg, accent: EXCEL_COLORS.roseText, label: EXCEL_COLORS.roseText },
  purple: { bg: EXCEL_COLORS.purpleBg, accent: EXCEL_COLORS.purpleText, label: EXCEL_COLORS.purpleText },
  neutral: { bg: EXCEL_COLORS.summaryBg, accent: EXCEL_COLORS.accent, label: EXCEL_COLORS.ink },
};

/**
 * Writes a compact, single-screen-width commentary block beneath a report table.
 * Caps merged width to ~95–115 chars so prose stays scannable without horizontal scrolling.
 */
export function writeCommentaryBlock(
  ws: ExcelJS.Worksheet,
  startRow: number,
  title: string,
  items: ExcelCommentaryItem[],
  colCount: number,
  colWidths?: number[]
): number {
  if (!items || items.length === 0) return startRow;
  const safeCols = Math.max(1, colCount);

  const getColW = (colNum: number): number => {
    const provided = colWidths?.[colNum - 1];
    if (typeof provided === 'number' && provided > 0) return provided;
    const existing = ws.getColumn(colNum).width;
    if (typeof existing === 'number' && existing > 0) return existing;
    return colNum === 1 ? 10 : 16;
  };

  let spanCols = 1;
  let totalSpanWidth = getColW(1);
  while (spanCols < safeCols && totalSpanWidth < 96) {
    const nextW = getColW(spanCols + 1);
    if (spanCols >= 3 && totalSpanWidth + nextW > 128) break;
    spanCols += 1;
    totalSpanWidth += nextW;
  }

  // Blank spacer row
  ws.getRow(startRow).height = 12;
  let currRow = startRow + 1;

  // Section header
  if (spanCols > 1) ws.mergeCells(currRow, 1, currRow, spanCols);
  const hdrCell = ws.getCell(currRow, 1);
  hdrCell.value = title.toUpperCase();
  hdrCell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.blueText } };
  hdrCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(currRow).height = 24;
  for (let c = 1; c <= spanCols; c++) {
    const cell = ws.getCell(currRow, c);
    cell.fill = solidFill(EXCEL_COLORS.blueBg);
    cell.border = {
      top: { style: 'thin', color: { argb: EXCEL_COLORS.headerBorder } },
      bottom: { style: 'medium', color: { argb: EXCEL_COLORS.accent } },
    };
  }
  currRow += 1;

  const usableChars = Math.max(48, Math.floor(totalSpanWidth - 6));

  items.forEach((item) => {
    const palette = COMMENTARY_TONE[item.tone || 'neutral'];
    const fullText = `${item.label}: ${item.text}`;
    const lines = fullText
      .split('\n')
      .reduce((sum, seg) => sum + Math.max(1, Math.ceil(seg.length / usableChars)), 0);

    if (spanCols > 1) ws.mergeCells(currRow, 1, currRow, spanCols);
    const cell = ws.getCell(currRow, 1);
    cell.value = {
      richText: [
        { text: `${item.label}: `, font: { name: EXCEL_FONT, size: 9.5, bold: true, color: { argb: palette.label } } },
        { text: item.text, font: { name: EXCEL_FONT, size: 9.5, bold: false, color: { argb: EXCEL_COLORS.body } } },
      ],
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
    ws.getRow(currRow).height = Math.min(140, Math.max(24, Math.ceil(lines * 15.5) + 10));

    for (let c = 1; c <= spanCols; c++) {
      const target = ws.getCell(currRow, c);
      target.fill = solidFill(palette.bg);
      target.border = {
        bottom: { style: 'thin', color: { argb: EXCEL_COLORS.rowDivider } },
        ...(c === 1 ? { left: { style: 'medium', color: { argb: palette.accent } } } : {}),
        ...(c === spanCols ? { right: { style: 'thin', color: { argb: EXCEL_COLORS.rowDivider } } } : {}),
      };
    }
    currRow += 1;
  });

  return currRow;
}

export async function downloadExcelWorkbook(workbook: ExcelJS.Workbook, fileBaseName: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const safeFile = fileBaseName.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Báo Cáo Dữ Liệu';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeFile.endsWith('.xlsx') ? safeFile : `${safeFile}.xlsx`;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}
