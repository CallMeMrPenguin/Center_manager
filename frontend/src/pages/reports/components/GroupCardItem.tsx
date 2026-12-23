import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { getStudentTier } from '../types';
import { format1Dec } from '../../../utils';

interface GroupCardItemProps {
  group: any;
  onSelectRankingStudent?: (studentId: number) => void;
}

export const GroupCardItem: React.FC<GroupCardItemProps> = ({
  group,
  onSelectRankingStudent,
}) => {
  return (
    <div className="rounded-2xl bg-white overflow-hidden flex flex-col justify-between shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] border-0">
      {/* Group Header */}
      <div className={`p-4 ${group.headerBg} space-y-2`}>
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-black text-slate-900">{group.title}</h4>
          <span className={`text-[10px] font-mono font-black px-2.5 py-0.5 rounded-full shrink-0 ${group.badgeCls}`}>
            {group.students.length} HS
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700 font-bold">
          <span>{group.subtitle}</span>
          <div className="flex items-center gap-2.5 font-mono text-[10.5px] whitespace-nowrap">
            <span>EMA: <strong className="text-slate-900">{group.avgEma}</strong></span>
            <span>σ: <strong className="text-slate-900">{group.groupSd}</strong></span>
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-white/75 text-[11px] text-slate-700 leading-relaxed">
          {group.pedagogyAdvice}
        </div>
      </div>

      {/* Student List — clean 2-line layout so names never collide with badges */}
      <div className="p-3 space-y-2 max-h-80 overflow-y-auto scrollbar-thin">
        {group.students.map((s: any, sIdx: number) => {
          const ema =
            s.ema_level && Number(s.ema_level) > 0
              ? Number(s.ema_level)
              : Number(s.avg_check_1 || 0) * 0.3 +
                Number(s.avg_check_2 || 0) * 0.3 +
                Number(s.avg_homework || 0) * 0.05 +
                Number(s.avg_mock_test || s.mock_test || 0) * 0.35;
          const tier = getStudentTier(ema);
          const slope = Number(s.trend_slope || 0);
          const isUp = slope > 0.05;
          const isDown = slope < -0.05;
          const pi = s.performance_index ? Number(s.performance_index) : null;

          return (
            <div
              key={s.student_id || sIdx}
              onClick={() => onSelectRankingStudent && onSelectRankingStudent(s.student_id)}
              className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 transition cursor-pointer space-y-1.5"
            >
              {/* Line 1: Rank + Full Name + EMA Score */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[11px] font-bold text-slate-400 font-mono w-4 shrink-0">
                    {sIdx + 1}.
                  </span>
                  <span className="text-xs font-extrabold text-slate-900 truncate">
                    {s.full_name}
                    {s.nickname ? ` (${s.nickname})` : ''}
                  </span>
                </div>
                <span className={`text-xs font-mono font-black px-2 py-0.5 rounded-lg bg-white shadow-2xs shrink-0 ${tier.text}`}>
                  {format1Dec(ema)}
                </span>
              </div>

              {/* Line 2: Class + Trend + PI */}
              <div className="flex items-center justify-between gap-2 pl-6">
                <span className="text-[10.5px] text-slate-500 font-semibold truncate">
                  {s.class_name || 'Lớp học'}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-black ${
                      isUp
                        ? 'bg-emerald-500/15 text-emerald-700'
                        : isDown
                        ? 'bg-rose-500/15 text-rose-700'
                        : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {isUp ? <TrendingUp size={10} /> : isDown ? <TrendingDown size={10} /> : <Minus size={10} />}
                    <span>{slope > 0 ? `+${format1Dec(slope)}` : format1Dec(slope)}</span>
                  </span>
                  {pi !== null && pi > 0 && (
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-700">
                      PI {format1Dec(pi)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {group.students.length === 0 && (
          <div className="p-4 text-center text-xs text-slate-400">
            Chưa có học sinh nào trong nhóm này
          </div>
        )}
      </div>
    </div>
  );
};
