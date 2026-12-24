import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AttendanceRecord } from '../../types';
import { useSessionOverview } from './useSessionOverview';
import { BelowThresholdCard, DivergenceCard } from './SessionOverviewCards';
import { CollapseButton } from '../../../../components/button';

interface SessionOverviewBannerProps {
  attendanceRecords: AttendanceRecord[];
  attendanceDate: string;
  onFilterStudent?: (studentName: string) => void;
  overview?: ReturnType<typeof useSessionOverview>;
}

export const SessionOverviewBanner: React.FC<SessionOverviewBannerProps> = ({
  attendanceRecords,
  attendanceDate,
  onFilterStudent,
  overview: propsOverview,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const internalOverview = useSessionOverview(attendanceRecords);
  const {
    stats,
    belowAvgData,
    divergenceStudents,
    hasAlerts,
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

  const totalAlerts =
    belowAvgData.belowC1.length +
    belowAvgData.belowC2.length +
    belowAvgData.belowHw.length +
    belowAvgData.belowMt.length +
    divergenceStudents.length;

  const hasAnyScores = stats.avgC1 > 0 || stats.avgC2 > 0 || stats.avgHw > 0 || stats.avgMt > 0;
  const hasMockTest = stats.countMt > 0 || belowAvgData.belowMt.length > 0;

  return (
    <div className="space-y-3">
      {/* Compact single-line header strip (collapsed by default so table sits above the fold) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 select-none">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="flex items-center gap-2 cursor-pointer border-0 bg-transparent p-0 text-left"
        >
          <h3 className="text-xs font-black text-slate-800 tracking-wider uppercase">
            Cảnh Báo Buổi Học
          </h3>
          <span className="text-[11px] font-bold text-slate-500">({attendanceDate})</span>
          {hasAlerts ? (
            <span className="px-2.5 py-0.5 text-xs font-black rounded-full bg-amber-500 text-white shadow-2xs">
              {totalAlerts} Cảnh báo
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
          title={isExpanded ? 'Thu gọn cảnh báo' : 'Mở rộng cảnh báo buổi học'}
        />
      </div>

      {isExpanded && (
        <div className={`grid grid-cols-1 md:grid-cols-2 ${hasMockTest ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-3`}>
          <BelowThresholdCard
            title="Check 1"
            theme="blue"
            threshInput={threshC1Input}
            onThreshChange={handleC1Change}
            students={belowAvgData.belowC1}
            onFilterStudent={onFilterStudent}
          />
          <BelowThresholdCard
            title="Check 2"
            theme="purple"
            threshInput={threshC2Input}
            onThreshChange={handleC2Change}
            students={belowAvgData.belowC2}
            onFilterStudent={onFilterStudent}
          />
          <BelowThresholdCard
            title="BTVN"
            theme="emerald"
            threshInput={threshHwInput}
            onThreshChange={handleHwChange}
            students={belowAvgData.belowHw}
            onFilterStudent={onFilterStudent}
          />
          {hasMockTest && (
            <BelowThresholdCard
              title="Luyện Đề"
              theme="amber"
              threshInput={threshMtInput}
              onThreshChange={handleMtChange}
              students={belowAvgData.belowMt}
              onFilterStudent={onFilterStudent}
            />
          )}
          <DivergenceCard
            threshInput={divInput}
            onThreshChange={handleDivChange}
            students={divergenceStudents}
            onFilterStudent={onFilterStudent}
          />
        </div>
      )}
    </div>
  );
};
