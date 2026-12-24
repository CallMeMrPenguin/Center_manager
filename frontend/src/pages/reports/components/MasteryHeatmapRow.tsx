import React from 'react';
import { format1Dec } from '../../../utils';
import {
  HeatmapStudent,
  HeatmapUnit,
  ParsedHeatmapUnit,
  StudentUnitData,
  getBadgeStyle,
} from './heatmapUtils';

interface MasteryHeatmapRowProps {
  student: HeatmapStudent;
  idx: number;
  stAvg: number | null;
  parsedUnits: ParsedHeatmapUnit[];
  isRowHovered: boolean;
  hoveredUnitKey: string | null;
  onRowEnter: (studentId: number) => void;
  onSelectStudent?: (studentId: number) => void;
  onCellEnter: (
    e: React.MouseEvent<HTMLElement>,
    student: HeatmapStudent,
    unit: HeatmapUnit,
    colKey: string,
    data?: StudentUnitData
  ) => void;
  onCellLeave: () => void;
}

export const MasteryHeatmapRow: React.FC<MasteryHeatmapRowProps> = React.memo(
  ({
    student,
    idx,
    stAvg,
    parsedUnits,
    isRowHovered,
    hoveredUnitKey,
    onRowEnter,
    onSelectStudent,
    onCellEnter,
    onCellLeave,
  }) => {
    const avgStyle = getBadgeStyle(stAvg ?? undefined);
    const rowBg = isRowHovered
      ? 'bg-blue-50/70'
      : idx % 2 === 1
      ? 'bg-slate-50/40'
      : 'bg-white';
    const stickyBg = isRowHovered
      ? 'bg-[#eff6ff]'
      : idx % 2 === 1
      ? 'bg-[#f8fafc]'
      : 'bg-white';

    return (
      <tr onMouseEnter={() => onRowEnter(student.student_id)} className={rowBg}>
        <td
          className={`sticky left-0 z-20 ${stickyBg} border-b border-slate-100 px-2 py-2 text-center font-mono font-bold text-slate-400`}
        >
          {idx + 1}
        </td>

        <td
          onClick={() => onSelectStudent?.(student.student_id)}
          className={`sticky left-[44px] z-20 ${stickyBg} border-b border-slate-100 px-3 py-2 cursor-pointer group`}
        >
          <div className="font-extrabold text-slate-900 group-hover:text-blue-600 text-xs truncate max-w-[164px]">
            {student.student_name}
            {student.nickname ? (
              <span className="text-blue-600 font-bold ml-1">({student.nickname})</span>
            ) : null}
          </div>
        </td>

        <td
          className={`sticky left-[228px] z-20 ${stickyBg} border-b border-slate-100 px-1.5 py-1.5 text-center shadow-[4px_0_8px_-4px_rgba(15,23,42,0.08)]`}
        >
          <span
            className={`inline-flex items-center justify-center w-11 h-7 rounded-lg font-mono text-xs ${avgStyle.badgeClass}`}
          >
            {stAvg !== null ? format1Dec(stAvg) : '-'}
          </span>
        </td>

        {parsedUnits.map(({ unit, colKey }) => {
          const uData = student.units?.[colKey] || student.units?.[unit.unit_key];
          const ema = uData?.ema_score;
          const style = getBadgeStyle(ema);
          const isColHovered = hoveredUnitKey === colKey;
          const isTarget = isRowHovered && isColHovered;

          return (
            <td
              key={colKey}
              onMouseEnter={(e) => onCellEnter(e, student, unit, colKey, uData)}
              onMouseLeave={onCellLeave}
              className={`border-b border-slate-100 px-1.5 py-1.5 text-center ${
                isTarget ? 'bg-blue-100/60' : isColHovered ? 'bg-blue-50/50' : ''
              }`}
            >
              <span
                className={`inline-flex items-center justify-center w-12 h-7 rounded-lg font-mono text-xs ${
                  isTarget ? 'scale-105' : ''
                } ${style.badgeClass}`}
              >
                {ema !== undefined && ema !== null && ema >= 0 ? format1Dec(ema) : '-'}
              </span>
            </td>
          );
        })}
      </tr>
    );
  }
);
