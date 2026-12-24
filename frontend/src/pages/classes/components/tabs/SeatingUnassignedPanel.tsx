import React from 'react';
import { ChevronLeft, Move, Search } from 'lucide-react';
import { EnrolledStudent } from '../../types';

interface SeatingUnassignedPanelProps {
  unassignedCount: number;
  filteredUnassigned: EnrolledStudent[];
  absentStudentIds: Set<number>;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onClose: () => void;
  onDragStartUnassigned: (student: EnrolledStudent) => void;
}

export const SeatingUnassignedPanel: React.FC<SeatingUnassignedPanelProps> = ({
  unassignedCount,
  filteredUnassigned,
  absentStudentIds,
  searchQuery,
  onSearchChange,
  onClose,
  onDragStartUnassigned,
}) => {
  return (
    <div className="bg-white p-4 rounded-2xl space-y-3 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-col">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
          <span>Chưa Xếp Chỗ</span>
          <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-black">
            {unassignedCount}
          </span>
        </h4>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-900 transition cursor-pointer border-0 bg-transparent"
          title="Thu gọn danh sách"
        >
          <ChevronLeft size={16} />
        </button>
      </div>

      <div className="relative">
        <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm học sinh..."
          className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 border-0 text-slate-900 placeholder:text-slate-400 font-semibold focus:outline-none"
        />
      </div>

      <div className="space-y-1.5 max-h-[calc(100vh-360px)] min-h-[220px] overflow-y-auto pr-1">
        {filteredUnassigned.map((st) => {
          const isStAbsent = absentStudentIds.has(st.id);
          return (
            <div
              key={st.id}
              draggable
              onDragStart={() => onDragStartUnassigned(st)}
              className={`p-2 rounded-xl border-0 cursor-grab active:cursor-grabbing text-xs font-bold flex items-center justify-between transition ${
                isStAbsent
                  ? 'bg-rose-50 text-rose-800'
                  : 'bg-slate-50 text-slate-900 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <Move size={11} className="text-slate-400 shrink-0" />
                <span className={`truncate ${isStAbsent ? 'line-through opacity-80' : ''}`}>
                  {st.full_name} {st.nickname ? `(${st.nickname})` : ''}
                </span>
              </div>
              {isStAbsent && (
                <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 shrink-0">
                  Vắng
                </span>
              )}
            </div>
          );
        })}
        {filteredUnassigned.length === 0 && (
          <div className="text-center py-8 text-[11px] text-slate-400 font-bold">
            {searchQuery ? 'Không tìm thấy học sinh phù hợp' : 'Đã xếp đủ tất cả học sinh!'}
          </div>
        )}
      </div>
    </div>
  );
};
