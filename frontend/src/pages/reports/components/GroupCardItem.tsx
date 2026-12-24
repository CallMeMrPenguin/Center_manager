import React from 'react';
import { getStudentTier } from '../types';
import { format1Dec } from '../../../utils';
import { computeStudentOverallScore } from '../utils';

interface GroupCardItemProps {
  group: any;
  onSelectRankingStudent?: (studentId: number) => void;
}

export const GroupCardItem: React.FC<GroupCardItemProps> = ({
  group,
  onSelectRankingStudent,
}) => {
  return (
    <div className="rounded-2xl bg-white overflow-hidden flex flex-col min-h-[250px] max-h-[340px] shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] border-0">
      {/* Crisp top color bar */}
      <div className="h-1 w-full shrink-0" style={{ backgroundColor: group.accentColor || '#2563eb' }} />

      {/* Clean Header */}
      <div className="px-4 pt-3.5 pb-3 border-b border-slate-100 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <h4 className="text-sm font-black text-slate-900 truncate">{group.title}</h4>
            <span className="text-[11px] font-bold text-slate-400 shrink-0">{group.subtitle}</span>
          </div>
          <span className={`text-[11px] font-mono font-black px-2.5 py-0.5 rounded-full shrink-0 ${group.badgeCls}`}>
            {group.students.length} HS
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px]">
          <p className="text-slate-600 font-medium leading-snug line-clamp-2 min-w-0">
            {group.pedagogyAdvice}
          </p>
          {group.students.length > 0 && (
            <div className="flex items-center gap-2 font-mono text-[10.5px] text-slate-500 shrink-0 bg-slate-50 px-2 py-1 rounded-lg">
              <span>TB <strong className="text-slate-900">{format1Dec(group.avgEma)}</strong></span>
              <span>σ <strong className="text-slate-900">{format1Dec(group.groupSd)}</strong></span>
            </div>
          )}
        </div>
      </div>

      {/* Student Rows */}
      {group.students.length === 0 ? (
        <div className="flex-1 flex items-center justify-center px-4 py-6 text-center text-xs font-medium text-slate-400">
          Chưa có học sinh
        </div>
      ) : (
        <div className="flex-1 min-h-0 divide-y divide-slate-100 overflow-y-auto scrollbar-thin">
          {group.students.map((s: any, sIdx: number) => {
            const score = computeStudentOverallScore(s) || Number(s.ema_level || 0);
            const tier = getStudentTier(score);
            const slope = Number(s.trend_slope || 0);
            const isUp = slope > 0.05;
            const isDown = slope < -0.05;
            const pi = s.performance_index ? Number(s.performance_index) : null;

            return (
              <div
                key={s.student_id || sIdx}
                onClick={() => onSelectRankingStudent?.(s.student_id)}
                className="px-4 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-[11px] font-mono font-bold text-slate-400 w-4 shrink-0 text-right">
                    {sIdx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 truncate">
                      {s.full_name}
                      {s.nickname ? ` (${s.nickname})` : ''}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-[10.5px] font-mono">
                      <span
                        className={`font-bold ${
                          isUp ? 'text-emerald-600' : isDown ? 'text-rose-600' : 'text-slate-400'
                        }`}
                      >
                        {slope > 0 ? `+${format1Dec(slope)}` : format1Dec(slope)}/buổi
                      </span>
                      {pi !== null && pi > 0 && (
                        <span className="text-slate-400 font-semibold">
                          PI {format1Dec(pi)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="w-8 h-8 flex items-center justify-center shrink-0 overflow-visible">
                    <img
                      src={tier.badge}
                      alt={tier.name}
                      className={`w-8 h-8 object-contain shrink-0 ${tier.scale || ''}`}
                    />
                  </div>
                  <span className={`text-xs font-mono font-black px-2 py-0.5 rounded-lg ${tier.bg} ${tier.text}`}>
                    {format1Dec(score)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
