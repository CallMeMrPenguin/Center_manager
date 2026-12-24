import type ExcelJS from 'exceljs';

export const EXCEL_FONT = 'Segoe UI';

export const EXCEL_COLORS = {
  ink: 'FF0F172A',
  body: 'FF1E293B',
  muted: 'FF64748B',
  accent: 'FF2563EB',
  headerBg: 'FFF1F5F9',
  headerBorder: 'FFCBD5E1',
  rowDivider: 'FFE2E8F0',
  zebraBg: 'FFF8FAFC',
  white: 'FFFFFFFF',
  summaryBg: 'FFF8FAFC',
  // Semantic pastel fills & crisp text
  emeraldBg: 'FFECFDF5',
  emeraldText: 'FF047857',
  blueBg: 'FFEFF6FF',
  blueText: 'FF1D4ED8',
  purpleBg: 'FFF5F3FF',
  purpleText: 'FF6D28D9',
  amberBg: 'FFFFFBEB',
  amberText: 'FFB45309',
  orangeBg: 'FFFFF7ED',
  orangeText: 'FFC2410C',
  roseBg: 'FFFFF1F2',
  roseText: 'FFBE123C',
  slateBg: 'FFF1F5F9',
  slateText: 'FF475569',
} as const;

export interface KpiStripItem {
  label: string;
  value: string | number;
  color?: string;
  bg?: string;
}

export const solidFill = (argb: string): ExcelJS.Fill => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb },
});

export const bottomHairline = (color: string = EXCEL_COLORS.rowDivider, style: ExcelJS.BorderStyle = 'thin'): Partial<ExcelJS.Borders> => ({
  bottom: { style, color: { argb: color } },
});

export function configureMinimalSheet(ws: ExcelJS.Worksheet, freezeRow: number) {
  ws.views = [
    {
      showGridLines: false,
      state: 'frozen',
      ySplit: freezeRow,
    },
  ];
  ws.pageSetup = {
    paperSize: 9, // A4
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

export function writeKpiStrip(
  ws: ExcelJS.Worksheet,
  startRow: number,
  items: KpiStripItem[],
  colCount: number
): number {
  const visibleItems = items.slice(0, Math.max(1, colCount));
  if (visibleItems.length === 0) return startRow;
  const labelRow = ws.getRow(startRow);
  const valueRow = ws.getRow(startRow + 1);
  labelRow.height = 18;
  valueRow.height = 24;

  const span = Math.max(1, Math.floor(colCount / visibleItems.length));
  visibleItems.forEach((item, idx) => {
    const cStart = idx * span + 1;
    const cEnd = idx === visibleItems.length - 1 ? Math.max(cStart, colCount) : Math.min(colCount, cStart + span - 1);
    if (cStart > colCount) return;

    if (cEnd > cStart) {
      ws.mergeCells(startRow, cStart, startRow, cEnd);
      ws.mergeCells(startRow + 1, cStart, startRow + 1, cEnd);
    }

    const bg = item.bg || EXCEL_COLORS.summaryBg;
    const lCell = ws.getCell(startRow, cStart);
    lCell.value = item.label.toUpperCase();
    lCell.font = { name: EXCEL_FONT, size: 8.5, bold: true, color: { argb: EXCEL_COLORS.muted } };
    lCell.alignment = { vertical: 'bottom', horizontal: 'left', indent: 1 };

    const vCell = ws.getCell(startRow + 1, cStart);
    vCell.value = item.value;
    vCell.font = { name: EXCEL_FONT, size: 12, bold: true, color: { argb: item.color || EXCEL_COLORS.ink } };
    vCell.alignment = { vertical: 'top', horizontal: 'left', indent: 1 };

    for (let c = cStart; c <= cEnd; c++) {
      ws.getCell(startRow, c).fill = solidFill(bg);
      ws.getCell(startRow + 1, c).fill = solidFill(bg);
      ws.getCell(startRow, c).border = { top: { style: 'thin', color: { argb: EXCEL_COLORS.rowDivider } } };
      ws.getCell(startRow + 1, c).border = { bottom: { style: 'thin', color: { argb: EXCEL_COLORS.rowDivider } } };
    }
  });

  ws.getRow(startRow + 2).height = 10;
  return startRow + 3;
}

export function styleTableHeaderRow(row: ExcelJS.Row, colCount: number, leftAlignCols: Set<number> = new Set()) {
  row.height = 28;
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

export function applyScoreCellStyle(cell: ExcelJS.Cell, score: number) {
  cell.numFmt = '0.0';
  cell.alignment = { vertical: 'middle', horizontal: 'center' };
  if (score >= 8.0) {
    cell.fill = solidFill(EXCEL_COLORS.emeraldBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.emeraldText } };
  } else if (score >= 6.5) {
    cell.fill = solidFill(EXCEL_COLORS.blueBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.blueText } };
  } else if (score >= 5.0) {
    cell.fill = solidFill(EXCEL_COLORS.amberBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.amberText } };
  } else {
    cell.fill = solidFill(EXCEL_COLORS.roseBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.roseText } };
  }
}

export function applySemanticTextStyle(cell: ExcelJS.Cell, rawText: string) {
  const t = rawText.toLowerCase();
  if (!t || t === '-') return;

  if (
    t.includes('xuất sắc') || t.includes('xuất chúng') || t.includes('quán quân') ||
    t.includes('giỏi') || t.includes('có mặt') || t.includes('hoạt động') ||
    t.includes('đã học') || t.includes('đạt yêu cầu') || t.includes('bứt phá') ||
    t.includes('tiến bộ')
  ) {
    cell.fill = solidFill(EXCEL_COLORS.emeraldBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.emeraldText } };
  } else if (
    t.includes('tinh anh') || t.includes('cao thủ') || t.includes('vượt trội') || t.includes('ưu tú')
  ) {
    cell.fill = solidFill(EXCEL_COLORS.purpleBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.purpleText } };
  } else if (
    t.includes('khá') || t.includes('bạch kim') || t.includes('kim cương') || t.includes('sắp diễn ra')
  ) {
    cell.fill = solidFill(EXCEL_COLORS.blueBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.blueText } };
  } else if (
    t.includes('trung bình') || t.includes('vàng') || t.includes('bạc') ||
    t.includes('đi muộn') || t.includes('đang học') || t.includes('giảm nhẹ')
  ) {
    cell.fill = solidFill(EXCEL_COLORS.amberBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.amberText } };
  } else if (
    t.includes('vắng') || t.includes('tạm khóa') || t.includes('nghỉ') ||
    t.includes('cần cố gắng') || t.includes('yếu') || t.includes('kém') ||
    t.includes('đồng') || t.includes('sụt giảm')
  ) {
    cell.fill = solidFill(EXCEL_COLORS.roseBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.roseText } };
  }
}

export function applyTrendCellStyle(cell: ExcelJS.Cell, text: string) {
  const trimmed = text.trim();
  if (trimmed.startsWith('+') && !trimmed.startsWith('+0.0')) {
    cell.fill = solidFill(EXCEL_COLORS.emeraldBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.emeraldText } };
  } else if (trimmed.startsWith('-') && !trimmed.startsWith('-0.0')) {
    cell.fill = solidFill(EXCEL_COLORS.roseBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.roseText } };
  } else {
    cell.font = { name: EXCEL_FONT, size: 10, color: { argb: EXCEL_COLORS.muted } };
  }
}

export function autoFitColumns(ws: ExcelJS.Worksheet, headers: string[], rows: any[][], minWidth = 10, maxWidth = 42) {
  ws.columns.forEach((col, idx) => {
    const hLen = String(headers[idx] || '').length;
    let longest = hLen;
    rows.forEach((r) => {
      const text = String(r[idx] ?? '');
      const firstLine = text.split('\n').reduce((m, s) => Math.max(m, s.length), 0);
      if (firstLine > longest) longest = firstLine;
    });
    const isStt = headers[idx]?.toUpperCase() === 'STT';
    col.width = isStt ? 7 : Math.min(maxWidth, Math.max(minWidth, Math.ceil(longest * 1.15) + 4));
  });
}

export async function downloadExcelWorkbook(workbook: ExcelJS.Workbook, fileBaseName: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const safeFile = fileBaseName.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'export';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeFile.endsWith('.xlsx') ? safeFile : `${safeFile}.xlsx`;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  // Defer cleanup so Chromium's download manager finishes reading the blob URL
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}
