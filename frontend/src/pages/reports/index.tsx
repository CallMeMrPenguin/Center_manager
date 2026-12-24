import React, { useState, useRef, useMemo, useEffect } from 'react';
import { OverviewTab } from './tabs/OverviewTab';
import { DeepAnalysisTab } from './tabs/DeepAnalysisTab';
import { SkillBreakdownTab } from './tabs/SkillBreakdownTab';
import { BenchmarkTab } from './tabs/BenchmarkTab';
import { ReportsHeader } from './components/ReportsHeader';
import { EditGradeModal } from './components/EditGradeModal';
import { ResetGradesModal } from './components/ResetGradesModal';
import { TimePhaseModal } from './components/TimePhaseModal';
import { SegmentedControl } from '../../components/SegmentedControl';
import { VercelTabs } from '../../components/VercelTabs';
import { useReportsData } from './hooks/useReportsData';
import { getStudentTier } from './types';
import { generateAcademicYears, getCurrentAcademicYear, computeStudentOverallScore } from './utils';
import { exportOverviewWorkbook } from './utils/exportOverviewWorkbook';

import { getUrlParam, setUrlParams, useUrlSync } from '../../utils/navigation';

export const ReportsPage: React.FC = () => {
  const topRef = useRef<HTMLDivElement>(null);
  const [activeReportTab, setActiveReportTab] = useState<'overview' | 'deep' | 'skills' | 'benchmark'>(() => {
    const tab = getUrlParam('tab') || getUrlParam('subtab');
    if (tab === 'deep' || tab === 'skills' || tab === 'benchmark' || tab === 'overview') return tab;
    return 'overview';
  });
  const [selectedAcademicYear, setSelectedAcademicYear] = useState<string>(getCurrentAcademicYear());

  const [selectedDistFilter, setSelectedDistFilter] = useState<'all' | number>('all');
  const [customRange, setCustomRange] = useState<{ startStr: string; endStr: string } | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<any>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [phaseModalOpen, setPhaseModalOpen] = useState(false);
  const [exportingOverview, setExportingOverview] = useState(false);

  // Data fetching hook
  const {
    loading,
    classes,
    selectedClassId,
    setSelectedClassId,
    selectedStudentId,
    setSelectedStudentId,
    sessionRecords,
    allSessionRecords,
    studentRankings,
    allStudentRankings,
    gradeTypesList,
    analyticsSummary,
    classAnalyticsMap,
    timePhases,
    selectedPhaseId,
    setSelectedPhaseId,
    compareClassAId,
    setCompareClassAId,
    compareClassBId,
    setCompareClassBId,
    warningAbsentPct,
    warningConsecutiveAbsent,
    warningTrendThreshold,
    showWarningSettings,
    setShowWarningSettings,
    handleUpdateWarningSettings,
    selectedStudentObj,
    engine,
    studentSessionsMap,
    loadAnalyticsData,
    loadTimePhases,
  } = useReportsData();

  const handleTabChange = (tab: 'overview' | 'deep' | 'skills' | 'benchmark') => {
    setActiveReportTab(tab);
    setUrlParams({ tab }, { expectedTab: 'reports' });
  };

  useUrlSync(() => {
    const tab = getUrlParam('tab') || getUrlParam('subtab');
    if (tab === 'deep' || tab === 'skills' || tab === 'benchmark' || tab === 'overview') {
      setActiveReportTab(tab);
    }
  }, 'reports');

  const academicYears = useMemo(() => generateAcademicYears(sessionRecords), [sessionRecords]);

  const filteredRankings = useMemo(() => {
    let list = studentRankings || [];
    if (selectedClassId) {
      list = list.filter(r => String(r.class_id) === selectedClassId);
    }
    if (selectedDistFilter && selectedDistFilter !== 'all') {
      const targetTier = Number(selectedDistFilter);
      list = list.filter(s => {
        const score = computeStudentOverallScore(s);
        const tierObj = getStudentTier(score);
        return tierObj.tier === targetTier;
      });
    }
    return [...list].sort((a, b) => {
      const scA = computeStudentOverallScore(a);
      const scB = computeStudentOverallScore(b);
      if (scB !== scA) return scB - scA;
      return (b.present_count || 0) - (a.present_count || 0);
    });
  }, [studentRankings, selectedClassId, selectedDistFilter]);

  const handleSelectRankingStudent = (studentId: number) => {
    if (!studentId || studentId === 0) {
      setSelectedStudentId('');
      return;
    }
    const sidStr = String(studentId);
    if (selectedStudentId === sidStr && activeReportTab === 'overview') {
      setSelectedStudentId('');
    } else {
      setSelectedStudentId(sidStr);
      setActiveReportTab('overview');
      requestAnimationFrame(() => {
        topRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
  };

  useEffect(() => {
    if (selectedStudentId && activeReportTab === 'overview') {
      requestAnimationFrame(() => {
        topRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
  }, [selectedStudentId, activeReportTab]);

  const handleExportOverviewExcel = async () => {
    if (exportingOverview) return;
    setExportingOverview(true);
    try {
      await exportOverviewWorkbook({
        classes,
        selectedClassId,
        studentRankings: selectedClassId ? studentRankings : allStudentRankings,
        sessionRecords: selectedClassId ? sessionRecords : allSessionRecords,
      });
    } finally {
      setExportingOverview(false);
    }
  };

  return (
    <div ref={topRef} className="h-full w-full overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#f1f5f9] text-slate-900 select-none font-sans scrollbar-thin">
      {/* 1. TOP BREADCRUMB & CONTROLS */}
      <ReportsHeader
        activeReportTab={activeReportTab}
        selectedAcademicYear={selectedAcademicYear}
        setSelectedAcademicYear={setSelectedAcademicYear}
        academicYears={academicYears}
        timePhases={timePhases}
        selectedPhaseId={selectedPhaseId}
        setSelectedPhaseId={setSelectedPhaseId}
        customRange={customRange}
        setCustomRange={setCustomRange}
        onOpenPhaseModal={() => setPhaseModalOpen(true)}
        selectedClassId={selectedClassId}
        setSelectedClassId={setSelectedClassId}
        setSelectedStudentId={setSelectedStudentId}
        classes={classes}
        loading={loading}
        loadAnalyticsData={loadAnalyticsData}
        onOpenResetModal={() => setResetModalOpen(true)}
        onExportOverviewExcel={handleExportOverviewExcel}
        exportingOverview={exportingOverview}
      />

      {/* 2. REPORT MODE TAB SWITCHER (4 TABS WITH VERCEL TABS EFFECT) */}
      <VercelTabs<'overview' | 'deep' | 'skills' | 'benchmark'>
        value={activeReportTab}
        onChange={(tabId) => handleTabChange(tabId)}
        tabs={[
          { value: 'overview', label: 'Tổng Quan' },
          { value: 'deep', label: 'Phân Nhóm' },
          { value: 'skills', label: 'Kỹ Năng & Unit' },
          { value: 'benchmark', label: 'So Sánh Lớp' },
        ]}
        size="md"
        className="w-full mb-2"
      />

      {/* 3. ACTIVE SUB-TAB CONTAINER */}
      <div key={activeReportTab} className="space-y-6">
        {activeReportTab === 'benchmark' ? (
          <BenchmarkTab
            loading={loading}
            classes={classes}
            studentRankings={allStudentRankings}
            sessionRecords={allSessionRecords}
            compareClassAId={compareClassAId}
            setCompareClassAId={setCompareClassAId}
            compareClassBId={compareClassBId}
            setCompareClassBId={setCompareClassBId}
            selectedClassId={selectedClassId}
            analyticsSummary={analyticsSummary}
            classAnalyticsMap={classAnalyticsMap}
          />
        ) : activeReportTab === 'skills' ? (
          <SkillBreakdownTab
            selectedClassId={selectedClassId}
            selectedStudentId={selectedStudentId}
            onSelectRankingStudent={(id) => setSelectedStudentId(prev => (!id || id === 0 || String(prev) === String(id)) ? '' : String(id))}
            sessionRecords={sessionRecords}
            studentRankings={studentRankings}
            classes={classes}
            onSelectClass={setSelectedClassId}
          />
        ) : activeReportTab === 'deep' ? (
          <DeepAnalysisTab
            loading={loading}
            classes={classes}
            selectedClassId={selectedClassId}
            selectedStudentId={selectedStudentId}
            studentRankings={studentRankings}
            sessionRecords={sessionRecords}
            filteredRankings={filteredRankings}
            onSelectRankingStudent={handleSelectRankingStudent}
            onSelectClass={setSelectedClassId}
          />
        ) : (
          <OverviewTab
            loading={loading}
            classes={classes}
            selectedClassId={selectedClassId}
            setSelectedClassId={setSelectedClassId}
            selectedStudentId={selectedStudentId}
            setSelectedStudentId={setSelectedStudentId}
            selectedStudentObj={selectedStudentObj}
            selectedAcademicYear={selectedAcademicYear}
            sessionRecords={sessionRecords}
            studentRankings={studentRankings}
            filteredRankings={filteredRankings}
            engine={engine}
            gradeTypesList={gradeTypesList}
            studentSessionsMap={studentSessionsMap}
            timePhases={timePhases}
            selectedPhaseId={selectedPhaseId}
            setSelectedPhaseId={setSelectedPhaseId}
            customRange={customRange}
            setCustomRange={setCustomRange}
            onOpenPhaseModal={() => setPhaseModalOpen(true)}
            onOpenEditModal={(rec) => { setEditingRecord(rec); setEditModalOpen(true); }}
            onSelectRankingStudent={handleSelectRankingStudent}
          />
        )}
      </div>

      {/* 4. MODALS */}
      <EditGradeModal
        record={editingRecord}
        onClose={() => { setEditingRecord(null); setEditModalOpen(false); }}
        onSuccess={() => loadAnalyticsData(true)}
      />

      <ResetGradesModal
        isOpen={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        selectedClassId={selectedClassId}
        selectedStudentId={selectedStudentId}
        classes={classes}
        onSuccess={() => loadAnalyticsData(true)}
      />

      <TimePhaseModal
        isOpen={phaseModalOpen}
        onClose={() => setPhaseModalOpen(false)}
        classes={classes}
        selectedClassId={selectedClassId}
        selectedAcademicYear={selectedAcademicYear}
        timePhases={timePhases}
        onPhasesUpdated={loadTimePhases}
        selectedPhaseId={selectedPhaseId}
        setSelectedPhaseId={setSelectedPhaseId}
      />
    </div>
  );
};

export default ReportsPage;
