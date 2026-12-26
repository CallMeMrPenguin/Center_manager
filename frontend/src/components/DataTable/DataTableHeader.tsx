import React from 'react';
import { flexRender, HeaderGroup, SortingState } from '@tanstack/react-table';
import { ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';
import { isNameColumn } from '../../utils/vietnameseSort';
import { DraggableHeader } from './DraggableHeader';

interface DataTableHeaderProps {
  headerGroups: HeaderGroup<any>[];
  sorting: SortingState;
  tableMeta?: any;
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
  sorting: _sorting,
  tableMeta: _tableMeta,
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
            const sortDir = header.column.getIsSorted();
            const canSort = header.column.getCanSort();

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
                  } gap-1 max-w-full min-w-0 font-bold sm:font-extrabold text-slate-900 dark:text-slate-100 ${
                    canSort
                      ? 'cursor-pointer select-none hover:text-blue-700 transition-colors'
                      : ''
                  }`}
                  onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                >
                  {header.isPlaceholder ? null : typeof header.column.columnDef.header === 'function' ? (
                    <span className="min-w-0 [&>.w-full]:!w-auto [&>.w-full]:whitespace-nowrap">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </span>
                  ) : (
                    <span className="truncate whitespace-nowrap">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </span>
                  )}

                  {canSort && (
                    <span
                      data-sort-state={sortDir || 'none'}
                      className={`shrink-0 inline-flex items-center justify-center w-4 h-4 rounded transition-colors ${
                        sortDir
                          ? 'bg-blue-50 text-blue-600'
                          : 'text-slate-400 group-hover:text-slate-600'
                      }`}
                    >
                      {sortDir === 'asc' ? (
                        <ArrowUp size={12} strokeWidth={2.5} />
                      ) : sortDir === 'desc' ? (
                        <ArrowDown size={12} strokeWidth={2.5} />
                      ) : (
                        <ArrowUpDown size={12} strokeWidth={2} />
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
