import { api } from '../../../api';
import { showToast } from '../../../components/Toast';
import {
  createExcelWorkbook,
  buildTimestampedExportFilename,
  appendReportGlossarySheet,
} from '../../../utils/excelTheme';
import {
  buildMasteryPivotRows,
  downloadInteractiveRankingsWorkbook,
  MasteryPivotRow,
} from './buildStudentExcelSummary';
import { computeWeaknessRemedialList, StudentRemedialSummaryRow } from './computeWeaknessRemedial';
import {
  appendRankingsSheet,
  appendGroupingSheet,
  appendFluctuationsSheet,
  appendHistorySheet,
} from './overviewWorkbookSheets';
import {
  appendRemedialSheet,
  appendMasterySheet,
  appendUnitBreakdownSheet,
} from './overviewSkillSheets';

export interface ExportOverviewWorkbookParams {
  classes: any[];
  selectedClassId: string;
  studentRankings: any[];
  sessionRecords: any[];
}

/**
 * Exports all exportable report sections (excluding class comparison / So Sánh Lớp)
 * into one unified multi-sheet Excel workbook for either a selected class or the whole center.
 *
 * Filenames:
 * - Specific class: "<Tên Lớp> - Báo Cáo Tổng Quan - HHhMM_DD-MM-YYYY.xlsx"
 * - All classes:    "Trung Tâm - Báo Cáo Tổng Quan - HHhMM_DD-MM-YYYY.xlsx"
 */
export async function exportOverviewWorkbook({
  classes,
  selectedClassId,
  studentRankings,
  sessionRecords,
}: ExportOverviewWorkbookParams) {
  const isAllClasses = !selectedClassId || selectedClassId === 'all';
  const targetClasses = isAllClasses
    ? classes || []
    : (classes || []).filter((c) => String(c.id) === String(selectedClassId));

  const selectedClassObj = !isAllClasses ? targetClasses[0] : null;
  const scopePrefix = isAllClasses ? 'Trung Tâm' : (selectedClassObj?.class_name || 'Lớp Học');
  const titleScope = isAllClasses ? 'Toàn Trung Tâm' : `Lớp ${selectedClassObj?.class_name || ''}`;

  const scopedRankings = isAllClasses
    ? studentRankings || []
    : (studentRankings || []).filter((r) => String(r.class_id) === String(selectedClassId));

  const scopedRecords = isAllClasses
    ? sessionRecords || []
    : (sessionRecords || []).filter((r) => String(r.class_id) === String(selectedClassId));

  if (scopedRankings.length === 0 && scopedRecords.length === 0) {
    showToast('Chưa có dữ liệu báo cáo để xuất Excel.', 'warning');
    return;
  }

  try {
    const nowStr = new Date().toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    // Fetch skill breakdown (Remedial, Mastery Heatmap, Unit Breakdown) in parallel for target class(es)
    const skillResults = await Promise.all(
      targetClasses.map(async (cls) => {
        try {
          const data = await api.getSkillBreakdown(Number(cls.id));
          return { cls, data };
        } catch {
          return { cls, data: null };
        }
      })
    );

    const workbook = await createExcelWorkbook();
    const usedNames = new Set<string>();

    // 1. Bảng Xếp Hạng (Tổng Quan — interactive Slicer + Student Summary Card)
    const rankingsSheetMeta = appendRankingsSheet(workbook, usedNames, {
      titleScope,
      items: scopedRankings,
      includeClassCol: isAllClasses,
      nowStr,
    });

    // 2. Phân Nhóm Học Lực
    appendGroupingSheet(workbook, usedNames, {
      titleScope,
      students: scopedRankings,
      includeClassCol: isAllClasses,
      nowStr,
    });

    // 3. Biến Động Điểm Số
    appendFluctuationsSheet(workbook, usedNames, {
      titleScope,
      rankings: scopedRankings,
      sessionRecords: scopedRecords,
      includeClassCol: isAllClasses,
      nowStr,
    });

    // 4. Danh Sách Cần Phụ Đạo (merged across classes when All Classes is selected)
    const allRemedialRows: StudentRemedialSummaryRow[] = [];
    const allUnitRows: any[] = [];
    const masterySheets: Array<{ cls: any; units: any[]; students: any[] }> = [];

    skillResults.forEach(({ cls, data }) => {
      if (!data) return;
      const hmUnits = data?.mastery_heatmap?.units || [];
      const hmStudents = data?.mastery_heatmap?.students || [];
      const unitList = data?.unit_breakdown || [];

      const clsRemedial = computeWeaknessRemedialList({
        heatmapStudents: hmStudents,
        sessionRecords: scopedRecords,
        selectedClassId: String(cls.id),
      }).map((r) => ({ ...r, class_name: r.class_name || cls.class_name || '' }));
      allRemedialRows.push(...clsRemedial);

      unitList.forEach((u: any) => {
        allUnitRows.push({ ...u, class_name: cls.class_name || '' });
      });

      if (hmUnits.length > 0 && hmStudents.length > 0) {
        masterySheets.push({ cls, units: hmUnits, students: hmStudents });
      }
    });

    allRemedialRows.sort((a, b) => b.urgent_count - a.urgent_count || b.total_weak_count - a.total_weak_count);
    appendRemedialSheet(workbook, usedNames, {
      titleScope,
      rows: allRemedialRows,
      nowStr,
    });

    // 5. Ma Trận Nắm Vững (single sheet for 1 class, or 1 sheet per class for All Classes)
    const masteryPivotRows: MasteryPivotRow[] = [];
    masterySheets.forEach(({ cls, units, students }) => {
      appendMasterySheet(workbook, usedNames, {
        sheetName: isAllClasses ? `Ma Trận - ${cls.class_name}` : 'Ma Trận Nắm Vững',
        titleScope: `Lớp ${cls.class_name}`,
        units,
        students,
        grade: cls.grade,
        nowStr,
      });
      masteryPivotRows.push(...buildMasteryPivotRows(units, students, cls.class_name));
    });

    // 6. Thống Kê Kỹ Năng & Unit
    appendUnitBreakdownSheet(workbook, usedNames, {
      titleScope,
      units: allUnitRows,
      includeClassCol: isAllClasses,
      nowStr,
    });

    // 7. Lịch Sử Điểm Số
    appendHistorySheet(workbook, usedNames, {
      titleScope,
      sessionRecords: scopedRecords,
      includeClassCol: isAllClasses,
      nowStr,
    });

    // 8. Chú Giải Thuật Ngữ (sheet cuối cùng)
    appendReportGlossarySheet(workbook, usedNames);

    const filename = buildTimestampedExportFilename('Báo Cáo Tổng Quan', scopePrefix, 'xlsx');
    await downloadInteractiveRankingsWorkbook(
      workbook,
      filename,
      rankingsSheetMeta ? [rankingsSheetMeta] : [],
      {
        masteryPivotRows,
        scopeLabel: titleScope,
        addCharts: Boolean(rankingsSheetMeta),
        addHyperlinks: true,
      }
    );
    showToast(`Đã xuất báo cáo Excel tổng hợp: ${filename}`, 'success');
  } catch (err: any) {
    console.error('Lỗi xuất báo cáo tổng quan Excel:', err);
    showToast('Xuất Excel tổng hợp thất bại: ' + (err?.message || err), 'error');
  }
}
