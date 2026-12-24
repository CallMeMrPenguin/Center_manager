import { format1Dec, trunc1Dec } from '../../../utils';
import { showToast } from '../../../components/Toast';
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
  applyPercentCellStyle,
  applySemanticTextStyle,
  autoFitColumns,
  writeCommentaryBlock,
  buildTimestampedExportFilename,
  downloadExcelWorkbook,
  appendReportGlossarySheet,
} from '../../../utils/excelTheme';
import { appendFluctuationsSheet, appendHistorySheet } from './overviewWorkbookSheets';
import { appendUnitBreakdownSheet } from './overviewSkillSheets';
import { buildClassBenchmarkCommentary } from './reportExportCommentary';

const nowVnStr = () =>
  new Date().toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export async function exportFluctuationsExcel({
  rankings,
  sessionRecords,
  className,
}: {
  rankings: any[];
  sessionRecords: any[];
  className?: string;
}) {
  if (!rankings || rankings.length === 0) {
    showToast('Chưa có dữ liệu biến động điểm số để xuất.', 'warning');
    return;
  }
  const wb = await createExcelWorkbook();
  const used = new Set<string>();
  const isAll = !className;
  appendFluctuationsSheet(wb, used, {
    titleScope: isAll ? 'Toàn Trung Tâm' : `Lớp ${className}`,
    rankings,
    sessionRecords,
    includeClassCol: isAll,
    nowStr: nowVnStr(),
  });
  appendReportGlossarySheet(wb, used);
  await downloadExcelWorkbook(wb, buildTimestampedExportFilename('Biến Động Điểm Số', className, 'xlsx'));
  showToast('Đã xuất Excel biến động điểm số kèm nhận xét!', 'success');
}

export async function exportUnitBreakdownExcel({
  units,
  className,
}: {
  units: any[];
  className?: string;
}) {
  if (!units || units.length === 0) {
    showToast('Chưa có dữ liệu thống kê kỹ năng & Unit để xuất.', 'warning');
    return;
  }
  const wb = await createExcelWorkbook();
  const used = new Set<string>();
  const isAll = !className;
  appendUnitBreakdownSheet(wb, used, {
    titleScope: isAll ? 'Toàn Trung Tâm' : `Lớp ${className}`,
    units,
    includeClassCol: isAll,
    nowStr: nowVnStr(),
  });
  appendReportGlossarySheet(wb, used);
  await downloadExcelWorkbook(wb, buildTimestampedExportFilename('Thống Kê Kỹ Năng & Unit', className, 'xlsx'));
  showToast('Đã xuất Excel thống kê Unit kèm nhận xét!', 'success');
}

export async function exportGradeHistoryExcel({
  sessionRecords,
  className,
  studentName,
}: {
  sessionRecords: any[];
  className?: string;
  studentName?: string;
}) {
  if (!sessionRecords || sessionRecords.length === 0) {
    showToast('Chưa có lịch sử điểm số để xuất.', 'warning');
    return;
  }
  const wb = await createExcelWorkbook();
  const used = new Set<string>();
  const isIndividual = Boolean(studentName);
  const titleScope = isIndividual
    ? `${studentName}${className ? ` — Lớp ${className}` : ''}`
    : className
    ? `Lớp ${className}`
    : 'Toàn Trung Tâm';

  appendHistorySheet(wb, used, {
    titleScope,
    sessionRecords,
    includeClassCol: !className,
    nowStr: nowVnStr(),
    skipCommentary: isIndividual,
  });
  appendReportGlossarySheet(wb, used);

  const topic = isIndividual ? `Lịch Sử Điểm - ${studentName}` : 'Lịch Sử Điểm Số';
  await downloadExcelWorkbook(wb, buildTimestampedExportFilename(topic, className, 'xlsx'));
  showToast('Đã xuất Excel lịch sử điểm số!', 'success');
}

export async function exportClassBenchmarkExcel(rows: any[]) {
  if (!rows || rows.length === 0) {
    showToast('Chưa có dữ liệu so sánh lớp để xuất.', 'warning');
    return;
  }
  const wb = await createExcelWorkbook();
  const ws = wb.addWorksheet(safeWorksheetName('So Sánh Các Lớp'));
  const headers = ['STT', 'Tên Lớp Học', 'Khối', 'Sĩ Số', 'Chuyên Cần', 'Điểm Gần Nhất', 'Tỷ Lệ Tiến Bộ', 'Mức Phân Hóa', 'Đánh Giá Hiệu Quả'];
  const describeSpread = (sdVal: number) => {
    if (sdVal <= 0) return '-';
    if (sdVal < 0.9) return 'Đồng đều';
    if (sdVal <= 1.6) return 'Phân hóa vừa';
    if (sdVal <= 2.5) return 'Phân hóa rõ';
    return 'Phân hóa mạnh';
  };
  const rowsData = rows.map((r, i) => [
    i + 1,
    r.class_name,
    r.grade || '-',
    `${r.studentCount} HS`,
    `${r.attendancePct}%`,
    r.avgEma > 0 ? trunc1Dec(r.avgEma) : '-',
    `${r.improvingPct}%`,
    describeSpread(Number(r.classSd || 0)),
    r.evaluation || '-',
  ]);

  const colWidths = autoFitColumns(ws, headers, rowsData, 11, 28);
  const active = rows.filter((r) => Number(r.studentCount || 0) > 0);
  const totalHs = active.reduce((s, r) => s + Number(r.studentCount || 0), 0);
  const scored = active.map((r) => Number(r.avgEma || 0)).filter((v) => v > 0);
  const avgAll = scored.length > 0 ? trunc1Dec(scored.reduce((a, b) => a + b, 0) / scored.length) : 0;

  const kpiStart = writeTitleBanner(
    ws,
    'SO SÁNH HIỆU QUẢ CÁC LỚP HỌC — TOÀN TRUNG TÂM',
    `Xuất lúc ${nowVnStr()}   ·   Tổng: ${active.length} lớp có học sinh`,
    headers.length
  );
  const headerRowNum = writeKpiStrip(
    ws,
    kpiStart,
    [
      { label: 'Tổng số lớp', value: `${active.length} lớp`, color: EXCEL_COLORS.ink },
      { label: 'Tổng học sinh', value: `${totalHs} HS`, color: EXCEL_COLORS.blueText, bg: EXCEL_COLORS.blueBg },
      { label: 'Điểm TB trung tâm', value: avgAll > 0 ? `${format1Dec(avgAll)} / 10` : '-', color: EXCEL_COLORS.emeraldText, bg: EXCEL_COLORS.emeraldBg },
    ],
    headers.length,
    colWidths
  );

  const hRow = ws.getRow(headerRowNum);
  headers.forEach((h, i) => { hRow.getCell(i + 1).value = h; });
  styleTableHeaderRow(hRow, headers.length, new Set([2]));

  rowsData.forEach((vals, rIdx) => {
    const row = ws.getRow(headerRowNum + 1 + rIdx);
    row.height = 24;
    const rowBg = rIdx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;
    vals.forEach((v, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = v;
      cell.fill = solidFill(rowBg);
      cell.border = bottomHairline();
      cell.font = { name: EXCEL_FONT, size: 10, bold: cIdx === 1, color: { argb: cIdx === 0 ? EXCEL_COLORS.muted : cIdx === 1 ? EXCEL_COLORS.ink : EXCEL_COLORS.body } };
      cell.alignment = { vertical: 'middle', horizontal: cIdx === 1 ? 'left' : 'center' };
      if (cIdx === 4) {
        const pct = parseFloat(String(v));
        if (!isNaN(pct)) applyPercentCellStyle(cell, pct);
      } else if (cIdx === 5 && typeof v === 'number' && v > 0) {
        applyScoreCellStyle(cell, v);
      } else if (cIdx === 7 && v && v !== '-') {
        const s = String(v);
        if (s.includes('mạnh')) {
          cell.fill = solidFill(EXCEL_COLORS.roseBg);
          cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.roseText } };
        } else if (s.includes('rõ')) {
          cell.fill = solidFill(EXCEL_COLORS.amberBg);
          cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.amberText } };
        } else if (s.includes('Đồng đều')) {
          cell.fill = solidFill(EXCEL_COLORS.emeraldBg);
          cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.emeraldText } };
        }
      } else if (cIdx === 8) {
        applySemanticTextStyle(cell, String(v));
      }
    });
  });

  const nextRow = headerRowNum + 1 + rowsData.length;
  writeCommentaryBlock(
    ws,
    nextRow,
    'Nhận Xét & Đánh Giá — So Sánh Các Lớp',
    buildClassBenchmarkCommentary(rows),
    headers.length,
    colWidths
  );

  ws.autoFilter = { from: { row: headerRowNum, column: 1 }, to: { row: headerRowNum + rowsData.length, column: headers.length } };
  configureMinimalSheet(ws, headerRowNum);
  appendReportGlossarySheet(wb);

  await downloadExcelWorkbook(wb, buildTimestampedExportFilename('Bảng So Sánh Các Lớp', 'Trung Tâm', 'xlsx'));
  showToast('Đã xuất Excel so sánh các lớp kèm nhận xét!', 'success');
}
