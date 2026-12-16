import React, { useMemo } from 'react';
import {
  ChevronRight,
  GraduationCap,
  RotateCcw,
} from 'lucide-react';
import { CustomSelect } from '../../../components/CustomSelect';
import { Button } from '../../../components/button';
import { PageHeader } from '../../../components/layout';
import { AcademicYearPhaseSelect } from './AcademicYearPhaseSelect';

interface ReportsHeaderProps {
  activeReportTab: 'overview' | 'deep' | 'skills' | 'benchmark';
  selectedAcademicYear: string;
  setSelectedAcademicYear: (y: string) => void;
  academicYears: string[];
  timePhases?: any[];
  selectedPhaseId?: string;
  setSelectedPhaseId?: (id: string) => void;
  customRange?: { startStr: string; endStr: string } | null;
  setCustomRange?: (r: { startStr: string; endStr: string } | null) => void;
  onOpenPhaseModal?: () => void;
  selectedClassId: string;
  setSelectedClassId: (id: string) => void;
  setSelectedStudentId: (id: string) => void;
  classes: any[];
  loading: boolean;
  loadAnalyticsData: () => void;
  onOpenResetModal: () => void;
}

export const ReportsHeader: React.FC<ReportsHeaderProps> = ({
  activeReportTab,
  selectedAcademicYear,
  setSelectedAcademicYear,
  academicYears,
  timePhases = [],
  selectedPhaseId = '',
  setSelectedPhaseId = () => {},
  customRange,
  setCustomRange,
  onOpenPhaseModal,
  selectedClassId,
  setSelectedClassId,
  setSelectedStudentId,
  classes,
  loading,
  loadAnalyticsData,
  onOpenResetModal,
}) => {
  const tabMeta = useMemo(() => {
    switch (activeReportTab) {
      case 'deep':
        return {
          breadcrumb: 'THỐNG KÊ SÂU & RỦI RO',
          title: 'Thống Kê Sâu & Cảnh Báo Sớm',
        };
      case 'skills':
        return {
          breadcrumb: 'KỸ NĂNG & THEO DÕI UNIT',
          title: 'Phân Tích Kỹ Năng & Lỗ Hổng Unit',
        };
      case 'benchmark':
        return {
          breadcrumb: 'SO SÁNH GIỮA CÁC LỚP',
          title: 'So Sánh Giữa Các Lớp',
        };
      case 'overview':
      default:
        return {
          breadcrumb: 'TỔNG QUAN',
          title: 'Báo Cáo Hiệu Suất Học Tập',
        };
    }
  }, [activeReportTab]);

  return (
    <PageHeader
      title={tabMeta.title}
      breadcrumbs={
        <>
          <span>Báo Cáo Thống Kê</span>
          <ChevronRight size={12} className="text-slate-400" />
          <span className="text-slate-700">{tabMeta.breadcrumb}</span>
        </>
      }
      actions={
        <>
          <AcademicYearPhaseSelect
            selectedAcademicYear={selectedAcademicYear}
            setSelectedAcademicYear={setSelectedAcademicYear}
            academicYears={academicYears}
            timePhases={timePhases}
            selectedPhaseId={selectedPhaseId}
            setSelectedPhaseId={setSelectedPhaseId}
            customRange={customRange}
            setCustomRange={setCustomRange}
            onOpenPhaseModal={onOpenPhaseModal}
          />

          {activeReportTab !== 'benchmark' && (
            <CustomSelect
              icon={<GraduationCap size={14} className="text-blue-600" />}
              value={selectedClassId}
              onChange={(val) => { setSelectedClassId(String(val)); setSelectedStudentId(''); }}
              options={[
                { value: '', label: 'Tất cả lớp học' },
                ...classes.map(c => ({ value: String(c.id), label: c.class_name }))
              ]}
              className="w-44 shrink-0"
              triggerClassName="!bg-white hover:!bg-slate-50 text-slate-900"
            />
          )}

          <Button
            variant="danger"
            size="sm"
            type="button"
            onClick={onOpenResetModal}
            leftIcon={<RotateCcw size={14} className="shrink-0" />}
            title="Đặt Lại Điểm Số"
            className="group shrink-0"
          >
            <span className="max-w-0 opacity-0 group-hover:max-w-[140px] group-hover:opacity-100 transition-all duration-300 ease-in-out whitespace-nowrap overflow-hidden block">
              Đặt Lại Điểm Số
            </span>
          </Button>
        </>
      }
    />
  );
};
