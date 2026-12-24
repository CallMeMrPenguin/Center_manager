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
  buildExportFilename,
  buildTimestampedExportFilename,
  EXCEL_COLORS,
} from '../utils/excelTheme';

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

  it('formats Vietnamese export filenames with class first, diacritics, and Vietnamese time_date', () => {
    const fixedDate = new Date(2026, 11, 24, 21, 12, 0);
    expect(buildExportFilename('Ma Trận Nắm Vững Kiến Thức', 'Kid 8.1')).toBe(
      'Kid 8.1 - Ma Trận Nắm Vững Kiến Thức'
    );
    expect(buildExportFilename('Danh Sách Học Sinh', 'Tất cả lớp')).toBe('Danh Sách Học Sinh');
    expect(
      buildTimestampedExportFilename('Ma Trận Nắm Vững Kiến Thức', 'Kid 8.1', 'xlsx', fixedDate)
    ).toBe('Kid 8.1 - Ma Trận Nắm Vững Kiến Thức - 21h12_24-12-2026.xlsx');
  });

  it('keeps KPI summary cards compact on wide sheets instead of stretching across all columns', async () => {
    const wb = await createExcelWorkbook();
    const ws = wb.addWorksheet('WideMatrix');
    const colWidths = [10, 24, 13, ...Array(14).fill(18)];
    colWidths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });

    writeKpiStrip(
      ws,
      4,
      [
        { label: 'Tổng học sinh', value: '20 HS' },
        { label: 'Số chuyên đề', value: '14 mục' },
        { label: 'Điểm TB', value: '7.4 / 10' },
        { label: 'Nắm vững', value: '45%' },
      ],
      colWidths.length,
      colWidths
    );

    // Compact cards stay on the left (cols 1..6), leaving far-right columns cleanly untouched
    expect(ws.getCell(4, 1).value).toBe('TỔNG HỌC SINH');
    expect(ws.getCell(4, 10).value).toBeNull();
    expect(ws.getCell(4, 10).fill).toBeUndefined();
  });
});
