import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  HeatmapUnit,
  HeatmapStudent,
  StudentUnitData,
  resolveFullUnitInfo,
  getBadgeStyle,
  getStatusBadge,
  getMasteryRateStyle,
  MasteryColorSettings,
} from './heatmapUtils';
import { format1Dec } from '../../../utils';

export interface TargetRect {
  left: number;
  top: number;
  width: number;
  height: number;
  bottom: number;
}

export interface HoveredColState {
  unit: HeatmapUnit;
  targetRect: TargetRect;
  grade?: string;
}

export interface HoveredCellState {
  student: HeatmapStudent;
  unit: HeatmapUnit;
  data?: StudentUnitData;
  targetRect: TargetRect;
  grade?: string;
}

interface MasteryTooltipProps {
  hoveredCol: HoveredColState | null;
  hoveredCell: HoveredCellState | null;
  masteryColorConfig?: MasteryColorSettings;
}

const CARD_WIDTH = 256;

function computeTooltipPos(targetRect: TargetRect, width: number, height: number) {
  const windowWidth = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const windowHeight = typeof window !== 'undefined' ? window.innerHeight : 800;

  const spaceRight = windowWidth - (targetRect.left + targetRect.width + 14);
  const spaceLeft = targetRect.left - 14;

  let left: number;
  if (spaceRight >= width) {
    left = targetRect.left + targetRect.width + 14;
  } else if (spaceLeft >= width) {
    left = targetRect.left - width - 14;
  } else {
    left = Math.max(12, Math.min(windowWidth - width - 12, targetRect.left + targetRect.width / 2 - width / 2));
  }

  let top = targetRect.top - 6;
  if (top + height > windowHeight - 16) top = windowHeight - height - 16;
  if (top < 16) top = 16;

  return { left, top };
}

/**
 * Unified tooltip card matching the Line Graph standard (ChartHoverTooltip.tsx):
 * Borderless flat white card, soft layered elevation shadow, clean header divider & key-value metric rows.
 */
export const MasteryTooltip: React.FC<MasteryTooltipProps> = ({
  hoveredCol,
  hoveredCell,
  masteryColorConfig,
}) => {
  if (typeof document === 'undefined') return null;

  // 1. Column Header Tooltip
  if (hoveredCol) {
    const { unit, targetRect, grade } = hoveredCol;
    const unitInfo = resolveFullUnitInfo(unit.unit_key, unit.unit_name, grade, unit.skill, unit.grammar_topic);
    const scoreStyle = getBadgeStyle(unit.avg_score);
    const rateStyle = getMasteryRateStyle(unit.mastery_pct, masteryColorConfig);
    const isGrammar = unit.skill === 'grammar';
    const { left, top } = computeTooltipPos(targetRect, CARD_WIDTH, 210);
    const topicTitle = isGrammar
      ? unitInfo.grammarTopic || unitInfo.grammarSummaryVi || 'Ngữ pháp trọng tâm'
      : unitInfo.unitName || 'Từ vựng';

    return createPortal(
      <AnimatePresence>
        <motion.div
          key={`col-${unit.unit_id || unit.unit_key}`}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.12, ease: 'easeOut' }}
          style={{ position: 'fixed', left: `${left}px`, top: `${top}px`, width: `${CARD_WIDTH}px`, pointerEvents: 'none' }}
          className="z-50 pointer-events-none bg-white border-0 p-3.5 rounded-2xl shadow-[0_12px_32px_rgba(15,23,42,0.14),0_2px_8px_rgba(15,23,42,0.06)] text-xs font-sans select-none"
        >
          <div className="font-black text-slate-900 border-b border-slate-100 pb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: isGrammar ? '#7c3aed' : '#2563eb' }}
              />
              <span className="text-blue-600 font-extrabold truncate">{unit.unit_key}</span>
            </div>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md font-bold shrink-0 ${
                isGrammar ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'
              }`}
            >
              {isGrammar ? 'Ngữ Pháp' : 'Từ Vựng'}
            </span>
          </div>

          <div className="space-y-1.5 pt-2">
            <div className="font-bold text-slate-800 leading-snug line-clamp-2">{topicTitle}</div>
            {!isGrammar && unitInfo.vietnameseTitle && (
              <div className="text-[11px] font-medium text-slate-500 leading-tight">{unitInfo.vietnameseTitle}</div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="font-bold text-slate-700">Điểm TB lớp</span>
              <span className={`font-mono font-black ${scoreStyle.textColor}`}>
                {format1Dec(unit.avg_score)} / 10
              </span>
            </div>

            {unit.mastery_pct !== undefined && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-700">Tỷ lệ nắm vững</span>
                  <span className={`font-mono font-black ${rateStyle.textColor}`}>
                    {unit.mastery_pct}%
                    {unit.mastered_count !== undefined && unit.student_count !== undefined
                      ? ` (${unit.mastered_count}/${unit.student_count})`
                      : ''}
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${rateStyle.barColor}`}
                    style={{ width: `${Math.min(100, Math.max(0, unit.mastery_pct))}%` }}
                  />
                </div>
              </>
            )}

            <div className="border-t border-slate-100 pt-2 mt-1 flex items-center justify-between gap-2">
              <span className="text-slate-700 font-extrabold">Mức độ</span>
              <span className={`text-[10.5px] font-extrabold px-2 py-0.5 rounded-md ${rateStyle.badgeClass}`}>
                {rateStyle.label}
              </span>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>,
      document.body
    );
  }

  // 2. Student Cell Tooltip
  if (hoveredCell) {
    const { student, unit, data, targetRect, grade } = hoveredCell;
    const unitInfo = resolveFullUnitInfo(
      unit.unit_key,
      unit.unit_name || data?.unit_name,
      grade || student.grade,
      unit.skill,
      unit.grammar_topic || data?.grammar_topic
    );
    const isGrammar = unit.skill === 'grammar';
    const hasData = Boolean(data && data.ema_score !== undefined && data.ema_score >= 0);
    const scoreStyle = hasData ? getBadgeStyle(data?.ema_score) : null;
    const statusInfo = getStatusBadge(data?.mastery_status, data?.ema_score);
    const { left, top } = computeTooltipPos(targetRect, CARD_WIDTH, 215);
    const topicTitle = isGrammar
      ? unitInfo.grammarTopic || unitInfo.grammarSummaryVi || unitInfo.unitName
      : unitInfo.unitName || 'Từ vựng';

    return createPortal(
      <AnimatePresence>
        <motion.div
          key={`cell-${student.student_id}-${unit.unit_id || unit.unit_key}`}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.12, ease: 'easeOut' }}
          style={{ position: 'fixed', left: `${left}px`, top: `${top}px`, width: `${CARD_WIDTH}px`, pointerEvents: 'none' }}
          className="z-50 pointer-events-none bg-white border-0 p-3.5 rounded-2xl shadow-[0_12px_32px_rgba(15,23,42,0.14),0_2px_8px_rgba(15,23,42,0.06)] text-xs font-sans select-none"
        >
          <div className="font-black text-slate-900 border-b border-slate-100 pb-2 flex items-center justify-between gap-2">
            <span className="text-blue-600 font-extrabold truncate">
              {student.student_name}{student.nickname ? ` (${student.nickname})` : ''}
            </span>
            <span className="text-[10px] text-slate-500 font-mono bg-slate-100 px-1.5 py-0.5 rounded-md font-semibold shrink-0">
              {unit.unit_key}
            </span>
          </div>

          <div className="space-y-1.5 pt-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: isGrammar ? '#7c3aed' : '#2563eb' }}
              />
              <span className="font-bold text-slate-700 truncate">{topicTitle}</span>
            </div>

            {hasData && data ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-700">Điểm EMA</span>
                  <span className={`font-mono font-black ${scoreStyle?.textColor}`}>
                    {format1Dec(data.ema_score)}
                  </span>
                </div>
                {data.last_score !== undefined && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-700">Lần gần nhất</span>
                    <span className="font-mono font-black text-slate-900">
                      {format1Dec(data.last_score)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-700">Số lần test</span>
                  <span className="font-mono font-bold text-slate-600">{data.test_count} buổi</span>
                </div>
              </>
            ) : (
              <div className="text-[11px] font-semibold text-slate-400 py-1">
                Chưa có bài kiểm tra
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-700">TB cả lớp</span>
              <span className="font-mono font-bold text-slate-600">{format1Dec(unit.avg_score)}</span>
            </div>

            <div className="border-t border-slate-100 pt-2 mt-1 flex items-center justify-between gap-2">
              <span className="text-slate-700 font-extrabold">Trạng thái</span>
              <span className={`text-[10.5px] font-black px-2 py-0.5 rounded-md ${statusInfo.className}`}>
                {statusInfo.label}
              </span>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>,
      document.body
    );
  }

  return null;
};
