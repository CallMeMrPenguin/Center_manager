import React from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Student } from '../../../types';
import { vietnameseNameSortingFn } from '../../../utils/vietnameseSort';

export const createStudentColumns = (
  handleOpenEdit: (student: Student) => void
): ColumnDef<Student>[] => [
  {
    id: 'stt',
    header: () => <div className="text-center w-full">STT</div>,
    meta: { headerText: 'STT', exportValue: (_: Student, idx: number) => idx + 1 },
    size: 55,
    cell: ({ row }) => (
      <div className="text-center font-extrabold text-slate-700 dark:text-slate-300 text-sm sm:text-base">
        {row.index + 1}
      </div>
    ),
  },
  {
    id: 'name',
    accessorKey: 'full_name',
    header: 'Họ và Tên',
    meta: {
      headerText: 'Họ và Tên',
      exportValue: (st: Student) => `${st.full_name}${st.nickname ? ` (${st.nickname})` : ''}`,
    },
    sortingFn: vietnameseNameSortingFn,
    cell: ({ row }) => {
      const st = row.original;
      const initial = st.full_name?.trim() ? st.full_name.trim().charAt(0).toUpperCase() : 'H';
      return (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-indigo-50 border-0 text-indigo-700 flex items-center justify-center font-black text-xs shrink-0">
            {initial}
          </div>
          <div className="font-extrabold text-slate-900 text-sm sm:text-base">
            <span>{st.full_name}</span>
            {st.nickname && (
              <span className="ml-1.5 text-xs text-blue-600 font-bold">({st.nickname})</span>
            )}
          </div>
        </div>
      );
    },
  },
  {
    id: 'account',
    header: 'Tài Khoản',
    meta: {
      headerText: 'Tài Khoản',
      exportValue: (st: Student) => st.account_username || `hs_${String(st.id || 0).padStart(4, '0')}`,
    },
    cell: ({ row }) => {
      const st = row.original;
      const username = st.account_username || `hs_${String(st.id || 0).padStart(4, '0')}`;
      return (
        <span className="font-mono text-xs font-black text-indigo-800 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 px-2.5 py-1 rounded-lg border-0 shadow-2xs">
          {username}
        </span>
      );
    },
  },
  {
    id: 'classes',
    accessorKey: 'enrolled_classes',
    header: 'Lớp Học',
    meta: {
      headerText: 'Lớp Học',
      exportValue: (st: Student) => st.enrolled_classes || 'Chưa xếp lớp',
    },
    cell: ({ row }) => {
      const classes = row.original.enrolled_classes;
      return classes ? (
        <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-black bg-indigo-50 dark:bg-indigo-500/20 text-indigo-800 dark:text-indigo-300 border-0 shadow-2xs">
          {classes}
        </span>
      ) : (
        <span className="text-slate-500 dark:text-slate-400 text-xs font-bold">Chưa xếp lớp</span>
      );
    },
  },
  {
    id: 'grade',
    accessorKey: 'grade',
    header: 'Khối',
    size: 80,
    cell: ({ row }) => (
      <span className="inline-block px-2.5 py-0.5 rounded-lg text-xs font-black bg-slate-100 dark:bg-[#222b48] text-slate-800 dark:text-indigo-300 border-0 shadow-2xs">
        {row.original.grade || 'Lớp 6'}
      </span>
    ),
  },
  {
    id: 'gender',
    accessorKey: 'gender',
    header: 'Giới Tính',
    size: 90,
    cell: ({ row }) => (
      <span className="text-slate-800 dark:text-slate-200 text-sm font-bold">
        {row.original.gender || 'Nam'}
      </span>
    ),
  },
  {
    id: 'dob',
    accessorKey: 'date_of_birth',
    header: 'Ngày Sinh',
    cell: (info) => (
      <span className="text-slate-800 dark:text-slate-200 text-sm font-bold font-mono">
        {info.getValue<string>() || '-'}
      </span>
    ),
  },
  {
    id: 'parents',
    header: 'Phụ Huynh',
    meta: {
      headerText: 'Phụ Huynh',
      exportValue: (st: Student) => {
        const parts: string[] = [];
        if (st.father_phone) parts.push(`Bố: ${st.father_phone}`);
        if (st.mother_phone) parts.push(`Mẹ: ${st.mother_phone}`);
        return parts.join('\n') || '-';
      },
    },
    cell: ({ row }) => {
      const st = row.original;
      return (
        <div className="text-slate-800 dark:text-slate-200 text-xs font-bold leading-relaxed">
          {st.father_phone && <div>Bố: {st.father_phone}</div>}
          {st.mother_phone && <div>Mẹ: {st.mother_phone}</div>}
          {!st.father_phone && !st.mother_phone && <span className="text-slate-500">-</span>}
        </div>
      );
    },
  },
  {
    id: 'status',
    accessorKey: 'status',
    header: () => <div className="text-center w-full">Trạng Thái</div>,
    meta: {
      headerText: 'Trạng Thái',
      exportValue: (st: Student) => st.status || 'Đang học',
    },
    size: 110,
    cell: (info) => {
      const st = info.getValue<string>();
      return (
        <div className="text-center">
          <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-black border-0 shadow-2xs ${
            st === 'Đang học'
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
              : 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
          }`}>
            {st || 'Đang học'}
          </span>
        </div>
      );
    },
  },
];
