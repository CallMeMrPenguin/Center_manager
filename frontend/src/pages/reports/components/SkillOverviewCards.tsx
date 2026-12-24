import React from 'react';
import { format1Dec } from '../../../utils';
import { getMasteryRateStyle, useMasteryRateColors } from './heatmapUtils';

interface SkillStats {
  vocab_avg: number;
  grammar_avg: number;
  mixed_avg: number;
  mastered_count: number;
  partial_count: number;
  regressed_count: number;
  not_yet_count: number;
  total_instances: number;
  mastery_rate: number;
}

interface SkillOverviewCardsProps {
  stats: SkillStats;
  remedialStudentCount?: number;
}

export const SkillOverviewCards: React.FC<SkillOverviewCardsProps> = ({
  stats,
  remedialStudentCount,
}) => {
  const masteryColorConfig = useMasteryRateColors();
  const masteryRateStyle = getMasteryRateStyle(stats.mastery_rate, masteryColorConfig);

  const getScoreBadge = (score: number) => {
    if (score >= 8.0) return { label: 'Nắm Vững', color: 'text-emerald-700 bg-emerald-50' };
    if (score >= 6.5) return { label: 'Khá Ổn Định', color: 'text-blue-700 bg-blue-50' };
    if (score >= 5.0) return { label: 'Trung Bình', color: 'text-amber-700 bg-amber-50' };
    return { label: 'Cần Củng Cố', color: 'text-rose-700 bg-rose-50' };
  };

  const vocabBadge = getScoreBadge(stats.vocab_avg);
  const grammarBadge = getScoreBadge(stats.grammar_avg);
  const attentionCount = remedialStudentCount ?? stats.not_yet_count + stats.regressed_count;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 select-none">
      {/* 1. Từ Vựng */}
      <div className="bg-white border-0 p-4 rounded-2xl shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-black uppercase text-blue-600 tracking-wider">
            Từ Vựng TB
          </span>
          {stats.vocab_avg > 0 && (
            <span className={`text-[10.5px] font-extrabold px-2 py-0.5 rounded-full ${vocabBadge.color}`}>
              {vocabBadge.label}
            </span>
          )}
        </div>
        <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight font-mono tabular-nums">
          {stats.vocab_avg > 0 ? format1Dec(stats.vocab_avg) : '–'}
          {stats.vocab_avg > 0 && <span className="text-xs font-bold text-slate-400 ml-1">/ 10</span>}
        </div>
      </div>

      {/* 2. Ngữ Pháp */}
      <div className="bg-white border-0 p-4 rounded-2xl shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-black uppercase text-purple-600 tracking-wider">
            Ngữ Pháp TB
          </span>
          {stats.grammar_avg > 0 && (
            <span className={`text-[10.5px] font-extrabold px-2 py-0.5 rounded-full ${grammarBadge.color}`}>
              {grammarBadge.label}
            </span>
          )}
        </div>
        <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight font-mono tabular-nums">
          {stats.grammar_avg > 0 ? format1Dec(stats.grammar_avg) : '–'}
          {stats.grammar_avg > 0 && <span className="text-xs font-bold text-slate-400 ml-1">/ 10</span>}
        </div>
      </div>

      {/* 3. Tỷ Lệ Nắm Vững */}
      <div className="bg-white border-0 p-4 rounded-2xl shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-black uppercase text-emerald-600 tracking-wider">
            Tỷ Lệ Nắm Vững
          </span>
          <span className={`text-[10.5px] font-extrabold px-2 py-0.5 rounded-full ${masteryRateStyle.badgeClass}`}>
            {stats.mastered_count} đạt
          </span>
        </div>
        <div className="space-y-1.5">
          <div className={`text-2xl sm:text-3xl font-black tracking-tight font-mono tabular-nums ${masteryRateStyle.textColor}`}>
            {stats.mastery_rate}%
          </div>
          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${masteryRateStyle.barColor}`}
              style={{ width: `${Math.min(100, Math.max(0, stats.mastery_rate))}%` }}
            />
          </div>
        </div>
      </div>

      {/* 4. Cần Phụ Đạo */}
      <div className="bg-white border-0 p-4 rounded-2xl shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-black uppercase text-rose-600 tracking-wider">
            Cần Phụ Đạo
          </span>
          {stats.regressed_count > 0 && (
            <span className="text-[10.5px] font-extrabold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">
              {stats.regressed_count} giảm
            </span>
          )}
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight font-mono tabular-nums">
            {attentionCount}
          </span>
          <span className="text-xs font-bold text-slate-400">
            {remedialStudentCount !== undefined ? 'học sinh' : 'lượt'}
          </span>
        </div>
      </div>
    </div>
  );
};
