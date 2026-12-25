import { format1Dec, trunc1Dec } from '../../../utils';
import { showToast } from '../../../components/Toast';
import { HeatmapUnit, HeatmapStudent, resolveFullUnitInfo } from '../components/heatmapUtils';
import {
  EXCEL_FONT,
  EXCEL_COLORS,
  createExcelWorkbook,
  solidFill,
  bottomHairline,
  configureMinimalSheet,
  writeTitleBanner,
  writeKpiStrip,
  applyScoreCellStyle,
  writeCommentaryBlock,
  buildTimestampedExportFilename,
  appendReportGlossarySheet,
} from '../../../utils/excelTheme';
import { buildMasteryCommentary } from './reportExportCommentary';
import {
  buildMasteryPivotRows,
  downloadInteractiveRankingsWorkbook,
} from './buildStudentExcelSummary';

export async function exportMasteryExcel({
  units,
  students,
  className,
  grade,
  skipCommentary = false,
}: {
  units: HeatmapUnit[];
  students: HeatmapStudent[];
  className?: string;
  grade?: string;
  skipCommentary?: boolean;
}) {
  if (!students || students.length === 0 || !units || units.length === 0) {
    showToast('Chưa có dữ liệu ma trận nắm vững để xuất.', 'warning');
    return;
  }

  try {
    const workbook = await createExcelWorkbook();
    const ws = workbook.addWorksheet('Ma Trận Nắm Vững');

    const parsedUnits = units.map((u) => {
      const colKey = u.unit_id || `${u.unit_key}__${u.skill}`;
      const info = resolveFullUnitInfo(u.unit_key, u.unit_name, grade, u.skill, u.grammar_topic);
      const isGrammar = u.skill === 'grammar';
      const cleanKey = u.unit_key.replace(/\[K?\d+\]\s*/i, '').trim();
      let unitLabel = cleanKey;
      let topicLabel = u.grammar_topic || '';
      if (cleanKey.includes(':')) {
        const [uPart, gPart] = cleanKey.split(':');
        unitLabel = uPart.trim();
        if (!topicLabel) topicLabel = gPart.trim();
      }
      topicLabel = isGrammar
        ? topicLabel || info.grammarTopic || info.grammarSummaryVi || ''
        : info.unitName || '';
      const shortTopic = topicLabel.length > 26 ? `${topicLabel.slice(0, 24)}…` : topicLabel;
      const skillTag = isGrammar ? 'Ngữ Pháp' : 'Từ Vựng';
      const headerLabel = shortTopic ? `${unitLabel}\n${skillTag} · ${shortTopic}` : `${unitLabel}\n${skillTag}`;
      return { unit: u, colKey, isGrammar, headerLabel };
    });

    const sortedStudents = [...students].sort((a, b) =>
      (a.student_name || '').localeCompare(b.student_name || '', 'vi')
    );

    const colCount = 3 + parsedUnits.length;
    const nowStr = new Date().toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    // Compute overall summary metrics
    let totalScores = 0;
    let scoreSum = 0;
    let masteredScores = 0;
    const unitTotals = new Map<string, { sum: number; count: number }>();

    const studentRows = sortedStudents.map((st, idx) => {
      let sSum = 0;
      let sCnt = 0;
      const scores: Array<number | null> = parsedUnits.map(({ unit, colKey }) => {
        const uData = st.units?.[colKey] || st.units?.[unit.unit_key];
        const ema = uData?.ema_score;
        if (ema !== undefined && ema !== null && ema >= 0) {
          const val = trunc1Dec(Number(ema));
          sSum += val;
          sCnt += 1;
          totalScores += 1;
          scoreSum += val;
          if (val >= 8.0) masteredScores += 1;
          const prev = unitTotals.get(colKey) || { sum: 0, count: 0 };
          unitTotals.set(colKey, { sum: prev.sum + val, count: prev.count + 1 });
          return val;
        }
        return null;
      });
      const stAvg = sCnt > 0 ? trunc1Dec(sSum / sCnt) : null;
      return {
        stt: idx + 1,
        name: `${st.student_name}${st.nickname ? ` (${st.nickname})` : ''}`,
        avg: stAvg,
        scores,
      };
    });

    const overallAvg = totalScores > 0 ? trunc1Dec(scoreSum / totalScores) : 0;
    const masteredPct = totalScores > 0 ? Math.round((masteredScores / totalScores) * 100) : 0;
    const clsTitle = className ? ` — LỚP ${className.toUpperCase()}` : '';

    const kpiStart = writeTitleBanner(
      ws,
      `MA TRẬN NẮM VỮNG KIẾN THỨC${clsTitle}`,
      `Xuất lúc ${nowStr}   ·   Thang điểm 4 mức: ≥8.0 Xanh lá · 6.5–7.9 Xanh dương · 5.0–6.4 Vàng · <5.0 Đỏ`,
      colCount
    );

    const colWidths: number[] = [
      10,
      24,
      13,
      ...parsedUnits.map((pu) => {
        const longestLine = pu.headerLabel.split('\n').reduce((m, s) => Math.max(m, s.length), 0);
        return Math.min(28, Math.max(15, Math.ceil(longestLine * 1.1) + 4));
      }),
    ];
    colWidths.forEach((w, i) => {
      ws.getColumn(i + 1).width = w;
    });

    const headerRowNum = writeKpiStrip(
      ws,
      kpiStart,
      [
        { label: 'Tổng học sinh', value: `${sortedStudents.length} HS`, color: EXCEL_COLORS.ink },
        { label: 'Số chuyên đề / Unit', value: `${parsedUnits.length} mục`, color: EXCEL_COLORS.purpleText, bg: EXCEL_COLORS.purpleBg },
        { label: 'Điểm TB toàn bảng', value: overallAvg > 0 ? `${format1Dec(overallAvg)} / 10` : '–', color: EXCEL_COLORS.blueText, bg: EXCEL_COLORS.blueBg },
        { label: 'Nắm vững (≥8.0)', value: `${masteredPct}%`, color: EXCEL_COLORS.emeraldText, bg: EXCEL_COLORS.emeraldBg },
      ],
      colCount,
      colWidths
    );

    // Header Row with color-coded Từ Vựng (blue tint) & Ngữ Pháp (purple tint)
    const hRow = ws.getRow(headerRowNum);
    hRow.height = 42;
    const fixedHeaders = ['STT', 'Học Sinh', 'TB Cá Nhân'];
    fixedHeaders.forEach((h, i) => {
      const cell = hRow.getCell(i + 1);
      cell.value = h;
      cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.ink } };
      cell.fill = solidFill(EXCEL_COLORS.headerBg);
      cell.alignment = { vertical: 'middle', horizontal: i === 1 ? 'left' : 'center', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: EXCEL_COLORS.headerBorder } },
        bottom: { style: 'medium', color: { argb: EXCEL_COLORS.headerBorder } },
      };
    });

    parsedUnits.forEach((pu, i) => {
      const cell = hRow.getCell(4 + i);
      cell.value = pu.headerLabel;
      cell.font = {
        name: EXCEL_FONT,
        size: 9.5,
        bold: true,
        color: { argb: pu.isGrammar ? EXCEL_COLORS.purpleText : EXCEL_COLORS.blueText },
      };
      cell.fill = solidFill(pu.isGrammar ? EXCEL_COLORS.purpleBg : EXCEL_COLORS.blueBg);
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: EXCEL_COLORS.headerBorder } },
        bottom: { style: 'medium', color: { argb: EXCEL_COLORS.headerBorder } },
      };
    });

    // Data Rows
    studentRows.forEach((sr, rIdx) => {
      const row = ws.getRow(headerRowNum + 1 + rIdx);
      row.height = 25;
      const rowBg = rIdx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;

      const cStt = row.getCell(1);
      cStt.value = sr.stt;
      cStt.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.muted } };
      cStt.fill = solidFill(rowBg);
      cStt.alignment = { vertical: 'middle', horizontal: 'center' };
      cStt.border = bottomHairline();

      const cName = row.getCell(2);
      cName.value = sr.name;
      cName.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.ink } };
      cName.fill = solidFill(rowBg);
      cName.alignment = { vertical: 'middle', horizontal: 'left' };
      cName.border = bottomHairline();

      const cAvg = row.getCell(3);
      cAvg.border = bottomHairline();
      if (sr.avg !== null) {
        cAvg.value = sr.avg;
        applyScoreCellStyle(cAvg, sr.avg);
      } else {
        cAvg.value = '–';
        cAvg.fill = solidFill(rowBg);
        cAvg.font = { name: EXCEL_FONT, size: 10, color: { argb: EXCEL_COLORS.muted } };
        cAvg.alignment = { vertical: 'middle', horizontal: 'center' };
      }

      sr.scores.forEach((sc, uIdx) => {
        const cell = row.getCell(4 + uIdx);
        cell.border = bottomHairline();
        if (sc !== null) {
          cell.value = sc;
          applyScoreCellStyle(cell, sc);
        } else {
          cell.value = '–';
          cell.fill = solidFill(rowBg);
          cell.font = { name: EXCEL_FONT, size: 10, color: { argb: EXCEL_COLORS.muted } };
          cell.alignment = { vertical: 'middle', horizontal: 'center' };
        }
      });
    });

    // Summary Footer Row: Trung Bình Lớp
    const footerRowNum = headerRowNum + 1 + studentRows.length;
    const fRow = ws.getRow(footerRowNum);
    fRow.height = 28;
    ws.mergeCells(footerRowNum, 1, footerRowNum, 2);
    const fLabel = fRow.getCell(1);
    fLabel.value = 'TRUNG BÌNH LỚP';
    fLabel.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.ink } };
    fLabel.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    for (let c = 1; c <= 2; c++) {
      fRow.getCell(c).fill = solidFill(EXCEL_COLORS.headerBg);
      fRow.getCell(c).border = {
        top: { style: 'medium', color: { argb: EXCEL_COLORS.headerBorder } },
        bottom: { style: 'medium', color: { argb: EXCEL_COLORS.headerBorder } },
      };
    }

    const fOverall = fRow.getCell(3);
    fOverall.border = {
      top: { style: 'medium', color: { argb: EXCEL_COLORS.headerBorder } },
      bottom: { style: 'medium', color: { argb: EXCEL_COLORS.headerBorder } },
    };
    if (overallAvg > 0) {
      fOverall.value = overallAvg;
      applyScoreCellStyle(fOverall, overallAvg);
    } else {
      fOverall.value = '–';
      fOverall.fill = solidFill(EXCEL_COLORS.headerBg);
      fOverall.alignment = { vertical: 'middle', horizontal: 'center' };
    }

    parsedUnits.forEach((pu, uIdx) => {
      const cell = fRow.getCell(4 + uIdx);
      cell.border = {
        top: { style: 'medium', color: { argb: EXCEL_COLORS.headerBorder } },
        bottom: { style: 'medium', color: { argb: EXCEL_COLORS.headerBorder } },
      };
      const stat = unitTotals.get(pu.colKey);
      if (stat && stat.count > 0) {
        const avg = trunc1Dec(stat.sum / stat.count);
        cell.value = avg;
        applyScoreCellStyle(cell, avg);
      } else {
        cell.value = '–';
        cell.fill = solidFill(EXCEL_COLORS.headerBg);
        cell.font = { name: EXCEL_FONT, size: 10, color: { argb: EXCEL_COLORS.muted } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      }
    });

    if (!skipCommentary) {
      const unitStats = parsedUnits.map((pu) => {
        const stat = unitTotals.get(pu.colKey);
        return {
          label: pu.headerLabel.replace('\n', ' · '),
          isGrammar: pu.isGrammar,
          avg: stat && stat.count > 0 ? trunc1Dec(stat.sum / stat.count) : 0,
          count: stat?.count || 0,
        };
      });
      writeCommentaryBlock(
        ws,
        footerRowNum + 1,
        'Nhận Xét & Đánh Giá — Ma Trận Nắm Vững',
        buildMasteryCommentary({
          scopeLabel: className ? `Lớp ${className}` : 'Toàn Trung Tâm',
          overallAvg,
          masteredPct,
          unitStats,
        }),
        colCount,
        colWidths
      );
    }

    ws.autoFilter = {
      from: { row: headerRowNum, column: 1 },
      to: { row: headerRowNum + studentRows.length, column: colCount },
    };

    // Freeze header rows AND left 3 identifier columns (STT, Học Sinh, TB Cá Nhân)
    configureMinimalSheet(ws, headerRowNum, 3);
    appendReportGlossarySheet(workbook);

    const masteryPivotRows = buildMasteryPivotRows(units, sortedStudents, className);
    await downloadInteractiveRankingsWorkbook(
      workbook,
      buildTimestampedExportFilename('Ma Trận Nắm Vững Kiến Thức', className, 'xlsx'),
      [],
      {
        masteryPivotRows,
        scopeLabel: className ? `Lớp ${className}` : 'Toàn Trung Tâm',
        addCharts: false,
        addHyperlinks: true,
      }
    );
    showToast('Đã xuất file Excel ma trận nắm vững kiến thức!', 'success');
  } catch (err: any) {
    console.error('Lỗi xuất Excel ma trận:', err);
    showToast('Xuất Excel ma trận thất bại: ' + (err?.message || err), 'error');
  }
}
