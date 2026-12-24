import React, { useMemo } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { History } from 'lucide-react';
import { DataTable } from '../../../components/DataTable';
import { SinglePenButton } from '../../../components/button';
import { formatFullDate } from '../utils';
import { format1Dec } from '../../../utils';
import { appendClassToFilename } from '../../../utils/excelTheme';
import { exportGradeHistoryExcel } from '../utils/exportReportSections';

interface StudentGradeHistoryTableProps {
  loading: boolean;
  sessionRecords: any[];
  selectedStudentObj: any;
  selectedClassName?: string;
  stats: any;
  onOpenEditModal: (rec: any) => void;
  hasSelectedStudent: boolean;
}

const getSkillStyle = (skillKey?: string) => {
  const norm = (skillKey || '').toLowerCase().trim();
  if (norm === 'grammar' || norm === 'ngữ pháp') {
    return {
      scoreColor: 'text-purple-700 dark:text-purple-400 font-black',
      topicColor: 'text-purple-700 dark:text-purple-300 font-semibold',
      badgeClass: 'bg-purple-500/15 text-purple-800 dark:text-purple-300 border-purple-500/30 font-bold',
      label: 'Ngữ Pháp',
    };
  }
  if (norm === 'mixed' || norm === 'tổng hợp') {
    return {
      scoreColor: 'text-amber-700 dark:text-amber-400 font-black',
      topicColor: 'text-amber-700 dark:text-amber-300 font-semibold',
      badgeClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30 font-bold',
      label: 'Tổng Hợp',
    };
  }
  if (norm === 'mock_test' || norm === 'luyện đề') {
    return {
      scoreColor: 'text-rose-700 dark:text-rose-400 font-black',
      topicColor: 'text-rose-700 dark:text-rose-300 font-semibold',
      badgeClass: 'bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/30 font-bold',
      label: 'Luyện Đề',
    };
  }
  // Default to vocab (Từ vựng) - Blue
  return {
    scoreColor: 'text-blue-700 dark:text-blue-400 font-black',
    topicColor: 'text-blue-700 dark:text-blue-300 font-semibold',
    badgeClass: 'bg-blue-500/15 text-blue-800 dark:text-blue-300 border-blue-500/30 font-bold',
    label: 'Từ Vựng',
  };
};

export const StudentGradeHistoryTable: React.FC<StudentGradeHistoryTableProps> = ({
  loading,
  sessionRecords,
  selectedStudentObj,
  selectedClassName,
  stats,
  onOpenEditModal,
  hasSelectedStudent,
}) => {
  const historyColumns = useMemo<ColumnDef<any>[]>(() => [
    {
      id: 'stt',
      header: () => <div className="text-center w-full">STT</div>,
      meta: { headerText: 'STT', exportValue: (_: any, idx: number) => idx + 1 },
      cell: ({ row }) => <div className="text-center font-extrabold text-slate-700 dark:text-slate-300">{row.index + 1}</div>,
      enableSorting: false,
      enableGlobalFilter: false,
    },
    {
      accessorKey: 'date',
      header: 'Thời Gian',
      meta: { headerText: 'Thời Gian', exportValue: (r: any) => formatFullDate(r.date) },
      cell: (info) => (
        <span className="font-mono text-base font-bold text-indigo-600 dark:text-indigo-300">
          {formatFullDate(info.getValue<string>())}
        </span>
      ),
    },
    {
      id: 'student_name',
      accessorFn: (r: any) => r.student_name || r.full_name || 'Học sinh',
      header: 'Học Sinh',
      meta: {
        headerText: 'Học Sinh',
        exportValue: (r: any) => `${r.student_name || r.full_name || 'Học sinh'}${r.nickname ? ` (${r.nickname})` : ''}`,
      },
      cell: ({ row }) => {
        const r = row.original;
        const name = r.student_name || r.full_name || 'Học sinh';
        const nick = r.nickname;
        return (
          <div className="flex flex-col py-0.5">
            <span className="font-extrabold text-slate-900 dark:text-white text-sm">{name}</span>
            {nick && (
              <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">{nick}</span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: 'class_name',
      header: 'Lớp Học',
      meta: { headerText: 'Lớp Học', exportValue: (r: any) => r.class_name || 'Lớp học' },
      cell: (info) => (
        <span className="font-bold text-slate-700 dark:text-slate-300">
          {info.getValue<string>() || 'Lớp học'}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: () => <div className="text-center w-full">Điểm Danh</div>,
      meta: { headerText: 'Điểm Danh', exportValue: (r: any) => r.status || 'Có mặt' },
      cell: ({ getValue }) => {
        const st = getValue<string>() || 'Có mặt';
        const isAbsent = st.includes('Vắng') || st.includes('Nghỉ');
        return (
          <div className={`text-center font-extrabold text-sm sm:text-base ${isAbsent ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
            {st}
          </div>
        );
      },
    },
    {
      accessorKey: 'check_1',
      header: () => <div className="text-center w-full">Check 1</div>,
      meta: { headerText: 'Check 1', exportValue: (r: any) => Number(r.check_1) > 0 ? format1Dec(Number(r.check_1)) : '-' },
      cell: ({ row }) => {
        const r = row.original;
        const val = Number(r.check_1) || 0;
        const skill = r.check_1_skill || (r.check_1_test_type ? (r.check_1_test_type === 'grammar' ? 'grammar' : 'vocab') : 'vocab');
        const style = getSkillStyle(skill);
        const topic = r.check_1_topic || (skill === 'grammar' ? r.grammar_topic : r.topic);
        return (
          <div className="text-center py-0.5">
            <div className={`font-black ${style.scoreColor} font-mono text-base leading-tight`}>
              {val > 0 ? format1Dec(val) : '-'}
            </div>
            {topic && (
              <div className="mt-0.5 flex flex-col items-center">
                <span className={`text-[10px] ${style.topicColor} font-semibold truncate max-w-[140px] block`} title={topic}>
                  {topic}
                </span>
                <span className={`text-[9px] px-1.5 py-0.2 rounded ${style.badgeClass} border font-bold mt-0.5`}>
                  {style.label}
                </span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: 'check_2',
      header: () => <div className="text-center w-full">Check 2</div>,
      meta: { headerText: 'Check 2', exportValue: (r: any) => Number(r.check_2) > 0 ? format1Dec(Number(r.check_2)) : '-' },
      cell: ({ row }) => {
        const r = row.original;
        const val = Number(r.check_2) || 0;
        const skill = r.check_2_skill || (r.check_2_test_type ? (r.check_2_test_type === 'vocab' ? 'vocab' : 'grammar') : 'grammar');
        const style = getSkillStyle(skill);
        const topic = r.check_2_topic || (skill === 'vocab' ? r.topic : r.grammar_topic);
        return (
          <div className="text-center py-0.5">
            <div className={`font-black ${style.scoreColor} font-mono text-base leading-tight`}>
              {val > 0 ? format1Dec(val) : '-'}
            </div>
            {topic && (
              <div className="mt-0.5 flex flex-col items-center">
                <span className={`text-[10px] ${style.topicColor} font-semibold truncate max-w-[140px] block`} title={topic}>
                  {topic}
                </span>
                <span className={`text-[9px] px-1.5 py-0.2 rounded ${style.badgeClass} border font-bold mt-0.5`}>
                  {style.label}
                </span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: 'homework',
      header: () => <div className="text-center w-full">BTVN 1</div>,
      meta: { headerText: 'BTVN 1', exportValue: (r: any) => Number(r.homework) > 0 ? format1Dec(Number(r.homework)) : '-' },
      cell: ({ row }) => {
        const r = row.original;
        const val = Number(r.homework) || 0;
        const topic = r.homework_topic || '';
        return (
          <div className="text-center py-0.5">
            <div className="font-black text-emerald-700 dark:text-emerald-400 font-mono text-base leading-tight">
              {val > 0 ? format1Dec(val) : '-'}
            </div>
            {topic && (
              <span className="block text-[10px] text-emerald-800 dark:text-emerald-300 font-semibold truncate max-w-[140px] mx-auto mt-0.5" title={topic}>
                {topic}
              </span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: 'homework_2',
      header: () => <div className="text-center w-full">BTVN 2</div>,
      meta: { headerText: 'BTVN 2', exportValue: (r: any) => Number(r.homework_2) > 0 ? format1Dec(Number(r.homework_2)) : '-' },
      cell: ({ row }) => {
        const r = row.original;
        const val = Number(r.homework_2) || 0;
        return (
          <div className="text-center py-0.5">
            <div className="font-black text-teal-700 dark:text-teal-400 font-mono text-base leading-tight">
              {val > 0 ? format1Dec(val) : '-'}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'notes',
      header: 'Ghi Chú',
      meta: { headerText: 'Ghi Chú', exportValue: (r: any) => r.notes || '-' },
      cell: (info) => <span className="text-xs text-slate-700 dark:text-slate-300 font-medium truncate max-w-xs block">{info.getValue<string>() || '-'}</span>,
    },
    {
      id: 'actions',
      header: () => <div className="text-center w-full">Thao Tác</div>,
      meta: { headerText: 'Thao Tác' },
      enableSorting: false,
      enableGlobalFilter: false,
      cell: ({ row }) => (
        <div className="flex items-center justify-center">
          <SinglePenButton
            onClick={(e) => { e.stopPropagation(); onOpenEditModal(row.original); }}
            size={13}
            title="Sửa điểm buổi học này"
          />
        </div>
      ),
    },
  ], [onOpenEditModal]);

  return (
    <div className={`bg-white border-0 rounded-2xl flex flex-col shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden mb-8 ${hasSelectedStudent ? 'animate-cascade-5' : 'animate-cascade-4'}`}>
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <History size={16} className="text-blue-600" />
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
            {selectedStudentObj
              ? `Lịch sử điểm số — ${selectedStudentObj.full_name}`
              : `Lịch sử điểm số (${sessionRecords.length} bản ghi)`
            }
          </h3>
        </div>
        {selectedStudentObj && (
          <span className="text-xs font-extrabold text-blue-700 bg-blue-50 px-3 py-1 rounded-full border-0">
            {sessionRecords.length} buổi ({stats.sessionCount} có mặt, {sessionRecords.length - stats.sessionCount} vắng)
          </span>
        )}
      </div>
      <DataTable
        tableId="reports-history-table"
        exportVisibleColumnsOnly={true}
        data={sessionRecords}
        columns={historyColumns}
        loading={loading}
        searchPlaceholder="Tìm theo học sinh, ngày, lớp, trạng thái, ghi chú..."
        emptyMessage="Chưa có lịch sử điểm số."
        pageSize={20}
        borderless={true}
        initialSorting={[{ id: 'date', desc: true }]}
        exportFilename={
          selectedStudentObj
            ? appendClassToFilename(`Lịch Sử Điểm - ${selectedStudentObj.full_name}`, selectedClassName)
            : appendClassToFilename('Lịch Sử Điểm Số', selectedClassName)
        }
        onExportExcel={() =>
          exportGradeHistoryExcel({
            sessionRecords,
            className: selectedClassName,
            studentName: selectedStudentObj?.full_name,
          })
        }
      />
    </div>
  );
};
