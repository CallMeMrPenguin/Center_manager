import React, { useState, useRef, useEffect } from 'react';
import { Info, X } from 'lucide-react';
import { DistributionDetailedEvaluation, DistributionBand } from '../utils/distributionAnalytics';

interface DistributionCommentaryCardProps {
  evaluation: DistributionDetailedEvaluation;
  distributionRating: string;
  bands?: DistributionBand[];
}

export const DistributionCommentaryCard: React.FC<DistributionCommentaryCardProps> = ({
  evaluation,
  distributionRating,
  bands,
}) => {
  const [activeTooltipId, setActiveTooltipId] = useState<string | null>(null);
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

  return (
    <div
      ref={containerRef}
      className="pt-5 border-t border-slate-100 space-y-5 select-none relative font-sans"
    >
      {/* 1. SECTION TITLE & RATING BADGE */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-sm font-black uppercase text-slate-900 tracking-wider">
          Đánh giá phổ điểm
        </h4>
        <span className="px-3 py-1 rounded-lg text-xs font-black bg-blue-50 text-blue-700 border-0">
          {distributionRating}
        </span>
      </div>

      {/* 2. SCORE TIER PILLS */}
      {bands && bands.length >= 4 && (
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="px-3 py-1 rounded-xl text-rose-700 bg-rose-50">
            Yếu &lt;5.0 ({bands[0].pct}%)
          </span>
          <span className="px-3 py-1 rounded-xl text-amber-700 bg-amber-50">
            TB 5.0-6.4 ({bands[1].pct}%)
          </span>
          <span className="px-3 py-1 rounded-xl text-cyan-700 bg-cyan-50">
            Khá 6.5-7.9 ({bands[2].pct}%)
          </span>
          <span className="px-3 py-1 rounded-xl text-emerald-700 bg-emerald-50">
            Giỏi ≥8.0 ({bands[3].pct}%)
          </span>
        </div>
      )}

      {/* 3. POINT-BY-POINT METRICS */}
      <div className="space-y-0.5 divide-y divide-slate-100">
        {evaluation.metrics.map((item) => {
          const isTooltipActive = activeTooltipId === item.id;

          return (
            <div
              key={item.id}
              className="py-2.5 flex items-start justify-between gap-3 relative group"
            >
              <div className="flex items-start gap-2.5 min-w-0 pr-2">
                <span
                  className="w-2 h-2 rounded-full shrink-0 mt-1.5"
                  style={{ backgroundColor: item.color }}
                />
                <p className="text-xs sm:text-sm font-medium text-slate-700 leading-relaxed">
                  {item.text}
                </p>
              </div>

              {/* Info Popover Button */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTooltipId(isTooltipActive ? null : item.id)}
                  className={`p-1.5 rounded-lg transition cursor-pointer border-0 ${
                    isTooltipActive
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100 bg-transparent'
                  }`}
                  title={`Giải thích chi tiết về ${item.label}`}
                >
                  <Info size={13} />
                </button>

                {isTooltipActive && (
                  <div className="absolute right-0 top-full mt-2 z-50 w-72 sm:w-80 p-3.5 rounded-2xl bg-white border-0 text-xs shadow-[0_12px_32px_rgba(15,23,42,0.14),0_2px_8px_rgba(15,23,42,0.06)] space-y-2">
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
                    <div className="border-t border-slate-100 pt-2 space-y-1 font-mono text-[10px]">
                      <div className="text-blue-700 font-bold">
                        {item.tooltipFormula}
                      </div>
                      <div className="text-slate-500 font-sans">
                        {item.tooltipImpact}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 4. NHẬN XÉT CHUNG & CẦN CỦNG CỐ */}
      <div className="space-y-3 pt-3 border-t border-slate-100">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-1">
            Nhận xét chung
          </span>
          <p className="text-sm font-bold text-slate-900 leading-relaxed">
            {evaluation.conclusion.overviewSummary}
          </p>
        </div>

        {evaluation.conclusion.dispersionWarning && (
          <div className="border-l-2 border-amber-500 pl-3 py-0.5">
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-600 block mb-0.5">
              Trọng tâm củng cố
            </span>
            <p className="text-xs sm:text-sm font-semibold text-slate-700 leading-relaxed">
              {evaluation.conclusion.dispersionWarning}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
