import React, { useState, useRef, useEffect } from 'react';
import {
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  RotateCcw,
} from 'lucide-react';
import { Table } from '@tanstack/react-table';
import { SegmentedControl } from '../SegmentedControl';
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
  const [activeTab, setActiveTab] = useState<'visibility' | 'order'>('visibility');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener('mousedown', handler);
    }
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const allCols = table
    .getAllLeafColumns()
    .filter((col) => col.id !== 'select' && col.id !== '_expander');

  const visibleCount = allCols.filter((col) => col.getIsVisible()).length;

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={`Cài đặt cột (${visibleCount}/${allCols.length})`}
        className="w-8 h-8 rounded-lg bg-transparent hover:bg-slate-100 text-slate-500 hover:text-slate-900 border-0 shadow-none flex items-center justify-center transition cursor-pointer shrink-0"
      >
        <MoreVertical size={15} className="shrink-0" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 z-[60] w-72 bg-white rounded-2xl shadow-[0_12px_32px_rgba(15,23,42,0.14),0_2px_8px_rgba(15,23,42,0.06)] border-0 p-3 space-y-2.5 animate-mac-dropdown">
          {extraMenuActions && extraMenuActions.length > 0 && (
            <div className={`space-y-1 ${showColumnControls ? 'pb-2 border-b border-slate-100' : ''}`}>
              <div className="text-[10px] font-black uppercase text-slate-400 tracking-wider px-1.5 pb-0.5">
                Công Cụ Bảng
              </div>
              {extraMenuActions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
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
            <>
              <SegmentedControl<'visibility' | 'order'>
                value={activeTab}
                onChange={setActiveTab}
                options={[
                  { value: 'visibility', label: 'Hiển Thị' },
                  { value: 'order', label: 'Thứ Tự' },
                ]}
                activeColor="bg-[#2563eb]"
                fit="fluid"
                size="xs"
              />

          {activeTab === 'visibility' && (
            <div className="space-y-1">
              <div className="text-[10px] font-black uppercase text-blue-600 tracking-wider border-b border-slate-100 pb-1.5 mb-1 flex items-center justify-between">
                <span>Chọn cột hiển thị</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => table.toggleAllColumnsVisible(true)}
                    className="text-[10px] text-slate-600 hover:text-slate-900 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 transition cursor-pointer border-0"
                  >
                    Tất cả
                  </button>
                  <button
                    type="button"
                    onClick={() => table.toggleAllColumnsVisible(false)}
                    className="text-[10px] text-slate-600 hover:text-slate-900 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 transition cursor-pointer border-0"
                  >
                    Ẩn hết
                  </button>
                </div>
              </div>
              <div className="max-h-60 overflow-y-auto space-y-0.5 scrollbar-thin pr-1">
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

          {activeTab === 'order' && (
            <div className="space-y-1">
              <div className="text-[10px] font-black uppercase text-blue-600 tracking-wider border-b border-slate-100 pb-1.5 mb-1 flex items-center justify-between">
                <span>Thứ tự các cột</span>
              </div>
              <div className="max-h-60 overflow-y-auto space-y-1 scrollbar-thin pr-1">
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

          <div className="pt-2 border-t border-slate-100 mt-1 space-y-1">
            {onAutoFitColumnWidths && (
              <button
                type="button"
                onClick={() => {
                  onAutoFitColumnWidths();
                  setOpen(false);
                }}
                className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border-0 text-xs font-extrabold transition cursor-pointer"
              >
                <Maximize2 size={12} />
                <span>Tự căn chỉnh độ rộng</span>
              </button>
            )}
            {onResetColumnWidths && (
              <button
                type="button"
                onClick={() => {
                  onResetColumnWidths();
                  setOpen(false);
                }}
                className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border-0 text-xs font-extrabold transition cursor-pointer"
              >
                <RotateCcw size={12} />
                <span>Đặt lại mặc định</span>
              </button>
            )}
          </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
