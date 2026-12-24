import { format1Dec, trunc1Dec } from '../../../utils';
import { showToast } from '../../../components/Toast';
import { StudentRemedialSummaryRow } from './computeWeaknessRemedial';
import {
  EXCEL_FONT,
  EXCEL_COLORS,
  createExcelWorkbook,
  solidFill,
  bottomHairline,
  configureMinimalSheet,
  writeTitleBanner,
  writeKpiStrip,
  styleTableHeaderRow,
  applyScoreCellStyle,
  applySemanticTextStyle,
  autoFitColumns,
  computeAutoRowHeight,
  writeCommentaryBlock,
  buildTimestampedExportFilename,
  downloadExcelWorkbook,
  appendReportGlossarySheet,
} from '../../../utils/excelTheme';
import { buildRemedialCommentary } from './reportExportCommentary';

export async function exportRemedialExcel({
  rows,
  className,
  skillFilter = 'all',
  skipCommentary = false,
}: {
  rows: StudentRemedialSummaryRow[];
  className?: string;
  skillFilter?: 'all' | 'grammar' | 'vocab';
  skipCommentary?: boolean;
}) {
  if (!rows || rows.length === 0) {
    showToast('Không có dữ liệu học sinh cần phụ đạo để xuất.', 'warning');
    return;
  }

  try {
    const workbook = await createExcelWorkbook();
    const nowStr = new Date().toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const scopeLabel =
      skillFilter === 'grammar' ? 'Ngữ Pháp' : skillFilter === 'vocab' ? 'Từ Vựng' : 'Tất Cả Kỹ Năng';
    const clsTitle = className ? ` — LỚP ${className.toUpperCase()}` : '';

    // ─── SHEET 1: TỔNG HỢP THEO HỌC SINH (CLEAN BULLETED LISTS) ─────────────
    const ws = workbook.addWorksheet('Cần Phụ Đạo');
    const headers = [
      'STT',
      'Học Sinh',
      'Lớp',
      'Mức Độ',
      'Số Chuyên Đề',
      'Chuyên Đề Ngữ Pháp Yếu',
      'Chuyên Đề Từ Vựng Yếu',
    ];
    const colCount = headers.length;

    const urgentCount = rows.filter((r) => r.urgent_count > 0).length;
    const totalGrammar = rows.reduce(
      (sum, r) => sum + r.weak_units.filter((u) => u.skill === 'grammar').length,
      0
    );
    const totalVocab = rows.reduce(
      (sum, r) => sum + r.weak_units.filter((u) => u.skill === 'vocab').length,
      0
    );

    const kpiStart = writeTitleBanner(
      ws,
      `DANH SÁCH HỌC SINH CẦN PHỤ ĐẠO${clsTitle}`,
      `Xuất lúc ${nowStr}   ·   Phạm vi: ${scopeLabel}   ·   Tổng: ${rows.length} học sinh`,
      colCount
    );

    const colWidths = [10, 24, 14, 21, 16, 44, 34];
    colWidths.forEach((w, i) => {
      ws.getColumn(i + 1).width = w;
    });

    const headerRowNum = writeKpiStrip(
      ws,
      kpiStart,
      [
        { label: 'Học sinh bổ trợ', value: `${rows.length} HS`, color: EXCEL_COLORS.amberText, bg: EXCEL_COLORS.amberBg },
        { label: 'Phụ đạo gấp (<5.0)', value: `${urgentCount} HS`, color: EXCEL_COLORS.roseText, bg: EXCEL_COLORS.roseBg },
        { label: 'Ngữ Pháp yếu', value: `${totalGrammar} mục`, color: EXCEL_COLORS.purpleText, bg: EXCEL_COLORS.purpleBg },
        { label: 'Từ Vựng yếu', value: `${totalVocab} mục`, color: EXCEL_COLORS.blueText, bg: EXCEL_COLORS.blueBg },
      ],
      colCount,
      colWidths
    );

    const leftCols = new Set<number>([2, 6, 7]);
    const hRow = ws.getRow(headerRowNum);
    headers.forEach((h, i) => { hRow.getCell(i + 1).value = h; });
    styleTableHeaderRow(hRow, colCount, leftCols);

    const formattedRows = rows.map((r, idx) => {
      const grammarLines = r.weak_units
        .filter((u) => u.skill === 'grammar')
        .sort((a, b) => a.avg_score - b.avg_score)
        .map((u) => `• ${u.topic_name} (${format1Dec(u.avg_score)}đ)`)
        .join('\n');

      const vocabLines = r.weak_units
        .filter((u) => u.skill === 'vocab')
        .sort((a, b) => a.avg_score - b.avg_score)
        .map((u) => `• ${u.topic_name} (${format1Dec(u.avg_score)}đ)`)
        .join('\n');

      return [
        idx + 1,
        `${r.student_name}${r.nickname ? ` (${r.nickname})` : ''}`,
        r.class_name || className || '-',
        r.status,
        r.weak_units.length,
        grammarLines || '–',
        vocabLines || '–',
      ];
    });

    formattedRows.forEach((vals, rIdx) => {
      const row = ws.getRow(headerRowNum + 1 + rIdx);
      row.height = computeAutoRowHeight(vals, colWidths, 28, 320);
      const rowBg = rIdx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;

      vals.forEach((val, cIdx) => {
        const colNum = cIdx + 1;
        const cell = row.getCell(colNum);
        cell.value = val;
        cell.fill = solidFill(rowBg);
        cell.border = bottomHairline();
        cell.font = {
          name: EXCEL_FONT,
          size: 10,
          bold: colNum === 2,
          color: {
            argb: colNum === 1 ? EXCEL_COLORS.muted : colNum === 2 ? EXCEL_COLORS.ink : EXCEL_COLORS.body,
          },
        };
        cell.alignment = {
          vertical: 'middle',
          horizontal: leftCols.has(colNum) ? 'left' : 'center',
          wrapText: colNum === 6 || colNum === 7,
        };

        if (colNum === 3 && val && val !== '-') {
          cell.fill = solidFill(EXCEL_COLORS.blueBg);
          cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.blueText } };
        } else if (colNum === 4) {
          applySemanticTextStyle(cell, String(val));
        } else if (colNum === 5) {
          const cnt = Number(val) || 0;
          cell.fill = solidFill(cnt >= 5 ? EXCEL_COLORS.roseBg : cnt >= 2 ? EXCEL_COLORS.amberBg : EXCEL_COLORS.blueBg);
          cell.font = {
            name: EXCEL_FONT,
            size: 10,
            bold: true,
            color: { argb: cnt >= 5 ? EXCEL_COLORS.roseText : cnt >= 2 ? EXCEL_COLORS.amberText : EXCEL_COLORS.blueText },
          };
        } else if (colNum === 6) {
          if (val !== '–') {
            cell.fill = solidFill(EXCEL_COLORS.purpleBg);
            cell.font = { name: EXCEL_FONT, size: 9.5, color: { argb: EXCEL_COLORS.purpleText } };
            cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
          } else {
            cell.alignment = { vertical: 'middle', horizontal: 'center' };
            cell.font = { name: EXCEL_FONT, size: 10, color: { argb: EXCEL_COLORS.muted } };
          }
        } else if (colNum === 7) {
          if (val !== '–') {
            cell.fill = solidFill(EXCEL_COLORS.blueBg);
            cell.font = { name: EXCEL_FONT, size: 9.5, color: { argb: EXCEL_COLORS.blueText } };
            cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
          } else {
            cell.alignment = { vertical: 'middle', horizontal: 'center' };
            cell.font = { name: EXCEL_FONT, size: 10, color: { argb: EXCEL_COLORS.muted } };
          }
        }
      });
    });

    if (!skipCommentary) {
      writeCommentaryBlock(
        ws,
        headerRowNum + 1 + formattedRows.length,
        'Nhận Xét & Đánh Giá — Danh Sách Cần Phụ Đạo',
        buildRemedialCommentary(rows, className ? `Lớp ${className}` : 'Toàn Trung Tâm'),
        colCount,
        colWidths
      );
    }
    ws.autoFilter = {
      from: { row: headerRowNum, column: 1 },
      to: { row: headerRowNum + formattedRows.length, column: colCount },
    };
    configureMinimalSheet(ws, headerRowNum);

    // ─── SHEET 2: CHI TIẾT TỪNG CHUYÊN ĐỀ (DỄ LỌC THEO UNIT / KỸ NĂNG) ──────
    const wsDetail = workbook.addWorksheet('Chi Tiết Chuyên Đề');
    const detailHeaders = ['STT', 'Học Sinh', 'Lớp', 'Kỹ Năng', 'Chuyên Đề / Unit', 'Điểm Đánh Giá', 'Mức Độ'];
    const detailStart = writeTitleBanner(
      wsDetail,
      `CHI TIẾT CHUYÊN ĐỀ YẾU${clsTitle}`,
      `Mỗi dòng tương ứng 1 chuyên đề cần phụ đạo — hỗ trợ lọc trực tiếp theo Kỹ năng hoặc Unit`,
      detailHeaders.length
    );

    const dLeftCols = new Set<number>([2, 5]);
    const dhRow = wsDetail.getRow(detailStart);
    detailHeaders.forEach((h, i) => { dhRow.getCell(i + 1).value = h; });
    styleTableHeaderRow(dhRow, detailHeaders.length, dLeftCols);

    const detailRows: any[][] = [];
    rows.forEach((r) => {
      const sortedUnits = [...r.weak_units].sort((a, b) => a.avg_score - b.avg_score);
      sortedUnits.forEach((u) => {
        detailRows.push([
          detailRows.length + 1,
          `${r.student_name}${r.nickname ? ` (${r.nickname})` : ''}`,
          r.class_name || className || '-',
          u.skill === 'grammar' ? 'Ngữ Pháp' : 'Từ Vựng',
          u.topic_name,
          trunc1Dec(u.avg_score),
          u.avg_score < 5.0 ? 'Cần Phụ Đạo Gấp' : 'Cần Củng Cố',
        ]);
      });
    });

    const dWidths = autoFitColumns(wsDetail, detailHeaders, detailRows, 12, 46);
    detailRows.forEach((vals, rIdx) => {
      const row = wsDetail.getRow(detailStart + 1 + rIdx);
      row.height = computeAutoRowHeight(vals, dWidths, 24);
      const rowBg = rIdx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;
      vals.forEach((val, cIdx) => {
        const colNum = cIdx + 1;
        const cell = row.getCell(colNum);
        cell.value = val;
        cell.fill = solidFill(rowBg);
        cell.border = bottomHairline();
        cell.font = {
          name: EXCEL_FONT,
          size: 10,
          bold: colNum === 2,
          color: { argb: colNum === 1 ? EXCEL_COLORS.muted : colNum === 2 ? EXCEL_COLORS.ink : EXCEL_COLORS.body },
        };
        cell.alignment = { vertical: 'middle', horizontal: dLeftCols.has(colNum) ? 'left' : 'center', wrapText: colNum === 5 };

        if (colNum === 4 || colNum === 7) {
          applySemanticTextStyle(cell, String(val));
        } else if (colNum === 6 && typeof val === 'number') {
          applyScoreCellStyle(cell, val);
        }
      });
    });

    if (detailRows.length > 0) {
      wsDetail.autoFilter = {
        from: { row: detailStart, column: 1 },
        to: { row: detailStart + detailRows.length, column: detailHeaders.length },
      };
    }
    configureMinimalSheet(wsDetail, detailStart);
    appendReportGlossarySheet(workbook);

    await downloadExcelWorkbook(
      workbook,
      buildTimestampedExportFilename('Danh Sách Cần Phụ Đạo', className, 'xlsx')
    );
    showToast('Đã xuất file Excel danh sách cần phụ đạo!', 'success');
  } catch (err: any) {
    console.error('Lỗi xuất Excel phụ đạo:', err);
    showToast('Xuất Excel danh sách cần phụ đạo thất bại: ' + (err?.message || err), 'error');
  }
}
