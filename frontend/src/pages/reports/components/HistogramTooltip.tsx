import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { DistributionScoreBin } from '../utils/distributionAnalytics';

interface HistogramTooltipProps {
  hoveredBin: DistributionScoreBin;
  mousePos: { x: number; y: number };
  svgWidth: number;
  height: number;
}

const getBandTextColor = (bandId: string) => {
  if (bandId === 'excellent') return 'text-emerald-600';
  if (bandId === 'good') return 'text-blue-600';
  if (bandId === 'average') return 'text-amber-600';
  return 'text-rose-600';
};

export const HistogramTooltip: React.FC<HistogramTooltipProps> = ({
  hoveredBin,
  mousePos,
  svgWidth,
  height,
}) => {
  const cardWidth = 236;
  const cardHeight = 165;

  let left = mousePos.x + 16;
  if (left + cardWidth > svgWidth - 12) {
    left = Math.max(12, mousePos.x - cardWidth - 16);
  }
  let top = mousePos.y - cardHeight / 2;
  if (top < 12) top = 12;
  if (top > height - cardHeight - 12) top = Math.max(12, height - cardHeight - 12);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ duration: 0.12, ease: 'easeOut' }}
        className="absolute z-40 pointer-events-none bg-white border-0 p-3.5 rounded-2xl shadow-[0_12px_32px_rgba(15,23,42,0.14),0_2px_8px_rgba(15,23,42,0.06)] text-xs font-sans select-none"
        style={{ left: `${left}px`, top: `${top}px`, width: `${cardWidth}px` }}
      >
        <div className="font-black text-slate-900 border-b border-slate-100 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: hoveredBin.color }}
            />
            <span className="text-blue-600 font-extrabold truncate">{hoveredBin.rangeLabel}</span>
          </div>
          <span className="text-[10px] text-slate-600 font-mono bg-slate-100 px-1.5 py-0.5 rounded-md font-bold shrink-0">
            {hoveredBin.pct}%
          </span>
        </div>

        <div className="space-y-1.5 pt-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-700">Số lượng</span>
            <span className={`font-mono font-black ${getBandTextColor(hoveredBin.bandId)}`}>
              {hoveredBin.count} học sinh
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-700">Tỷ lệ phổ điểm</span>
            <span className="font-mono font-black text-slate-900">{hoveredBin.pct}%</span>
          </div>

          {hoveredBin.studentNames && hoveredBin.studentNames.length > 0 && (
            <div className="border-t border-slate-100 pt-2 mt-1 space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Học sinh tiêu biểu
              </span>
              <p className="text-[11px] font-semibold text-slate-700 leading-snug line-clamp-2">
                {hoveredBin.studentNames.slice(0, 4).join(', ')}
                {hoveredBin.studentNames.length > 4 ? ` (+${hoveredBin.studentNames.length - 4})` : ''}
              </p>
            </div>
          )}

          <div className="border-t border-slate-100 pt-2 mt-1 text-[10px] font-semibold text-slate-400">
            Nhấn cột để lọc bảng xếp hạng
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
