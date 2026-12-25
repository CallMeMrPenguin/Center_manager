import React, { useState, useRef, useEffect } from 'react';
import {
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Maximize2,
  RotateCcw,
  Columns3,
  ArrowUpDown,
} from 'lucide-react';
import { Table } from '@tanstack/react-table';
import { getColumnHeaderText, TableMenuAction } from './types';

interface ColumnVisibilityDropdownProps<TData> {
  table: Table<TData>;
  columnAlignments?: Record<string, 'center' | 'left'>;
  onToggleAlignment?: (colId: string) => void;
  onAutoFitColumnWidths?: () => void;
  onResetColumnWidths?: () => void;
  onMoveColumn?: (colId: string, direction: 'up' | 'down') => void;
  extraMenuActions?: TableMenuAction[];
  showColumnControls?: boolean;
}

export function ColumnVisibilityDropdown<TData>({
  table,
  onAutoFitColumnWidths,
  onResetColumnWidths,
  onMoveColumn,
  extraMenuActions,
  showColumnControls = true,
}: ColumnVisibilityDropdownProps<TData>) {
  const [open, setOpen] = useState(false);
  const [openSection, setOpenSection] = useState<'visibility' | 'order' | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const closeMenu = () => {
    setOpen(false);
    setOpenSection(null);
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        closeMenu();
      }
    };
    if (open) {
      document.addEventListener('mousedown', handler);
    }
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const rawLeafCols = table
    .getAllLeafColumns()
    .filter((col) => col.id !== 'select' && col.id !== '_expander');
  const colOrder = table.getState().columnOrder || [];
  const allCols = colOrder.length > 0
    ? [...rawLeafCols].sort((a, b) => {
        const ia = colOrder.indexOf(a.id);
        const ib = colOrder.indexOf(b.id);
        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      })
    : rawLeafCols;

  const visibleCount = allCols.filter((col) => col.getIsVisible()).length;

  const toggleSection = (section: 'visibility' | 'order') => {
    setOpenSection((prev) => (prev === section ? null : section));
  };

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        onClick={() => {
          if (open) {
            closeMenu();
          } else {
            setOpen(true);
          }
        }}
        title={`Công cụ (${visibleCount}/${allCols.length} cột)`}
        className="w-8 h-8 rounded-lg bg-transparent hover:bg-slate-100 text-slate-500 hover:text-slate-900 border-0 shadow-none flex items-center justify-center transition cursor-pointer shrink-0"
      >
        <MoreVertical size={15} className="shrink-0" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 z-[60] w-68 bg-white rounded-2xl shadow-[0_12px_32px_rgba(15,23,42,0.14),0_2px_8px_rgba(15,23,42,0.06)] border-0 p-2.5 space-y-1.5 animate-mac-dropdown">
          {extraMenuActions && extraMenuActions.length > 0 && (
            <div className={`space-y-0.5 ${showColumnControls ? 'pb-1.5 border-b border-slate-100' : ''}`}>
              <div className="text-[10px] font-black uppercase text-slate-400 tracking-wider px-2 pb-1">
                Công cụ
              </div>
              {extraMenuActions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => {
                    closeMenu();
                    act.onClick();
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-2 text-xs rounded-xl hover:bg-slate-100 text-slate-700 hover:text-slate-900 font-bold transition cursor-pointer border-0 bg-transparent text-left ${act.className || ''}`}
                >
                  {act.icon && <span className="shrink-0">{act.icon}</span>}
                  <span>{act.label}</span>
                </button>
              ))}
            </div>
          )}

          {showColumnControls && (
            <div className="space-y-1">
              {/* Collapsible: Hiển Thị Cột */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleSection('visibility')}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer border-0 ${
                    openSection === 'visibility'
                      ? 'bg-blue-50 text-blue-700'
                      : 'bg-transparent hover:bg-slate-100 text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Columns3 size={14} className="shrink-0" />
                    <span>Cột hiển thị</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono font-bold text-slate-400">
                      {visibleCount}/{allCols.length}
                    </span>
                    <ChevronDown
                      size={13}
                      className={`transition-transform duration-150 ${
                        openSection === 'visibility' ? 'rotate-180 text-blue-600' : 'text-slate-400'
                      }`}
                    />
                  </span>
                </button>

                {openSection === 'visibility' && (
                  <div className="mt-1.5 px-1 space-y-1.5">
                    <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-100">
                      <span className="text-[10px] font-black uppercase text-blue-600 tracking-wider">
                        Chọn cột hiển thị
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => table.toggleAllColumnsVisible(true)}
                          className="text-[10px] text-slate-600 hover:text-slate-900 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 transition cursor-pointer border-0 font-semibold"
                        >
                          Tất cả
                        </button>
                        <button
                          type="button"
                          onClick={() => table.toggleAllColumnsVisible(false)}
                          className="text-[10px] text-slate-600 hover:text-slate-900 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 transition cursor-pointer border-0 font-semibold"
                        >
                          Ẩn hết
                        </button>
                      </div>
                    </div>
                    <div className="max-h-56 overflow-y-auto space-y-0.5 scrollbar-thin pr-1">
                      {allCols.map((col) => (
                        <label
                          key={col.id}
                          className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer hover:text-slate-900 px-1.5 py-1 rounded-lg hover:bg-slate-100 transition"
                        >
                          <input
                            type="checkbox"
                            checked={col.getIsVisible()}
                            onChange={col.getToggleVisibilityHandler()}
                            className="accent-blue-600 rounded cursor-pointer w-3.5 h-3.5"
                          />
                          <span className="truncate">{getColumnHeaderText(col, table)}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Collapsible: Thứ Tự Cột */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleSection('order')}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer border-0 ${
                    openSection === 'order'
                      ? 'bg-blue-50 text-blue-700'
                      : 'bg-transparent hover:bg-slate-100 text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <ArrowUpDown size={14} className="shrink-0" />
                    <span>Thứ tự cột</span>
                  </span>
                  <ChevronDown
                    size={13}
                    className={`transition-transform duration-150 ${
                      openSection === 'order' ? 'rotate-180 text-blue-600' : 'text-slate-400'
                    }`}
                  />
                </button>

                {openSection === 'order' && (
                  <div className="mt-1.5 px-1 space-y-1">
                    <div className="max-h-56 overflow-y-auto space-y-1 scrollbar-thin pr-1">
                      {allCols.map((col, idx) => {
                        const colName = getColumnHeaderText(col, table);
                        const isFirst = idx === 0;
                        const isLast = idx === allCols.length - 1;
                        return (
                          <div
                            key={col.id}
                            className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-slate-50 border-0 text-xs text-slate-800"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[10px] font-mono text-slate-400 font-bold w-4">
                                {idx + 1}.
                              </span>
                              <span className="truncate font-semibold text-slate-800">
                                {colName}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={isFirst}
                                onClick={() => onMoveColumn?.(col.id, 'up')}
                                className="p-1 rounded bg-white hover:bg-slate-200 text-slate-700 disabled:opacity-20 disabled:cursor-not-allowed transition cursor-pointer border-0"
                                title="Chuyển sang trái"
                              >
                                <ChevronLeft size={12} />
                              </button>
                              <button
                                type="button"
                                disabled={isLast}
                                onClick={() => onMoveColumn?.(col.id, 'down')}
                                className="p-1 rounded bg-white hover:bg-slate-200 text-slate-700 disabled:opacity-20 disabled:cursor-not-allowed transition cursor-pointer border-0"
                                title="Chuyển sang phải"
                              >
                                <ChevronRight size={12} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {(onAutoFitColumnWidths || onResetColumnWidths) && (
                <div className="pt-1.5 border-t border-slate-100 space-y-0.5">
                  {onAutoFitColumnWidths && (
                    <button
                      type="button"
                      onClick={() => {
                        onAutoFitColumnWidths();
                        closeMenu();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl bg-transparent hover:bg-blue-50 text-blue-700 border-0 text-xs font-bold transition cursor-pointer text-left"
                    >
                      <Maximize2 size={13} className="shrink-0" />
                      <span>Căn chỉnh độ rộng</span>
                    </button>
                  )}
                  {onResetColumnWidths && (
                    <button
                      type="button"
                      onClick={() => {
                        onResetColumnWidths();
                        closeMenu();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl bg-transparent hover:bg-slate-100 text-slate-600 hover:text-slate-900 border-0 text-xs font-bold transition cursor-pointer text-left"
                    >
                      <RotateCcw size={13} className="shrink-0" />
                      <span>Mặc định</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
