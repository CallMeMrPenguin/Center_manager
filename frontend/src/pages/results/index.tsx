import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useStudentResults } from './hooks/useStudentResults';
import { StudentProfileHeader } from './components/StudentProfileHeader';
import { KPICards } from '../reports/components/KPICards';
import { InsightCommentary } from '../reports/components/InsightCommentary';
import { InteractiveChart } from '../reports/components/InteractiveChart';
import { SummaryStrip } from '../reports/components/SummaryStrip';
import { ResultHistoryTable } from './components/ResultHistoryTable';
import { isStudentUser } from '../../utils/authUtils';
import { PageHeader } from '../../components/layout';
import { format1Dec } from '../../utils';

export const ResultsPage: React.FC = () => {
  const isStudent = isStudentUser();
  const [showDeepAnalysis, setShowDeepAnalysis] = useState(false);

  const {
    students,
    selectedStudentId,
    setSelectedStudentId,
    currentStudent,
    classes,
    selectedClassId,
    setSelectedClassId,
    loading,
    records,
    summary,
    refresh,
    stats,
    engine,
    sessionChartData,
    fittedLookup,
    distributionStats,
    displayedRankings,
    gradeTypesList,
    timeView,
    setTimeView,
    chartViewMode,
    setChartViewMode,
    selectedGradeTypeFilter,
    setSelectedGradeTypeFilter,
    selectedScoreBin,
    setSelectedScoreBin,
    combinedTimePhases,
    selectedPhaseId,
    setSelectedPhaseId,
  } = useStudentResults();

  const handleSelectScoreBin = (bin: any) => {
    if (selectedScoreBin && selectedScoreBin.minScore === bin.minScore && selectedScoreBin.maxScore === bin.maxScore) {
      setSelectedScoreBin(null);
    } else {
      setSelectedScoreBin(bin);
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#f1f5f9] text-slate-900 select-none font-sans scrollbar-thin">
      <PageHeader title="Kết Quả Học Tập" />

      <StudentProfileHeader
        students={students}
        selectedStudentId={selectedStudentId}
        onSelectStudent={setSelectedStudentId}
        classes={classes}
        selectedClassId={selectedClassId}
        onSelectClass={setSelectedClassId}
        summary={summary}
        stats={stats}
        loading={loading}
        onRefresh={refresh}
        isStudent={isStudent}
      />

      <KPICards
        stats={stats}
        engine={engine}
        hasSelectedStudent={!!currentStudent}
      />

      <InteractiveChart
        sessionChartData={sessionChartData}
        engine={engine}
        fittedLookup={fittedLookup}
        selectedStudentId={selectedStudentId ? String(selectedStudentId) : ''}
        selectedClassId={selectedClassId === 'all' ? '' : selectedClassId}
        timeView={timeView}
        setTimeView={setTimeView}
        timePhases={combinedTimePhases}
        selectedPhaseId={selectedPhaseId}
        setSelectedPhaseId={setSelectedPhaseId}
        onOpenPhaseModal={() => {}}
        chartViewMode={isStudent ? 'timeline' : chartViewMode}
        setChartViewMode={setChartViewMode}
        distributionStats={distributionStats}
        selectedGradeTypeFilter={selectedGradeTypeFilter}
        setSelectedGradeTypeFilter={setSelectedGradeTypeFilter}
        selectedScoreBin={selectedScoreBin}
        onSelectScoreBin={handleSelectScoreBin}
        hideDistributionToggle={isStudent}
        gradeTypesList={gradeTypesList}
      />

      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setShowDeepAnalysis((v) => !v)}
          className="w-full bg-white hover:bg-slate-50 border-0 rounded-2xl px-5 py-3.5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-wrap items-center justify-between gap-3 cursor-pointer transition text-left"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-black uppercase tracking-wider text-slate-900">
              Nhận Xét & Dự Đoán Học Lực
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
              hasSelectedStudent={!!currentStudent}
              chartViewMode={isStudent ? 'timeline' : chartViewMode}
              distributionStats={distributionStats}
            />
            <InsightCommentary
              stats={stats}
              engine={engine}
              hasSelectedStudent={!!currentStudent}
              selectedStudentObj={currentStudent}
              selectedClassId={selectedClassId === 'all' ? '' : selectedClassId}
              classes={classes}
              filteredRankings={displayedRankings}
              distributionStats={distributionStats}
              gradeTypesList={gradeTypesList}
            />
          </div>
        )}
      </div>

      <ResultHistoryTable
        records={records}
        loading={loading}
        studentName={currentStudent?.full_name}
        selectedClassName={
          selectedClassId && selectedClassId !== 'all'
            ? classes.find((c) => String(c.id) === String(selectedClassId))?.class_name
            : undefined
        }
      />
    </div>
  );
};

export default ResultsPage;
