import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { WeeklyDayLoad, ScoreTierBucket, TrendPoint } from '../types';
import { format1Dec } from '../../../utils';

interface DashboardAnalyticsRowProps {
  weeklyLoad: WeeklyDayLoad[];
  scoreTiers: ScoreTierBucket[];
  recentTrend: TrendPoint[];
  onNavigate: (tab: string) => void;
}

export const DashboardAnalyticsRow: React.FC<DashboardAnalyticsRowProps> = ({
  weeklyLoad,
  scoreTiers,
  recentTrend,
  onNavigate,
}) => {
  const todayIdx = Math.max(0, weeklyLoad.findIndex((d) => d.isToday));
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(todayIdx);

  const activeDay = weeklyLoad[selectedDayIdx] || weeklyLoad[todayIdx];
  const maxDayCount = Math.max(1, ...weeklyLoad.map((d) => d.count));
  const totalScored = scoreTiers.reduce((acc, t) => acc + t.count, 0);

  // Build crisp SVG sparkline coordinates for recent center average score
  const sparkW = 140;
  const sparkH = 38;
  const sparkPts = recentTrend.map((pt, i) => {
    const x = recentTrend.length <= 1 ? sparkW / 2 : 6 + (i / (recentTrend.length - 1)) * (sparkW - 12);
    const minS = 4;
    const maxS = 10;
    const clamped = Math.max(minS, Math.min(maxS, pt.score));
    const y = sparkH - 6 - ((clamped - minS) / (maxS - minS)) * (sparkH - 12);
    return { x, y, score: pt.score, label: pt.label };
  });
  const sparkPath = sparkPts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      {/* Left Card: 7-Day Weekly Teaching Schedule Load */}
      <div className="bg-white border-0 rounded-2xl p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">
            Phân Bổ Ca Học Trong Tuần
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('schedule')}
            className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer border-0 bg-transparent"
          >
            <span>Chi tiết</span>
            <ArrowRight size={13} />
          </button>
        </div>

        {/* Interactive Bar Chart */}
        <div className="grid grid-cols-7 gap-2 items-end h-[142px] pt-4 px-1">
          {weeklyLoad.map((day, idx) => {
            const scaleMax = Math.max(2, maxDayCount);
            const heightPct = day.count > 0 ? Math.max(28, Math.round((day.count / scaleMax) * 100)) : 5;
            const isSelected = idx === (activeDay ? weeklyLoad.indexOf(activeDay) : -1);
            return (
              <button
                key={day.dateStr}
                type="button"
                onMouseEnter={() => setSelectedDayIdx(idx)}
                onClick={() => setSelectedDayIdx(idx)}
                className="flex flex-col items-center justify-end h-full gap-1.5 group cursor-pointer border-0 bg-transparent p-0"
              >
                <span
                  className={`text-[11px] font-mono font-black tabular-nums transition-colors ${
                    day.isToday
                      ? 'text-blue-600'
                      : isSelected
                      ? 'text-slate-900'
                      : day.count > 0
                      ? 'text-slate-600'
                      : 'text-slate-300'
                  }`}
                >
                  {day.count}
                </span>
                <div className="w-full max-w-[30px] h-[84px] flex items-end justify-center">
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-lg transition-all duration-200 ${
                      day.count === 0
                        ? 'bg-slate-200'
                        : day.isToday
                        ? 'bg-blue-600'
                        : isSelected
                        ? 'bg-blue-400'
                        : 'bg-slate-300 group-hover:bg-blue-400'
                    }`}
                  />
                </div>
                <span
                  className={`text-[11px] font-extrabold ${
                    day.isToday
                      ? 'text-blue-600'
                      : isSelected
                      ? 'text-slate-900'
                      : 'text-slate-500'
                  }`}
                >
                  {day.dayLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Day Agenda Summary */}
        {activeDay && (
          <div className="bg-slate-50 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 min-h-[42px]">
            <span className="text-[11px] font-extrabold text-slate-700 shrink-0">
              {activeDay.dayLabel} ({activeDay.shortDate})
            </span>
            {activeDay.classes.length === 0 ? (
              <span className="text-[11px] font-semibold text-slate-400">Không có ca dạy</span>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5 justify-end">
                {activeDay.classes.slice(0, 3).map((cls, i) => (
                  <span
                    key={`${cls.id}-${i}`}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white text-[11px] font-bold text-slate-800 shadow-2xs"
                  >
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cls.color }} />
                    <span className="truncate max-w-[96px]">{cls.name}</span>
                    <span className="font-mono text-[10px] text-slate-400">{cls.time}</span>
                  </span>
                ))}
                {activeDay.classes.length > 3 && (
                  <span className="text-[10px] font-bold text-slate-500">
                    +{activeDay.classes.length - 3}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Card: Academic Tier Distribution + Recent Trend */}
      <div className="bg-white border-0 rounded-2xl p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">
              Phân Bố Học Lực
            </h2>
            {totalScored > 0 && (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                {totalScored} HS
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer border-0 bg-transparent"
          >
            <span>Báo cáo</span>
            <ArrowRight size={13} />
          </button>
        </div>

        {/* Stacked Proportional Bar */}
        <div className="space-y-3">
          <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden flex gap-0.5">
            {scoreTiers.map((t) =>
              t.pct > 0 ? (
                <div
                  key={t.key}
                  style={{ width: `${t.pct}%`, backgroundColor: t.color }}
                  title={`${t.label}: ${t.count} HS (${format1Dec(t.pct)}%)`}
                  className="h-full transition-all duration-300"
                />
              ) : null
            )}
          </div>

          {/* 4 Tier Rows */}
          <div className="grid grid-cols-2 gap-2">
            {scoreTiers.map((t) => (
              <div
                key={t.key}
                className="bg-slate-50 rounded-xl px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-slate-800 block truncate">{t.label}</span>
                    <span className="text-[10px] font-mono font-bold text-slate-400">{t.range}</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-sm font-black font-mono text-slate-900 block leading-none">{t.count}</span>
                  <span className="text-[10px] font-mono font-bold text-slate-500">{format1Dec(t.pct)}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Center Trend Mini-Sparkline Footer */}
        <div className="bg-slate-50 rounded-xl px-3.5 py-2 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-extrabold text-slate-700 block">
              Xu hướng điểm gần đây
            </span>
            <span className="text-[10px] font-semibold text-slate-400">
              {recentTrend.length > 0
                ? `${recentTrend[0].label} đến ${recentTrend[recentTrend.length - 1].label}`
                : 'Chưa có dữ liệu điểm'}
            </span>
          </div>
          {sparkPts.length >= 2 && (
            <svg width={sparkW} height={sparkH} className="shrink-0 overflow-visible">
              <path
                d={sparkPath}
                fill="none"
                stroke="#2563eb"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {sparkPts.length > 0 && (
                <circle
                  cx={sparkPts[sparkPts.length - 1].x}
                  cy={sparkPts[sparkPts.length - 1].y}
                  r="3.5"
                  fill="#2563eb"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              )}
            </svg>
          )}
        </div>
      </div>
    </div>
  );
};
