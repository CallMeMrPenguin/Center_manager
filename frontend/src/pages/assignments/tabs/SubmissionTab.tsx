import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { ArrowLeft, Save, KeyRound, RotateCcw } from 'lucide-react';
import { DataTable } from '../../../components/DataTable';
import { Assignment, AssignmentSubmission, AssignmentDailyLog, AssignmentQuizConfig } from '../types';
import { WhitePaperAssignmentViewer } from '../components/WhitePaperAssignmentViewer';
import { format1Dec } from '../../../utils';
import { buildExportFilename } from '../../../utils/excelTheme';

interface SubmissionTabProps {
  assignment: Assignment | null;
  submissions: AssignmentSubmission[];
  loading: boolean;
  onBack: () => void;
  onSaveSubmissions: (updatedSubmissions: AssignmentSubmission[]) => void;
  onEditAnswerKey?: (assignment: Assignment) => void;
}

export const SubmissionTab: React.FC<SubmissionTabProps> = ({
  assignment,
  submissions,
  loading,
  onBack,
  onSaveSubmissions,
  onEditAnswerKey,
}) => {
  const [localList, setLocalList] = useState<AssignmentSubmission[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [reviewingStudent, setReviewingStudent] = useState<AssignmentSubmission | null>(null);

  const quizConfig: AssignmentQuizConfig = useMemo(() => {
    if (!assignment?.quiz_config) return { assignment_type: 'homework_1' };
    try {
      return JSON.parse(assignment.quiz_config);
    } catch {
      return { assignment_type: 'homework_1' };
    }
  }, [assignment?.quiz_config]);

  const isPracticeMode = quizConfig.assignment_type === 'practice';

  useEffect(() => {
    setLocalList(submissions);
    setIsDirty(false);
  }, [submissions]);

  const handleToggleSubmitted = useCallback((studentId: number) => {
    setLocalList((prev) =>
      prev.map((item) => {
        if (item.student_id === studentId) {
          const next = item.submitted === 1 ? 0 : 1;
          return { ...item, submitted: next };
        }
        return item;
      })
    );
    setIsDirty(true);
  }, []);

  const handleScoreChange = useCallback((studentId: number, val: string) => {
    let cleanVal = val.trim().replace(',', '.');
    if (cleanVal.startsWith('0') && !cleanVal.includes('.') && cleanVal.length >= 2 && cleanVal !== '00') {
      cleanVal = `0.${cleanVal.slice(1)}`;
    }
    setLocalList((prev) =>
      prev.map((item) => {
        if (item.student_id === studentId) {
          const num = cleanVal === '' ? null : Math.max(0, Math.min(100, parseFloat(cleanVal) || 0));
          return { ...item, score: num };
        }
        return item;
      })
    );
    setIsDirty(true);
  }, []);

  const handleNotesChange = useCallback((studentId: number, val: string) => {
    setLocalList((prev) =>
      prev.map((item) => {
        if (item.student_id === studentId) {
          return { ...item, notes: val };
        }
        return item;
      })
    );
    setIsDirty(true);
  }, []);

  const handleMarkAll = (submittedVal: number) => {
    setLocalList((prev) =>
      prev.map((item) => ({ ...item, submitted: submittedVal }))
    );
    setIsDirty(true);
  };

  const columns = useMemo<ColumnDef<AssignmentSubmission>[]>(
    () => [
      {
        accessorKey: 'student_name',
        header: 'Học Sinh',
        cell: ({ row }) => (
          <div>
            <span className="font-bold text-slate-900 dark:text-slate-100 block">
              {row.original.student_name}
            </span>
            {row.original.nickname && (
              <span className="text-[10px] text-indigo-500 dark:text-indigo-400 font-semibold block">
                {row.original.nickname}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'grade',
        header: 'Khối Lớp',
        cell: (info) => (
          <span className="text-xs text-slate-700 dark:text-slate-300 font-bold">
            {info.getValue<string>() || '-'}
          </span>
        ),
      },
      {
        accessorKey: 'submitted',
        header: 'Trạng Thái Nộp',
        cell: ({ row }) => {
          const isSub = row.original.submitted === 1;
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleToggleSubmitted(row.original.student_id);
              }}
              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-black transition cursor-pointer ${
                isSub
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30'
              }`}
            >
              <span>{isSub ? 'Đã nộp bài' : 'Chưa nộp'}</span>
            </button>
          );
        },
      },
      {
        accessorKey: 'attempts_count',
        header: 'Số Lần Làm',
        cell: ({ row }) => {
          const count = row.original.attempts_count || (row.original.submitted ? 1 : 0);
          return (
            <div className="flex items-center gap-1.5 font-mono text-xs text-slate-900 dark:text-slate-200 font-bold">
              <RotateCcw size={12} className="text-cyan-700 dark:text-cyan-400" />
              <span>{count} lần</span>
            </div>
          );
        },
      },
      {
        id: 'score_stats',
        header: 'Thấp / Cao / TB',
        enableSorting: false,
        cell: ({ row }) => {
          const min = row.original.min_score;
          const max = row.original.max_score;
          const avg = row.original.avg_score;
          if (min === null && max === null && avg === null) {
            return <span className="text-xs text-slate-500">-</span>;
          }
          return (
            <div className="flex items-center gap-1.5 text-[11px] font-mono font-black flex-wrap">
              <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30" title="Điểm thấp nhất">
                Min: {min !== null && min !== undefined ? format1Dec(min) : '-'}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30" title="Điểm cao nhất">
                Max: {max !== null && max !== undefined ? format1Dec(max) : '-'}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30" title="Điểm trung bình">
                TB: {avg !== null && avg !== undefined ? format1Dec(avg) : '-'}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: 'score',
        header: 'Điểm Lần Cuối',
        cell: ({ row }) => (
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={row.original.score !== null && row.original.score !== undefined ? row.original.score : ''}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => handleScoreChange(row.original.student_id, e.target.value)}
            placeholder="-"
            className="w-20 bg-white dark:bg-[#121626] border border-slate-200 dark:border-[#263152] focus:border-indigo-500 focus:outline-none rounded-lg px-2.5 py-1 text-xs text-slate-900 dark:text-white font-mono font-bold text-center shadow-inner"
          />
        ),
      },
      {
        accessorKey: 'notes',
        header: 'Ghi Chú / Nhận Xét',
        cell: ({ row }) => (
          <input
            type="text"
            value={row.original.notes || ''}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => handleNotesChange(row.original.student_id, e.target.value)}
            placeholder="Nhận xét bài làm..."
            className="w-full max-w-xs bg-white dark:bg-[#121626] border border-slate-200 dark:border-[#263152] focus:border-indigo-500 focus:outline-none rounded-lg px-2.5 py-1 text-xs text-slate-800 dark:text-slate-200 shadow-inner"
          />
        ),
      },
      {
        id: 'actions',
        header: 'Xem Chi Tiết',
        enableSorting: false,
        enableGlobalFilter: false,
        cell: ({ row }) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setReviewingStudent(row.original);
            }}
            className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30 text-xs font-bold transition cursor-pointer"
          >
            Xem Bài Làm
          </button>
        ),
      },
    ],
    [assignment, handleToggleSubmitted, handleScoreChange, handleNotesChange]
  );

  if (!assignment) {
    return (
      <div className="bg-white dark:bg-[#0c0f1e] border border-slate-200 dark:border-[#1e2742] rounded-2xl p-6 text-center space-y-3">
        <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Chưa chọn bài tập nào</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-white text-xs font-bold transition"
        >
          Quay lại danh sách bài tập
        </button>
      </div>
    );
  }

  // Student Review Mode View
  if (reviewingStudent) {
    let parsedAnswers: Record<string, string> = {};
    if (reviewingStudent.answers_json) {
      try {
        parsedAnswers = typeof reviewingStudent.answers_json === 'string'
          ? JSON.parse(reviewingStudent.answers_json)
          : reviewingStudent.answers_json;
      } catch {}
    }

    let parsedDailyLogs: AssignmentDailyLog[] = [];
    if (reviewingStudent.daily_logs) {
      try {
        parsedDailyLogs = typeof reviewingStudent.daily_logs === 'string'
          ? JSON.parse(reviewingStudent.daily_logs)
          : reviewingStudent.daily_logs;
      } catch {}
    }

    return (
      <WhitePaperAssignmentViewer
        assignment={assignment}
        studentName={reviewingStudent.student_name}
        isPreview={true}
        isReviewMode={true}
        initialAnswers={parsedAnswers}
        initialDailyLogs={parsedDailyLogs}
        initialScore={reviewingStudent.score}
        onBack={() => setReviewingStudent(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="bg-white dark:bg-[#0c0f1e] border border-slate-200 dark:border-[#1e2742] rounded-2xl p-4 shadow-sm dark:shadow-lg flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl bg-white hover:bg-slate-50 dark:bg-[#181a20] dark:hover:bg-[#20232b] text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white border-0 shadow-[0_2px_10px_rgba(15,23,42,0.13),0_0_6px_rgba(15,23,42,0.07)] hover:shadow-[0_4px_16px_rgba(15,23,42,0.18),0_0_8px_rgba(15,23,42,0.09)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.55),0_0_6px_rgba(0,0,0,0.35)] transition cursor-pointer"
            title="Quay lại danh sách"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {assignment.title}
              </h3>
              <span className="text-xs px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 font-bold border border-indigo-500/30">
                {assignment.class_name}
              </span>
              {isPracticeMode && (
                <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  Bài Ôn Luyện
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Hạn nộp: <strong className="text-slate-300">{assignment.due_date}</strong> (Điểm tối đa: {assignment.max_score || 10})
            </p>
          </div>
        </div>

        {/* Quick actions */}
        <div className="flex items-center gap-2 flex-wrap">
          {onEditAnswerKey && (
            <button
              type="button"
              onClick={() => onEditAnswerKey(assignment)}
              className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-semibold border border-amber-500/30 transition cursor-pointer"
              title="Chỉnh sửa đáp án & tự động tính lại điểm"
            >
              Sửa đáp án & chấm lại
            </button>
          )}

          <button
            type="button"
            onClick={() => handleMarkAll(1)}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold transition cursor-pointer"
          >
            Tất cả đã nộp
          </button>
          <button
            type="button"
            onClick={() => handleMarkAll(0)}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold transition cursor-pointer"
          >
            Hủy tất cả
          </button>
          <button
            type="button"
            onClick={() => onSaveSubmissions(localList)}
            disabled={!isDirty}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              isDirty
                ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-xs'
                : 'bg-white/5 text-slate-500 cursor-not-allowed'
            }`}
          >
            Lưu thay đổi
          </button>
        </div>
      </div>

      {/* Submissions TanStack DataTable */}
      <DataTable<AssignmentSubmission>
        data={localList}
        columns={columns}
        loading={loading}
        pageSize={20}
        onRowClick={(row) => setReviewingStudent(row)}
        exportFilename={buildExportFilename(`Nộp Bài - ${assignment.title}`, assignment.class_name)}
        searchPlaceholder="Tìm theo tên học sinh..."
      />
    </div>
  );
};
