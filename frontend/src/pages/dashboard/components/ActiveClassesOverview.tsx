import React from 'react';
import { ArrowRight, Users, DoorOpen, User } from 'lucide-react';
import { ActiveClassItem } from '../types';
import { Button } from '../../../components/button';
import { format1Dec } from '../../../utils';

interface ActiveClassesOverviewProps {
  classes: ActiveClassItem[];
  onNavigate: (tab: string, extraData?: { classId?: number }) => void;
}

export const ActiveClassesOverview: React.FC<ActiveClassesOverviewProps> = ({ classes, onNavigate }) => {
  return (
    <div className="bg-white border-0 rounded-2xl p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)]">
      <div className="flex items-center justify-between pb-3.5 mb-2 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">
            Lớp Đang Học
          </h2>
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
            {classes.length} lớp
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('classes')}
          className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 transition cursor-pointer border-0 bg-transparent"
        >
          <span>Tất cả lớp</span>
          <ArrowRight size={13} />
        </button>
      </div>

      {classes.length === 0 ? (
        <div className="py-8 text-center text-xs font-semibold text-slate-400">
          Chưa có lớp học nào đang hoạt động
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
          {classes.slice(0, 6).map((cls) => (
            <div
              key={cls.id}
              onClick={() => onNavigate('classes', { classId: cls.id })}
              className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50/80 hover:bg-slate-100/90 transition cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl font-black text-xs flex items-center justify-center shrink-0 text-white shadow-2xs"
                  style={{ backgroundColor: cls.color }}
                >
                  {cls.class_name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-extrabold text-slate-900 text-xs group-hover:text-blue-600 transition truncate">
                      {cls.class_name}
                    </span>
                    {cls.avg_score !== null && (
                      <span className="text-[10px] font-mono font-black px-1.5 py-0.5 rounded-md bg-white text-blue-700 shadow-2xs">
                        {format1Dec(cls.avg_score)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 text-[11px] text-slate-500 font-semibold mt-0.5 truncate">
                    <span className="inline-flex items-center gap-1 truncate">
                      <User size={11} className="text-slate-400 shrink-0" />
                      {cls.teacher_name || 'Chưa phân công'}
                    </span>
                    {cls.room && (
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <DoorOpen size={11} className="text-slate-400 shrink-0" />
                        {cls.room}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-slate-600 bg-white px-2 py-1 rounded-lg shadow-2xs">
                  <Users size={11} className="text-slate-400" />
                  {cls.student_count}
                </span>
                <Button
                  variant="white"
                  size="xs"
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNavigate('classes', { classId: cls.id });
                  }}
                >
                  Mở
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
