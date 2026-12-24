import React, { useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Table } from '@tanstack/react-table';
import { ExportDropdown } from './ExportDropdown';
import { ColumnVisibilityDropdown } from './ColumnVisibilityDropdown';
import { TableMenuAction } from './types';

interface DataTableToolbarProps<TData> {
  table: Table<TData>;
  globalFilter: string;
  setGlobalFilter: (val: string) => void;
  enableGlobalSearch: boolean;
  searchPlaceholder: string;
  borderless?: boolean;
  toolbarLeft?: React.ReactNode;
  toolbarRight?: React.ReactNode;
  extraMenuActions?: TableMenuAction[];
  selectedCount: number;
  totalFiltered: number;
  hasActiveFilter: boolean;
  onClearFilters: () => void;
  useVirt: boolean;
  loading: boolean;
  enableRowSelection: boolean;
  enableExport: boolean;
  enableColumnVisibility: boolean;
  exportFilename: string;
  exportVisibleColumnsOnly?: boolean;
  columnAlignments: Record<string, 'center' | 'left'>;
  onToggleAlignment?: (colId: string) => void;
  onAutoFitColumnWidths?: () => void;
  onResetColumnWidths?: () => void;
  onMoveColumn?: (colId: string, direction: 'up' | 'down') => void;
  onExportExcel?: (info?: { visibleColumnIds?: string[]; visibleColumns?: any[]; rows?: any[] }) => void;
  onExportDocx?: () => void;
  onExportPdf?: (info?: { visibleColumnIds?: string[]; visibleColumns?: any[]; rows?: any[]; headers?: string[] }) => void;
  onExportPng?: (info?: { visibleColumnIds?: string[]; visibleColumns?: any[]; rows?: any[]; headers?: string[] }) => void;
}

export function DataTableToolbar<TData>({
  table,
  globalFilter,
  setGlobalFilter,
  enableGlobalSearch,
  searchPlaceholder,
  borderless,
  toolbarLeft,
  toolbarRight,
  extraMenuActions,
  selectedCount,
  totalFiltered,
  hasActiveFilter,
  onClearFilters,
  useVirt,
  loading,
  enableRowSelection,
  enableExport,
  enableColumnVisibility,
  exportFilename,
  exportVisibleColumnsOnly = false,
  columnAlignments,
  onToggleAlignment,
  onAutoFitColumnWidths,
  onResetColumnWidths,
  onMoveColumn,
  onExportExcel,
  onExportDocx,
  onExportPdf,
  onExportPng,
}: DataTableToolbarProps<TData>) {
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className={`shrink-0 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 p-2.5 sm:p-3 ${
        borderless
          ? 'bg-transparent border-b-0'
          : 'bg-white dark:bg-[#111728] border-b border-slate-100 dark:border-white/10'
      }`}
    >
      {/* Left: Search + selection + left controls */}
      <div className="flex items-center gap-2 flex-1 min-w-[200px] flex-wrap">
        {enableGlobalSearch && (
          <motion.div
            layout
            className="relative flex-1 min-w-[160px] max-w-xs"
          >
            <motion.div
              animate={{
                scale: searchFocused ? 1.1 : 1,
                rotate: searchFocused ? -8 : 0,
              }}
              transition={{ type: 'spring', stiffness: 400, damping: 25 }}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center"
            >
              <Search
                size={14}
                className={`transition-colors duration-200 ${
                  searchFocused
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              />
            </motion.div>
            <input
              ref={searchInputRef}
              type="text"
              value={globalFilter}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-slate-100/75 hover:bg-slate-100 border-0 shadow-none text-slate-900 text-xs rounded-xl pl-8 pr-8 py-1.5 focus:outline-none focus:bg-slate-100 focus:ring-2 focus:ring-[#2563eb]/20 placeholder:text-slate-400 font-semibold transition"
            />
            <AnimatePresence>
              {globalFilter && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  type="button"
                  onClick={() => setGlobalFilter('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-800 dark:hover:text-white transition cursor-pointer p-0.5 rounded-full hover:bg-slate-200 dark:hover:bg-white/10"
                >
                  <X size={12} />
                </motion.button>
              )}
            </AnimatePresence>
          </motion.div>
        )}
        {toolbarLeft}
      </div>

      {/* Right: Blended flat table actions (zero borders, zero shadows) */}
      <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
        {/* Active filter badge */}
        {hasActiveFilter && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 border-0 shadow-none text-blue-700 text-[10px] font-bold mr-1">
            <span>{totalFiltered.toLocaleString()} kết quả</span>
            <button
              type="button"
              onClick={onClearFilters}
              className="text-blue-500 hover:text-blue-700 cursor-pointer border-0 bg-transparent"
            >
              <X size={10} />
            </button>
          </div>
        )}

        {toolbarRight}

        {(enableExport || enableColumnVisibility || (extraMenuActions && extraMenuActions.length > 0)) && (
          <div className="inline-flex items-center gap-1">
            {enableExport && (
              <ExportDropdown<TData>
                table={table}
                filename={exportFilename}
                exportVisibleColumnsOnly={exportVisibleColumnsOnly}
                onExportExcel={onExportExcel}
                onExportPdf={onExportPdf}
                onExportDocx={onExportDocx}
                onExportPng={onExportPng}
              />
            )}
            {(enableColumnVisibility || (extraMenuActions && extraMenuActions.length > 0)) && (
              <ColumnVisibilityDropdown<TData>
                table={table}
                columnAlignments={columnAlignments}
                onToggleAlignment={onToggleAlignment}
                onAutoFitColumnWidths={onAutoFitColumnWidths}
                onResetColumnWidths={onResetColumnWidths}
                onMoveColumn={onMoveColumn}
                extraMenuActions={extraMenuActions}
                showColumnControls={enableColumnVisibility}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
