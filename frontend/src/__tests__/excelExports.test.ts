import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  createExcelWorkbook,
  safeWorksheetName,
  writeTitleBanner,
  writeKpiStrip,
  styleTableHeaderRow,
  applyScoreCellStyle,
  applySemanticTextStyle,
  applyTrendCellStyle,
  autoFitColumns,
  computeAutoRowHeight,
  configureMinimalSheet,
  EXCEL_COLORS,
} from '../utils/excelTheme';
import { getUserAvatarDataUri } from '../components/avatar';

describe('Modern ExcelJS theme & workbook generation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('deduplicates and sanitizes worksheet names safely', () => {
    const used = new Set<string>();
    expect(safeWorksheetName('Lớp 10A/1: *test*', used)).toBe('Lớp 10A1 test');
    expect(safeWorksheetName('Lớp 10A/1: *test*', used)).toBe('Lớp 10A1 test (2)');
    expect(safeWorksheetName("'Quoted'", used)).toBe('Quoted');
    expect(safeWorksheetName('A'.repeat(40), used).length).toBeLessThanOrEqual(31);
  });

  it('builds and serializes a full styled workbook buffer without errors', async () => {
    const wb = await createExcelWorkbook();
    const ws = wb.addWorksheet(safeWorksheetName('Bảng Xếp Hạng'));
    const kpiStart = writeTitleBanner(ws, 'BẢNG XẾP HẠNG', 'Ngày xuất: 24/12/2026', 6);
    const headerRow = writeKpiStrip(
      ws,
      kpiStart,
      [
        { label: 'Tổng HS', value: '12 HS' },
        { label: 'TB Lớp', value: '8.2 / 10' },
        { label: 'Giỏi', value: '8 HS' },
      ],
      6
    );
    const headers = ['STT', 'Họ và Tên', 'Từ Vựng', 'Luyện Đề', 'Xu Hướng', 'Xếp Hạng'];
    const hRow = ws.getRow(headerRow);
    headers.forEach((h, i) => { hRow.getCell(i + 1).value = h; });
    styleTableHeaderRow(hRow, headers.length, new Set([2]));

    const r = ws.getRow(headerRow + 1);
    r.getCell(1).value = 1;
    r.getCell(2).value = 'Nguyễn Văn A';
    r.getCell(3).value = 8.5;
    applyScoreCellStyle(r.getCell(3), 8.5);
    r.getCell(4).value = 6.0;
    applyScoreCellStyle(r.getCell(4), 6.0);
    r.getCell(5).value = '+0.4/buổi';
    applyTrendCellStyle(r.getCell(5), '+0.4/buổi');
    r.getCell(6).value = 'Kim Cương (Xuất Sắc)';
    applySemanticTextStyle(r.getCell(6), 'Kim Cương (Xuất Sắc)');

    autoFitColumns(ws, headers, [[1, 'Nguyễn Văn A', 8.5, 6.0, '+0.4/buổi', 'Kim Cương (Xuất Sắc)']]);
    configureMinimalSheet(ws, headerRow);

    const buf = await wb.xlsx.writeBuffer();
    expect(buf.byteLength).toBeGreaterThan(2000);
  });

  it('handles narrow tables where KPI item count exceeds column count', async () => {
    const wb = await createExcelWorkbook();
    const ws = wb.addWorksheet('Narrow');
    const nextRow = writeKpiStrip(
      ws,
      4,
      [
        { label: 'A', value: 1 },
        { label: 'B', value: 2 },
        { label: 'C', value: 3 },
        { label: 'D', value: 4 },
        { label: 'E', value: 5 },
      ],
      2
    );
    expect(nextRow).toBe(7);
    const buf = await wb.xlsx.writeBuffer();
    expect(buf.byteLength).toBeGreaterThan(1000);
  });

  it('auto-sizes STT >= 10, computes dynamic multi-line row height, and colors statuses accurately', async () => {
    const wb = await createExcelWorkbook();
    const ws = wb.addWorksheet('Students');
    const headers = ['STT', 'Học Sinh', 'Giới Tính', 'Trạng Thái', 'Chuyên Đề Yếu'];
    const multiLine = '• Unit 1 (2.0đ)\n• Unit 2 (3.5đ)\n• Unit 3 (4.0đ)\n• Unit 4 (4.2đ)';
    const rows = [[1, 'Nguyễn Minh An', 'Nữ', 'Đang học', multiLine]];

    const widths = autoFitColumns(ws, headers, rows);
    expect(widths[0]).toBeGreaterThanOrEqual(10);
    const dynamicHeight = computeAutoRowHeight(rows[0], widths);
    expect(dynamicHeight).toBeGreaterThanOrEqual(65);

    const row = ws.getRow(2);
    row.getCell(3).value = 'Nữ';
    applySemanticTextStyle(row.getCell(3), 'Nữ');
    expect((row.getCell(3).font as any)?.color?.argb).toBe(EXCEL_COLORS.pinkText);

    row.getCell(4).value = 'Đang học';
    applySemanticTextStyle(row.getCell(4), 'Đang học');
    expect((row.getCell(4).font as any)?.color?.argb).toBe(EXCEL_COLORS.emeraldText);

    row.getCell(5).value = 'Cần Phụ Đạo Gấp';
    applySemanticTextStyle(row.getCell(5), 'Cần Phụ Đạo Gấp');
    expect((row.getCell(5).font as any)?.color?.argb).toBe(EXCEL_COLORS.roseText);
  });

  it('generates deterministic offline SVG data URI avatars', () => {
    const a1 = getUserAvatarDataUri('student-101');
    const a2 = getUserAvatarDataUri('student-101');
    const b1 = getUserAvatarDataUri('student-102');
    expect(a1.startsWith('data:image/svg+xml;utf8,')).toBe(true);
    expect(a1).toBe(a2);
    expect(a1).not.toBe(b1);
  });
});
