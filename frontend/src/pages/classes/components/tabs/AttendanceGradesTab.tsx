import React from 'react';
import { Layers, Save, FileCheck2 } from 'lucide-react';
import { ClassItem, EnrolledStudent, AttendanceRecord } from '../../types';
import { DataTable } from '../../../../components/DataTable';
import { Button } from '../../../../components/button';
import { useAttendanceColumns } from '../../hooks/useAttendanceColumns';
import { useSessionOverview } from './useSessionOverview';
import { exportClassReportPng } from '../../utils/exportClassReportPng';
import { SessionOverviewBanner } from './SessionOverviewBanner';
import { MobileAttendanceMatrix } from './MobileAttendanceMatrix';
import { showToast } from '../../../../components/Toast';

interface AttendanceGradesTabProps {
  selectedClass: ClassItem;
  enrolledStudents: EnrolledStudent[];
  attendanceDate: string;
  attendanceRecords: AttendanceRecord[];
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
  const sessionOverview = useSessionOverview(attendanceRecords);

  const { attendanceColumns } = useAttendanceColumns({
    attendanceRecords,
    enrolledStudents,
    onUpdateRecord,
    parseAndFormatScore,
    onOpenStudentActionModal,
  });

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
      {/* 1. TÓM TẮT & TỔNG QUAN BUỔI HỌC */}
      <SessionOverviewBanner
        attendanceRecords={attendanceRecords}
        attendanceDate={attendanceDate}
        onFilterStudent={handleFilterStudentChip}
        overview={sessionOverview}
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
          exportVisibleColumnsOnly={true}
          initialColumnVisibility={{ homework_2: false, score_discrepancy: false }}
          onRowDoubleClick={(row) => {
            const enrolled = enrolledStudents.find((s) => s.id === row.student_id);
            onOpenStudentActionModal(
              enrolled || { id: row.student_id, full_name: row.student_name }
            );
          }}
          pageSize={20}
          exportFilename={`diem_danh_${selectedClass?.class_name || ''}_${attendanceDate}`}
          onExportExcel={handleExportExcelWithThresholds}
          onExportPng={handleExportPng}
          onExportPdf={handleExportPdf}
          onExportDocx={onExportDocx}
          toolbarRight={
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap">
              {onOpenTestConfigModal && (
                <Button
                  variant="white"
                  size="sm"
                  type="button"
                  onClick={onOpenTestConfigModal}
                  leftIcon={<Layers size={13} className="text-blue-600 shrink-0" />}
                  className="shrink-0"
                  title="Cấu hình đầu điểm Check 1 & Check 2"
                >
                  Cấu Hình Điểm
                </Button>
              )}

              {onCircularSwap && (
                <Button
                  variant="white"
                  size="sm"
                  type="button"
                  onClick={onCircularSwap}
                  leftIcon={<FileCheck2 size={13} className="text-purple-600 shrink-0" />}
                  className="shrink-0"
                  title="Sơ đồ chấm bài giữa các học sinh"
                >
                  Sơ Đồ Chấm
                </Button>
              )}

              {autoSaveStatus === 'saving' && (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-amber-50 text-amber-700 text-[11px] font-bold shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                  <span>Đang lưu...</span>
                </div>
              )}

              {autoSaveStatus === 'saved' && (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>Đã lưu</span>
                </div>
              )}

              {onSaveAttendance && (
                <Button
                  variant="success"
                  size="sm"
                  type="button"
                  onClick={onSaveAttendance}
                  disabled={savingAttendance}
                  leftIcon={<Save size={13} className="shrink-0" />}
                  className="shrink-0"
                >
                  {savingAttendance ? 'Đang lưu...' : 'Lưu'}
                </Button>
              )}
            </div>
          }
        />
      </div>
    </div>
  );
};
