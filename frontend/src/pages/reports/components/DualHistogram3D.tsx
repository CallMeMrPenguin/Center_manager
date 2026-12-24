import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '../../../context/ThemeContext';

interface DualHistogram3DProps {
  classA: any;
  classB: any;
}

interface MilestoneStat {
  id: string;
  name: string;
  range: string;
  min: number;
  max: number;
  color: string;
  countA: number;
  pctA: number;
  countB: number;
  pctB: number;
}

export const DualHistogram3D: React.FC<DualHistogram3DProps> = ({ classA, classB }) => {
  const { isDark } = useTheme();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Milestones in ascending order (từ bé đến lớn: Kém -> Yếu -> Trung Bình -> Khá -> Giỏi -> Xuất Sắc)
  // Each milestone has its unique distinct color applied to the X-axis
  const milestones = [
    { id: 'kem', name: 'Kém', range: '< 3.5đ', min: 0, max: 3.49, color: '#f43f5e' },
    { id: 'yeu', name: 'Yếu', range: '3.5 – 4.9đ', min: 3.5, max: 4.99, color: '#fb923c' },
    { id: 'tb', name: 'Trung Bình', range: '5.0 – 6.4đ', min: 5.0, max: 6.49, color: '#f59e0b' },
    { id: 'kha', name: 'Khá', range: '6.5 – 7.9đ', min: 6.5, max: 7.99, color: '#06b6d4' },
    { id: 'gioi', name: 'Giỏi', range: '8.0 – 8.9đ', min: 8.0, max: 8.99, color: '#6366f1' },
    { id: 'xs', name: 'Xuất Sắc', range: '≥ 9.0đ', min: 9.0, max: 10.0, color: '#10b981' },
  ];

  const getStudentScore = (s: any) => {
    if (s.ema_level && Number(s.ema_level) > 0) return Number(s.ema_level);
    const c1 = Number(s.avg_check_1 || 0);
    const c2 = Number(s.avg_check_2 || 0);
    const hw = Number(s.avg_homework || 0);
    const valid = [c1, c2, hw].filter((v) => v > 0);
    return valid.length > 0 ? valid.reduce((a, b) => a + b, 0) / valid.length : 0;
  };

  const statsList: MilestoneStat[] = milestones.map((m) => {
    const countA = (classA.students || []).filter((s: any) => {
      const sc = getStudentScore(s);
      return sc >= m.min && sc <= m.max;
    }).length;
    const pctA = classA.studentCount > 0 ? Math.round((countA / classA.studentCount) * 100) : 0;

    const countB = (classB.students || []).filter((s: any) => {
      const sc = getStudentScore(s);
      return sc >= m.min && sc <= m.max;
    }).length;
    const pctB = classB.studentCount > 0 ? Math.round((countB / classB.studentCount) * 100) : 0;

    return { ...m, countA, pctA, countB, pctB };
  });

  const maxCount = Math.max(1, ...statsList.flatMap((s) => [s.countA, s.countB]));

  const svgWidth = 680;
  const svgHeight = 250;
  const paddingX = 40;
  const paddingTop = 32;
  const paddingBottom = 48;
  const baseY = svgHeight - paddingBottom;
  const chartAreaHeight = baseY - paddingTop;
  const chartAreaWidth = svgWidth - paddingX * 2;
  const slotWidth = chartAreaWidth / 6;

  const colWidth = 26;
  const colGap = 6;
  const depthX = 10;
  const depthY = 8;

  // Grid steps for Y-axis
  const steps = 4;
  const yTicks: number[] = [];
  for (let i = 0; i <= steps; i++) {
    yTicks.push(Math.round((maxCount / steps) * i));
  }
  const uniqueYTicks = Array.from(new Set(yTicks)).sort((a, b) => a - b);

  const hoveredStat = hoveredIdx !== null ? statsList[hoveredIdx] : null;
  const wrapW = wrapperRef.current?.clientWidth || 560;
  const cardW = 232;
  const tipLeft = mousePos.x + 16 + cardW > wrapW - 8 ? Math.max(8, mousePos.x - cardW - 16) : mousePos.x + 16;
  const tipTop = Math.max(8, mousePos.y - 68);

  return (
    <div
      ref={wrapperRef}
      className="relative w-full pt-1 select-none"
      onMouseMove={(e) => {
        const rect = wrapperRef.current?.getBoundingClientRect();
        if (rect) {
          setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        }
      }}
      onMouseLeave={() => setHoveredIdx(null)}
    >
      <div className="relative w-full overflow-x-auto overflow-y-hidden">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto min-w-[500px] overflow-visible block"
        >
          <defs>
            {/* Class A (Blue) Gradients */}
            <linearGradient id="hist3d-a-front" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.85" />
            </linearGradient>
            <linearGradient id="hist3d-a-top" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.95" />
            </linearGradient>

            {/* Class B (Cyan) Gradients */}
            <linearGradient id="hist3d-b-front" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0e7490" stopOpacity="0.85" />
            </linearGradient>
            <linearGradient id="hist3d-b-top" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.95" />
            </linearGradient>
          </defs>

          {/* Horizontal Background Grid Lines */}
          {uniqueYTicks.map((tick) => {
            const y = baseY - (tick / maxCount) * chartAreaHeight;
            return (
              <g key={`hist3d-grid-${tick}`}>
                <line
                  x1={paddingX - 10}
                  y1={y}
                  x2={svgWidth - paddingX + depthX + 10}
                  y2={y}
                  stroke={isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)'}
                  strokeDasharray="4 4"
                  strokeWidth={1}
                />
                <text
                  x={paddingX - 14}
                  y={y + 3.5}
                  textAnchor="end"
                  className="font-mono text-[10px] font-extrabold fill-slate-400 dark:fill-slate-500 select-none"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Base Platform Line */}
          <line
            x1={paddingX - 10}
            y1={baseY}
            x2={svgWidth - paddingX + depthX + 10}
            y2={baseY}
            stroke={isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.15)'}
            strokeWidth={1.5}
          />

          {/* 3D Columns for each Milestone */}
          {statsList.map((m, i) => {
            const slotStartX = paddingX + i * slotWidth;
            const slotCenterX = slotStartX + slotWidth / 2;
            const groupWidth = colWidth * 2 + colGap + depthX;
            const startX = slotStartX + (slotWidth - groupWidth) / 2;

            // Class A Positions
            const x0_A = startX;
            const x1_A = x0_A + colWidth;
            const hA = m.countA > 0 ? Math.max(14, (m.countA / maxCount) * (chartAreaHeight - 20)) : 0;
            const yTop_A = baseY - hA;

            // Class B Positions
            const x0_B = x1_A + colGap;
            const x1_B = x0_B + colWidth;
            const hB = m.countB > 0 ? Math.max(14, (m.countB / maxCount) * (chartAreaHeight - 20)) : 0;
            const yTop_B = baseY - hB;

            // Polygons for Class A
            const frontA = `${x0_A},${baseY} ${x1_A},${baseY} ${x1_A},${yTop_A} ${x0_A},${yTop_A}`;
            const topA = `${x0_A},${yTop_A} ${x1_A},${yTop_A} ${x1_A + depthX},${yTop_A - depthY} ${x0_A + depthX},${yTop_A - depthY}`;
            const sideA = `${x1_A},${baseY} ${x1_A + depthX},${baseY - depthY} ${x1_A + depthX},${yTop_A - depthY} ${x1_A},${yTop_A}`;

            // Polygons for Class B
            const frontB = `${x0_B},${baseY} ${x1_B},${baseY} ${x1_B},${yTop_B} ${x0_B},${yTop_B}`;
            const topB = `${x0_B},${yTop_B} ${x1_B},${yTop_B} ${x1_B + depthX},${yTop_B - depthY} ${x0_B + depthX},${yTop_B - depthY}`;
            const sideB = `${x1_B},${baseY} ${x1_B + depthX},${baseY - depthY} ${x1_B + depthX},${yTop_B - depthY} ${x1_B},${yTop_B}`;

            // Base plate polygon for count = 0
            const basePlateA = `${x0_A},${baseY} ${x1_A},${baseY} ${x1_A + depthX},${baseY - depthY} ${x0_A + depthX},${baseY - depthY}`;
            const basePlateB = `${x0_B},${baseY} ${x1_B},${baseY} ${x1_B + depthX},${baseY - depthY} ${x0_B + depthX},${baseY - depthY}`;

            return (
              <g
                key={m.id}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="transition-all duration-200 cursor-pointer"
              >
                {/* Invisible hit slot for smooth hovering across the milestone pair */}
                <rect
                  x={slotStartX}
                  y={paddingTop}
                  width={slotWidth}
                  height={baseY - paddingTop + 36}
                  fill="transparent"
                />
                {/* ── CLASS A 3D COLUMN ── */}
                <g>
                  {m.countA > 0 ? (
                    <>
                      {/* Right Side */}
                      <polygon points={sideA} fill="#1d4ed8" stroke="rgba(0,0,0,0.35)" strokeWidth={0.5} />
                      {/* Front */}
                      <polygon points={frontA} fill="url(#hist3d-a-front)" stroke="rgba(255,255,255,0.2)" strokeWidth={0.5} />
                      {/* Top */}
                      <polygon points={topA} fill="url(#hist3d-a-top)" stroke="rgba(255,255,255,0.4)" strokeWidth={0.5} />
                    </>
                  ) : (
                    /* 0-Count Base Plate */
                    <polygon
                      points={basePlateA}
                      fill={isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'}
                      stroke="rgba(59,130,246,0.3)"
                      strokeWidth={1}
                    />
                  )}

                  {/* Class A Count Number */}
                  <text
                    x={x0_A + colWidth / 2 + depthX / 2}
                    y={yTop_A - depthY - 4}
                    textAnchor="middle"
                    className={`font-mono text-[11px] font-black select-none ${
                      m.countA > 0 ? 'fill-blue-600 dark:fill-blue-400' : 'fill-slate-400 dark:fill-slate-600'
                    }`}
                  >
                    {m.countA}
                  </text>
                </g>

                {/* ── CLASS B 3D COLUMN ── */}
                <g>
                  {m.countB > 0 ? (
                    <>
                      {/* Right Side */}
                      <polygon points={sideB} fill="#0e7490" stroke="rgba(0,0,0,0.35)" strokeWidth={0.5} />
                      {/* Front */}
                      <polygon points={frontB} fill="url(#hist3d-b-front)" stroke="rgba(255,255,255,0.2)" strokeWidth={0.5} />
                      {/* Top */}
                      <polygon points={topB} fill="url(#hist3d-b-top)" stroke="rgba(255,255,255,0.4)" strokeWidth={0.5} />
                    </>
                  ) : (
                    /* 0-Count Base Plate */
                    <polygon
                      points={basePlateB}
                      fill={isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'}
                      stroke="rgba(6,182,212,0.3)"
                      strokeWidth={1}
                    />
                  )}

                  {/* Class B Count Number */}
                  <text
                    x={x0_B + colWidth / 2 + depthX / 2}
                    y={yTop_B - depthY - 4}
                    textAnchor="middle"
                    className={`font-mono text-[11px] font-black select-none ${
                      m.countB > 0 ? 'fill-cyan-600 dark:fill-cyan-400' : 'fill-slate-400 dark:fill-slate-600'
                    }`}
                  >
                    {m.countB}
                  </text>
                </g>

                {/* Category Title with unique milestone color & Range */}
                <text
                  x={slotCenterX + depthX / 2}
                  y={baseY + 18}
                  textAnchor="middle"
                  fill={m.color}
                  className="font-black text-xs select-none"
                >
                  {m.name}
                </text>
                <text
                  x={slotCenterX + depthX / 2}
                  y={baseY + 32}
                  textAnchor="middle"
                  className="font-mono text-[10px] font-bold fill-slate-400 dark:fill-slate-500 select-none"
                >
                  {m.range}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Unified Line-Graph Standard Hover Popup */}
      <AnimatePresence>
        {hoveredStat && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
            className="absolute z-40 pointer-events-none bg-white border-0 p-3.5 rounded-2xl shadow-[0_12px_32px_rgba(15,23,42,0.14),0_2px_8px_rgba(15,23,42,0.06)] text-xs font-sans select-none"
            style={{ left: `${tipLeft}px`, top: `${tipTop}px`, width: `${cardW}px` }}
          >
            <div className="font-black text-slate-900 border-b border-slate-100 pb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: hoveredStat.color }} />
                <span className="text-blue-600 font-extrabold truncate">{hoveredStat.name}</span>
              </div>
              <span className="text-[10px] text-slate-500 font-mono bg-slate-100 px-1.5 py-0.5 rounded-md font-semibold shrink-0">
                {hoveredStat.range}
              </span>
            </div>

            <div className="space-y-1.5 pt-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                  <span className="font-bold text-slate-700 truncate">{classA.name}</span>
                </div>
                <span className="font-mono font-black text-blue-600 shrink-0">
                  {hoveredStat.countA} HS ({hoveredStat.pctA}%)
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-cyan-500 shrink-0" />
                  <span className="font-bold text-slate-700 truncate">{classB.name}</span>
                </div>
                <span className="font-mono font-black text-cyan-600 shrink-0">
                  {hoveredStat.countB} HS ({hoveredStat.pctB}%)
                </span>
              </div>

              <div className="border-t border-slate-100 pt-2 mt-1 flex items-center justify-between gap-2">
                <span className="text-slate-700 font-extrabold">Chênh lệch</span>
                <span className="font-mono font-black text-slate-900">
                  {hoveredStat.pctA - hoveredStat.pctB > 0
                    ? `+${hoveredStat.pctA - hoveredStat.pctB}%`
                    : `${hoveredStat.pctA - hoveredStat.pctB}%`}
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
