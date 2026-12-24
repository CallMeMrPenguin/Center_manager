import type ExcelJS from 'exceljs';
import { format1Dec, trunc1Dec } from '../../../utils';
import { StudentRemedialSummaryRow } from './computeWeaknessRemedial';
import { HeatmapUnit, HeatmapStudent, resolveFullUnitInfo } from '../components/heatmapUtils';
import {
  EXCEL_FONT,
  EXCEL_COLORS,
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
  computeAutoRowHeight,
  writeCommentaryBlock,
} from '../../../utils/excelTheme';
import {
  buildRemedialCommentary,
  buildMasteryCommentary,
  buildUnitBreakdownCommentary,
} from './reportExportCommentary';

export function appendRemedialSheet(
  workbook: ExcelJS.Workbook,
  usedNames: Set<string>,
  opts: { titleScope: string; rows: StudentRemedialSummaryRow[]; nowStr: string }
) {
  const { titleScope, rows, nowStr } = opts;
  if (!rows || rows.length === 0) return;

  const ws = workbook.addWorksheet(safeWorksheetName('Cần Phụ Đạo', usedNames));
  const headers = ['STT', 'Học Sinh', 'Lớp', 'Mức Độ', 'Số Chuyên Đề', 'Chuyên Đề Ngữ Pháp Yếu', 'Chuyên Đề Từ Vựng Yếu'];
  const colWidths = [10, 24, 14, 21, 15, 44, 34];
  colWidths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });

  const urgentCnt = rows.filter((r) => r.urgent_count > 0).length;
  const totalG = rows.reduce((s, r) => s + r.weak_units.filter((u) => u.skill === 'grammar').length, 0);
  const totalV = rows.reduce((s, r) => s + r.weak_units.filter((u) => u.skill === 'vocab').length, 0);

  const kpiStart = writeTitleBanner(
    ws,
    `DANH SÁCH CẦN PHỤ ĐẠO — ${titleScope.toUpperCase()}`,
    `Xuất lúc ${nowStr}   ·   Tổng: ${rows.length} học sinh`,
    headers.length
  );
  const headerRowNum = writeKpiStrip(
    ws,
    kpiStart,
    [
      { label: 'Học sinh bổ trợ', value: `${rows.length} HS`, color: EXCEL_COLORS.amberText, bg: EXCEL_COLORS.amberBg },
      { label: 'Phụ đạo gấp (<5.0)', value: `${urgentCnt} HS`, color: EXCEL_COLORS.roseText, bg: EXCEL_COLORS.roseBg },
      { label: 'Ngữ Pháp yếu', value: `${totalG} mục`, color: EXCEL_COLORS.purpleText, bg: EXCEL_COLORS.purpleBg },
      { label: 'Từ Vựng yếu', value: `${totalV} mục`, color: EXCEL_COLORS.blueText, bg: EXCEL_COLORS.blueBg },
    ],
    headers.length,
    colWidths
  );

  const leftCols = new Set([2, 6, 7]);
  const hRow = ws.getRow(headerRowNum);
  headers.forEach((h, i) => { hRow.getCell(i + 1).value = h; });
  styleTableHeaderRow(hRow, headers.length, leftCols);

  const formatted = rows.map((r, idx) => [
    idx + 1,
    `${r.student_name}${r.nickname ? ` (${r.nickname})` : ''}`,
    r.class_name || '-',
    r.status,
    r.weak_units.length,
    r.weak_units.filter((u) => u.skill === 'grammar').sort((a, b) => a.avg_score - b.avg_score).map((u) => `• ${u.topic_name} (${format1Dec(u.avg_score)}đ)`).join('\n') || '–',
    r.weak_units.filter((u) => u.skill === 'vocab').sort((a, b) => a.avg_score - b.avg_score).map((u) => `• ${u.topic_name} (${format1Dec(u.avg_score)}đ)`).join('\n') || '–',
  ]);

  formatted.forEach((vals, rIdx) => {
    const row = ws.getRow(headerRowNum + 1 + rIdx);
    row.height = computeAutoRowHeight(vals, colWidths, 28, 300);
    const rowBg = rIdx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;
    vals.forEach((v, cIdx) => {
      const colNum = cIdx + 1;
      const cell = row.getCell(colNum);
      cell.value = v;
      cell.fill = solidFill(rowBg);
      cell.border = bottomHairline();
      cell.font = { name: EXCEL_FONT, size: 10, bold: colNum === 2, color: { argb: colNum === 1 ? EXCEL_COLORS.muted : colNum === 2 ? EXCEL_COLORS.ink : EXCEL_COLORS.body } };
      cell.alignment = { vertical: 'middle', horizontal: leftCols.has(colNum) ? 'left' : 'center', wrapText: colNum === 6 || colNum === 7 };
      if (colNum === 3 && v !== '-') {
        cell.fill = solidFill(EXCEL_COLORS.blueBg);
        cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.blueText } };
      } else if (colNum === 4) {
        applySemanticTextStyle(cell, String(v));
      } else if (colNum === 5) {
        const cnt = Number(v) || 0;
        cell.fill = solidFill(cnt >= 5 ? EXCEL_COLORS.roseBg : cnt >= 2 ? EXCEL_COLORS.amberBg : EXCEL_COLORS.blueBg);
        cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: cnt >= 5 ? EXCEL_COLORS.roseText : cnt >= 2 ? EXCEL_COLORS.amberText : EXCEL_COLORS.blueText } };
      } else if (colNum === 6 && v !== '–') {
        cell.fill = solidFill(EXCEL_COLORS.purpleBg);
        cell.font = { name: EXCEL_FONT, size: 9.5, color: { argb: EXCEL_COLORS.purpleText } };
        cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
      } else if (colNum === 7 && v !== '–') {
        cell.fill = solidFill(EXCEL_COLORS.blueBg);
        cell.font = { name: EXCEL_FONT, size: 9.5, color: { argb: EXCEL_COLORS.blueText } };
        cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
      }
    });
  });

  writeCommentaryBlock(
    ws,
    headerRowNum + 1 + formatted.length,
    'Nhận Xét & Đánh Giá — Danh Sách Cần Phụ Đạo',
    buildRemedialCommentary(rows, titleScope),
    headers.length,
    colWidths
  );
  ws.autoFilter = { from: { row: headerRowNum, column: 1 }, to: { row: headerRowNum + formatted.length, column: headers.length } };
  configureMinimalSheet(ws, headerRowNum);
}

export function appendMasterySheet(
  workbook: ExcelJS.Workbook,
  usedNames: Set<string>,
  opts: { sheetName: string; titleScope: string; units: HeatmapUnit[]; students: HeatmapStudent[]; grade?: string; nowStr: string }
) {
  const { sheetName, titleScope, units, students, grade, nowStr } = opts;
  if (!units?.length || !students?.length) return;

  const ws = workbook.addWorksheet(safeWorksheetName(sheetName, usedNames));
  const parsedUnits = units.map((u) => {
    const colKey = u.unit_id || `${u.unit_key}__${u.skill}`;
    const info = resolveFullUnitInfo(u.unit_key, u.unit_name, grade, u.skill, u.grammar_topic);
    const isGrammar = u.skill === 'grammar';
    const cleanKey = u.unit_key.replace(/\[K?\d+\]\s*/i, '').trim();
    const [uPart, gPart] = cleanKey.includes(':') ? cleanKey.split(':') : [cleanKey, ''];
    const topic = isGrammar ? u.grammar_topic || gPart.trim() || info.grammarTopic || '' : info.unitName || '';
    const shortTopic = topic.length > 24 ? `${topic.slice(0, 22)}…` : topic;
    const tag = isGrammar ? 'Ngữ Pháp' : 'Từ Vựng';
    return { unit: u, colKey, isGrammar, headerLabel: shortTopic ? `${uPart.trim()}\n${tag} · ${shortTopic}` : `${uPart.trim()}\n${tag}` };
  });

  const sortedStudents = [...students].sort((a, b) => (a.student_name || '').localeCompare(b.student_name || '', 'vi'));
  const colWidths = [10, 24, 13, ...parsedUnits.map((pu) => Math.min(26, Math.max(15, Math.ceil(pu.headerLabel.split('\n').reduce((m, s) => Math.max(m, s.length), 0) * 1.1) + 4)))];
  colWidths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });

  let totalSc = 0; let sumSc = 0; let masteredSc = 0;
  const studentRows = sortedStudents.map((st, idx) => {
    let sSum = 0; let sCnt = 0;
    const scores = parsedUnits.map(({ unit, colKey }) => {
      const uData = st.units?.[colKey] || st.units?.[unit.unit_key];
      if (uData?.ema_score !== undefined && uData.ema_score !== null && uData.ema_score >= 0) {
        const val = trunc1Dec(Number(uData.ema_score));
        sSum += val; sCnt += 1; totalSc += 1; sumSc += val;
        if (val >= 8.0) masteredSc += 1;
        return val;
      }
      return null;
    });
    return { stt: idx + 1, name: `${st.student_name}${st.nickname ? ` (${st.nickname})` : ''}`, avg: sCnt > 0 ? trunc1Dec(sSum / sCnt) : null, scores };
  });

  const overallAvg = totalSc > 0 ? trunc1Dec(sumSc / totalSc) : 0;
  const masteredPct = totalSc > 0 ? Math.round((masteredSc / totalSc) * 100) : 0;
  const colCount = 3 + parsedUnits.length;

  const kpiStart = writeTitleBanner(ws, `MA TRẬN NẮM VỮNG — ${titleScope.toUpperCase()}`, `Xuất lúc ${nowStr}   ·   ≥8.0 Xanh lá · 6.5–7.9 Xanh dương · 5.0–6.4 Vàng · <5.0 Đỏ`, colCount);
  const headerRowNum = writeKpiStrip(
    ws,
    kpiStart,
    [
      { label: 'Tổng học sinh', value: `${sortedStudents.length} HS`, color: EXCEL_COLORS.ink },
      { label: 'Số chuyên đề', value: `${parsedUnits.length} mục`, color: EXCEL_COLORS.purpleText, bg: EXCEL_COLORS.purpleBg },
      { label: 'TB toàn bảng', value: overallAvg > 0 ? `${format1Dec(overallAvg)} / 10` : '–', color: EXCEL_COLORS.blueText, bg: EXCEL_COLORS.blueBg },
      { label: 'Nắm vững (≥8.0)', value: `${masteredPct}%`, color: EXCEL_COLORS.emeraldText, bg: EXCEL_COLORS.emeraldBg },
    ],
    colCount,
    colWidths
  );

  const hRow = ws.getRow(headerRowNum);
  hRow.height = 40;
  ['STT', 'Học Sinh', 'TB Cá Nhân'].forEach((h, i) => {
    const c = hRow.getCell(i + 1);
    c.value = h;
    c.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.ink } };
    c.fill = solidFill(EXCEL_COLORS.headerBg);
    c.alignment = { vertical: 'middle', horizontal: i === 1 ? 'left' : 'center', wrapText: true };
    c.border = { top: { style: 'thin', color: { argb: EXCEL_COLORS.headerBorder } }, bottom: { style: 'medium', color: { argb: EXCEL_COLORS.headerBorder } } };
  });
  parsedUnits.forEach((pu, i) => {
    const c = hRow.getCell(4 + i);
    c.value = pu.headerLabel;
    c.font = { name: EXCEL_FONT, size: 9.5, bold: true, color: { argb: pu.isGrammar ? EXCEL_COLORS.purpleText : EXCEL_COLORS.blueText } };
    c.fill = solidFill(pu.isGrammar ? EXCEL_COLORS.purpleBg : EXCEL_COLORS.blueBg);
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    c.border = { top: { style: 'thin', color: { argb: EXCEL_COLORS.headerBorder } }, bottom: { style: 'medium', color: { argb: EXCEL_COLORS.headerBorder } } };
  });

  studentRows.forEach((sr, rIdx) => {
    const row = ws.getRow(headerRowNum + 1 + rIdx);
    row.height = 24;
    const rowBg = rIdx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;
    const setPlain = (col: number, val: any, left = false, bold = false, muted = false) => {
      const c = row.getCell(col);
      c.value = val;
      c.fill = solidFill(rowBg);
      c.border = bottomHairline();
      c.font = { name: EXCEL_FONT, size: 10, bold, color: { argb: muted ? EXCEL_COLORS.muted : EXCEL_COLORS.ink } };
      c.alignment = { vertical: 'middle', horizontal: left ? 'left' : 'center' };
    };
    setPlain(1, sr.stt, false, true, true);
    setPlain(2, sr.name, true, true, false);
    if (sr.avg !== null) {
      row.getCell(3).value = sr.avg;
      row.getCell(3).border = bottomHairline();
      applyScoreCellStyle(row.getCell(3), sr.avg);
    } else setPlain(3, '–', false, false, true);

    sr.scores.forEach((sc, uIdx) => {
      const cell = row.getCell(4 + uIdx);
      cell.border = bottomHairline();
      if (sc !== null) { cell.value = sc; applyScoreCellStyle(cell, sc); }
      else setPlain(4 + uIdx, '–', false, false, true);
    });
  });

  const unitStats = parsedUnits.map((pu, uIdx) => {
    const vals = studentRows.map((sr) => sr.scores[uIdx]).filter((v): v is number => v !== null);
    return {
      label: pu.headerLabel.replace('\n', ' · '),
      isGrammar: pu.isGrammar,
      avg: vals.length > 0 ? trunc1Dec(vals.reduce((a, b) => a + b, 0) / vals.length) : 0,
      count: vals.length,
    };
  });
  writeCommentaryBlock(
    ws,
    headerRowNum + 1 + studentRows.length,
    'Nhận Xét & Đánh Giá — Ma Trận Nắm Vững',
    buildMasteryCommentary({ scopeLabel: titleScope, overallAvg, masteredPct, unitStats }),
    colCount,
    colWidths
  );
  ws.autoFilter = { from: { row: headerRowNum, column: 1 }, to: { row: headerRowNum + studentRows.length, column: colCount } };
  configureMinimalSheet(ws, headerRowNum, 3);
}

export function appendUnitBreakdownSheet(
  workbook: ExcelJS.Workbook,
  usedNames: Set<string>,
  opts: { titleScope: string; units: any[]; includeClassCol: boolean; nowStr: string }
) {
  const { titleScope, units, includeClassCol, nowStr } = opts;
  if (!units || units.length === 0) return;

  const ws = workbook.addWorksheet(safeWorksheetName('Thống Kê Unit', usedNames));
  const headers = includeClassCol
    ? ['STT', 'Lớp', 'Unit & Chủ Đề', 'Kỹ Năng', 'Điểm TB', 'Số HS', 'Tỷ Lệ Nắm Vững', 'Cần Phụ Đạo', 'Định Hướng']
    : ['STT', 'Unit & Chủ Đề', 'Kỹ Năng', 'Điểm TB', 'Số HS', 'Tỷ Lệ Nắm Vững', 'Cần Phụ Đạo', 'Định Hướng'];

  const rowsData = units.map((r, i) => {
    const sub = r.unit_name || (r.skill === 'grammar' ? r.grammar_topic : '');
    const topic = sub && !String(r.unit_key || '').includes(sub) ? `${r.unit_key} - ${sub}` : r.unit_key;
    const skillLabel = r.skill === 'grammar' ? 'Ngữ Pháp' : r.skill === 'vocab' ? 'Từ Vựng' : 'Tổng Hợp';
    return [
      i + 1,
      ...(includeClassCol ? [r.class_name || '-'] : []),
      topic,
      skillLabel,
      trunc1Dec(Number(r.avg_score || 0)),
      r.student_count ?? 0,
      `${r.mastery_pct ?? 0}% (${r.mastered_count ?? 0}/${r.student_count ?? 0} HS)`,
      `${r.weak_count ?? 0} HS`,
      r.recommendation || '-',
    ];
  });

  const colWidths = autoFitColumns(ws, headers, rowsData, 10, 44);
  const headerRowNum = writeTitleBanner(ws, `THỐNG KÊ KỸ NĂNG & UNIT — ${titleScope.toUpperCase()}`, `Xuất lúc ${nowStr}   ·   Tổng: ${units.length} chuyên đề`, headers.length);
  const topicCol = includeClassCol ? 3 : 2;
  const leftCols = new Set([topicCol, headers.length]);
  const hRow = ws.getRow(headerRowNum);
  headers.forEach((h, i) => { hRow.getCell(i + 1).value = h; });
  styleTableHeaderRow(hRow, headers.length, leftCols);

  const skillIdx = includeClassCol ? 3 : 2;
  rowsData.forEach((vals, rIdx) => {
    const row = ws.getRow(headerRowNum + 1 + rIdx);
    row.height = computeAutoRowHeight(vals, colWidths, 24, 90);
    const rowBg = rIdx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;
    vals.forEach((v, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = v;
      cell.fill = solidFill(rowBg);
      cell.border = bottomHairline();
      cell.font = { name: EXCEL_FONT, size: 10, bold: cIdx + 1 === topicCol, color: { argb: cIdx === 0 ? EXCEL_COLORS.muted : cIdx + 1 === topicCol ? EXCEL_COLORS.ink : EXCEL_COLORS.body } };
      cell.alignment = { vertical: 'middle', horizontal: leftCols.has(cIdx + 1) ? 'left' : 'center', wrapText: cIdx === headers.length - 1 };
      if (cIdx === skillIdx) applySemanticTextStyle(cell, String(v));
      else if (cIdx === skillIdx + 1 && typeof v === 'number' && v > 0) applyScoreCellStyle(cell, v);
      else if (cIdx === skillIdx + 3) {
        const m = String(v).match(/^(\d+(?:\.\d+)?)%/);
        if (m) applyPercentCellStyle(cell, parseFloat(m[1]));
      }
    });
  });

  writeCommentaryBlock(
    ws,
    headerRowNum + 1 + rowsData.length,
    'Nhận Xét & Đánh Giá — Thống Kê Kỹ Năng & Unit',
    buildUnitBreakdownCommentary(units, titleScope),
    headers.length,
    colWidths
  );
  ws.autoFilter = { from: { row: headerRowNum, column: 1 }, to: { row: headerRowNum + rowsData.length, column: headers.length } };
  configureMinimalSheet(ws, headerRowNum);
}
