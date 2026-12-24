import React from 'react';
import { flexRender, HeaderGroup } from '@tanstack/react-table';
import { ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';
import { isNameColumn } from '../../utils/vietnameseSort';
import { DraggableHeader } from './DraggableHeader';

interface DataTableHeaderProps {
  headerGroups: HeaderGroup<any>[];
  borderless?: boolean;
  stickyHeader?: boolean;
  enableColumnReorder: boolean;
  enableColumnResizing: boolean;
  isResizingColumn: boolean;
  columnAlignments: Record<string, 'center' | 'left'>;
  onAutoFitColumn: (colId: string) => void;
  resolvedColumnWidths?: Record<string, number | undefined>;
}

export const DataTableHeader = React.memo(function DataTableHeader({
  headerGroups,
  borderless,
  stickyHeader,
  enableColumnReorder,
  enableColumnResizing,
  isResizingColumn,
  columnAlignments,
  onAutoFitColumn,
  resolvedColumnWidths,
}: DataTableHeaderProps) {
  return (
    <thead
      className={`${
        borderless
          ? 'bg-slate-100/95 border-y border-slate-200/90'
          : 'bg-slate-100/95 border-y border-slate-200/90'
      } font-extrabold text-slate-800 ${
        stickyHeader ? 'sticky top-0 z-20' : ''
      }`}
    >
      {headerGroups.map((headerGroup) => (
        <tr key={headerGroup.id} className="divide-x divide-slate-200/70">
          {headerGroup.headers.map((header) => {
            const isSttCol = String(header.column.id || '').toLowerCase() === 'stt';
            const isPersonName =
              isNameColumn(header.column.columnDef) ||
              ['student_name', 'full_name', 'name', 'ho_ten', 'hoten'].includes(
                String(header.column.id || '').toLowerCase()
              );
            const colAlign =
              columnAlignments[header.column.id] ||
              (header.column.columnDef as any)?.meta?.align ||
              (isPersonName ? 'left' : 'center');
            const align = isSttCol ? 'center' : colAlign;

            return (
              <DraggableHeader
                key={header.id}
                header={header}
                enableReorder={enableColumnReorder && !isSttCol}
                enableColumnResizing={enableColumnResizing && !isSttCol}
                align={align}
                isAnyColumnResizing={isResizingColumn}
                onAutoFitColumn={onAutoFitColumn}
                width={resolvedColumnWidths?.[header.column.id]}
              >
                <div
                  className={`inline-flex items-center ${
                    align === 'left' ? 'justify-start' : 'justify-center'
                  } gap-1 max-w-full font-bold sm:font-extrabold text-slate-900 dark:text-slate-100 ${
                    header.column.getCanSort()
                      ? 'cursor-pointer select-none hover:text-slate-900 dark:hover:text-white transition-colors'
                      : ''
                  }`}
                  onClick={header.column.getCanSort() ? header.column.getToggleSortingHandler() : undefined}
                >
                  {header.isPlaceholder ? null : typeof header.column.columnDef.header === 'function' ? (
                    flexRender(header.column.columnDef.header, header.getContext())
                  ) : (
                    <span className="whitespace-nowrap">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </span>
                  )}

                  {header.column.getCanSort() && (
                    <span className="shrink-0 inline-flex items-center ml-0.5">
                      {header.column.getIsSorted() === 'asc' ? (
                        <ArrowUp size={11} className="text-indigo-500" />
                      ) : header.column.getIsSorted() === 'desc' ? (
                        <ArrowDown size={11} className="text-indigo-500" />
                      ) : (
                        <ArrowUpDown size={11} className="text-slate-400 hover:text-slate-600 transition" />
                      )}
                    </span>
                  )}
                </div>
              </DraggableHeader>
            );
          })}
        </tr>
      ))}
    </thead>
  );
});
