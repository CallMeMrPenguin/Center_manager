import React from 'react';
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
  return (
    <div className="pt-5 border-t border-slate-100 space-y-4 select-none font-sans">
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

      {/* 3. STRAIGHT TO CONCLUSION */}
      <div className="space-y-3 pt-1">
        <p className="text-sm font-bold text-slate-900 leading-relaxed">
          {evaluation.conclusion.overviewSummary}
        </p>

        {evaluation.conclusion.dispersionWarning && (
          <div className="border-l-2 border-amber-500 pl-3 py-0.5">
            <p className="text-xs sm:text-sm font-semibold text-slate-700 leading-relaxed">
              {evaluation.conclusion.dispersionWarning}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
