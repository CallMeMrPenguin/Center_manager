import React, { useCallback } from 'react';
import { DataTable } from '../../../components/DataTable';
import { appendClassToFilename } from '../../../utils/excelTheme';
import { exportRankingsExcel } from '../utils/exportRankingsExcel';
import { exportRankingsVisual } from '../utils/exportRankingsVisual';
import { DistributionScoreBin } from '../utils/distributionAnalytics';
import { useRankingColumns } from './useRankingColumns';

interface StudentRankingsTableProps {
  loading: boolean;
  classes: any[];
  selectedClassId: string;
  setSelectedClassId: (id: string) => void;
  selectedStudentId: string;
  setSelectedStudentId: (id: string) => void;
  studentRankings: any[];
  filteredRankings: any[];
  studentSessionsMap: Record<string, any[]>;
  onSelectRankingStudent?: (studentId: number) => void;
  hasSelectedStudent: boolean;
  selectedScoreBin?: DistributionScoreBin | null;
  onClearScoreBin?: () => void;
}

export const StudentRankingsTable: React.FC<StudentRankingsTableProps> = React.memo(({
  loading,
  classes,
  selectedClassId,
  setSelectedClassId,
  selectedStudentId,
  setSelectedStudentId,
  studentRankings,
  filteredRankings,
  studentSessionsMap,
  onSelectRankingStudent,
  hasSelectedStudent,
  selectedScoreBin,
  onClearScoreBin,
}) => {
  const { rankingColumns } = useRankingColumns({ studentSessionsMap, selectedStudentId });

  const getResolvedVisibleCols = (info?: { visibleColumnIds?: string[] }) => {
    let visibleColumnIds = info?.visibleColumnIds;
    if (!visibleColumnIds || visibleColumnIds.length === 0) {
      try {
        const layout = localStorage.getItem('dt_layout_reports-rankings-table-v3');
        if (layout) {
          const parsed = JSON.parse(layout);
          const vis = parsed.visibility || {};
          const ord: string[] = parsed.order || [];
          const defaultCols = ['stt', 'full_name', 'class_name', 'present_count', 'avg_vocab', 'avg_grammar', 'avg_homework', 'avg_mock_test', 'trend_sparkline', 'overallAvg'];
          const baseOrder = ord.length ? ord : defaultCols;
          visibleColumnIds = baseOrder.filter((id) => vis[id] !== false && defaultCols.includes(id));
        }
      } catch (e) {}
    }
    return visibleColumnIds;
  };

  const handleExportRankingsExcel = useCallback((info?: { visibleColumnIds?: string[] }) => {
    const visibleColumnIds = getResolvedVisibleCols(info);
    exportRankingsExcel({
      classes,
      selectedClassId,
      studentRankings,
      filteredRankings,
      visibleColumnIds,
    });
  }, [selectedClassId, classes, studentRankings, filteredRankings]);

  const handleExportRankingsPdf = useCallback((info?: { visibleColumnIds?: string[] }) => {
    const visibleColumnIds = getResolvedVisibleCols(info);
    const selClass = classes.find((c) => String(c.id) === selectedClassId);
    exportRankingsVisual({
      className: selClass?.class_name || 'Tất Cả Lớp',
      rankings: filteredRankings,
      visibleColumnIds,
      asPdf: true,
    });
  }, [classes, selectedClassId, filteredRankings]);

  const handleExportRankingsPng = useCallback((info?: { visibleColumnIds?: string[] }) => {
    const visibleColumnIds = getResolvedVisibleCols(info);
    const selClass = classes.find((c) => String(c.id) === selectedClassId);
    exportRankingsVisual({
      className: selClass?.class_name || 'Tất Cả Lớp',
      rankings: filteredRankings,
      visibleColumnIds,
      asPdf: false,
    });
  }, [classes, selectedClassId, filteredRankings]);

  return (
    <div className={`bg-white border-0 rounded-2xl flex flex-col shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden mb-8 ${hasSelectedStudent ? 'animate-cascade-4' : 'animate-cascade-3'}`}>
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
          Bảng Xếp Hạng ({filteredRankings.length})
        </h3>
      </div>

      {/* Active Histogram Score Bin Filter Bar */}
      {selectedScoreBin && (
        <div className="mx-5 my-3 flex items-center justify-between bg-blue-50 border-0 px-4 py-2.5 rounded-xl text-xs font-bold text-blue-800">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-blue-600" />
            <span>
              Đang lọc mức điểm: <strong className="text-blue-950 font-mono text-sm">{selectedScoreBin.rangeLabel}</strong> ({filteredRankings.length} học sinh)
            </span>
          </div>
          <button
            type="button"
            onClick={onClearScoreBin}
            className="px-3 py-1 rounded-lg bg-white hover:bg-blue-100 text-blue-700 font-bold transition cursor-pointer border-0 shadow-2xs"
          >
            Bỏ lọc
          </button>
        </div>
      )}

      <DataTable
        tableId="reports-rankings-table-v3"
        exportFilename={appendClassToFilename(
          'Bảng Xếp Hạng Học Sinh',
          classes.find((c) => String(c.id) === selectedClassId)?.class_name
        )}
        exportVisibleColumnsOnly={true}
        initialColumnVisibility={{ present_count: false }}
        data={filteredRankings}
        columns={rankingColumns}
        loading={loading}
        searchPlaceholder="Tìm học sinh theo tên, biệt danh, lớp..."
        emptyMessage="Không có dữ liệu xếp hạng."
        pageSize={20}
        borderless={true}
        onRowClick={(r: any) => onSelectRankingStudent?.(r.student_id)}
        initialSorting={[{ id: 'overallAvg', desc: true }]}
        onExportExcel={handleExportRankingsExcel}
        onExportPdf={handleExportRankingsPdf}
        onExportPng={handleExportRankingsPng}
        getRowClassName={(row: any) =>
          String(row.student_id) === String(selectedStudentId)
            ? '!bg-blue-500/15 hover:!bg-blue-500/20 font-black ring-1 ring-inset ring-blue-500/40'
            : ''
        }
      />
    </div>
  );
});
