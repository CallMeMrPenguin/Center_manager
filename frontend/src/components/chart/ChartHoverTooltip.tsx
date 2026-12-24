import React from 'react';
import { format1Dec, trunc1Dec } from '../../utils';

export interface ChartDataPoint {
  x: number;
  y: number;
  sessionName: string;
  fullDate: string;
  check1?: number;
  check2?: number;
  homework?: number;
  average?: number;
}

export interface ChartHoverTooltipProps {
  hoveredPoint: ChartDataPoint | null;
  chartWidth: number;
  gradeLabels?: {
    check1?: string;
    check2?: string;
    homework?: string;
  };
}

export const ChartHoverTooltip: React.FC<ChartHoverTooltipProps> = ({
  hoveredPoint,
  chartWidth,
  gradeLabels = { check1: 'Từ Vựng', check2: 'Ngữ Pháp', homework: 'BTVN' },
}) => {
  if (!hoveredPoint) return null;

  const pointX = hoveredPoint.x;
  const pointY = hoveredPoint.y;
  const cardWidth = 230;

  const isNearRightEdge = pointX + cardWidth + 24 > chartWidth;
  const leftPosition = isNearRightEdge ? Math.max(12, pointX - cardWidth - 16) : pointX + 16;
  const topPosition = Math.max(12, pointY - 60);

  return (
    <div
      className="absolute z-40 pointer-events-none bg-white border-0 rounded-2xl p-3.5 shadow-[0_12px_32px_rgba(15,23,42,0.14),0_2px_8px_rgba(15,23,42,0.06)] w-[236px] transition-all duration-75 text-xs font-sans select-none"
      style={{ left: leftPosition, top: topPosition }}
    >
      <div className="font-black text-slate-900 border-b border-slate-100 pb-2 flex items-center justify-between gap-2">
        <span className="text-blue-600 font-extrabold truncate">{hoveredPoint.sessionName}</span>
        <span className="text-[10px] text-slate-500 font-mono bg-slate-100 px-1.5 py-0.5 rounded-md font-semibold shrink-0">
          {hoveredPoint.fullDate}
        </span>
      </div>

      <div className="space-y-1.5 pt-2">
        {hoveredPoint.check1 !== undefined && hoveredPoint.check1 > 0 && (
          <div className="flex justify-between items-center gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 rounded-full shrink-0 bg-blue-600" />
              <span className="font-bold text-slate-700 truncate">{gradeLabels.check1}</span>
            </div>
            <span className="font-mono font-black text-blue-600 shrink-0">{format1Dec(hoveredPoint.check1)}</span>
          </div>
        )}
        {hoveredPoint.check2 !== undefined && hoveredPoint.check2 > 0 && (
          <div className="flex justify-between items-center gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 rounded-full shrink-0 bg-violet-600" />
              <span className="font-bold text-slate-700 truncate">{gradeLabels.check2}</span>
            </div>
            <span className="font-mono font-black text-violet-600 shrink-0">{format1Dec(hoveredPoint.check2)}</span>
          </div>
        )}
        {hoveredPoint.homework !== undefined && hoveredPoint.homework > 0 && (
          <div className="flex justify-between items-center gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 rounded-full shrink-0 bg-emerald-600" />
              <span className="font-bold text-slate-700 truncate">{gradeLabels.homework}</span>
            </div>
            <span className="font-mono font-black text-emerald-600 shrink-0">{format1Dec(hoveredPoint.homework)}</span>
          </div>
        )}
        {hoveredPoint.average !== undefined && (
          <div className="border-t border-slate-100 pt-2 mt-1 flex items-center justify-between gap-2">
            <span className="text-slate-700 font-extrabold">Điểm TB</span>
            <span className="font-mono font-black text-sm text-amber-600 shrink-0">{trunc1Dec(hoveredPoint.average)}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChartHoverTooltip;
