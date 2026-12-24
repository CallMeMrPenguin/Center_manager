import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  ChevronRight,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  MoreVertical,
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
  onExportOverviewExcel?: () => void;
  exportingOverview?: boolean;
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
  onOpenResetModal,
  onExportOverviewExcel,
  exportingOverview = false,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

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
              onChange={(val) => {
                setSelectedClassId(String(val));
                setSelectedStudentId('');
              }}
              options={[
                { value: '', label: 'Tất cả lớp học' },
                ...classes.map((c) => ({ value: String(c.id), label: c.class_name })),
              ]}
              className="w-44 shrink-0"
              triggerClassName="!bg-white hover:!bg-slate-50 text-slate-900"
            />
          )}

          {/* Overflow menu for destructive admin tools */}
          <div className="relative" ref={menuRef}>
            <Button
              variant="white"
              size="icon-sm"
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              title="Tùy chọn nâng cao"
            >
              <MoreVertical size={15} className="text-slate-600" />
            </Button>

            {menuOpen && (
              <div className="absolute right-0 top-full mt-2 z-50 w-56 bg-white border-0 rounded-2xl shadow-[0_12px_32px_rgba(15,23,42,0.14),0_2px_8px_rgba(15,23,42,0.06)] p-1.5 space-y-1 animate-mac-dropdown">
                {activeReportTab === 'overview' && onExportOverviewExcel && (
                  <>
                    <button
                      type="button"
                      disabled={exportingOverview}
                      onClick={() => {
                        setMenuOpen(false);
                        onExportOverviewExcel();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 disabled:opacity-60 rounded-xl transition cursor-pointer border-0 bg-transparent text-left"
                    >
                      {exportingOverview ? (
                        <Loader2 size={14} className="animate-spin shrink-0" />
                      ) : (
                        <FileSpreadsheet size={14} className="shrink-0" />
                      )}
                      <span>{exportingOverview ? 'Đang xuất Excel...' : 'Xuất Excel Tổng Hợp'}</span>
                    </button>
                    <div className="border-t border-slate-100 my-0.5" />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenResetModal();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer border-0 bg-transparent text-left"
                >
                  <RotateCcw size={13} className="shrink-0" />
                  <span>Đặt lại điểm số</span>
                </button>
              </div>
            )}
          </div>
        </>
      }
    />
  );
};
