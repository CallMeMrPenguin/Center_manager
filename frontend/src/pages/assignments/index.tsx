import React, { useMemo, useState } from 'react';
import { CustomSelect, SelectOption } from '../../components/CustomSelect';
import { useAssignmentsData } from './hooks/useAssignmentsData';
import { AssignmentsKpiCards } from './components/AssignmentsKpiCards';
import { AssignmentModal } from './components/AssignmentModal';
import { AnswerKeyModal } from './components/AnswerKeyModal';
import { AssignmentListTab } from './tabs/AssignmentListTab';
import { SubmissionTab } from './tabs/SubmissionTab';
import { OnlineAssignmentRunner } from './components/OnlineAssignmentRunner';
import { Assignment } from './types';
import { isStudentUser } from '../../utils/authUtils';
import { Button } from '../../components/button';
import { PageHeader } from '../../components/layout';

export const AssignmentsPage: React.FC = () => {
  const isStudent = isStudentUser();
  const [answerKeyAssignment, setAnswerKeyAssignment] = useState<Assignment | null>(null);
  const [isAnswerKeyModalOpen, setIsAnswerKeyModalOpen] = useState(false);

  const {
    classes,
    selectedClassId,
    setSelectedClassId,
    selectedMonth,
    setSelectedMonth,
    assignments,
    loading,
    activeView,
    setActiveView,
    currentAssignment,
    submissions,
    submissionsLoading,
    isModalOpen,
    setIsModalOpen,
    editingAssignment,
    setEditingAssignment,
    kpis,
    loadAssignments,
    handleViewSubmissions,
    handlePlayPreview,
    handleSaveSubmissions,
  } = useAssignmentsData();

  const classOptions: SelectOption[] = useMemo(() => {
    const opts: SelectOption[] = [{ value: 'all', label: 'Tất cả lớp học' }];
    classes.forEach((c) => {
      opts.push({ value: String(c.id), label: c.class_name });
    });
    return opts;
  }, [classes]);

  const monthOptions: SelectOption[] = useMemo(() => {
    const opts: SelectOption[] = [{ value: '', label: 'Tất cả thời gian' }];
    const now = new Date();
    for (let i = 0; i < 6; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = `Tháng ${d.getMonth() + 1}/${d.getFullYear()}`;
      opts.push({ value: val, label });
    }
    return opts;
  }, []);

  const handleOpenCreateModal = () => {
    setEditingAssignment(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (assign: Assignment) => {
    setEditingAssignment(assign);
    setIsModalOpen(true);
  };

  const handleOpenAnswerKeyModal = (assign: Assignment) => {
    setAnswerKeyAssignment(assign);
    setIsAnswerKeyModalOpen(true);
  };

  if (activeView === 'runner') {
    return (
      <div className="h-full w-full overflow-y-auto p-6 bg-[#f1f5f9] dark:bg-[#09090b] text-slate-900 dark:text-slate-100 font-sans scrollbar-thin">
        <OnlineAssignmentRunner
          assignment={
            currentAssignment || {
              id: 0,
              class_id: 0,
              title: 'Bài Tập Về Nhà Mẫu',
              due_date: new Date().toISOString().slice(0, 10),
              assigned_date: new Date().toISOString().slice(0, 10),
              max_score: 10,
            }
          }
          isPreview={!isStudent}
          studentName={isStudent ? 'Học Sinh' : 'Học Sinh Xem Trước'}
          onBack={() => setActiveView('list')}
          onEditAnswerKey={!isStudent ? handleOpenAnswerKeyModal : undefined}
          onSubmitSuccess={() => {
            loadAssignments();
          }}
        />
        {!isStudent && (
          <AnswerKeyModal
            isOpen={isAnswerKeyModalOpen}
            onClose={() => setIsAnswerKeyModalOpen(false)}
            assignment={answerKeyAssignment}
            onSuccess={loadAssignments}
          />
        )}
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#f1f5f9] text-slate-900 select-none font-sans scrollbar-thin">
      <PageHeader
        title="Bài Tập Về Nhà"
        actions={
          !isStudent ? (
            <>
              <div className="w-48 max-w-full">
                <CustomSelect
                  value={selectedClassId}
                  onChange={(val) => setSelectedClassId(String(val))}
                  options={classOptions}
                  placeholder="Chọn lớp học..."
                />
              </div>

              <div className="w-44 max-w-full">
                <CustomSelect
                  value={selectedMonth}
                  onChange={(val) => setSelectedMonth(String(val))}
                  options={monthOptions}
                  placeholder="Chọn tháng..."
                />
              </div>

              <Button
                variant="primary"
                size="md"
                type="button"
                onClick={handleOpenCreateModal}
              >
                Giao BTVN Mới
              </Button>
            </>
          ) : undefined
        }
      />

      {/* 2. KPI Summary Cards (Admin list view only) */}
      {!isStudent && activeView === 'list' && <AssignmentsKpiCards kpis={kpis} />}

      {/* 3. Active View Content */}
      <div className="space-y-4">
        {activeView === 'list' ? (
          <AssignmentListTab
            assignments={assignments}
            loading={loading}
            isStudent={isStudent}
            selectedClassName={
              selectedClassId && selectedClassId !== 'all'
                ? classes.find((c) => String(c.id) === String(selectedClassId))?.class_name
                : undefined
            }
            onEditAssignment={handleOpenEditModal}
            onViewSubmissions={handleViewSubmissions}
            onPlayPreview={handlePlayPreview}
            onOpenCreateModal={handleOpenCreateModal}
          />
        ) : (
          <SubmissionTab
            assignment={currentAssignment}
            submissions={submissions}
            loading={submissionsLoading}
            onBack={() => setActiveView('list')}
            onSaveSubmissions={handleSaveSubmissions}
            onEditAnswerKey={handleOpenAnswerKeyModal}
          />
        )}
      </div>

      {/* 4. Create / Edit Assignment Modal */}
      {!isStudent && (
        <AssignmentModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          assignment={editingAssignment}
          classes={classes}
          defaultClassId={selectedClassId}
          onSuccess={loadAssignments}
          onPreview={handlePlayPreview}
        />
      )}

      {/* 5. Answer Key Modal & Auto Re-Grader */}
      {!isStudent && (
        <AnswerKeyModal
          isOpen={isAnswerKeyModalOpen}
          onClose={() => setIsAnswerKeyModalOpen(false)}
          assignment={answerKeyAssignment}
          onSuccess={loadAssignments}
        />
      )}
    </div>
  );
};

export default AssignmentsPage;
