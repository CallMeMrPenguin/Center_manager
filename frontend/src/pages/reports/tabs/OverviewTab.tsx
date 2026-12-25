import React, { useState, useEffect, useCallback } from 'react';
import { ChevronDown } from 'lucide-react';
import { StudentProfileHeader } from '../components/StudentProfileHeader';
import { KPICards } from '../components/KPICards';
import { InteractiveChart } from '../components/InteractiveChart';
import { SummaryStrip } from '../components/SummaryStrip';
import { StudentRankingsTable } from '../components/StudentRankingsTable';
import { StudentGradeHistoryTable } from '../components/StudentGradeHistoryTable';
import { InsightCommentary } from '../components/InsightCommentary';
import { GradeTypeFilterKey, DistributionScoreBin } from '../utils/distributionAnalytics';
import { ChartSeriesKey } from '../utils/chartDataUtils';
import { useOverviewStats } from '../hooks/useOverviewStats';
import { format1Dec } from '../../../utils';

interface OverviewTabProps {
  loading: boolean;
  classes: any[];
  selectedClassId: string;
  setSelectedClassId: (id: string) => void;
  selectedStudentId: string;
  setSelectedStudentId: (id: string) => void;
  selectedStudentObj: any;
  selectedAcademicYear: string;
  sessionRecords: any[];
  studentRankings: any[];
  filteredRankings: any[];
  engine: any;
  gradeTypesList: any[];
  studentSessionsMap: Record<string, any[]>;
  timePhases: any[];
  selectedPhaseId: string;
  setSelectedPhaseId: (id: string) => void;
  customRange?: { startStr: string; endStr: string } | null;
  setCustomRange?: (r: { startStr: string; endStr: string } | null) => void;
  onOpenPhaseModal: () => void;
  onOpenEditModal: (rec: any) => void;
  onSelectRankingStudent: (studentId: number) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  loading,
  classes,
  selectedClassId,
  setSelectedClassId,
  selectedStudentId,
  setSelectedStudentId,
  selectedStudentObj,
  selectedAcademicYear,
  sessionRecords,
  studentRankings,
  filteredRankings,
  engine,
  gradeTypesList,
  studentSessionsMap,
  timePhases,
  selectedPhaseId,
  setSelectedPhaseId,
  customRange: customRangeProp,
  setCustomRange: setCustomRangeProp,
  onOpenPhaseModal,
  onOpenEditModal,
  onSelectRankingStudent,
}) => {
  const [timeView, setTimeView] = useState<'1m' | '2m' | '3m' | 'all'>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return '1m';
    }
    return 'all';
  });
  const [internalCustomRange, setInternalCustomRange] = useState<{ startStr: string; endStr: string } | null>(null);
  const customRange = customRangeProp !== undefined ? customRangeProp : internalCustomRange;
  const setCustomRange = setCustomRangeProp || setInternalCustomRange;
  const [chartViewMode, setChartViewMode] = useState<'timeline' | 'distribution'>('timeline');
  const [selectedGradeTypeFilter, setSelectedGradeTypeFilter] = useState<GradeTypeFilterKey>('overall');
  const [selectedScoreBin, setSelectedScoreBin] = useState<DistributionScoreBin | null>(null);
  const [showDeepAnalysis, setShowDeepAnalysis] = useState(false);
  const [visibleSeries, setVisibleSeries] = useState<Record<ChartSeriesKey, boolean>>({
    check1: true,
    check2: true,
    mockTest: true,
    homework: true,
  });

  const handleToggleSeries = useCallback((key: ChartSeriesKey) => {
    setVisibleSeries((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!Object.values(next).some(Boolean)) return prev;
      return next;
    });
  }, []);

  useEffect(() => {
    setSelectedScoreBin(null);
  }, [selectedClassId, selectedGradeTypeFilter, selectedPhaseId, customRange]);

  const handleSelectScoreBin = (bin: DistributionScoreBin) => {
    if (selectedScoreBin && selectedScoreBin.minScore === bin.minScore && selectedScoreBin.maxScore === bin.maxScore) {
      setSelectedScoreBin(null);
    } else {
      setSelectedScoreBin(bin);
    }
  };

  const {
    combinedTimePhases,
    activeSessionRecords,
    stats,
    sessionChartData,
    fittedLookup,
    distributionStats,
    displayedRankings,
  } = useOverviewStats({
    classes,
    selectedClassId,
    selectedStudentId,
    selectedAcademicYear,
    sessionRecords,
    studentRankings,
    filteredRankings,
    gradeTypesList,
    timePhases,
    selectedPhaseId,
    timeView,
    customRange,
    selectedGradeTypeFilter,
    selectedScoreBin,
  });

  return (
    <div className="space-y-5">
      {/* 1. Compact Individual Student Header (when drilled into 1 student) */}
      {selectedStudentObj && (
        <StudentProfileHeader
          student={selectedStudentObj}
          stats={stats}
          onClearStudent={() => setSelectedStudentId('')}
        />
      )}

      {/* 2. Primary KPI Cards (responsive to chart line/filter toggles, evenly spaced) */}
      <KPICards
        stats={stats}
        engine={engine}
        hasSelectedStudent={!!selectedStudentObj}
        visibleSeries={visibleSeries}
        chartViewMode={chartViewMode}
        selectedGradeTypeFilter={selectedGradeTypeFilter}
      />

      {/* 3. Progress Chart (directly visible without scrolling past walls of prose) */}
      <InteractiveChart
        sessionChartData={sessionChartData}
        engine={engine}
        fittedLookup={fittedLookup}
        selectedStudentId={selectedStudentId}
        selectedClassId={selectedClassId}
        timeView={timeView}
        setTimeView={setTimeView}
        customRange={customRange}
        setCustomRange={setCustomRange}
        timePhases={combinedTimePhases}
        selectedPhaseId={selectedPhaseId}
        setSelectedPhaseId={setSelectedPhaseId}
        onOpenPhaseModal={onOpenPhaseModal}
        chartViewMode={chartViewMode}
        setChartViewMode={setChartViewMode}
        distributionStats={distributionStats}
        selectedGradeTypeFilter={selectedGradeTypeFilter}
        setSelectedGradeTypeFilter={setSelectedGradeTypeFilter}
        selectedScoreBin={selectedScoreBin}
        onSelectScoreBin={handleSelectScoreBin}
        gradeTypesList={gradeTypesList}
        visibleSeries={visibleSeries}
        onToggleSeries={handleToggleSeries}
      />

      {/* 4. Collapsible Deep Statistics & Pedagogical Commentary (closed by default) */}
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setShowDeepAnalysis((v) => !v)}
          className="w-full bg-white hover:bg-slate-50 border-0 rounded-2xl px-5 py-3.5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-wrap items-center justify-between gap-3 cursor-pointer transition text-left"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-black uppercase tracking-wider text-slate-900">
              Chi tiết & Dự báo
            </span>
            {engine?.predicted_next != null && (
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-mono">
                Dự đoán buổi tới: {engine.predicted_next}
              </span>
            )}
            {engine?.ema_level != null && (
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-mono">
                EMA {format1Dec(Number(engine.ema_level))}
              </span>
            )}
            {engine?.rating_label && (
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                {engine.rating_label}
              </span>
            )}
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500">
            <span>{showDeepAnalysis ? 'Thu gọn' : 'Xem chi tiết'}</span>
            <ChevronDown
              size={14}
              className={`transition-transform duration-200 ${showDeepAnalysis ? 'rotate-180' : ''}`}
            />
          </span>
        </button>

        {showDeepAnalysis && (
          <div className="space-y-4">
            <SummaryStrip
              engine={engine}
              gradeTypesList={gradeTypesList}
              hasSelectedStudent={!!selectedStudentObj}
              chartViewMode={chartViewMode}
              distributionStats={distributionStats}
            />
            <InsightCommentary
              stats={stats}
              engine={engine}
              hasSelectedStudent={!!selectedStudentObj}
              selectedStudentObj={selectedStudentObj}
              selectedClassId={selectedClassId}
              classes={classes}
              filteredRankings={displayedRankings}
              distributionStats={distributionStats}
              gradeTypesList={gradeTypesList}
            />
          </div>
        )}
      </div>

      {/* 5. Rankings Table (hidden when drilling into 1 student to eliminate vertical bloat) */}
      {!selectedStudentObj && (
        <StudentRankingsTable
          loading={loading}
          classes={classes}
          selectedClassId={selectedClassId}
          setSelectedClassId={setSelectedClassId}
          selectedStudentId={selectedStudentId}
          setSelectedStudentId={setSelectedStudentId}
          studentRankings={studentRankings}
          filteredRankings={displayedRankings}
          studentSessionsMap={studentSessionsMap}
          onSelectRankingStudent={onSelectRankingStudent}
          hasSelectedStudent={false}
          selectedScoreBin={selectedScoreBin}
          onClearScoreBin={() => setSelectedScoreBin(null)}
        />
      )}

      {/* 6. Grade History Table */}
      <StudentGradeHistoryTable
        loading={loading}
        sessionRecords={activeSessionRecords.length > 0 ? activeSessionRecords : sessionRecords}
        selectedStudentObj={selectedStudentObj}
        selectedClassName={classes.find((c) => String(c.id) === selectedClassId)?.class_name}
        stats={stats}
        onOpenEditModal={onOpenEditModal}
        hasSelectedStudent={!!selectedStudentObj}
      />
    </div>
  );
};
