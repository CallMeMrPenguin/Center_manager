import React, { useState, useRef } from 'react';
import { X } from 'lucide-react';
import {
  ClassSession,
  getSessionColor,
  getPremiumStyle,
  calcEndTime,
  getDynamicSessionInfo,
} from '../types';

interface VerticalTimelineSessionCardProps {
  session: ClassSession;
  top: number;
  height: number;
  leftPct: number;
  widthPct: number;
  isDark: boolean;
  onClick: (e: React.MouseEvent) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
}

export const VerticalTimelineSessionCard: React.FC<VerticalTimelineSessionCardProps> = ({
  session,
  top,
  height,
  leftPct,
  widthPct,
  isDark,
  onClick,
  onContextMenu,
}) => {
  const [showPopup, setShowPopup] = useState(false);
  const touchTimerRef = useRef<any>(null);

  const handleTouchStart = () => {
    touchTimerRef.current = setTimeout(() => setShowPopup(true), 450);
  };
  const handleTouchEnd = () => {
    if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
  };

  const duration = session.duration || 90;
  const hexColor = getSessionColor(session);
  const { status, isLive } = getDynamicSessionInfo(session);
  const vs = getPremiumStyle(status, hexColor, isDark);
  const endTime = calcEndTime(session.start_time, duration);

  const totalStudents = session.student_count || session.attendance_total || 0;
  const attendedStudents = session.attended_count ?? 0;
  const hasAttendance = status !== 'Sắp diễn ra' && status !== 'Nghỉ' && totalStudents > 0;
  const attendancePct = hasAttendance
    ? Math.min(100, Math.round((attendedStudents / totalStudents) * 100))
    : 0;
  const ssDisplay =
    totalStudents > 0
      ? status === 'Sắp diễn ra'
        ? `${totalStudents} HS`
        : `${attendedStudents}/${totalStudents} HS`
      : 'Chưa có HS';

  const teacherName = session.teacher_name?.trim() || '';
  let assistantName = (session as any).assistant_name?.trim() || '';
  if (!assistantName && session.notes) {
    const match = session.notes.match(/(?:TG|Trợ giảng|TA):\s*([^\n,|;#]+)/i);
    if (match) assistantName = match[1].trim();
  }
  const cleanNote = (session.notes || '')
    .replace(/(?:TG|Trợ giảng|TA):\s*[^\n,|;#]+/gi, '')
    .trim();

  const isCompact = height < 62;
  const isTall = height >= 102;

  return (
    <>
      <div
        onClick={(e) => {
          e.stopPropagation();
          onClick(e);
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchMove={handleTouchEnd}
        onContextMenu={(e) => {
          if (onContextMenu) {
            e.stopPropagation();
            onContextMenu(e);
          }
        }}
        style={{
          top: `${top}px`,
          height: `${height}px`,
          left: `calc(${leftPct}% + 2px)`,
          width: `calc(${widthPct}% - 4px)`,
          backgroundColor: vs.bg,
          borderColor: vs.borderColor,
          borderLeftColor: hexColor,
          boxShadow: vs.shadow,
        }}
        className={`absolute z-10 rounded-xl border border-l-[4px] px-2.5 py-2 flex flex-col justify-between cursor-pointer transition-all duration-150 hover:shadow-md hover:z-20 active:z-20 select-none group overflow-hidden ${
          isLive ? 'ring-2 ring-amber-500/80' : ''
        }`}
        title={`${session.class_name || 'Lớp học'} — ${session.start_time}-${endTime} (${duration}p), ${teacherName || 'Chưa phân công GV'}, ${ssDisplay}`}
      >
        {/* TOP BLOCK: Title + Status + Time strip */}
        <div className="space-y-1 min-w-0">
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <h4
              className="text-[12px] font-black truncate tracking-tight leading-tight"
              style={{ color: vs.titleColor }}
            >
              {session.class_name || 'Lớp học'}
            </h4>

            <div className="flex items-center gap-1 shrink-0">
              {isLive && <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />}
              <span
                style={{ backgroundColor: vs.badgeBg, color: vs.badgeColor }}
                className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md tracking-wide shrink-0 leading-none"
              >
                {status}
              </span>
            </div>
          </div>

          {/* Structured time + duration line */}
          <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono font-bold" style={{ color: vs.color }}>
            <span className="truncate">
              {session.start_time} – {endTime}
            </span>
            <span
              className="px-1.5 py-0.2 rounded text-[9px] font-extrabold shrink-0"
              style={{ backgroundColor: `${hexColor}18`, color: vs.titleColor }}
            >
              {duration}p
            </span>
          </div>

          {/* Middle Info Block (Teacher, Assistant, Room, Notes) */}
          {!isCompact && (
            <div className="pt-0.5 space-y-0.5 min-w-0">
              <div className="flex items-center justify-between gap-1.5 text-[10.5px] font-semibold" style={{ color: vs.color }}>
                <span className="truncate">
                  {teacherName ? `GV: ${teacherName}` : 'Chưa phân công GV'}
                </span>
                {session.room && (
                  <span
                    className="text-[9.5px] font-bold px-1.5 py-0.2 rounded shrink-0 truncate max-w-[44%]"
                    style={{ backgroundColor: 'rgba(255,255,255,0.65)', color: vs.titleColor }}
                  >
                    {session.room}
                  </span>
                )}
              </div>

              {isTall && assistantName && (
                <div className="text-[10px] font-medium truncate opacity-85" style={{ color: vs.color }}>
                  TG: {assistantName}
                </div>
              )}

              {isTall && cleanNote && (
                <p
                  className="text-[10px] font-medium leading-snug line-clamp-2 opacity-75 pt-0.5"
                  style={{ color: vs.color }}
                >
                  {cleanNote}
                </p>
              )}
            </div>
          )}
        </div>

        {/* BOTTOM BLOCK: Attendance ratio + micro visual progress track */}
        <div className="pt-1.5 border-t border-black/[0.06] space-y-1 shrink-0">
          <div className="flex items-center justify-between gap-1 text-[10px] font-mono font-bold" style={{ color: vs.color }}>
            <span className="truncate">{ssDisplay}</span>
            {hasAttendance ? (
              <span className="font-black shrink-0" style={{ color: vs.titleColor }}>
                {attendancePct}%
              </span>
            ) : (
              <span className="text-[9.5px] font-sans font-semibold opacity-75 shrink-0">
                {status === 'Nghỉ' ? 'Đã nghỉ' : 'Chưa điểm danh'}
              </span>
            )}
          </div>

          {!isCompact && totalStudents > 0 && (
            <div className="h-1 w-full rounded-full overflow-hidden bg-black/[0.07]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${hasAttendance ? attendancePct : 0}%`,
                  backgroundColor: hexColor,
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* POPUP CARD ON LONG-PRESS / MOBILE TAP */}
      {showPopup && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setShowPopup(false);
          }}
          className="fixed inset-0 z-[999] bg-black/60 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border-0 rounded-2xl p-5 shadow-2xl max-w-xs w-full space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-black truncate" style={{ color: hexColor }}>
                {session.class_name || 'Lớp học'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPopup(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 cursor-pointer border-0 bg-transparent"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-2 text-xs font-semibold text-slate-700">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Trạng thái</span>
                <span className="font-bold">{status}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Thời gian</span>
                <span className="font-bold font-mono">{session.start_time} – {endTime} ({duration}p)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Giáo viên</span>
                <span className="font-bold">{teacherName || 'Chưa phân công'}</span>
              </div>
              {assistantName && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Trợ giảng</span>
                  <span className="font-bold">{assistantName}</span>
                </div>
              )}
              {session.room && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Phòng học</span>
                  <span className="font-bold">{session.room}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Sĩ số</span>
                <span className="font-bold font-mono">{ssDisplay}</span>
              </div>
              {cleanNote && (
                <div className="pt-2 border-t border-slate-100 text-slate-500 text-[11px]">
                  {cleanNote}
                </div>
              )}
            </div>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowPopup(false);
                  onClick({ stopPropagation: () => {} } as any);
                }}
                className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition cursor-pointer text-center border-0"
              >
                Chi tiết / Chỉnh sửa
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
