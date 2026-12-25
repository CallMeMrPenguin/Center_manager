import { getStudentTier } from '../types';
import { format1Dec, trunc1Dec } from '../../../utils';
import { computeStudentOverallScore } from '../utils';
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
  applySemanticTextStyle,
  applyTrendCellStyle,
  writeCommentaryBlock,
  buildTimestampedExportFilename,
  appendReportGlossarySheet,
} from '../../../utils/excelTheme';
import { buildRankingsCommentary } from './reportExportCommentary';
import {
  buildInteractiveStudentCardRows,
  downloadInteractiveRankingsWorkbook,
  InteractiveRankingSheetMeta,
} from './buildStudentExcelSummary';

export const RANKINGS_COLUMN_ALIASES: Record<string, string> = {
  stt: 'stt',
  full_name: 'full_name',
  name: 'full_name',
  class_name: 'class_name',
  class: 'class_name',
  sessions_count: 'sessions_count',
  present_count: 'present_count',
  attendance: 'present_count',
  avg_vocab: 'avg_vocab',
  c1: 'avg_vocab',
  vocab: 'avg_vocab',
  avg_grammar: 'avg_grammar',
  c2: 'avg_grammar',
  grammar: 'avg_grammar',
  avg_homework: 'avg_homework',
  hw1: 'avg_homework',
  homework: 'avg_homework',
  avg_homework_2: 'avg_homework_2',
  hw2: 'avg_homework_2',
  homework_2: 'avg_homework_2',
  avg_mock_test: 'avg_mock_test',
  mock_test: 'avg_mock_test',
  mock: 'avg_mock_test',
  mt: 'avg_mock_test',
  trend_sparkline: 'trend_sparkline',
  trend: 'trend_sparkline',
  rankTier: 'rankTier',
  rank: 'rankTier',
  overallAvg: 'overallAvg',
  score: 'overallAvg',
  eval: 'overallAvg',
};

type ColKind = 'checkbox' | 'index' | 'name' | 'text' | 'pct' | 'score' | 'trend' | 'tier';

interface RankingColSpec {
  id: string;
  header: string;
  kind: ColKind;
  getValue: (r: any, idx: number) => any;
}

const ALL_COLS: Record<string, RankingColSpec> = {
  select_box: { id: 'select_box', header: 'Chọn', kind: 'checkbox', getValue: () => false },
  stt: { id: 'stt', header: 'STT', kind: 'index', getValue: (_r, idx) => idx + 1 },
  full_name: {
    id: 'full_name',
    header: 'Họ và Tên',
    kind: 'name',
    getValue: (r) => `${r.full_name}${r.nickname ? ` (${r.nickname})` : ''}`,
  },
  class_name: { id: 'class_name', header: 'Lớp', kind: 'text', getValue: (r) => r.class_name || '-' },
  sessions_count: {
    id: 'sessions_count',
    header: 'Buổi Học',
    kind: 'text',
    getValue: (r) => `${r.present_count ?? 0}/${r.total_sessions ?? 0}`,
  },
  present_count: {
    id: 'present_count',
    header: 'Chuyên Cần',
    kind: 'pct',
    getValue: (r) => {
      const total = r.total_sessions ?? 0;
      const present = r.present_count ?? 0;
      return total > 0 ? `${Math.round((present / total) * 100)}%` : '100%';
    },
  },
  avg_vocab: {
    id: 'avg_vocab',
    header: 'Từ Vựng',
    kind: 'score',
    getValue: (r) => {
      const v = Number(r.avg_vocab ?? r.avg_check_1 ?? 0);
      return v > 0 ? trunc1Dec(v) : '-';
    },
  },
  avg_grammar: {
    id: 'avg_grammar',
    header: 'Ngữ Pháp',
    kind: 'score',
    getValue: (r) => {
      const v = Number(r.avg_grammar ?? r.avg_check_2 ?? 0);
      return v > 0 ? trunc1Dec(v) : '-';
    },
  },
  avg_homework: {
    id: 'avg_homework',
    header: 'BTVN',
    kind: 'score',
    getValue: (r) => {
      const v = Number(r.avg_homework ?? r.avg_homework_1 ?? 0);
      return v > 0 ? trunc1Dec(v) : '-';
    },
  },
  avg_homework_2: {
    id: 'avg_homework_2',
    header: 'BTVN 2',
    kind: 'score',
    getValue: (r) => {
      const v = Number(r.avg_homework_2 ?? 0);
      return v > 0 ? trunc1Dec(v) : '-';
    },
  },
  avg_mock_test: {
    id: 'avg_mock_test',
    header: 'Luyện Đề',
    kind: 'score',
    getValue: (r) => {
      const v = Number(r.avg_mock_test ?? 0);
      return v > 0 ? trunc1Dec(v) : '-';
    },
  },
  trend_sparkline: {
    id: 'trend_sparkline',
    header: 'Xu Hướng',
    kind: 'trend',
    getValue: (r) => {
      const s = Number(r.trend_slope || 0);
      return s > 0 ? `+${format1Dec(s)}/buổi` : `${format1Dec(s)}/buổi`;
    },
  },
  overallAvg: {
    id: 'overallAvg',
    header: 'Năng lực',
    kind: 'score',
    getValue: (r) => {
      const avg = computeStudentOverallScore(r);
      return avg > 0 ? trunc1Dec(avg) : '-';
    },
  },
  rankTier: {
    id: 'rankTier',
    header: 'Xếp Hạng',
    kind: 'tier',
    getValue: (r) => {
      const avg = computeStudentOverallScore(r);
      if (avg <= 0) return 'Chưa xếp hạng';
      const t = getStudentTier(avg);
      return `${t.name} (${t.title})`;
    },
  },
};

export async function exportRankingsExcel({
  classes,
  selectedClassId,
  studentRankings,
  filteredRankings,
  visibleColumnIds,
}: {
  classes: any[];
  selectedClassId: string;
  studentRankings: any[];
  filteredRankings: any[];
  visibleColumnIds?: string[];
}) {
  try {
    const workbook = await createExcelWorkbook();
    const usedSheetNames = new Set<string>();

    let activeCols: RankingColSpec[] = [];
    if (visibleColumnIds && visibleColumnIds.length > 0) {
      visibleColumnIds.forEach((id) => {
        const canonical = RANKINGS_COLUMN_ALIASES[id.toLowerCase().trim()] || id;
        if (ALL_COLS[canonical] && !activeCols.includes(ALL_COLS[canonical])) {
          activeCols.push(ALL_COLS[canonical]);
        }
      });
      if (activeCols.some((c) => c.id === 'overallAvg') && !activeCols.some((c) => c.id === 'rankTier')) {
        activeCols.push(ALL_COLS.rankTier);
      }
    }

    if (activeCols.length === 0) {
      const defaultOrder = [
        'stt', 'full_name', 'class_name', 'present_count',
        'avg_vocab', 'avg_grammar', 'avg_homework', 'avg_mock_test',
        'trend_sparkline', 'overallAvg', 'rankTier',
      ];
      activeCols = defaultOrder.map((id) => ALL_COLS[id]).filter(Boolean);
    }

    // Always place native Checkbox column first (Column A) for 1-click single-student focus in Excel
    activeCols = [ALL_COLS.select_box, ...activeCols.filter((c) => c.id !== 'select_box')];

    const headers = activeCols.map((c) => c.header);
    const leftCols = new Set<number>();
    activeCols.forEach((c, idx) => {
      if (c.kind === 'name') leftCols.add(idx + 1);
    });

    const nowStr = new Date().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const interactiveSheets: InteractiveRankingSheetMeta[] = [];

    const addClassSheet = (sheetName: string, items: any[]) => {
      const safeName = safeWorksheetName(sheetName, usedSheetNames);
      const ws = workbook.addWorksheet(safeName);
      const colCount = activeCols.length;

      const scored = items.map((r) => computeStudentOverallScore(r)).filter((v) => v > 0);
      const avgAll = scored.length > 0 ? trunc1Dec(scored.reduce((a, b) => a + b, 0) / scored.length) : 0;
      const excelCount = scored.filter((v) => v >= 8.0).length;
      const passCount = scored.filter((v) => v >= 5.0).length;
      const riskCount = scored.filter((v) => v < 5.0).length;

      const kpiStart = writeTitleBanner(
        ws,
        `BẢNG XẾP HẠNG HỌC SINH — ${sheetName.toUpperCase()}`,
        `Ngày xuất: ${nowStr}`,
        colCount
      );

      const rowsData = items.map((r, idx) => activeCols.map((c) => c.getValue(r, idx)));
      const colWidths = activeCols.map((c) => {
        if (c.id === 'select_box') return 6.5;
        if (c.id === 'stt') return 7.5;
        if (c.id === 'full_name') return 20;
        if (c.id === 'class_name') return 11;
        if (c.id === 'present_count') return 12;
        if (c.id === 'trend_sparkline') return 12.5;
        if (c.id === 'rankTier') return 21;
        if (c.id === 'avg_homework' || c.id === 'avg_homework_2') return 9;
        return 10.5;
      });
      colWidths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });

      const headerRowNum = writeKpiStrip(
        ws,
        kpiStart,
        [
          { label: 'Tổng học sinh', value: `${items.length} HS`, color: EXCEL_COLORS.ink },
          { label: 'Điểm TB chung', value: avgAll > 0 ? `${format1Dec(avgAll)} / 10` : '-', color: EXCEL_COLORS.blueText, bg: EXCEL_COLORS.blueBg },
          { label: 'Giỏi (≥ 8.0)', value: `${excelCount} HS (${scored.length ? Math.round((excelCount / scored.length) * 100) : 0}%)`, color: EXCEL_COLORS.emeraldText, bg: EXCEL_COLORS.emeraldBg },
          { label: 'Đạt chuẩn (≥ 5.0)', value: `${scored.length ? Math.round((passCount / scored.length) * 100) : 0}%`, color: EXCEL_COLORS.body },
          { label: 'Cần bổ trợ (< 5.0)', value: `${riskCount} HS`, color: riskCount > 0 ? EXCEL_COLORS.roseText : EXCEL_COLORS.muted, bg: riskCount > 0 ? EXCEL_COLORS.roseBg : EXCEL_COLORS.summaryBg },
        ],
        colCount,
        colWidths
      );

      const hRow = ws.getRow(headerRowNum);
      headers.forEach((h, i) => { hRow.getCell(i + 1).value = h; });
      styleTableHeaderRow(hRow, colCount, leftCols);

      rowsData.forEach((rowVals, rIdx) => {
        const row = ws.getRow(headerRowNum + 1 + rIdx);
        row.height = 24;
        const rowBg = rIdx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;

        rowVals.forEach((val, cIdx) => {
          const spec = activeCols[cIdx];
          const cell = row.getCell(cIdx + 1);
          cell.value = val;
          cell.fill = solidFill(rowBg);
          cell.border = bottomHairline();
          cell.font = {
            name: EXCEL_FONT,
            size: 10,
            bold: spec.kind === 'name',
            color: { argb: spec.kind === 'name' ? EXCEL_COLORS.ink : spec.kind === 'index' ? EXCEL_COLORS.muted : EXCEL_COLORS.body },
          };
          cell.alignment = { vertical: 'middle', horizontal: spec.kind === 'name' ? 'left' : 'center' };

          if (spec.kind === 'score' && typeof val === 'number' && val > 0) {
            applyScoreCellStyle(cell, val);
          } else if (spec.kind === 'pct') {
            const pct = parseFloat(String(val));
            if (!isNaN(pct)) {
              cell.fill = solidFill(pct >= 90 ? EXCEL_COLORS.emeraldBg : pct >= 75 ? EXCEL_COLORS.amberBg : EXCEL_COLORS.roseBg);
              cell.font = {
                name: EXCEL_FONT,
                size: 10,
                bold: true,
                color: { argb: pct >= 90 ? EXCEL_COLORS.emeraldText : pct >= 75 ? EXCEL_COLORS.amberText : EXCEL_COLORS.roseText },
              };
            }
          } else if (spec.kind === 'trend') {
            applyTrendCellStyle(cell, String(val));
          } else if (spec.kind === 'tier') {
            applySemanticTextStyle(cell, String(val));
          }
        });
      });

      if (rowsData.length > 0) {
        writeCommentaryBlock(
          ws,
          headerRowNum + 1 + rowsData.length,
          'Nhận Xét & Đánh Giá — Bảng Xếp Hạng',
          buildRankingsCommentary(
            items,
            sheetName,
            sheetName !== 'Tất Cả Lớp',
            Math.max(1, classes.length)
          ),
          colCount,
          colWidths
        );
        const nameColIdx = activeCols.findIndex((c) => c.id === 'full_name');
        if (nameColIdx >= 0) {
          interactiveSheets.push({
            sheet_name: safeName,
            header_row: headerRowNum,
            row_count: rowsData.length,
            col_count: colCount,
            name_col_index: nameColIdx + 1,
            students: buildInteractiveStudentCardRows(items),
          });
        }
      }
      configureMinimalSheet(ws, headerRowNum);
    };

    let selectedClassName: string | undefined;
    if (!selectedClassId || selectedClassId === 'all') {
      addClassSheet('Tất Cả Lớp', studentRankings);
      const groups: Record<string, any[]> = {};
      studentRankings.forEach((r) => {
        const cName = r.class_name || 'Khác';
        if (!groups[cName]) groups[cName] = [];
        groups[cName].push(r);
      });
      Object.keys(groups).sort().forEach((cName) => addClassSheet(cName, groups[cName]));
    } else {
      const selClassObj = classes.find((c) => String(c.id) === selectedClassId);
      const clsName = selClassObj?.class_name || 'Bảng Xếp Hạng';
      selectedClassName = selClassObj?.class_name;
      addClassSheet(clsName, filteredRankings);
    }

    appendReportGlossarySheet(workbook, usedSheetNames);

    await downloadInteractiveRankingsWorkbook(
      workbook,
      buildTimestampedExportFilename('Bảng Xếp Hạng Học Sinh', selectedClassName, 'xlsx'),
      interactiveSheets,
      {
        scopeLabel: selectedClassName ? `Lớp ${selectedClassName}` : 'Toàn Trung Tâm',
        addCharts: interactiveSheets.length > 0,
        addHyperlinks: true,
      }
    );
    showToast('Đã xuất Excel bảng xếp hạng!', 'success');
  } catch (err: any) {
    console.error('Lỗi xuất Excel xếp hạng:', err);
    showToast('Xuất Excel bảng xếp hạng thất bại: ' + (err?.message || err), 'error');
  }
}
