import React from 'react';
import { ArrowRight, CheckCircle, AlertCircle, CalendarClock } from 'lucide-react';
import { TodaySessionItem } from '../types';
import { Button } from '../../../components/button';

interface TodaySessionsListProps {
  sessions: TodaySessionItem[];
  upcomingSessions: TodaySessionItem[];
  onNavigate: (tab: string, extraData?: { classId?: number }) => void;
}

function timeToMin(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
}

function formatShortDate(iso: string): string {
  const parts = iso.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : iso;
}

export const TodaySessionsList: React.FC<TodaySessionsListProps> = ({
  sessions,
  upcomingSessions,
  onNavigate,
}) => {
  const getSessionTiming = (startTime: string, duration: number) => {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const startMin = timeToMin(startTime);
    const endMin = startMin + duration;

    if (nowMin >= startMin && nowMin <= endMin) {
      return { text: 'Đang diễn ra', badgeCls: 'bg-emerald-50 text-emerald-700' };
    }
    if (nowMin < startMin) {
      const diff = startMin - nowMin;
      const text = diff > 90 ? `Lúc ${startTime}` : `Còn ${diff} phút`;
      return { text, badgeCls: 'bg-blue-50 text-blue-700' };
    }
    return { text: 'Đã kết thúc', badgeCls: 'bg-slate-100 text-slate-600' };
  };

  const showingUpcoming = sessions.length === 0 && upcomingSessions.length > 0;
  const list = showingUpcoming ? upcomingSessions : sessions;

  return (
    <div className="bg-white border-0 rounded-2xl p-5 flex flex-col shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)]">
      <div className="flex items-center justify-between gap-3 pb-3.5 mb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">
            {showingUpcoming ? 'Ca Học Sắp Tới Trong Tuần' : 'Lịch Hôm Nay'}
          </h2>
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
            {list.length} ca
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('schedule')}
          className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 transition cursor-pointer border-0 bg-transparent"
        >
          <span>Xem lịch học</span>
          <ArrowRight size={13} />
        </button>
      </div>

      {list.length === 0 ? (
        <div className="py-10 flex flex-col items-center justify-center text-center text-slate-400 gap-2">
          <CalendarClock size={30} className="text-slate-300" />
          <span className="text-xs font-bold text-slate-600">Không có ca học nào trong hôm nay và phần còn lại của tuần</span>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 overflow-y-auto max-h-[340px]">
          {list.map((sess) => {
            const timing = showingUpcoming
              ? { text: formatShortDate(sess.date), badgeCls: 'bg-slate-100 text-slate-700' }
              : getSessionTiming(sess.start_time, sess.duration);

            return (
              <div
                key={`${sess.id}-${sess.date}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 px-2 rounded-xl hover:bg-slate-50/80 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-1 h-10 rounded-full shrink-0"
                    style={{ backgroundColor: sess.color }}
                  />
                  <div className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-900 font-mono text-xs font-black shrink-0 tabular-nums">
                    {sess.start_time}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-slate-900 text-sm truncate">
                        {sess.class_name}
                      </span>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${timing.badgeCls}`}>
                        {timing.text}
                      </span>
                      {!showingUpcoming &&
                        (sess.isAttendanceRecorded ? (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 inline-flex items-center gap-1">
                            <CheckCircle size={10} />
                            Đã điểm danh
                          </span>
                        ) : (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 inline-flex items-center gap-1">
                            <AlertCircle size={10} />
                            Chưa điểm danh
                          </span>
                        ))}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500 font-semibold mt-0.5 flex-wrap">
                      <span>GV: {sess.teacher_name}</span>
                      {sess.room && sess.room !== 'Chưa xếp phòng' && <span>Phòng: {sess.room}</span>}
                      <span>{sess.duration} phút</span>
                    </div>
                  </div>
                </div>

                <Button
                  variant={showingUpcoming ? 'secondary' : 'primary'}
                  size="sm"
                  type="button"
                  onClick={() => onNavigate('classes', { classId: sess.class_id })}
                  className="self-end sm:self-auto shrink-0"
                >
                  {showingUpcoming ? 'Vào lớp' : 'Điểm danh'}
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
