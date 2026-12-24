import React, { useState, useRef, useEffect } from 'react';
import { ChevronLeft, MoreHorizontal } from 'lucide-react';
import { ClassItem } from '../types';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { Button } from '../../../components/button';

interface ClassDetailHeaderProps {
  selectedClass: ClassItem;
  activeSubTab: 'grades' | 'seating' | 'relationships';
  attendanceDate: string;
  onDateChange: (date: string) => void;
  selectedClassWeeklyDays: number[];
  onBack: () => void;
  onOpenEditClass: (cls: ClassItem) => void;
  onDeleteAttendanceDate?: () => void;
  onOpenEnrollModal?: () => void;
}

export const ClassDetailHeader: React.FC<ClassDetailHeaderProps> = ({
  selectedClass,
  activeSubTab,
  attendanceDate,
  onDateChange,
  selectedClassWeeklyDays,
  onBack,
  onOpenEditClass,
  onDeleteAttendanceDate,
  onOpenEnrollModal,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  return (
    <div className="bg-white border-0 rounded-2xl px-4 py-3.5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-wrap items-center justify-between gap-3 select-none">
      {/* LEFT: Back arrow + Class title & clean inline metadata */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onBack}
          className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition cursor-pointer border-0 shrink-0"
          title="Quay lại danh sách lớp"
          aria-label="Quay lại danh sách lớp"
        >
          <ChevronLeft size={18} strokeWidth={2.4} />
        </button>

        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight truncate">
              {selectedClass.class_name}
            </h2>
            {selectedClass.subject && (
              <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md shrink-0">
                {selectedClass.subject}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5 text-xs text-slate-500 font-medium">
            <span>GV: <strong className="font-bold text-slate-700">{selectedClass.teacher_name || 'Chưa phân công'}</strong></span>
            {selectedClass.room && (
              <span>Phòng <strong className="font-bold text-slate-700">{selectedClass.room}</strong></span>
            )}
            {selectedClass.notes && (
              <span className="text-slate-400 truncate max-w-xs" title={selectedClass.notes}>
                {selectedClass.notes}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT: Compact DatePicker + single primary action + quiet overflow menu */}
      <div className="w-full sm:w-auto flex items-center justify-end gap-2 shrink-0">
        {activeSubTab === 'grades' && (
          <CustomDatePicker
            value={attendanceDate}
            onChange={onDateChange}
            highlightDaysOfWeek={selectedClassWeeklyDays}
            className="w-36 sm:w-40"
          />
        )}

        {onOpenEnrollModal && (
          <Button
            variant="primary"
            size="sm"
            type="button"
            onClick={onOpenEnrollModal}
            className="shrink-0"
          >
            Ghi Danh
          </Button>
        )}

        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition cursor-pointer border-0"
            title="Tùy chọn lớp học"
            aria-label="Tùy chọn lớp học"
          >
            <MoreHorizontal size={16} />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-1.5 z-50 w-52 bg-white border-0 rounded-xl shadow-[0_12px_32px_rgba(15,23,42,0.14),0_2px_8px_rgba(15,23,42,0.06)] p-1.5 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenEditClass(selectedClass);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer border-0 bg-transparent"
              >
                Sửa thông tin lớp
              </button>

              {activeSubTab === 'grades' && onDeleteAttendanceDate && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDeleteAttendanceDate();
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer border-0 bg-transparent"
                >
                  Xóa buổi học ({attendanceDate})
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
