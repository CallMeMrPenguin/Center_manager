import React, { useState, useMemo } from 'react';
import { Layers, FileCheck2 } from 'lucide-react';
import { VisibilityState } from '@tanstack/react-table';
import { ClassItem, EnrolledStudent, AttendanceRecord, SessionBaseline } from '../../types';
import { DataTable, TableMenuAction } from '../../../../components/DataTable';
import { useAttendanceColumns } from '../../hooks/useAttendanceColumns';
import { useSessionOverview } from './useSessionOverview';
import { exportClassReportPng } from '../../utils/exportClassReportPng';
import { SessionOverviewBanner } from './SessionOverviewBanner';
import { MobileAttendanceMatrix } from './MobileAttendanceMatrix';
import { ZaloSendModal } from '../modals/ZaloSendModal';
import { ZaloIcon } from '../../../../components/icons/ZaloIcon';
import { showToast } from '../../../../components/Toast';
import { buildExportFilename, formatVnDateForFilename } from '../../../../utils/excelTheme';

interface AttendanceGradesTabProps {
  selectedClass: ClassItem;
  enrolledStudents: EnrolledStudent[];
  attendanceDate: string;
  attendanceRecords: AttendanceRecord[];
  sessionBaseline?: SessionBaseline | null;
  onUpdateRecord: (studentId: number, field: string, value: any) => void;
  parseAndFormatScore: (val: any) => string;
  onOpenStudentActionModal: (student: EnrolledStudent) => void;
  onExportExcel: (thresholds?: any) => void;
  onExportDocx: () => void;
  onOpenTestConfigModal?: () => void;
  onCircularSwap?: () => void;
  onSaveAttendance?: () => void;
  savingAttendance?: boolean;
  autoSaveStatus?: 'idle' | 'saving' | 'saved';
}

export const AttendanceGradesTab: React.FC<AttendanceGradesTabProps> = ({
  selectedClass,
  enrolledStudents,
  attendanceDate,
  attendanceRecords,
  sessionBaseline,
  onUpdateRecord,
  parseAndFormatScore,
  onOpenStudentActionModal,
  onExportExcel,
  onExportDocx,
  onOpenTestConfigModal,
  onCircularSwap,
  onSaveAttendance,
  savingAttendance = false,
  autoSaveStatus = 'idle',
}) => {
  const sessionOverview = useSessionOverview(attendanceRecords, sessionBaseline);

  const { attendanceColumns, colAverages } = useAttendanceColumns({
    attendanceRecords,
    enrolledStudents,
    onUpdateRecord,
    parseAndFormatScore,
    onOpenStudentActionModal,
  });

  const tableMeta = useMemo(
    () => ({ colAverages, difficultyContext: sessionOverview.difficultyContext }),
    [colAverages, sessionOverview.difficultyContext]
  );

  const getResolvedVisibleColumns = (info?: { visibleColumnIds?: string[] }) => {
    let visibleColumnIds = info?.visibleColumnIds;
    if (!visibleColumnIds || visibleColumnIds.length === 0) {
      try {
        const layout = localStorage.getItem('dt_layout_classes-attendance-table-v2');
        if (layout) {
          const parsed = JSON.parse(layout);
          const vis = parsed.visibility || {};
          const ord: string[] = parsed.order || [];
          const defaultCols = ['stt', 'student_name', 'status', 'check_1', 'check_2', 'homework', 'homework_2', 'mock_test', 'score_discrepancy'];
          const baseOrder = ord.length ? ord : defaultCols;
          visibleColumnIds = baseOrder.filter((id) => vis[id] !== false && defaultCols.includes(id));
        }
      } catch (e) {}
    }
    return visibleColumnIds;
  };

  const [visibleColumns, setVisibleColumns] = useState<VisibilityState>({
    homework_2: false,
    score_discrepancy: false,
  });
  const [zaloModalOpen, setZaloModalOpen] = useState(false);

  const extraMenuActions = useMemo<TableMenuAction[]>(() => {
    const actions: TableMenuAction[] = [];
    if (onOpenTestConfigModal) {
      actions.push({
        id: 'test-config',
        label: 'Cấu hình điểm',
        icon: <Layers size={14} className="text-blue-600" />,
        onClick: onOpenTestConfigModal,
      });
    }
    if (onCircularSwap) {
      actions.push({
        id: 'circular-swap',
        label: 'Sơ đồ chấm',
        icon: <FileCheck2 size={14} className="text-purple-600" />,
        onClick: onCircularSwap,
      });
    }
    return actions;
  }, [onOpenTestConfigModal, onCircularSwap]);

  const handleExportExcelWithThresholds = (info?: { visibleColumnIds?: string[] }) => {
    const visibleColumnIds = getResolvedVisibleColumns(info);
    onExportExcel({
      check_1: sessionOverview.threshC1,
      check_2: sessionOverview.threshC2,
      homework: sessionOverview.threshHw,
      divergence: sessionOverview.divergenceMin,
      visibleColumns: visibleColumnIds,
    });
  };

  const handleExportPng = async (info?: { visibleColumnIds?: string[] }) => {
    if (onSaveAttendance) {
      await onSaveAttendance();
    }
    const visibleColumnIds = getResolvedVisibleColumns(info);
    await exportClassReportPng({
      classItem: selectedClass,
      attendanceDate,
      records: attendanceRecords,
      visibleColumns: visibleColumnIds,
      thresholds: {
        check_1: sessionOverview.threshC1,
        check_2: sessionOverview.threshC2,
        homework: sessionOverview.threshHw,
        divergence: sessionOverview.divergenceMin,
      },
    });
  };

  const handleExportPdf = async (info?: { visibleColumnIds?: string[] }) => {
    if (onSaveAttendance) {
      await onSaveAttendance();
    }
    const visibleColumnIds = getResolvedVisibleColumns(info);
    await exportClassReportPng({
      classItem: selectedClass,
      attendanceDate,
      records: attendanceRecords,
      visibleColumns: visibleColumnIds,
      asPdf: true,
      thresholds: {
        check_1: sessionOverview.threshC1,
        check_2: sessionOverview.threshC2,
        homework: sessionOverview.threshHw,
        divergence: sessionOverview.divergenceMin,
      },
    });
  };

  const handleFilterStudentChip = (name: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(name);
      showToast(`Đã sao chép "${name}" để dán tìm kiếm`, 'info');
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. TỔNG QUAN BUỔI HỌC (ĐỒNG BỘ THEO CỘT ĐANG HIỂN THỊ) */}
      <SessionOverviewBanner
        attendanceRecords={attendanceRecords}
        attendanceDate={attendanceDate}
        sessionBaseline={sessionBaseline}
        onFilterStudent={handleFilterStudentChip}
        overview={sessionOverview}
        visibleColumns={visibleColumns}
      />

      {/* 2. MOBILE ONLY: TRANSPOSED MATRIX (X-AXIS = STUDENT NAMES, Y-AXIS = METRICS) */}
      <div className="block md:hidden">
        <MobileAttendanceMatrix
          attendanceRecords={attendanceRecords}
          enrolledStudents={enrolledStudents}
          onUpdateRecord={onUpdateRecord}
          parseAndFormatScore={parseAndFormatScore}
          onOpenStudentActionModal={onOpenStudentActionModal}
        />
      </div>

      {/* 3. DESKTOP ONLY: UNIFIED ATTENDANCE & GRADES DATATABLE */}
      <div className="hidden md:block bg-white dark:bg-[#0d1018] rounded-2xl overflow-hidden shadow-[0_4px_24px_rgba(0,0,0,0.08)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
        <DataTable
          tableId="classes-attendance-table-v2"
          data={attendanceRecords}
          columns={attendanceColumns}
          tableMeta={tableMeta}
          exportVisibleColumnsOnly={true}
          initialColumnVisibility={{ homework_2: false, score_discrepancy: false }}
          onColumnVisibilityChange={setVisibleColumns}
          extraMenuActions={extraMenuActions}
          onRowDoubleClick={(row) => {
            const enrolled = enrolledStudents.find((s) => s.id === row.student_id);
            onOpenStudentActionModal(
              enrolled || { id: row.student_id, full_name: row.student_name }
            );
          }}
          pageSize={20}
          exportFilename={buildExportFilename(
            `Điểm Danh & Điểm Số (${formatVnDateForFilename(attendanceDate)})`,
            selectedClass?.class_name
          )}
          onExportExcel={handleExportExcelWithThresholds}
          onExportPng={handleExportPng}
          onExportPdf={handleExportPdf}
          onExportDocx={onExportDocx}
          toolbarRight={
            <div className="flex items-center gap-1.5 shrink-0">
              {autoSaveStatus === 'saving' ? (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-amber-50 text-amber-700 text-[11px] font-bold shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                  <span>Đang lưu...</span>
                </div>
              ) : autoSaveStatus === 'saved' ? (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>Đã lưu</span>
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => setZaloModalOpen(true)}
                title="Gửi ảnh buổi học qua Zalo"
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-transparent hover:bg-blue-50 text-slate-600 hover:text-[#0068FF] text-xs font-bold border-0 shadow-none transition cursor-pointer shrink-0"
              >
                <ZaloIcon size={14} className="shrink-0" />
                <span>Zalo</span>
              </button>
            </div>
          }
        />
      </div>

      <ZaloSendModal
        open={zaloModalOpen}
        onClose={() => setZaloModalOpen(false)}
        classItem={selectedClass}
        attendanceDate={attendanceDate}
        records={attendanceRecords}
        visibleColumns={getResolvedVisibleColumns()}
        thresholds={{
          check_1: sessionOverview.threshC1,
          check_2: sessionOverview.threshC2,
          homework: sessionOverview.threshHw,
          divergence: sessionOverview.divergenceMin,
        }}
        onSaveAttendance={onSaveAttendance}
      />
    </div>
  );
};
