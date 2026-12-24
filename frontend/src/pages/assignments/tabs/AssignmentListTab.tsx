import React, { useMemo } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { DataTable } from '../../../components/DataTable';
import { Button, SinglePenButton } from '../../../components/button';
import { Assignment } from '../types';
import { format1Dec } from '../../../utils';
import { appendClassToFilename } from '../../../utils/excelTheme';

interface AssignmentListTabProps {
  assignments: Assignment[];
  loading: boolean;
  isStudent?: boolean;
  selectedClassName?: string;
  onEditAssignment: (assignment: Assignment) => void;
  onViewSubmissions: (assignment: Assignment) => void;
  onPlayPreview: (assignment: Assignment) => void;
  onOpenCreateModal: () => void;
}

export const AssignmentListTab: React.FC<AssignmentListTabProps> = ({
  assignments,
  loading,
  isStudent = false,
  selectedClassName,
  onEditAssignment,
  onViewSubmissions,
  onPlayPreview,
  onOpenCreateModal,
}) => {
  const columns = useMemo<ColumnDef<Assignment>[]>(() => {
    // Student View: Simple list with only title, due date, status and single "Vào Làm Bài" action button
    if (isStudent) {
      return [
        {
          accessorKey: 'assigned_date',
          header: 'Ngày Giao',
          cell: (info) => <span className="font-bold text-slate-700 text-xs">{info.getValue<string>()}</span>,
        },
        {
          accessorKey: 'title',
          header: 'Tên Bài Tập',
          cell: ({ row }) => (
            <div className="space-y-0.5">
              <span className="font-bold text-blue-600 hover:text-blue-700 hover:underline block text-sm">
                {row.original.title}
              </span>
              {row.original.description && (
                <span className="text-[11px] text-slate-500 line-clamp-1 block">{row.original.description}</span>
              )}
            </div>
          ),
        },
        {
          accessorKey: 'due_date',
          header: 'Hạn Nộp',
          cell: (info) => {
            const val = info.getValue<string>();
            const today = new Date().toISOString().slice(0, 10);
            const isOverdue = val < today;
            return (
              <span className={`text-xs font-bold ${isOverdue ? 'text-rose-600 font-extrabold' : 'text-slate-700'}`}>
                {val}
              </span>
            );
          },
        },
        {
          id: 'actions',
          header: 'Thao Tác',
          enableSorting: false,
          enableGlobalFilter: false,
          cell: ({ row }) => (
            <Button
              variant="primary"
              size="sm"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlayPreview(row.original);
              }}
            >
              Vào Làm Bài
            </Button>
          ),
        },
      ];
    }

    // Teacher / Admin View
    return [
      {
        accessorKey: 'assigned_date',
        header: 'Ngày Giao',
        cell: (info) => <span className="font-bold text-slate-800 dark:text-slate-200">{info.getValue<string>()}</span>,
      },
      {
        accessorKey: 'class_name',
        header: 'Lớp Học',
        cell: (info) => <span className="font-semibold text-slate-700 dark:text-slate-300">{info.getValue<string>() || '-'}</span>,
      },
      {
        accessorKey: 'title',
        header: 'Tiêu đề',
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <span className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline block">
              {row.original.title}
            </span>
            {row.original.description && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 block">{row.original.description}</span>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'due_date',
        header: 'Hạn Nộp',
        cell: (info) => {
          const val = info.getValue<string>();
          const today = new Date().toISOString().slice(0, 10);
          const isOverdue = val < today;
          return <span className={`font-bold ${isOverdue ? 'text-rose-700 dark:text-rose-400 font-extrabold' : 'text-slate-900 dark:text-slate-300'}`}>{val}</span>;
        },
      },
      {
        accessorKey: 'submitted_count',
        header: 'Đã nộp',
        cell: ({ row }) => {
          const submitted = row.original.submitted_count || 0;
          const total = row.original.total_enrolled || 0;
          return (
            <div className="flex items-center justify-center">
              <span className="font-extrabold text-slate-900 dark:text-slate-100 font-mono text-sm">{submitted}/{total}</span>
            </div>
          );
        },
      },
      {
        accessorKey: 'avg_score',
        header: 'Trung bình',
        cell: (info) => {
          const val = info.getValue<number | null>();
          return <span className="font-mono font-black text-base text-indigo-700 dark:text-indigo-400">{val !== null && val !== undefined ? format1Dec(val) : '-'}</span>;
        },
      },
      {
        id: 'actions',
        header: 'Thao Tác',
        enableSorting: false,
        enableGlobalFilter: false,
        cell: ({ row }) => (
          <div className="flex items-center justify-center">
            <SinglePenButton
              onClick={(e) => {
                e.stopPropagation();
                onEditAssignment(row.original);
              }}
              size={14}
              title="Chỉnh sửa hoặc xóa bài tập"
            />
          </div>
        ),
      },
    ];
  }, [isStudent, onPlayPreview, onEditAssignment]);

  return (
    <DataTable<Assignment>
      data={assignments}
      columns={columns}
      loading={loading}
      pageSize={20}
      exportFilename={appendClassToFilename('Danh Sách Bài Tập Về Nhà', selectedClassName)}
      searchPlaceholder={isStudent ? 'Tìm bài tập...' : 'Tìm theo tiêu đề, lớp học...'}
      onRowClick={(row) => {
        if (isStudent) {
          onPlayPreview(row);
        } else {
          onViewSubmissions(row);
        }
      }}
      emptyMessage={
        <div className="py-12 text-center space-y-3">
          <p className="text-slate-400 text-sm">Chưa có bài tập nào trong danh sách.</p>
          {!isStudent && (
            <Button
              variant="primary"
              size="md"
              type="button"
              onClick={onOpenCreateModal}
            >
              Giao Bài Tập Đầu Tiên
            </Button>
          )}
        </div>
      }
    />
  );
};
