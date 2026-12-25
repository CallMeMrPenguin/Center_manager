import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Info, X } from 'lucide-react';
import { generateAcademicInsights } from '../utils/academicInsightEngine';
import { format1Dec } from '../../../utils';

interface InsightCommentaryProps {
  stats: any;
  engine: any;
  hasSelectedStudent: boolean;
  selectedStudentObj?: any;
  selectedClassId: string;
  classes?: any[];
  filteredRankings: any[];
  distributionStats?: any;
  gradeTypesList?: any[];
}

export const InsightCommentary: React.FC<InsightCommentaryProps> = React.memo(({
  stats,
  engine,
  hasSelectedStudent,
  selectedStudentObj,
  selectedClassId,
  classes = [],
  filteredRankings = [],
  distributionStats,
  gradeTypesList = [],
}) => {
  const [activeTooltipId, setActiveTooltipId] = useState<string | null>(null);
  const [detailed, setDetailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close floating tooltip when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setActiveTooltipId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const report = useMemo(() => {
    return generateAcademicInsights({
      stats,
      engine,
      hasSelectedStudent,
      selectedStudentObj,
      selectedClassId,
      classes,
      filteredRankings,
      distributionStats,
      gradeTypesList,
    });
  }, [
    stats,
    engine,
    hasSelectedStudent,
    selectedStudentObj,
    selectedClassId,
    classes,
    filteredRankings,
    distributionStats,
    gradeTypesList,
  ]);

  if (!report || report.metrics.length === 0) return null;

  return (
    <div
      ref={containerRef}
      className="bg-white dark:bg-[#141417] border-0 rounded-2xl p-6 shadow-sm dark:shadow-xl space-y-6 select-none relative animate-cascade-3 font-sans transition-colors duration-200"
    >
      {/* 1. HEADER TITLE & RATING BADGE */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/5">
        <div className="flex flex-wrap items-center gap-3">
          <h4 className="text-sm font-black uppercase text-slate-900 dark:text-white tracking-wider">
            ĐÁNH GIÁ
          </h4>
          {/* Rating Badge (Hidden when viewing All Classes) */}
          {report.overallBadge && selectedClassId !== 'all' && Boolean(selectedClassId) && (
            <span
              className="px-3 py-1 rounded-lg text-xs font-black border-0 shadow-2xs"
              style={{
                backgroundColor: `${report.badgeColor}15`,
                color: report.badgeColor,
              }}
            >
              {report.overallBadge}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Prediction badges (shown in Detailed mode) */}
          {detailed && engine && (
            <>
              {Number(engine.pred_c1) > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-extrabold border-0">
                  Dự đoán Từ vựng: {format1Dec(engine.pred_c1)}
                </span>
              )}
              {Number(engine.pred_c2) > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 font-extrabold border-0">
                  Dự đoán Ngữ pháp: {format1Dec(engine.pred_c2)}
                </span>
              )}
              {Number(engine.pred_hw) > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-extrabold border-0">
                  Dự đoán BTVN: {format1Dec(engine.pred_hw)}
                </span>
              )}
              {Number(engine.pred_mt ?? engine.pred_mock_test) > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-extrabold border-0">
                  Dự đoán Luyện đề: {format1Dec(engine.pred_mt ?? engine.pred_mock_test)}
                </span>
              )}
            </>
          )}

          {/* Toggle button: Chi tiết (OFF = simplified conclusion, ON = full breakdown) */}
          <button
            type="button"
            onClick={() => {
              setDetailed((v) => !v);
              setActiveTooltipId(null);
            }}
            aria-pressed={detailed}
            className={`inline-flex items-center gap-2 h-8 px-3 rounded-xl text-xs font-bold border-0 transition cursor-pointer ${
              detailed
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <span>Chi tiết</span>
            <span
              className={`w-6 h-3.5 rounded-full relative transition-colors ${
                detailed ? 'bg-white/30' : 'bg-slate-300'
              }`}
            >
              <span
                className={`absolute top-0.5 w-2.5 h-2.5 rounded-full bg-white transition-all ${
                  detailed ? 'left-3' : 'left-0.5'
                }`}
              />
            </span>
          </button>
        </div>
      </div>

      {/* 2. POINT-BY-POINT METRIC BREAKDOWN (Only shown when Chi tiết is ON) */}
      {detailed && (
      <div className="space-y-0.5 divide-y divide-slate-100 dark:divide-white/5">
        {report.metrics.map((item) => {
          const isTooltipActive = activeTooltipId === item.id;

          return (
            <div
              key={item.id}
              className="py-2.5 flex items-start justify-between gap-3 relative group"
            >
              <div className="flex items-start gap-3 min-w-0 pr-2">
                {/* Glowing Indicator Dot */}
                <span
                  className="w-2 h-2 rounded-full shrink-0 mt-1.5 shadow-[0_0_8px_rgba(255,255,255,0.4)]"
                  style={{ backgroundColor: item.dotColor }}
                />
                <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">
                  {item.text}
                </p>
              </div>

              {/* Info Popover Button */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTooltipId(isTooltipActive ? null : item.id)}
                  className={`p-1.5 rounded-lg transition cursor-pointer ${
                    isTooltipActive
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10'
                  }`}
                  title={`Giải thích chi tiết về ${item.label}`}
                >
                  <Info size={13} />
                </button>

                {/* Floating Popover Card (Line Graph standard UI) */}
                {isTooltipActive && (
                  <div className="absolute right-0 top-full mt-2 z-50 w-72 sm:w-80 p-3.5 rounded-2xl bg-white border-0 text-xs shadow-[0_12px_32px_rgba(15,23,42,0.14),0_2px_8px_rgba(15,23,42,0.06)] space-y-2 animate-in fade-in zoom-in-95 duration-150">
                    <div className="flex items-center justify-between gap-2 text-blue-600 font-extrabold border-b border-slate-100 pb-2">
                      <span className="text-xs truncate">
                        {item.tooltipTitle}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTooltipId(null)}
                        className="text-slate-400 hover:text-slate-700 cursor-pointer border-0 bg-transparent shrink-0"
                      >
                        <X size={13} />
                      </button>
                    </div>
                    <p className="text-slate-600 leading-relaxed text-[11px] font-medium">
                      {item.tooltipDesc}
                    </p>
                    {item.tooltipFormula && (
                      <div className="border-t border-slate-100 pt-2 space-y-1 font-mono text-[10px]">
                        <div className="text-blue-700 font-bold">
                          {item.tooltipFormula}
                        </div>
                        {item.tooltipImpact && (
                          <div className="text-slate-500 font-sans">
                            {item.tooltipImpact}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* 3. KẾT LUẬN */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-black uppercase tracking-wider text-amber-500 dark:text-amber-400">
            KẾT LUẬN
          </span>
        </div>

        <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 leading-relaxed">
          {report.conclusion.overviewSummary}
        </p>

        <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 leading-relaxed border-l-2 border-indigo-500/80 pl-3.5 py-0.5">
          {report.conclusion.riskAlert}
        </p>
      </div>
    </div>
  );
});
