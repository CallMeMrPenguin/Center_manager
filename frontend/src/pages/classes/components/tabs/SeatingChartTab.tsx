import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ChevronRight, RefreshCw, Save, Minus, Plus, UserMinus, Maximize2,
} from 'lucide-react';
import { EnrolledStudent, SeatingCol } from '../../types';
import { ClassroomPodium } from './ClassroomPodium';
import { DeskCard } from './DeskCard';
import { SeatingUnassignedPanel } from './SeatingUnassignedPanel';

interface SeatingChartTabProps {
  classId?: number;
  seatingGrid: SeatingCol[];
  numCols: number;
  desksPerCol: number;
  absentStudentIds: Set<number>;
  hasAbsentInGrid?: boolean;
  unassignedStudents: EnrolledStudent[];
  showUnassignedPanel: boolean;
  mixingGA: boolean;
  onToggleUnassignedPanel: (show: boolean) => void;
  onAddColumn: () => void;
  onRemoveColumn: () => void;
  onAddDeskToCol: (colIdx: number) => void;
  onRemoveDeskFromCol: (colIdx: number) => void;
  onAutoMixSeating: () => void;
  onGeneticMixSeating: () => void;
  onBlossomSwap: () => void;
  onSaveSeating: () => void;
  onClearSeat: (colIdx: number, deskIdx: number, posIdx: number) => void;
  onClearAbsentSeats?: () => void;
  onDropOnSeat: (targetColIdx: number, targetDeskIdx: number, targetPosIdx: number) => void;
  onDragStartSeat: (seatPos: { colIdx: number; deskIdx: number; posIdx: number }) => void;
  onDragStartUnassigned: (student: EnrolledStudent) => void;
  teacherName?: string;
}

export const SeatingChartTab: React.FC<SeatingChartTabProps> = ({
  classId,
  seatingGrid,
  numCols,
  desksPerCol,
  absentStudentIds,
  hasAbsentInGrid,
  unassignedStudents,
  showUnassignedPanel,
  mixingGA,
  onToggleUnassignedPanel,
  onAddColumn,
  onAddDeskToCol,
  onRemoveDeskFromCol,
  onGeneticMixSeating,
  onSaveSeating,
  onClearSeat,
  onClearAbsentSeats,
  onDropOnSeat,
  onDragStartSeat,
  onDragStartUnassigned,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [fitMode, setFitMode] = useState(true);
  const [manualZoom, setManualZoom] = useState(1);
  const [viewportWidth, setViewportWidth] = useState(1100);
  const [contentSize, setContentSize] = useState({ width: 960, height: 460 });

  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const filteredUnassigned = useMemo(() => {
    if (!searchQuery.trim()) return unassignedStudents;
    const q = searchQuery.toLowerCase().trim();
    return unassignedStudents.filter(
      (s) => s.full_name?.toLowerCase().includes(q) || s.nickname?.toLowerCase().includes(q)
    );
  }, [unassignedStudents, searchQuery]);

  const [teacherDeskCol, setTeacherDeskCol] = useState<number>(() => {
    try {
      const key = classId ? `center_mgr_teacher_desk_col_${classId}` : 'center_mgr_teacher_desk_col';
      const saved = localStorage.getItem(key);
      return saved !== null ? parseInt(saved, 10) : 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (!classId) return;
    try {
      const saved = localStorage.getItem(`center_mgr_teacher_desk_col_${classId}`);
      setTeacherDeskCol(saved !== null ? parseInt(saved, 10) : 0);
    } catch {}
  }, [classId]);

  // Measure viewport & unscaled classroom map so full map scales cleanly to fit all columns
  useEffect(() => {
    const updateMeasurements = () => {
      if (viewportRef.current) {
        const vw = Math.max(320, viewportRef.current.clientWidth - 40);
        setViewportWidth((prev) => (Math.abs(prev - vw) > 2 ? vw : prev));
      }
      if (contentRef.current) {
        const cw = Math.max(320, contentRef.current.scrollWidth);
        const ch = Math.max(320, contentRef.current.scrollHeight);
        setContentSize((prev) =>
          Math.abs(prev.width - cw) > 2 || Math.abs(prev.height - ch) > 2
            ? { width: cw, height: ch }
            : prev
        );
      }
    };
    updateMeasurements();
    const ro = new ResizeObserver(() => requestAnimationFrame(updateMeasurements));
    if (viewportRef.current) ro.observe(viewportRef.current);
    if (contentRef.current) ro.observe(contentRef.current);
    return () => ro.disconnect();
  }, [seatingGrid.length, desksPerCol, showUnassignedPanel]);

  const fitScale = useMemo(() => {
    if (contentSize.width <= 0) return 1;
    return Math.min(1, Math.max(0.32, viewportWidth / contentSize.width));
  }, [viewportWidth, contentSize.width]);

  const activeScale = fitMode ? fitScale : manualZoom;
  const zoomPct = Math.round(activeScale * 100);

  const stepZoom = (delta: number) => {
    setFitMode(false);
    setManualZoom((prev) => {
      const base = fitMode ? fitScale : prev;
      return Math.min(1.2, Math.max(0.35, Math.round((base + delta) * 20) / 20));
    });
  };

  const handleSelectTeacherCol = (colIdx: number) => {
    setTeacherDeskCol(colIdx);
    try {
      const key = classId ? `center_mgr_teacher_desk_col_${classId}` : 'center_mgr_teacher_desk_col';
      localStorage.setItem(key, colIdx.toString());
    } catch {}
  };

  return (
    <div className="space-y-4 font-sans select-none">
      {/* 1. TOP CLASSROOM ACTION TOOLBAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center gap-2">
          {absentStudentIds.size > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="flex items-center gap-1.5 bg-rose-50 text-rose-700 border-0 px-3 py-1 rounded-xl text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                <span>Vắng mặt: {absentStudentIds.size}</span>
              </span>
              {hasAbsentInGrid && onClearAbsentSeats && (
                <button
                  type="button"
                  onClick={onClearAbsentSeats}
                  className="flex items-center gap-1 bg-rose-100 hover:bg-rose-200 text-rose-800 px-2.5 py-1 rounded-xl text-xs font-bold transition cursor-pointer border-0"
                  title="Dọn trống ghế của học sinh vắng mặt"
                >
                  <UserMinus size={13} />
                  <span>Dọn chỗ vắng</span>
                </button>
              )}
            </div>
          )}

          {!showUnassignedPanel && (
            <button
              type="button"
              onClick={() => onToggleUnassignedPanel(true)}
              className="flex items-center gap-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border-0 px-3 py-1.5 rounded-xl font-black text-xs transition cursor-pointer"
              title="Hiện danh sách học sinh chưa xếp chỗ"
            >
              <ChevronRight size={14} />
              <span>Chưa xếp chỗ ({unassignedStudents.length})</span>
            </button>
          )}
        </div>

        {/* Zoom / Full-Map Controls + Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
            <button
              type="button"
              onClick={() => stepZoom(-0.1)}
              className="w-6 h-6 rounded-lg hover:bg-white text-slate-600 hover:text-slate-900 flex items-center justify-center transition cursor-pointer border-0 bg-transparent"
              title="Thu nhỏ sơ đồ"
            >
              <Minus size={12} strokeWidth={2.5} />
            </button>
            <span className="px-1.5 text-[11px] font-mono font-bold text-slate-700 min-w-[40px] text-center">
              {zoomPct}%
            </span>
            <button
              type="button"
              onClick={() => stepZoom(0.1)}
              className="w-6 h-6 rounded-lg hover:bg-white text-slate-600 hover:text-slate-900 flex items-center justify-center transition cursor-pointer border-0 bg-transparent"
              title="Phóng to sơ đồ"
            >
              <Plus size={12} strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={() => setFitMode((v) => !v)}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer border-0 ${
                fitMode
                  ? 'bg-white text-blue-600 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 bg-transparent hover:bg-white/60'
              }`}
              title="Tự động thu phóng vừa toàn bộ sơ đồ lớp"
            >
              <Maximize2 size={11} />
              <span>Vừa màn hình</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onGeneticMixSeating}
            disabled={mixingGA}
            className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200/80 text-slate-700 hover:text-slate-900 border-0 px-3.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer disabled:opacity-50"
            title="Trộn thông minh tối ưu học lực"
          >
            <RefreshCw size={13} className={`shrink-0 text-blue-600 ${mixingGA ? 'animate-spin' : ''}`} />
            <span>{mixingGA ? 'Đang chạy...' : 'Trộn Thông Minh'}</span>
          </button>

          <button
            type="button"
            onClick={onSaveSeating}
            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-1.5 rounded-xl font-black text-xs shadow-xs transition cursor-pointer border-0"
            title="Lưu cấu hình sơ đồ chỗ ngồi"
          >
            <Save size={13} className="shrink-0" />
            <span>Lưu</span>
          </button>
        </div>
      </div>

      {/* 2. MAIN SEATING WORKSPACE */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 transition-all duration-300">
        {showUnassignedPanel && (
          <SeatingUnassignedPanel
            unassignedCount={unassignedStudents.length}
            filteredUnassigned={filteredUnassigned}
            absentStudentIds={absentStudentIds}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onClose={() => onToggleUnassignedPanel(false)}
            onDragStartUnassigned={onDragStartUnassigned}
          />
        )}

        {/* SCALABLE FULL-MAP CLASSROOM CANVAS */}
        <div
          ref={viewportRef}
          className={`${
            showUnassignedPanel ? 'md:col-span-3' : 'md:col-span-4'
          } bg-slate-200/60 rounded-2xl p-5 overflow-auto min-h-[460px] shadow-inner`}
        >
          <div
            className="mx-auto relative"
            style={{
              width: `${Math.round(contentSize.width * activeScale)}px`,
              height: `${Math.round(contentSize.height * activeScale)}px`,
            }}
          >
            <div
              ref={contentRef}
              style={{
                transform: `scale(${activeScale})`,
                transformOrigin: 'top left',
                width: 'max-content',
              }}
              className="flex flex-col items-center gap-6"
            >
              <ClassroomPodium
                colsCount={seatingGrid.length || numCols}
                activeCol={teacherDeskCol}
                onSelectCol={handleSelectTeacherCol}
              />

              <div className="flex justify-center items-start gap-6 min-w-max">
                {seatingGrid.map((col, colIdx) => (
                  <div
                    key={colIdx}
                    className="flex flex-col items-center gap-4"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      if (e.dataTransfer.getData('text/plain') === 'teacher-desk') {
                        handleSelectTeacherCol(colIdx);
                      }
                    }}
                  >
                    <div className="flex items-center gap-2 bg-white border-0 px-3 py-1.5 rounded-xl text-xs font-black text-slate-800 shadow-xs">
                      <span className="text-[11px] uppercase tracking-wider text-blue-600 font-black">
                        Dãy {colIdx + 1}
                      </span>
                      <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-0.5">
                        <button
                          type="button"
                          onClick={() => onRemoveDeskFromCol(colIdx)}
                          className="w-5 h-5 rounded hover:bg-slate-200 flex items-center justify-center text-rose-500 cursor-pointer border-0 bg-transparent"
                          title="Xóa 1 bàn ở dãy này"
                        >
                          <Minus size={11} strokeWidth={2.5} />
                        </button>
                        <span className="text-[10px] font-mono font-bold text-slate-800 px-1">
                          {col.desks_in_col || desksPerCol} bàn
                        </span>
                        <button
                          type="button"
                          onClick={() => onAddDeskToCol(colIdx)}
                          className="w-5 h-5 rounded hover:bg-slate-200 flex items-center justify-center text-emerald-600 cursor-pointer border-0 bg-transparent"
                          title="Thêm 1 bàn vào dãy này"
                        >
                          <Plus size={11} strokeWidth={2.5} />
                        </button>
                      </div>
                    </div>

                    {Array.from({ length: col.desks_in_col || desksPerCol }).map((_, deskIdx) => {
                      const seatLeft = col.seats ? col.seats[deskIdx * 2] : null;
                      const seatRight = col.seats ? col.seats[deskIdx * 2 + 1] : null;
                      const isLeftAbsent = seatLeft?.student_id ? absentStudentIds.has(seatLeft.student_id) : false;
                      const isRightAbsent = seatRight?.student_id ? absentStudentIds.has(seatRight.student_id) : false;

                      return (
                        <DeskCard
                          key={deskIdx}
                          colIdx={colIdx}
                          deskIdx={deskIdx}
                          seatLeft={seatLeft}
                          seatRight={seatRight}
                          isLeftAbsent={isLeftAbsent}
                          isRightAbsent={isRightAbsent}
                          onClearSeat={onClearSeat}
                          onDropOnSeat={onDropOnSeat}
                          onDragStartSeat={onDragStartSeat}
                        />
                      );
                    })}
                  </div>
                ))}

                {/* Compact Add Column strip so extra columns don't bloat horizontal width */}
                <div className="flex flex-col items-center gap-4 shrink-0">
                  <div className="h-[30px]" />
                  <button
                    type="button"
                    onClick={onAddColumn}
                    className="w-16 h-[106px] rounded-2xl border-2 border-dashed border-slate-300 hover:border-blue-500 text-slate-400 hover:text-blue-600 flex flex-col items-center justify-center gap-1 transition cursor-pointer group shrink-0 bg-white/40 hover:bg-blue-50/60"
                    title="Thêm dãy bàn học"
                  >
                    <Plus size={20} strokeWidth={2.5} />
                    <span className="text-[10px] font-extrabold">Dãy mới</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
