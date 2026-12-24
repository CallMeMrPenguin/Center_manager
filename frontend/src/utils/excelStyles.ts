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
  emeraldBg: 'FFECFDF5',
  emeraldText: 'FF047857',
  blueBg: 'FFEFF6FF',
  blueText: 'FF1D4ED8',
  indigoBg: 'FFEEF2FF',
  indigoText: 'FF3730A3',
  purpleBg: 'FFF5F3FF',
  purpleText: 'FF6D28D9',
  pinkBg: 'FFFDF2F8',
  pinkText: 'FFBE185D',
  amberBg: 'FFFFFBEB',
  amberText: 'FFB45309',
  orangeBg: 'FFFFF7ED',
  orangeText: 'FFC2410C',
  roseBg: 'FFFFF1F2',
  roseText: 'FFBE123C',
  slateBg: 'FFF1F5F9',
  slateText: 'FF475569',
} as const;

export const solidFill = (argb: string): ExcelJS.Fill => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb },
});

export const bottomHairline = (
  color: string = EXCEL_COLORS.rowDivider,
  style: ExcelJS.BorderStyle = 'thin'
): Partial<ExcelJS.Borders> => ({
  bottom: { style, color: { argb: color } },
});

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

export function applyPercentCellStyle(cell: ExcelJS.Cell, pct: number) {
  if (pct >= 80) {
    cell.fill = solidFill(EXCEL_COLORS.emeraldBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.emeraldText } };
  } else if (pct >= 65) {
    cell.fill = solidFill(EXCEL_COLORS.blueBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.blueText } };
  } else if (pct >= 50) {
    cell.fill = solidFill(EXCEL_COLORS.amberBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.amberText } };
  } else {
    cell.fill = solidFill(EXCEL_COLORS.roseBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.roseText } };
  }
}

export function applySemanticTextStyle(cell: ExcelJS.Cell, rawText: string) {
  const t = rawText.trim().toLowerCase();
  if (!t || t === '-' || t === '–') return;

  if (t === 'nam') {
    cell.fill = solidFill(EXCEL_COLORS.blueBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.blueText } };
    return;
  }
  if (t === 'nữ' || t === 'nu') {
    cell.fill = solidFill(EXCEL_COLORS.pinkBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.pinkText } };
    return;
  }

  if (
    t.includes('phụ đạo gấp') || t.includes('cần cố gắng') || t.includes('đã nghỉ') ||
    t.includes('tạm khóa') || t.includes('khóa') || t.includes('vắng') ||
    t === 'nghỉ' || t.includes('sụt giảm') || t.includes('nguy cơ') ||
    t.includes('chưa đạt') || t.includes('yếu') || t.includes('kém') || t.includes('đồng')
  ) {
    cell.fill = solidFill(EXCEL_COLORS.roseBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.roseText } };
  } else if (
    t.includes('cần củng cố') || t.includes('bảo lưu') || t.includes('tạm dừng') ||
    t.includes('đi muộn') || t.includes('trung bình') || t.includes('giảm nhẹ') ||
    t.includes('vàng') || t.includes('bạc') || t.includes('cảnh báo')
  ) {
    cell.fill = solidFill(EXCEL_COLORS.amberBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.amberText } };
  } else if (
    t.includes('quản trị') || t.includes('ngữ pháp') || t.includes('tinh anh') ||
    t.includes('cao thủ') || t.includes('vượt trội') || t.includes('ưu tú')
  ) {
    cell.fill = solidFill(EXCEL_COLORS.purpleBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.purpleText } };
  } else if (
    t.includes('đang học') || t.includes('hoạt động') || t.includes('online') ||
    t.includes('có mặt') || t.includes('đã học') || t.includes('nắm vững') ||
    t.includes('xuất sắc') || t.includes('xuất chúng') || t.includes('quán quân') ||
    t.includes('giỏi') || t.includes('đạt yêu cầu') || t.includes('bứt phá') ||
    t.includes('tiến bộ') || t.includes('trợ giảng') || t.includes('kế toán')
  ) {
    cell.fill = solidFill(EXCEL_COLORS.emeraldBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.emeraldText } };
  } else if (
    t.includes('giáo viên') || t.includes('từ vựng') || t.includes('sắp diễn ra') ||
    t.includes('khá') || t.includes('bạch kim') || t.includes('kim cương') ||
    t.includes('học sinh')
  ) {
    cell.fill = solidFill(EXCEL_COLORS.blueBg);
    cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.blueText } };
  } else if (t.includes('offline') || t.includes('chưa xếp lớp') || t.includes('chưa có')) {
    cell.fill = solidFill(EXCEL_COLORS.slateBg);
    cell.font = { name: EXCEL_FONT, size: 10, color: { argb: EXCEL_COLORS.muted } };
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
