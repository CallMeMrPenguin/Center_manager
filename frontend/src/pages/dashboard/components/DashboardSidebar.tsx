import React, { useState } from 'react';
import { CheckCircle, AlertTriangle, ArrowRight } from 'lucide-react';
import { StudentAlertItem } from '../types';
import { isLocalMode } from '../../../config/tabs';

interface DashboardSidebarProps {
  alerts: StudentAlertItem[];
  onNavigate: (tab: string, extraData?: { classId?: number }) => void;
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({ alerts, onNavigate }) => {
  const [shiftNote, setShiftNote] = useState<string>(() => {
    return localStorage.getItem('cm_shift_notes_today') || '';
  });
  const [noteSaved, setNoteSaved] = useState(false);

  const handleNoteChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setShiftNote(text);
    localStorage.setItem('cm_shift_notes_today', text);
    setNoteSaved(true);
    setTimeout(() => setNoteSaved(false), 1800);
  };

  const quickActions = [
    { label: 'Hồ sơ học sinh', tab: 'students' },
    { label: 'Lịch dạy & học', tab: 'schedule' },
    { label: isLocalMode ? 'Tạo đề thi' : 'Quản lý lớp', tab: isLocalMode ? 'formatter' : 'classes' },
    { label: 'Báo cáo học vụ', tab: 'reports' },
  ];

  return (
    <div className="space-y-5">
      {/* 1. Attention Radar */}
      <div className="bg-white border-0 rounded-2xl p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">
              Cần Chú Ý
            </h2>
            <span
              className={`text-[10px] font-black px-2 py-0.5 rounded-full tabular-nums ${
                alerts.length > 0 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {alerts.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer border-0 bg-transparent"
          >
            <span>Chi tiết</span>
            <ArrowRight size={13} />
          </button>
        </div>

        {alerts.length === 0 ? (
          <div className="py-6 text-center text-xs font-semibold text-slate-400">
            Tất cả học sinh đang duy trì tiến độ ổn định
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {alerts.map((al) => {
              const isHigh = al.severity === 'high';
              return (
                <div
                  key={`${al.student_id}-${al.issue}`}
                  onClick={() => onNavigate('reports')}
                  className="flex items-center justify-between gap-2 py-2.5 px-1.5 rounded-xl hover:bg-slate-50 transition cursor-pointer text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AlertTriangle
                      size={14}
                      className={`shrink-0 ${isHigh ? 'text-rose-500' : 'text-amber-500'}`}
                    />
                    <div className="min-w-0">
                      <span className="font-extrabold text-slate-900 block leading-tight truncate">
                        {al.student_name}
                      </span>
                      <span className="text-[10.5px] font-semibold text-slate-500 block truncate">
                        {al.class_name}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-black font-mono px-2 py-0.5 rounded-full shrink-0 ${
                      isHigh ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {al.issue}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Quick Access Shortcuts */}
      <div className="bg-white border-0 rounded-2xl p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)]">
        <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider pb-3 mb-3 border-b border-slate-100">
          Truy Cập Nhanh
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          {quickActions.map((act) => (
            <button
              key={act.tab}
              type="button"
              onClick={() => onNavigate(act.tab)}
              className="px-3 py-3 rounded-xl bg-slate-50 hover:bg-blue-50 text-slate-800 hover:text-blue-700 text-xs font-extrabold transition cursor-pointer border-0 text-left shadow-2xs"
            >
              {act.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Shift Notes */}
      <div className="bg-white border-0 rounded-2xl p-5 flex flex-col gap-2.5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">
            Ghi Chú Ca Trực
          </h2>
          {noteSaved && (
            <span className="text-[10px] font-bold text-emerald-600 inline-flex items-center gap-1">
              <CheckCircle size={11} /> Đã lưu
            </span>
          )}
        </div>
        <textarea
          value={shiftNote}
          onChange={handleNoteChange}
          placeholder="Ghi chú nhanh cho ca trực hôm nay..."
          rows={3}
          className="w-full !bg-slate-50 !border-0 focus:!ring-2 focus:!ring-blue-500/25 rounded-xl p-3 text-xs text-slate-900 placeholder:text-slate-400 font-semibold outline-none resize-none transition"
        />
      </div>
    </div>
  );
};
