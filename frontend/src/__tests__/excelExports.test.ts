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
  configureMinimalSheet,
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
});
