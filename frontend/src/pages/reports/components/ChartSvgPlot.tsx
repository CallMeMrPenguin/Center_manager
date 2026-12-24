import React, { useId, useMemo } from 'react';
import { HoveredChartPoint } from '../types';
import { format1Dec } from '../../../utils';
import {
  AggregatedChartItem,
  ChartSeriesKey,
  buildMonotoneCubicPath,
  buildMonotoneAreaPath,
  buildForecastMarkers,
} from '../utils/chartDataUtils';

interface ChartSvgPlotProps {
  chartWidth: number;
  chartHeight: number;
  paddingLeft: number;
  paddingRight: number;
  paddingTop: number;
  paddingBottom: number;
  plotAreaWidth: number;
  plotAreaHeight: number;
  showInlineYAxis: boolean;
  selectedStudentId: string;
  selectedClassId: string;
  timeView: string;
  yBounds: { minY: number; maxY: number; ticks: number[] };
  getSvgX: (index: number, total: number) => number;
  getSvgY: (val: number) => number;
  sessionChartData: AggregatedChartItem[];
  engine: any;
  fittedLookup: {
    c1: (number | null)[];
    c2: (number | null)[];
    hw: (number | null)[];
    mt: (number | null)[];
  };
  hoveredPoint: HoveredChartPoint | null;
  setHoveredPoint: (pt: HoveredChartPoint | null) => void;
  visibleSeries: Record<ChartSeriesKey, boolean>;
  showForecast: boolean;
  gradeTypesList?: any[];
}

export const ChartSvgPlot: React.FC<ChartSvgPlotProps> = React.memo(({
  chartWidth,
  chartHeight,
  paddingLeft,
  paddingRight,
  paddingTop,
  paddingBottom,
  plotAreaWidth,
  plotAreaHeight,
  showInlineYAxis,
  selectedStudentId,
  selectedClassId,
  timeView,
  yBounds,
  getSvgX,
  getSvgY,
  sessionChartData,
  engine,
  fittedLookup,
  hoveredPoint,
  setHoveredPoint,
  visibleSeries,
  showForecast,
  gradeTypesList,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '_');
  const clipId = `chart_plot_clip_${uid}`;
  const gradC1 = `area_grad_c1_${uid}`;
  const gradC2 = `area_grad_c2_${uid}`;
  const gradHw = `area_grad_hw_${uid}`;
  const gradMt = `area_grad_mt_${uid}`;

  const c1Item = gradeTypesList?.find((g: any) => g.id === 'check_1');
  const c2Item = gradeTypesList?.find((g: any) => g.id === 'check_2');
  const hwItem = gradeTypesList?.find((g: any) => g.id === 'homework');
  const mtItem = gradeTypesList?.find((g: any) => g.id === 'mock_test');

  const c1Color = c1Item?.color || '#2563eb';
  const c2Color = c2Item?.color || '#7c3aed';
  const hwColor = hwItem?.color || '#059669';
  const mtColor = mtItem?.color || '#d97706';

  const total = sessionChartData.length;
  const pxPerPoint = total > 1 ? plotAreaWidth / (total - 1) : plotAreaWidth;

  // Adaptive visual density: keep dense ranges ultra crisp without overlapping dots
  const showStaticDots = pxPerPoint >= 26;
  const dotOuterR = pxPerPoint >= 46 ? 5 : 3.5;
  const dotInnerR = pxPerPoint >= 46 ? 2.4 : 1.7;
  const lineStrokeWidth = pxPerPoint >= 28 ? 2.75 : 2.25;

  const seriesPoints = useMemo(() => {
    const extract = (key: ChartSeriesKey) =>
      sessionChartData
        .map((d, i) => {
          const val = key === 'mockTest' ? d.mockTest || 0 : d[key];
          if (!val || val <= 0) return null;
          return { x: getSvgX(i, total), y: getSvgY(val), val, idx: i };
        })
        .filter(Boolean) as { x: number; y: number; val: number; idx: number }[];

    return {
      check1: extract('check1'),
      check2: extract('check2'),
      homework: extract('homework'),
      mockTest: extract('mockTest'),
    };
  }, [sessionChartData, getSvgX, getSvgY, total]);

  const activeSeriesCount = [
    visibleSeries.check1 && seriesPoints.check1.length > 0,
    visibleSeries.check2 && seriesPoints.check2.length > 0,
    visibleSeries.homework && seriesPoints.homework.length > 0,
    visibleSeries.mockTest && seriesPoints.mockTest.length > 0,
  ].filter(Boolean).length;

  const areaTopOpacity = activeSeriesCount <= 1 ? 0.34 : activeSeriesCount === 2 ? 0.24 : 0.18;
  const areaMidOpacity = activeSeriesCount <= 1 ? 0.14 : activeSeriesCount === 2 ? 0.10 : 0.07;
  const bottomY = chartHeight - paddingBottom;

  const paths = useMemo(
    () => ({
      c1Line: buildMonotoneCubicPath(seriesPoints.check1),
      c1Area: buildMonotoneAreaPath(seriesPoints.check1, bottomY),
      c2Line: buildMonotoneCubicPath(seriesPoints.check2),
      c2Area: buildMonotoneAreaPath(seriesPoints.check2, bottomY),
      hwLine: buildMonotoneCubicPath(seriesPoints.homework),
      hwArea: buildMonotoneAreaPath(seriesPoints.homework, bottomY),
      mtLine: buildMonotoneCubicPath(seriesPoints.mockTest),
      mtArea: buildMonotoneAreaPath(seriesPoints.mockTest, bottomY),
    }),
    [seriesPoints, bottomY]
  );

  // Single mathematical crosshair scrubber — zero overlapping hitboxes regardless of data volume
  const handlePlotMouseMove = (e: React.MouseEvent<SVGRectElement>) => {
    if (total === 0) return;
    const svg = e.currentTarget.ownerSVGElement;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    let closestIdx = 0;
    if (total > 1) {
      const ratio = Math.max(0, Math.min(1, (mouseX - paddingLeft) / plotAreaWidth));
      closestIdx = Math.round(ratio * (total - 1));
    }

    const d = sessionChartData[closestIdx];
    if (!d) return;

    const x = getSvgX(closestIdx, total);
    setHoveredPoint({
      index: closestIdx,
      sessionName: d.sessionName,
      fullDate: d.fullDate,
      check1: d.check1,
      check2: d.check2,
      homework: d.homework,
      mockTest: d.mockTest || 0,
      x,
      y: Math.max(paddingTop, Math.min(bottomY, mouseY)),
      fittedC1: fittedLookup.c1[closestIdx] ?? null,
      fittedC2: fittedLookup.c2[closestIdx] ?? null,
      fittedHw: fittedLookup.hw[closestIdx] ?? null,
      fittedMt: fittedLookup.mt[closestIdx] ?? null,
      predModel: 'EMA',
    });
  };

  const renderSeriesDots = (
    pts: { x: number; y: number; idx: number }[],
    color: string,
    keyPrefix: string
  ) => {
    if (!showStaticDots) return null;
    return pts.map((pt) => {
      const isActive = hoveredPoint?.index === pt.idx;
      return (
        <g key={`${keyPrefix}-${pt.idx}`} className="pointer-events-none">
          <circle
            cx={pt.x}
            cy={pt.y}
            r={dotOuterR}
            fill={color}
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            className={`transition-transform duration-150 ${isActive ? 'scale-125' : ''}`}
          />
          <circle
            cx={pt.x}
            cy={pt.y}
            r={dotInnerR}
            fill="#ffffff"
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            className={`transition-transform duration-150 ${isActive ? 'scale-125' : ''}`}
          />
        </g>
      );
    });
  };

  const activeData = hoveredPoint ? sessionChartData[hoveredPoint.index] : null;
  const activeX = hoveredPoint ? getSvgX(hoveredPoint.index, total) : 0;

  // Non-overlapping X-axis tick indices
  const xTickIndices = useMemo(() => {
    if (total === 0) return [];
    if (total === 1) return [0];
    const minGap = 78;
    const maxLabels = Math.max(2, Math.floor(plotAreaWidth / minGap));
    const step = Math.max(1, Math.ceil((total - 1) / (maxLabels - 1)));
    const indices: number[] = [0];
    for (let i = step; i < total - 1; i += step) {
      const x = getSvgX(i, total);
      const lastX = getSvgX(total - 1, total);
      if (lastX - x >= minGap * 0.78) {
        indices.push(i);
      }
    }
    indices.push(total - 1);
    return indices;
  }, [total, plotAreaWidth, getSvgX]);

  const forecastItems = useMemo(
    () =>
      buildForecastMarkers({
        showForecast,
        total,
        engine,
        chartWidth,
        paddingRight,
        getSvgX,
        getSvgY,
        visibleSeries,
        seriesPoints,
        colors: { c1: c1Color, c2: c2Color, hw: hwColor, mt: mtColor },
      }),
    [showForecast, total, engine, chartWidth, paddingRight, getSvgX, getSvgY, visibleSeries, seriesPoints, c1Color, c2Color, hwColor, mtColor]
  );

  const seriesRenderConfig = [
    { key: 'check1' as const, line: paths.c1Line, area: paths.c1Area, grad: gradC1, color: c1Color, pts: seriesPoints.check1 },
    { key: 'check2' as const, line: paths.c2Line, area: paths.c2Area, grad: gradC2, color: c2Color, pts: seriesPoints.check2 },
    { key: 'homework' as const, line: paths.hwLine, area: paths.hwArea, grad: gradHw, color: hwColor, pts: seriesPoints.homework },
    { key: 'mockTest' as const, line: paths.mtLine, area: paths.mtArea, grad: gradMt, color: mtColor, pts: seriesPoints.mockTest },
  ];

  return (
    <svg
      viewBox={`0 0 ${chartWidth} ${chartHeight}`}
      style={{ height: `${chartHeight}px`, width: `${chartWidth}px` }}
      className="block select-none"
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={paddingLeft - 8} y={paddingTop - 16} width={plotAreaWidth + paddingRight + 16} height={plotAreaHeight + 32} />
        </clipPath>
        {seriesRenderConfig.map((s) => (
          <linearGradient key={s.grad} id={s.grad} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={s.color} stopOpacity={areaTopOpacity} />
            <stop offset="55%" stopColor={s.color} stopOpacity={areaMidOpacity} />
            <stop offset="100%" stopColor={s.color} stopOpacity="0.01" />
          </linearGradient>
        ))}
      </defs>

      {yBounds.ticks.map((val) => {
        const y = getSvgY(val);
        if (y < paddingTop - 10 || y > bottomY + 10) return null;
        return (
          <g key={val}>
            <line x1={paddingLeft} y1={y} x2={chartWidth - paddingRight} y2={y} stroke="#e2e8f0" strokeWidth="1" />
            {showInlineYAxis && (
              <text x={paddingLeft - 12} y={y + 4} fill="#64748b" fontSize="11" fontWeight="700" textAnchor="end" className="font-mono">
                {val.toFixed(1)}
              </text>
            )}
          </g>
        );
      })}

      {getSvgY(7.5) >= paddingTop - 8 && getSvgY(7.5) <= bottomY + 8 && (
        <line x1={paddingLeft} y1={getSvgY(7.5)} x2={chartWidth - paddingRight} y2={getSvgY(7.5)} stroke="#94a3b8" strokeWidth="1.25" strokeDasharray="4 4" opacity="0.55" />
      )}

      <g clipPath={`url(#${clipId})`}>
        <g className="pointer-events-none">
          {seriesRenderConfig.map((s) => visibleSeries[s.key] && s.area ? <path key={`a-${s.key}`} d={s.area} fill={`url(#${s.grad})`} /> : null)}
        </g>

        {seriesRenderConfig.map((s) =>
          visibleSeries[s.key] && s.line ? (
            <path key={`l-${s.key}`} d={s.line} fill="none" stroke={s.color} strokeWidth={lineStrokeWidth} strokeLinecap="round" strokeLinejoin="round" />
          ) : null
        )}

        {forecastItems.length > 0 && (
          <g className="pointer-events-none">
            {forecastItems.map((p) => (
              <g key={p.id}>
                <line x1={p.startX} y1={p.startY} x2={p.forecastX} y2={p.rawY} stroke={p.color} strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" opacity="0.85" />
                <circle cx={p.forecastX} cy={p.rawY} r="4.5" fill={p.color} stroke="#ffffff" strokeWidth="2" />
                <text x={p.forecastX + 8} y={p.labelY + 4} fill={p.color} fontSize="11" fontWeight="800" className="font-mono">
                  {format1Dec(p.score)}
                </text>
              </g>
            ))}
          </g>
        )}

        {seriesRenderConfig.map((s) => visibleSeries[s.key] ? renderSeriesDots(s.pts, s.color, s.key) : null)}

        {hoveredPoint && activeData && (
          <g className="pointer-events-none">
            <line x1={activeX} y1={paddingTop} x2={activeX} y2={bottomY} stroke="#2563eb" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.75" />
            {[
              { show: visibleSeries.check1 && activeData.check1 > 0, val: activeData.check1, color: c1Color, id: 'c1' },
              { show: visibleSeries.check2 && activeData.check2 > 0, val: activeData.check2, color: c2Color, id: 'c2' },
              { show: visibleSeries.homework && activeData.homework > 0, val: activeData.homework, color: hwColor, id: 'hw' },
              { show: visibleSeries.mockTest && (activeData.mockTest || 0) > 0, val: activeData.mockTest || 0, color: mtColor, id: 'mt' },
            ]
              .filter((item) => item.show)
              .map((item) => (
                <g key={`focus-${item.id}`}>
                  <circle
                    cx={activeX}
                    cy={getSvgY(item.val)}
                    r="11"
                    fill={item.color}
                    fillOpacity="0.22"
                    style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                  />
                  <circle
                    cx={activeX}
                    cy={getSvgY(item.val)}
                    r="6"
                    fill={item.color}
                    stroke="#ffffff"
                    strokeWidth="2.5"
                    style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                  />
                </g>
              ))}
          </g>
        )}
      </g>

      {xTickIndices.map((idx) => {
        const d = sessionChartData[idx];
        if (!d) return null;
        const x = getSvgX(idx, total);
        return (
          <g key={`xlabel-${selectedStudentId || selectedClassId || 'all'}-${timeView}-${idx}`}>
            <line x1={x} y1={bottomY} x2={x} y2={bottomY + 4} stroke="#cbd5e1" strokeWidth="1" />
            <text x={x} y={chartHeight - 10} fill="#475569" fontSize="11" fontWeight="700" textAnchor="middle" className="font-mono">
              {d.sessionName}
            </text>
          </g>
        );
      })}

      <rect
        x={paddingLeft}
        y={paddingTop}
        width={plotAreaWidth}
        height={plotAreaHeight}
        fill="transparent"
        className="cursor-crosshair"
        onMouseMove={handlePlotMouseMove}
        onMouseLeave={() => setHoveredPoint(null)}
      />
    </svg>
  );
});
