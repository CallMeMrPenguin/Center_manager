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
import {
  appendRankingsSheet,
  appendGroupingSheet,
  appendFluctuationsSheet,
  appendHistorySheet,
} from '../pages/reports/utils/overviewWorkbookSheets';
import { appendUnitBreakdownSheet } from '../pages/reports/utils/overviewSkillSheets';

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

  it('builds a multi-sheet Overview workbook for both Trung Tâm and a specific class', async () => {
    const fixedDate = new Date(2026, 11, 24, 21, 25, 0);
    expect(buildTimestampedExportFilename('Báo Cáo Tổng Quan', 'Trung Tâm', 'xlsx', fixedDate)).toBe(
      'Trung Tâm - Báo Cáo Tổng Quan - 21h25_24-12-2026.xlsx'
    );
    expect(buildTimestampedExportFilename('Báo Cáo Tổng Quan', 'Kid 8.1', 'xlsx', fixedDate)).toBe(
      'Kid 8.1 - Báo Cáo Tổng Quan - 21h25_24-12-2026.xlsx'
    );

    const wb = await createExcelWorkbook();
    const used = new Set<string>();
    const sampleRankings = [
      { student_id: 1, full_name: 'Nguyễn Minh An', class_id: 1, class_name: 'Kid 8.1', present_count: 10, total_sessions: 10, avg_vocab: 8.5, avg_grammar: 8.2, avg_homework: 9.0, avg_mock_test: 8.4, trend_slope: 0.3, ema_level: 8.4, performance_index: 84 },
      { student_id: 2, full_name: 'Trần Gia Bảo', class_id: 1, class_name: 'Kid 8.1', present_count: 8, total_sessions: 10, avg_vocab: 5.5, avg_grammar: 5.2, avg_homework: 6.0, avg_mock_test: 5.0, trend_slope: -0.2, ema_level: 5.3, performance_index: 54 },
    ];
    const sampleRecords = [
      { student_id: 1, full_name: 'Nguyễn Minh An', class_id: 1, class_name: 'Kid 8.1', date: '2026-12-24', status: 'Có mặt', check_1: 8.5, check_2: 8.2, homework: 9.0, mock_test: 8.4 },
    ];
    appendRankingsSheet(wb, used, { titleScope: 'Lớp Kid 8.1', items: sampleRankings, includeClassCol: false, nowStr: '21:25 24/12/2026' });
    appendGroupingSheet(wb, used, { titleScope: 'Lớp Kid 8.1', students: sampleRankings, includeClassCol: false, nowStr: '21:25 24/12/2026' });
    appendFluctuationsSheet(wb, used, { titleScope: 'Lớp Kid 8.1', rankings: sampleRankings, sessionRecords: sampleRecords, includeClassCol: false, nowStr: '21:25 24/12/2026' });
    appendUnitBreakdownSheet(wb, used, { titleScope: 'Lớp Kid 8.1', units: [{ unit_key: 'Unit 1', skill: 'vocab', avg_score: 7.5, student_count: 2, mastered_count: 1, weak_count: 1, mastery_pct: 50, recommendation: 'Ôn tập thêm' }], includeClassCol: false, nowStr: '21:25 24/12/2026' });
    appendHistorySheet(wb, used, { titleScope: 'Lớp Kid 8.1', sessionRecords: sampleRecords, includeClassCol: false, nowStr: '21:25 24/12/2026' });

    expect(wb.worksheets.map((s) => s.name)).toEqual([
      'Bảng Xếp Hạng',
      'Phân Nhóm Học Lực',
      'Biến Động Điểm Số',
      'Thống Kê Unit',
      'Lịch Sử Điểm Số',
    ]);

    // Class-level sheets include compact commentary blocks beneath data rows
    const rankingsSheet = wb.getWorksheet('Bảng Xếp Hạng')!;
    const hasCommentaryHeader = Array.from({ length: rankingsSheet.rowCount }, (_, i) =>
      String(rankingsSheet.getCell(i + 1, 1).value || '')
    ).some((v) => v.includes('NHẬN XÉT'));
    expect(hasCommentaryHeader).toBe(true);

    // Individual student history export skips commentary cleanly
    const indivWb = await createExcelWorkbook();
    appendHistorySheet(indivWb, new Set<string>(), {
      titleScope: 'Nguyễn Minh An',
      sessionRecords: sampleRecords,
      includeClassCol: false,
      nowStr: '21:25 24/12/2026',
      skipCommentary: true,
    });
    const indivSheet = indivWb.getWorksheet('Lịch Sử Điểm Số')!;
    const hasIndivCommentary = Array.from({ length: indivSheet.rowCount }, (_, i) =>
      String(indivSheet.getCell(i + 1, 1).value || '')
    ).some((v) => v.includes('NHẬN XÉT'));
    expect(hasIndivCommentary).toBe(false);

    const buf = await wb.xlsx.writeBuffer();
    expect(buf.byteLength).toBeGreaterThan(3000);
  });
});
