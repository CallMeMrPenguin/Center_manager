import type ExcelJS from 'exceljs';
import { format1Dec, trunc1Dec } from '../../../utils';
import { computeStudentOverallScore, formatFullDate } from '../utils';
import { getStudentTier } from '../types';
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
  applySemanticTextStyle,
  applyTrendCellStyle,
  autoFitColumns,
  computeAutoRowHeight,
} from '../../../utils/excelTheme';

const GROUP_TIERS = [
  { id: 'tier-gioi', title: 'Giỏi', subtitle: '≥ 8.0 điểm', advice: 'Luyện đề phân hóa chuyên sâu & nâng cao tư duy.', bg: EXCEL_COLORS.emeraldBg, text: EXCEL_COLORS.emeraldText, match: (s: number) => s >= 8.0 },
  { id: 'tier-kha', title: 'Khá', subtitle: '6.5 – 7.9 điểm', advice: 'Rèn tốc độ giải đề & củng cố kiến thức vững chắc.', bg: EXCEL_COLORS.blueBg, text: EXCEL_COLORS.blueText, match: (s: number) => s >= 6.5 && s < 8.0 },
  { id: 'tier-tb', title: 'Trung Bình', subtitle: '5.0 – 6.4 điểm', advice: 'Sửa lỗi sai cơ bản & tăng cường bài tập nền tảng.', bg: EXCEL_COLORS.amberBg, text: EXCEL_COLORS.amberText, match: (s: number) => s >= 5.0 && s < 6.5 },
  { id: 'tier-yeu', title: 'Yếu', subtitle: '3.5 – 4.9 điểm', advice: 'Giảng lại lý thuyết cốt lõi & kèm sát từng buổi.', bg: EXCEL_COLORS.orangeBg, text: EXCEL_COLORS.orangeText, match: (s: number) => s >= 3.5 && s < 5.0 },
  { id: 'tier-kem', title: 'Kém', subtitle: '< 3.5 điểm', advice: 'Trao đổi phụ huynh & lên lộ trình phụ đạo khẩn cấp.', bg: EXCEL_COLORS.roseBg, text: EXCEL_COLORS.roseText, match: (s: number) => s < 3.5 },
];

export function appendRankingsSheet(
  workbook: ExcelJS.Workbook,
  usedNames: Set<string>,
  opts: { titleScope: string; items: any[]; includeClassCol: boolean; nowStr: string }
) {
  const { titleScope, items, includeClassCol, nowStr } = opts;
  if (!items || items.length === 0) return;

  const ws = workbook.addWorksheet(safeWorksheetName('Bảng Xếp Hạng', usedNames));
  const headers = includeClassCol
    ? ['STT', 'Họ và Tên', 'Lớp', 'Chuyên Cần', 'Từ Vựng', 'Ngữ Pháp', 'BTVN', 'Luyện Đề', 'Xu Hướng', 'Tổng Điểm', 'Xếp Hạng']
    : ['STT', 'Họ và Tên', 'Chuyên Cần', 'Từ Vựng', 'Ngữ Pháp', 'BTVN', 'Luyện Đề', 'Xu Hướng', 'Tổng Điểm', 'Xếp Hạng'];

  const sorted = [...items].sort((a, b) => {
    const sa = computeStudentOverallScore(a);
    const sb = computeStudentOverallScore(b);
    return sb !== sa ? sb - sa : (b.present_count || 0) - (a.present_count || 0);
  });

  const rowsData = sorted.map((r, idx) => {
    const total = r.total_sessions ?? 0;
    const present = r.present_count ?? 0;
    const pct = total > 0 ? `${Math.round((present / total) * 100)}%` : '100%';
    const c1 = Number(r.avg_vocab ?? r.avg_check_1 ?? 0);
    const c2 = Number(r.avg_grammar ?? r.avg_check_2 ?? 0);
    const hw = Number(r.avg_homework ?? r.avg_homework_1 ?? 0);
    const mt = Number(r.avg_mock_test ?? 0);
    const slope = Number(r.trend_slope || 0);
    const avg = computeStudentOverallScore(r);
    const tier = avg > 0 ? getStudentTier(avg) : null;
    const base = [
      idx + 1,
      `${r.full_name}${r.nickname ? ` (${r.nickname})` : ''}`,
      ...(includeClassCol ? [r.class_name || '-'] : []),
      pct,
      c1 > 0 ? trunc1Dec(c1) : '-',
      c2 > 0 ? trunc1Dec(c2) : '-',
      hw > 0 ? trunc1Dec(hw) : '-',
      mt > 0 ? trunc1Dec(mt) : '-',
      slope > 0 ? `+${format1Dec(slope)}/buổi` : `${format1Dec(slope)}/buổi`,
      avg > 0 ? trunc1Dec(avg) : '-',
      tier ? `${tier.name} (${tier.title})` : 'Chưa xếp hạng',
    ];
    return base;
  });

  const colCount = headers.length;
  const colWidths = autoFitColumns(ws, headers, rowsData, 10, 30);
  const scored = sorted.map((r) => computeStudentOverallScore(r)).filter((v) => v > 0);
  const avgAll = scored.length > 0 ? trunc1Dec(scored.reduce((a, b) => a + b, 0) / scored.length) : 0;
  const gioiCnt = scored.filter((v) => v >= 8.0).length;
  const riskCnt = scored.filter((v) => v < 5.0).length;

  const kpiStart = writeTitleBanner(
    ws,
    `BẢNG XẾP HẠNG HỌC SINH — ${titleScope.toUpperCase()}`,
    `Xuất lúc ${nowStr}   ·   Tổng: ${sorted.length} học sinh`,
    colCount
  );
  const headerRowNum = writeKpiStrip(
    ws,
    kpiStart,
    [
      { label: 'Tổng học sinh', value: `${sorted.length} HS`, color: EXCEL_COLORS.ink },
      { label: 'Điểm TB chung', value: avgAll > 0 ? `${format1Dec(avgAll)} / 10` : '-', color: EXCEL_COLORS.blueText, bg: EXCEL_COLORS.blueBg },
      { label: 'Giỏi (≥ 8.0)', value: `${gioiCnt} HS`, color: EXCEL_COLORS.emeraldText, bg: EXCEL_COLORS.emeraldBg },
      { label: 'Cần bổ trợ (<5.0)', value: `${riskCnt} HS`, color: riskCnt > 0 ? EXCEL_COLORS.roseText : EXCEL_COLORS.muted, bg: riskCnt > 0 ? EXCEL_COLORS.roseBg : EXCEL_COLORS.summaryBg },
    ],
    colCount,
    colWidths
  );

  const hRow = ws.getRow(headerRowNum);
  headers.forEach((h, i) => { hRow.getCell(i + 1).value = h; });
  styleTableHeaderRow(hRow, colCount, new Set([2]));

  const scoreStartIdx = includeClassCol ? 4 : 3;
  const pctIdx = includeClassCol ? 3 : 2;
  const trendIdx = includeClassCol ? 8 : 7;
  const avgIdx = includeClassCol ? 9 : 8;
  const tierIdx = includeClassCol ? 10 : 9;

  rowsData.forEach((vals, rIdx) => {
    const row = ws.getRow(headerRowNum + 1 + rIdx);
    row.height = 24;
    const rowBg = rIdx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;
    vals.forEach((v, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = v;
      cell.fill = solidFill(rowBg);
      cell.border = bottomHairline();
      cell.font = {
        name: EXCEL_FONT,
        size: 10,
        bold: cIdx === 1,
        color: { argb: cIdx === 1 ? EXCEL_COLORS.ink : cIdx === 0 ? EXCEL_COLORS.muted : EXCEL_COLORS.body },
      };
      cell.alignment = { vertical: 'middle', horizontal: cIdx === 1 ? 'left' : 'center' };

      if (includeClassCol && cIdx === 2 && v && v !== '-') {
        cell.fill = solidFill(EXCEL_COLORS.blueBg);
        cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.blueText } };
      } else if (cIdx === pctIdx) {
        const pctNum = parseFloat(String(v));
        if (!isNaN(pctNum)) {
          cell.fill = solidFill(pctNum >= 90 ? EXCEL_COLORS.emeraldBg : pctNum >= 75 ? EXCEL_COLORS.amberBg : EXCEL_COLORS.roseBg);
          cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: pctNum >= 90 ? EXCEL_COLORS.emeraldText : pctNum >= 75 ? EXCEL_COLORS.amberText : EXCEL_COLORS.roseText } };
        }
      } else if (((cIdx >= scoreStartIdx && cIdx < trendIdx) || cIdx === avgIdx) && typeof v === 'number' && v > 0) {
        applyScoreCellStyle(cell, v);
      } else if (cIdx === trendIdx) {
        applyTrendCellStyle(cell, String(v));
      } else if (cIdx === tierIdx) {
        applySemanticTextStyle(cell, String(v));
      }
    });
  });

  ws.autoFilter = { from: { row: headerRowNum, column: 1 }, to: { row: headerRowNum + rowsData.length, column: colCount } };
  configureMinimalSheet(ws, headerRowNum);
}

export function appendGroupingSheet(
  workbook: ExcelJS.Workbook,
  usedNames: Set<string>,
  opts: { titleScope: string; students: any[]; includeClassCol: boolean; nowStr: string }
) {
  const { titleScope, students, includeClassCol, nowStr } = opts;
  if (!students || students.length === 0) return;

  const ws = workbook.addWorksheet(safeWorksheetName('Phân Nhóm Học Lực', usedNames));
  const headers = includeClassCol
    ? ['STT', 'Họ và Tên', 'Lớp', 'Từ Vựng', 'Ngữ Pháp', 'BTVN', 'Luyện Đề', 'Tổng Điểm', 'Xu Hướng', 'Xếp Hạng']
    : ['STT', 'Họ và Tên', 'Từ Vựng', 'Ngữ Pháp', 'BTVN', 'Luyện Đề', 'Tổng Điểm', 'Xu Hướng', 'PI', 'Xếp Hạng'];
  const widths = includeClassCol ? [10, 26, 14, 12, 12, 11, 12, 13, 14, 22] : [10, 28, 12, 12, 11, 12, 13, 14, 10, 22];
  widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });

  const getScore = (s: any) => computeStudentOverallScore(s) || Number(s.ema_level || 0);
  const groups = GROUP_TIERS.map((g) => {
    const list = students.filter((s) => g.match(getScore(s))).sort((a, b) => getScore(b) - getScore(a));
    const avg = list.length > 0 ? trunc1Dec(list.reduce((sum, s) => sum + getScore(s), 0) / list.length) : 0;
    return { ...g, students: list, avg };
  });

  const colCount = headers.length;
  const kpiStart = writeTitleBanner(
    ws,
    `PHÂN NHÓM HỌC LỰC — ${titleScope.toUpperCase()}`,
    `Xuất lúc ${nowStr}   ·   Tổng: ${students.length} học sinh`,
    colCount
  );
  const headerRowNum = writeKpiStrip(
    ws,
    kpiStart,
    groups.map((g) => ({
      label: `${g.title} (${g.subtitle})`,
      value: `${g.students.length} HS`,
      color: g.students.length > 0 ? g.text : EXCEL_COLORS.muted,
      bg: g.students.length > 0 ? g.bg : EXCEL_COLORS.summaryBg,
    })),
    colCount,
    widths
  );

  const hRow = ws.getRow(headerRowNum);
  headers.forEach((h, i) => { hRow.getCell(i + 1).value = h; });
  styleTableHeaderRow(hRow, colCount, new Set([2]));

  let currRow = headerRowNum + 1;
  groups.filter((g) => g.students.length > 0).forEach((g) => {
    ws.mergeCells(currRow, 1, currRow, colCount);
    const bCell = ws.getCell(currRow, 1);
    bCell.value = `NHÓM ${g.title.toUpperCase()} (${g.subtitle}) — ${g.students.length} HS · TB: ${format1Dec(g.avg)} · Định hướng: ${g.advice}`;
    bCell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: g.text } };
    bCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
    ws.getRow(currRow).height = 26;
    for (let c = 1; c <= colCount; c++) {
      ws.getCell(currRow, c).fill = solidFill(g.bg);
      ws.getCell(currRow, c).border = bottomHairline(EXCEL_COLORS.headerBorder);
    }
    currRow++;

    g.students.forEach((s: any, idx: number) => {
      const row = ws.getRow(currRow++);
      row.height = 24;
      const rowBg = idx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;
      const c1 = Number(s.avg_vocab ?? s.avg_check_1 ?? 0);
      const c2 = Number(s.avg_grammar ?? s.avg_check_2 ?? 0);
      const hw = Number(s.avg_homework ?? 0);
      const mt = Number(s.avg_mock_test ?? s.mock_test ?? 0);
      const overall = getScore(s);
      const slope = Number(s.trend_slope || 0);
      const trend = slope > 0 ? `+${format1Dec(slope)}/buổi` : `${format1Dec(slope)}/buổi`;
      const tier = getStudentTier(overall);
      const pi = Number(s.performance_index || 0);

      const vals = includeClassCol
        ? [idx + 1, `${s.full_name}${s.nickname ? ` (${s.nickname})` : ''}`, s.class_name || '-', c1 > 0 ? trunc1Dec(c1) : '-', c2 > 0 ? trunc1Dec(c2) : '-', hw > 0 ? trunc1Dec(hw) : '-', mt > 0 ? trunc1Dec(mt) : '-', overall > 0 ? trunc1Dec(overall) : '-', trend, overall > 0 ? `${tier.name} (${tier.title})` : '-']
        : [idx + 1, `${s.full_name}${s.nickname ? ` (${s.nickname})` : ''}`, c1 > 0 ? trunc1Dec(c1) : '-', c2 > 0 ? trunc1Dec(c2) : '-', hw > 0 ? trunc1Dec(hw) : '-', mt > 0 ? trunc1Dec(mt) : '-', overall > 0 ? trunc1Dec(overall) : '-', trend, pi > 0 ? trunc1Dec(pi) : '-', overall > 0 ? `${tier.name} (${tier.title})` : '-'];

      const sStart = includeClassCol ? 3 : 2;
      const sEnd = includeClassCol ? 7 : 6;
      const tIdx = includeClassCol ? 8 : 7;

      vals.forEach((v, cIdx) => {
        const cell = row.getCell(cIdx + 1);
        cell.value = v;
        cell.fill = solidFill(rowBg);
        cell.border = bottomHairline();
        cell.font = { name: EXCEL_FONT, size: 10, bold: cIdx === 1, color: { argb: cIdx === 1 ? EXCEL_COLORS.ink : cIdx === 0 ? EXCEL_COLORS.muted : EXCEL_COLORS.body } };
        cell.alignment = { vertical: 'middle', horizontal: cIdx === 1 ? 'left' : 'center' };
        if (cIdx >= sStart && cIdx <= sEnd && typeof v === 'number' && v > 0) applyScoreCellStyle(cell, v);
        else if (cIdx === tIdx) applyTrendCellStyle(cell, String(v));
        else if (cIdx === colCount - 1) applySemanticTextStyle(cell, String(v));
      });
    });
  });

  configureMinimalSheet(ws, headerRowNum);
}

export function appendFluctuationsSheet(
  workbook: ExcelJS.Workbook,
  usedNames: Set<string>,
  opts: { titleScope: string; rankings: any[]; sessionRecords: any[]; includeClassCol: boolean; nowStr: string }
) {
  const { titleScope, rankings, sessionRecords, includeClassCol, nowStr } = opts;
  if (!rankings || rankings.length === 0) return;

  const sMap: Record<number, any[]> = {};
  sessionRecords.forEach((r) => {
    if (r.student_id) (sMap[r.student_id] ||= []).push(r);
  });

  const scoreOf = (r: any) => {
    const parts: [number, number][] = [[Number(r.check_1 || 0), 0.3], [Number(r.check_2 || 0), 0.3], [Number(r.homework || 0), 0.05], [Number(r.mock_test || 0), 0.35]];
    let wS = 0; let wT = 0;
    parts.forEach(([v, w]) => { if (v > 0) { wS += v * w; wT += w; } });
    return wT > 0 ? wS / wT : 0;
  };

  const rows = rankings.map((s) => {
    const sess = (sMap[s.student_id] || []).filter((r) => scoreOf(r) > 0).sort((a, b) => (a.date > b.date ? 1 : -1));
    let base = trunc1Dec(Number(s.ema_level || 0));
    let curr = base;
    if (sess.length > 0) {
      const k = Math.min(3, sess.length);
      base = trunc1Dec(sess.slice(0, k).reduce((a, r) => a + scoreOf(r), 0) / k);
      curr = trunc1Dec(sess.slice(-k).reduce((a, r) => a + scoreOf(r), 0) / k);
    }
    const delta = trunc1Dec(curr - base);
    const label = delta >= 1.5 ? 'Bứt phá mạnh' : delta >= 0.5 ? 'Tiến bộ tốt' : delta <= -1.5 ? 'Sụt giảm nghiêm trọng' : delta <= -0.5 ? 'Có chiều hướng giảm' : 'Duy trì ổn định';
    return { s, sessCount: sess.length, base, curr, delta, label };
  }).sort((a, b) => b.delta - a.delta);

  const ws = workbook.addWorksheet(safeWorksheetName('Biến Động Điểm Số', usedNames));
  const headers = includeClassCol
    ? ['STT', 'Họ và Tên', 'Lớp', 'Số Buổi', 'Đầu Vào', 'Hiện Tại', 'Biến Động', 'Đánh Giá']
    : ['STT', 'Họ và Tên', 'Số Buổi', 'Đầu Vào', 'Hiện Tại', 'Biến Động', 'Đánh Giá'];
  const rowsData = rows.map((r, i) => [
    i + 1,
    `${r.s.full_name}${r.s.nickname ? ` (${r.s.nickname})` : ''}`,
    ...(includeClassCol ? [r.s.class_name || '-'] : []),
    r.sessCount,
    r.base > 0 ? r.base : '-',
    r.curr > 0 ? r.curr : '-',
    r.delta > 0 ? `+${format1Dec(r.delta)}` : format1Dec(r.delta),
    r.label,
  ]);

  const colWidths = autoFitColumns(ws, headers, rowsData, 10, 32);
  const kpiStart = writeTitleBanner(ws, `BIẾN ĐỘNG ĐIỂM SỐ — ${titleScope.toUpperCase()}`, `Xuất lúc ${nowStr}   ·   So sánh trung bình 3 buổi đầu vs 3 buổi gần nhất`, headers.length);
  const upCnt = rows.filter((r) => r.delta >= 0.5).length;
  const downCnt = rows.filter((r) => r.delta <= -0.5).length;
  const headerRowNum = writeKpiStrip(
    ws,
    kpiStart,
    [
      { label: 'Tổng học sinh', value: `${rows.length} HS`, color: EXCEL_COLORS.ink },
      { label: 'Tiến bộ (≥ +0.5)', value: `${upCnt} HS`, color: EXCEL_COLORS.emeraldText, bg: EXCEL_COLORS.emeraldBg },
      { label: 'Sụt giảm (≤ -0.5)', value: `${downCnt} HS`, color: downCnt > 0 ? EXCEL_COLORS.roseText : EXCEL_COLORS.muted, bg: downCnt > 0 ? EXCEL_COLORS.roseBg : EXCEL_COLORS.summaryBg },
    ],
    headers.length,
    colWidths
  );

  const hRow = ws.getRow(headerRowNum);
  headers.forEach((h, i) => { hRow.getCell(i + 1).value = h; });
  styleTableHeaderRow(hRow, headers.length, new Set([2]));

  const baseIdx = includeClassCol ? 4 : 3;
  rowsData.forEach((vals, rIdx) => {
    const row = ws.getRow(headerRowNum + 1 + rIdx);
    row.height = 24;
    const rowBg = rIdx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;
    vals.forEach((v, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = v;
      cell.fill = solidFill(rowBg);
      cell.border = bottomHairline();
      cell.font = { name: EXCEL_FONT, size: 10, bold: cIdx === 1, color: { argb: cIdx === 1 ? EXCEL_COLORS.ink : cIdx === 0 ? EXCEL_COLORS.muted : EXCEL_COLORS.body } };
      cell.alignment = { vertical: 'middle', horizontal: cIdx === 1 ? 'left' : 'center' };
      if ((cIdx === baseIdx || cIdx === baseIdx + 1) && typeof v === 'number' && v > 0) applyScoreCellStyle(cell, v);
      else if (cIdx === baseIdx + 2) applyTrendCellStyle(cell, String(v));
      else if (cIdx === baseIdx + 3) applySemanticTextStyle(cell, String(v));
    });
  });

  ws.autoFilter = { from: { row: headerRowNum, column: 1 }, to: { row: headerRowNum + rowsData.length, column: headers.length } };
  configureMinimalSheet(ws, headerRowNum);
}

export function appendHistorySheet(
  workbook: ExcelJS.Workbook,
  usedNames: Set<string>,
  opts: { titleScope: string; sessionRecords: any[]; includeClassCol: boolean; nowStr: string }
) {
  const { titleScope, sessionRecords, includeClassCol, nowStr } = opts;
  if (!sessionRecords || sessionRecords.length === 0) return;

  const ws = workbook.addWorksheet(safeWorksheetName('Lịch Sử Điểm Số', usedNames));
  const sorted = [...sessionRecords].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const headers = includeClassCol
    ? ['STT', 'Ngày Học', 'Học Sinh', 'Lớp', 'Điểm Danh', 'Check 1', 'Check 2', 'BTVN 1', 'Luyện Đề', 'Ghi Chú']
    : ['STT', 'Ngày Học', 'Học Sinh', 'Điểm Danh', 'Check 1', 'Check 2', 'BTVN 1', 'Luyện Đề', 'Ghi Chú'];

  const rowsData = sorted.map((r, i) => [
    i + 1,
    formatFullDate(r.date),
    `${r.student_name || r.full_name || 'Học sinh'}${r.nickname ? ` (${r.nickname})` : ''}`,
    ...(includeClassCol ? [r.class_name || '-'] : []),
    r.status || 'Có mặt',
    Number(r.check_1) > 0 ? trunc1Dec(Number(r.check_1)) : '-',
    Number(r.check_2) > 0 ? trunc1Dec(Number(r.check_2)) : '-',
    Number(r.homework) > 0 ? trunc1Dec(Number(r.homework)) : '-',
    Number(r.mock_test) > 0 ? trunc1Dec(Number(r.mock_test)) : '-',
    r.notes || '-',
  ]);

  const colWidths = autoFitColumns(ws, headers, rowsData, 10, 36);
  const headerRowNum = writeTitleBanner(ws, `LỊCH SỬ ĐIỂM SỐ — ${titleScope.toUpperCase()}`, `Xuất lúc ${nowStr}   ·   Tổng: ${sorted.length} bản ghi`, headers.length);
  const leftCols = new Set([3, headers.length]);
  const hRow = ws.getRow(headerRowNum);
  headers.forEach((h, i) => { hRow.getCell(i + 1).value = h; });
  styleTableHeaderRow(hRow, headers.length, leftCols);

  const statusIdx = includeClassCol ? 4 : 3;
  rowsData.forEach((vals, rIdx) => {
    const row = ws.getRow(headerRowNum + 1 + rIdx);
    row.height = computeAutoRowHeight(vals, colWidths, 23, 80);
    const rowBg = rIdx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;
    vals.forEach((v, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = v;
      cell.fill = solidFill(rowBg);
      cell.border = bottomHairline();
      cell.font = { name: EXCEL_FONT, size: 10, bold: cIdx === 2, color: { argb: cIdx === 2 ? EXCEL_COLORS.ink : cIdx === 0 ? EXCEL_COLORS.muted : EXCEL_COLORS.body } };
      cell.alignment = { vertical: 'middle', horizontal: leftCols.has(cIdx + 1) ? 'left' : 'center', wrapText: cIdx === headers.length - 1 };
      if (cIdx === statusIdx) applySemanticTextStyle(cell, String(v));
      else if (cIdx > statusIdx && cIdx < headers.length - 1 && typeof v === 'number' && v > 0) applyScoreCellStyle(cell, v);
    });
  });

  ws.autoFilter = { from: { row: headerRowNum, column: 1 }, to: { row: headerRowNum + rowsData.length, column: headers.length } };
  configureMinimalSheet(ws, headerRowNum);
}
