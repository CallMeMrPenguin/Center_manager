import React from 'react';
import { useStudentResults } from './hooks/useStudentResults';
import { StudentProfileHeader } from './components/StudentProfileHeader';
import { KPICards } from '../reports/components/KPICards';
import { InsightCommentary } from '../reports/components/InsightCommentary';
import { InteractiveChart } from '../reports/components/InteractiveChart';
import { SummaryStrip } from '../reports/components/SummaryStrip';
import { ResultHistoryTable } from './components/ResultHistoryTable';
import { isStudentUser } from '../../utils/authUtils';
import { PageHeader } from '../../components/layout';

export const ResultsPage: React.FC = () => {
  const isStudent = isStudentUser();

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
    // Reports Engine & Analytics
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

      {/* 1. Header Filter Bar & Student ID Card (Identical to Reports standard) */}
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

      {/* 2. Key Performance Indicators (KPICards from Reports) */}
      <div className="animate-cascade-1">
        <KPICards
          stats={stats}
          engine={engine}
          hasSelectedStudent={!!currentStudent}
        />
      </div>

      {/* 3. Academic Insight Commentary (Phần Nhận Xét Học Lực from Reports) */}
      <div className="animate-cascade-2">
        <InsightCommentary
          stats={stats}
          engine={engine}
          hasSelectedStudent={!!currentStudent}
          selectedStudentObj={currentStudent}
          selectedClassId={selectedClassId === 'all' ? '' : selectedClassId}
          classes={classes}
          filteredRankings={displayedRankings}
          distributionStats={distributionStats}
        />
      </div>

      {/* 4. Interactive Score Chart (Personal Progress timeline only for students) */}
      <div className="animate-cascade-3">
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
      </div>

      {/* 5. Summary Strip (Metrics Bar directly under Graph) */}
      <div className="animate-cascade-4">
        <SummaryStrip
          engine={engine}
          gradeTypesList={gradeTypesList}
          hasSelectedStudent={!!currentStudent}
          chartViewMode={isStudent ? 'timeline' : chartViewMode}
          distributionStats={distributionStats}
        />
      </div>

      {/* 6. Complete Session History TanStack DataTable */}
      <div className="animate-cascade-5">
        <ResultHistoryTable records={records} loading={loading} />
      </div>
    </div>
  );
};

export default ResultsPage;
