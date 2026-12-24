import React, { useState, useMemo } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { VisibilityState } from '@tanstack/react-table';
import { AttendanceRecord } from '../../types';
import { useSessionOverview } from './useSessionOverview';
import { BelowThresholdCard, DivergenceCard } from './SessionOverviewCards';
import { CollapseButton } from '../../../../components/button';

interface SessionOverviewBannerProps {
  attendanceRecords: AttendanceRecord[];
  attendanceDate: string;
  onFilterStudent?: (studentName: string) => void;
  overview?: ReturnType<typeof useSessionOverview>;
  visibleColumns?: VisibilityState;
}

export const SessionOverviewBanner: React.FC<SessionOverviewBannerProps> = ({
  attendanceRecords,
  attendanceDate,
  onFilterStudent,
  overview: propsOverview,
  visibleColumns,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const internalOverview = useSessionOverview(attendanceRecords);
  const {
    stats,
    belowAvgData,
    divergenceStudents,
    divInput,
    handleDivChange,
    threshC1Input,
    threshC2Input,
    threshHwInput,
    threshMtInput,
    handleC1Change,
    handleC2Change,
    handleHwChange,
    handleMtChange,
  } = propsOverview || internalOverview;

  const showC1 = visibleColumns?.check_1 !== false;
  const showC2 = visibleColumns?.check_2 !== false;
  const showHw = visibleColumns?.homework !== false;
  const showMt = visibleColumns?.mock_test !== false;
  const showDiv = showHw && (showC1 || showC2 || showMt);

  const visibleDivergence = useMemo(() => {
    if (!showDiv) return [];
    return divergenceStudents.filter((d) => {
      const hasVisibleInClass =
        (showC1 && d.c1 !== null) ||
        (showC2 && d.c2 !== null) ||
        showMt;
      return hasVisibleInClass;
    });
  }, [showDiv, divergenceStudents, showC1, showC2, showMt]);

  const visibleCardCount =
    (showC1 ? 1 : 0) +
    (showC2 ? 1 : 0) +
    (showHw ? 1 : 0) +
    (showMt ? 1 : 0) +
    (showDiv ? 1 : 0);

  const totalAlerts =
    (showC1 ? belowAvgData.belowC1.length : 0) +
    (showC2 ? belowAvgData.belowC2.length : 0) +
    (showHw ? belowAvgData.belowHw.length : 0) +
    (showMt ? belowAvgData.belowMt.length : 0) +
    visibleDivergence.length;

  const hasAlerts = totalAlerts > 0;
  const hasAnyScores =
    (showC1 && stats.avgC1 > 0) ||
    (showC2 && stats.avgC2 > 0) ||
    (showHw && stats.avgHw > 0) ||
    (showMt && stats.avgMt > 0);

  const gridColsClass =
    visibleCardCount <= 1
      ? 'lg:grid-cols-1 max-w-md'
      : visibleCardCount === 2
      ? 'lg:grid-cols-2'
      : visibleCardCount === 3
      ? 'lg:grid-cols-3'
      : visibleCardCount === 4
      ? 'lg:grid-cols-4'
      : 'lg:grid-cols-5';

  return (
    <div className="space-y-3">
      {/* Compact single-line header strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 select-none">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="flex items-center gap-2 cursor-pointer border-0 bg-transparent p-0 text-left"
        >
          <h3 className="text-xs font-black text-slate-800 tracking-wider uppercase">
            Tổng Quan Buổi Học
          </h3>
          <span className="text-[11px] font-bold text-slate-500">({attendanceDate})</span>
          {hasAlerts ? (
            <span className="px-2.5 py-0.5 text-xs font-black rounded-full bg-amber-500 text-white shadow-2xs">
              {totalAlerts} Cần lưu ý
            </span>
          ) : hasAnyScores ? (
            <span className="px-2.5 py-0.5 text-xs font-black rounded-full bg-emerald-50 text-emerald-700 flex items-center gap-1">
              <CheckCircle2 size={12} /> 100% Đạt chuẩn
            </span>
          ) : (
            <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-white text-slate-500 shadow-2xs">
              Chưa nhập điểm
            </span>
          )}
        </button>

        <CollapseButton
          isCollapsed={!isExpanded}
          onToggle={() => setIsExpanded((prev) => !prev)}
          title={isExpanded ? 'Thu gọn tổng quan buổi học' : 'Mở rộng tổng quan buổi học'}
        />
      </div>

      {isExpanded && visibleCardCount > 0 && (
        <div className={`grid grid-cols-1 md:grid-cols-2 ${gridColsClass} gap-3`}>
          {showC1 && (
            <BelowThresholdCard
              title="Check 1"
              theme="blue"
              threshInput={threshC1Input}
              onThreshChange={handleC1Change}
              students={belowAvgData.belowC1}
              onFilterStudent={onFilterStudent}
            />
          )}
          {showC2 && (
            <BelowThresholdCard
              title="Check 2"
              theme="purple"
              threshInput={threshC2Input}
              onThreshChange={handleC2Change}
              students={belowAvgData.belowC2}
              onFilterStudent={onFilterStudent}
            />
          )}
          {showHw && (
            <BelowThresholdCard
              title="BTVN"
              theme="emerald"
              threshInput={threshHwInput}
              onThreshChange={handleHwChange}
              students={belowAvgData.belowHw}
              onFilterStudent={onFilterStudent}
            />
          )}
          {showMt && (
            <BelowThresholdCard
              title="Luyện Đề"
              theme="amber"
              threshInput={threshMtInput}
              onThreshChange={handleMtChange}
              students={belowAvgData.belowMt}
              onFilterStudent={onFilterStudent}
            />
          )}
          {showDiv && (
            <DivergenceCard
              threshInput={divInput}
              onThreshChange={handleDivChange}
              students={visibleDivergence}
              onFilterStudent={onFilterStudent}
            />
          )}
        </div>
      )}
    </div>
  );
};
