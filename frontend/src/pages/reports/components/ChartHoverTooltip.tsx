import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { HoveredChartPoint } from '../types';
import { format1Dec, trunc1Dec } from '../../../utils';

interface ChartHoverTooltipProps {
  hoveredPoint: HoveredChartPoint | null;
  chartWidth: number;
  viewportWidth?: number;
  scrollLeft?: number;
  gradeTypesList?: any[];
}

const getScoreTierColor = (score: number) => {
  if (score >= 8.0) return 'text-emerald-600';
  if (score >= 6.5) return 'text-blue-600';
  if (score >= 5.0) return 'text-amber-600';
  return 'text-rose-600';
};

export const ChartHoverTooltip: React.FC<ChartHoverTooltipProps> = ({
  hoveredPoint,
  chartWidth,
  viewportWidth,
  scrollLeft = 0,
  gradeTypesList,
}) => {
  if (!hoveredPoint) return null;

  const pointX = hoveredPoint.x;
  const pointY = hoveredPoint.y;
  const cardWidth = 236;
  const cardHeight = 205;

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  const c1Item = gradeTypesList?.find((g) => g.id === 'check_1');
  const c2Item = gradeTypesList?.find((g) => g.id === 'check_2');
  const hwItem = gradeTypesList?.find((g) => g.id === 'homework');
  const mtItem = gradeTypesList?.find((g) => g.id === 'mock_test');

  const c1Color = c1Item?.color || '#2563eb';
  const c2Color = c2Item?.color || '#7c3aed';
  const hwColor = hwItem?.color || '#059669';
  const mtColor = mtItem?.color || '#d97706';

  const c1Label = c1Item?.label || 'Từ Vựng';
  const c2Label = c2Item?.label || 'Ngữ Pháp';
  const hwLabel = hwItem?.label || 'BTVN';
  const mtLabel = mtItem?.label || 'Luyện Đề';

  if (isMobile) {
    return (
      <div className="sticky top-2 left-2 right-2 mx-2 z-40 pointer-events-none bg-white/95 border-0 px-3 py-1.5 rounded-xl shadow-lg flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-black text-blue-600 truncate">{hoveredPoint.sessionName}</span>
          <span className="text-[10px] text-slate-500 font-mono">({hoveredPoint.fullDate})</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 font-black font-mono text-[11px]">
          {hoveredPoint.check1 > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-slate-100" style={{ color: c1Color }}>
              {c1Label}: {format1Dec(hoveredPoint.check1)}
            </span>
          )}
          {hoveredPoint.check2 > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-slate-100" style={{ color: c2Color }}>
              {c2Label}: {format1Dec(hoveredPoint.check2)}
            </span>
          )}
          {hoveredPoint.homework > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-slate-100" style={{ color: hwColor }}>
              {hwLabel}: {format1Dec(hoveredPoint.homework)}
            </span>
          )}
          {(hoveredPoint.mockTest ?? 0) > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-slate-100" style={{ color: mtColor }}>
              {mtLabel}: {format1Dec(hoveredPoint.mockTest!)}
            </span>
          )}
        </div>
      </div>
    );
  }

  // Position cleanly beside the crosshair and clamp strictly within the visible viewport
  const visibleLeft = scrollLeft + 12;
  const visibleRight = Math.min(chartWidth, scrollLeft + (viewportWidth || chartWidth)) - cardWidth - 12;
  let left = pointX + 16;
  if (left > visibleRight) {
    left = pointX - cardWidth - 16;
  }
  left = Math.max(visibleLeft, Math.min(Math.max(visibleLeft, visibleRight), left));

  let top = pointY - cardHeight / 2;
  if (top < 12) top = 12;

  const c1Weight = (c1Item?.weight ?? 30) / 100;
  const c2Weight = (c2Item?.weight ?? 30) / 100;
  const hwWeight = (hwItem?.weight ?? 5) / 100;
  const mtWeight = (mtItem?.weight ?? 35) / 100;

  let wSum = 0;
  let wTot = 0;
  if (hoveredPoint.check1 > 0) { wSum += hoveredPoint.check1 * c1Weight; wTot += c1Weight; }
  if (hoveredPoint.check2 > 0) { wSum += hoveredPoint.check2 * c2Weight; wTot += c2Weight; }
  if (hoveredPoint.homework > 0) { wSum += hoveredPoint.homework * hwWeight; wTot += hwWeight; }
  if ((hoveredPoint.mockTest ?? 0) > 0) { wSum += hoveredPoint.mockTest! * mtWeight; wTot += mtWeight; }
  const avgVal = wTot > 0 ? trunc1Dec(wSum / wTot) : 0;

  const rows = [
    { label: c1Label, color: c1Color, val: hoveredPoint.check1, fitted: hoveredPoint.fittedC1 },
    { label: c2Label, color: c2Color, val: hoveredPoint.check2, fitted: hoveredPoint.fittedC2 },
    { label: hwLabel, color: hwColor, val: hoveredPoint.homework, fitted: hoveredPoint.fittedHw },
    { label: mtLabel, color: mtColor, val: hoveredPoint.mockTest ?? 0, fitted: hoveredPoint.fittedMt ?? null },
  ];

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
          <span className="text-blue-600 font-extrabold truncate">{hoveredPoint.sessionName}</span>
          <span className="text-[10px] text-slate-500 font-mono bg-slate-100 px-1.5 py-0.5 rounded-md font-semibold shrink-0">
            {hoveredPoint.fullDate}
          </span>
        </div>

        <div className="space-y-1.5 pt-2">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: r.color }} />
                <span className="font-bold text-slate-700 truncate">{r.label}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className={`font-mono font-black ${r.val > 0 ? getScoreTierColor(r.val) : 'text-slate-400'}`}>
                  {r.val > 0 ? format1Dec(r.val) : '-'}
                </span>
                {r.val > 0 && r.fitted !== null && (
                  <span className="text-[10px] font-mono font-semibold text-slate-400">
                    ({format1Dec(r.fitted)})
                  </span>
                )}
              </div>
            </div>
          ))}

          <div className="border-t border-slate-100 pt-2 mt-1 flex items-center justify-between gap-2">
            <span className="text-slate-700 font-extrabold">Điểm TB</span>
            <span className={`font-mono font-black text-sm shrink-0 ${avgVal > 0 ? getScoreTierColor(avgVal) : 'text-slate-400'}`}>
              {avgVal > 0 ? format1Dec(avgVal) : '-'}
            </span>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
