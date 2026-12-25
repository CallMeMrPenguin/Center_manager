import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { ChartControls, SeriesToggleMeta } from './ChartControls';
import { ChartSvgPlot } from './ChartSvgPlot';
import { ChartHoverTooltip } from './ChartHoverTooltip';
import { DistributionPlot } from './DistributionPlot';
import { ChartSessionItem, HoveredChartPoint } from '../types';
import { DistributionStats, GradeTypeFilterKey, DistributionScoreBin } from '../utils/distributionAnalytics';
import {
  ChartGranularity,
  ChartSeriesKey,
  resolveEffectiveGranularity,
  aggregateChartSessions,
  computeFittedLookup,
  computeChartYBounds,
} from '../utils/chartDataUtils';

interface InteractiveChartProps {
  sessionChartData: ChartSessionItem[];
  engine: any;
  fittedLookup: { c1: number[]; c2: number[]; hw: number[]; mt?: number[] };
  selectedStudentId: string;
  selectedClassId: string;
  timeView: '1m' | '2m' | '3m' | 'all';
  setTimeView: (v: '1m' | '2m' | '3m' | 'all') => void;
  customRange?: { startStr: string; endStr: string } | null;
  setCustomRange?: (r: { startStr: string; endStr: string } | null) => void;
  timePhases: any[];
  selectedPhaseId: string;
  setSelectedPhaseId: (id: string) => void;
  onOpenPhaseModal: () => void;
  chartViewMode: 'timeline' | 'distribution';
  setChartViewMode: (mode: 'timeline' | 'distribution') => void;
  distributionStats: DistributionStats;
  selectedGradeTypeFilter: GradeTypeFilterKey;
  setSelectedGradeTypeFilter: (key: GradeTypeFilterKey) => void;
  selectedScoreBin?: DistributionScoreBin | null;
  onSelectScoreBin?: (bin: DistributionScoreBin) => void;
  hideDistributionToggle?: boolean;
  gradeTypesList?: any[];
  visibleSeries?: Record<ChartSeriesKey, boolean>;
  onToggleSeries?: (key: ChartSeriesKey) => void;
}

export const InteractiveChart: React.FC<InteractiveChartProps> = ({
  sessionChartData,
  engine,
  selectedStudentId,
  selectedClassId,
  timeView,
  setTimeView,
  customRange,
  setCustomRange,
  timePhases,
  selectedPhaseId,
  setSelectedPhaseId,
  onOpenPhaseModal,
  chartViewMode,
  setChartViewMode,
  distributionStats,
  selectedGradeTypeFilter,
  setSelectedGradeTypeFilter,
  selectedScoreBin,
  onSelectScoreBin,
  hideDistributionToggle = false,
  gradeTypesList,
  visibleSeries: externalVisibleSeries,
  onToggleSeries: externalOnToggleSeries,
}) => {
  const chartWrapperRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  const [hoveredPoint, setHoveredPoint] = useState<HoveredChartPoint | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1.0);
  const [, setPanOffset] = useState({ x: 0, y: 0 });
  const [granularity, setGranularity] = useState<ChartGranularity>('auto');
  const [internalVisibleSeries, setInternalVisibleSeries] = useState<Record<ChartSeriesKey, boolean>>({
    check1: true,
    check2: true,
    mockTest: true,
    homework: true,
  });
  const visibleSeries = externalVisibleSeries ?? internalVisibleSeries;

  const [isDragging, setIsDragging] = useState(false);
  const dragOriginRef = useRef({ clientX: 0, scrollLeft: 0 });
  const [scrollLeftPos, setScrollLeftPos] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(960);
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const resolvedGranularity = useMemo(
    () => resolveEffectiveGranularity(granularity, sessionChartData.length),
    [granularity, sessionChartData.length]
  );

  const displayData = useMemo(
    () => aggregateChartSessions(sessionChartData, resolvedGranularity),
    [sessionChartData, resolvedGranularity]
  );

  const displayFitted = useMemo(() => computeFittedLookup(displayData), [displayData]);

  // Reset zoom & hover when underlying dataset filter changes
  useEffect(() => {
    setZoomLevel(1.0);
    setHoveredPoint(null);
  }, [timeView, selectedPhaseId, customRange, selectedStudentId, selectedClassId, resolvedGranularity]);

  // Track visible scroll viewport width cleanly
  useEffect(() => {
    let animId = 0;
    const updateWidth = () => {
      const el = timelineRef.current || chartWrapperRef.current;
      if (!el) return;
      const w = Math.max(300, Math.round(el.clientWidth));
      setViewportWidth((prev) => (Math.abs(prev - w) > 2 ? w : prev));
    };
    updateWidth();
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(animId);
      animId = requestAnimationFrame(updateWidth);
    });
    if (timelineRef.current) observer.observe(timelineRef.current);
    else if (chartWrapperRef.current) observer.observe(chartWrapperRef.current);
    return () => {
      cancelAnimationFrame(animId);
      observer.disconnect();
    };
  }, [chartViewMode, isMobile]);

  const chartHeight = isMobile ? 330 : 460;
  const yAxisStripWidth = isMobile ? 38 : 48;
  const paddingLeft = isMobile ? 16 : 24;
  const showForecast = resolvedGranularity === 'session' && displayData.length > 0 && Boolean(engine);
  const paddingRight = showForecast ? (isMobile ? 64 : 92) : (isMobile ? 20 : 32);
  const paddingTop = isMobile ? 20 : 28;
  const paddingBottom = isMobile ? 30 : 36;

  // Calculate SVG width: scales smoothly with zoom AND gives dense session ranges comfortable spacing
  const baseCanvasWidth = Math.max(280, viewportWidth - yAxisStripWidth);
  const minStepPx = isMobile ? 44 : resolvedGranularity === 'session' && displayData.length > 26 ? 26 : 0;
  const naturalMinWidth =
    minStepPx > 0
      ? paddingLeft + paddingRight + Math.max(1, displayData.length - 1) * minStepPx
      : baseCanvasWidth;
  const chartWidth = Math.max(baseCanvasWidth, Math.round(naturalMinWidth * zoomLevel));
  const isScrollable = chartWidth > baseCanvasWidth + 4;
  const plotAreaWidth = Math.max(100, chartWidth - paddingLeft - paddingRight);
  const plotAreaHeight = Math.max(100, chartHeight - paddingTop - paddingBottom);

  // Auto-scroll to latest sessions on right whenever horizontal scrolling becomes active
  useEffect(() => {
    if (timelineRef.current && isScrollable) {
      const el = timelineRef.current;
      requestAnimationFrame(() => {
        el.scrollLeft = el.scrollWidth;
        setScrollLeftPos(el.scrollLeft);
      });
    } else if (timelineRef.current) {
      timelineRef.current.scrollLeft = 0;
      setScrollLeftPos(0);
    }
  }, [isScrollable, displayData.length, resolvedGranularity, zoomLevel]);

  const yBounds = useMemo(
    () => computeChartYBounds(displayData, visibleSeries),
    [displayData, visibleSeries]
  );

  const getSvgX = useCallback(
    (index: number, total: number) => {
      if (total <= 1) return paddingLeft + plotAreaWidth / 2;
      return paddingLeft + (index / (total - 1)) * plotAreaWidth;
    },
    [paddingLeft, plotAreaWidth]
  );

  const getSvgY = useCallback(
    (score: number) => {
      const { minY, maxY } = yBounds;
      const clamped = Math.max(minY, Math.min(maxY, score));
      const ratio = (clamped - minY) / (maxY - minY || 1);
      return paddingTop + plotAreaHeight - ratio * plotAreaHeight;
    },
    [paddingTop, plotAreaHeight, yBounds]
  );

  const seriesList = useMemo<SeriesToggleMeta[]>(() => {
    const c1 = gradeTypesList?.find((g: any) => g.id === 'check_1');
    const c2 = gradeTypesList?.find((g: any) => g.id === 'check_2');
    const hw = gradeTypesList?.find((g: any) => g.id === 'homework');
    const mt = gradeTypesList?.find((g: any) => g.id === 'mock_test');
    return [
      { key: 'check1', label: c1?.label || 'Từ Vựng', color: c1?.color || '#2563eb', hasData: displayData.some((d) => d.check1 > 0) },
      { key: 'check2', label: c2?.label || 'Ngữ Pháp', color: c2?.color || '#7c3aed', hasData: displayData.some((d) => d.check2 > 0) },
      { key: 'mockTest', label: mt?.label || 'Luyện Đề', color: mt?.color || '#d97706', hasData: displayData.some((d) => (d.mockTest || 0) > 0) },
      { key: 'homework', label: hw?.label || 'BTVN', color: hw?.color || '#059669', hasData: displayData.some((d) => d.homework > 0) },
    ];
  }, [displayData, gradeTypesList]);

  const handleToggleSeries = useCallback((key: ChartSeriesKey) => {
    if (externalOnToggleSeries) {
      externalOnToggleSeries(key);
      return;
    }
    setInternalVisibleSeries((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!Object.values(next).some(Boolean)) return prev;
      return next;
    });
  }, [externalOnToggleSeries]);

  const handleTouch = useCallback(
    (clientX: number) => {
      if (!timelineRef.current || displayData.length === 0) return;
      const rect = timelineRef.current.getBoundingClientRect();
      const relX = clientX - rect.left + timelineRef.current.scrollLeft;
      const ratio = Math.max(0, Math.min(1, (relX - paddingLeft) / plotAreaWidth));
      const idx = displayData.length > 1 ? Math.round(ratio * (displayData.length - 1)) : 0;
      const d = displayData[idx];
      if (!d) return;
      setHoveredPoint({
        index: idx,
        sessionName: d.sessionName,
        fullDate: d.fullDate,
        check1: d.check1,
        check2: d.check2,
        homework: d.homework,
        mockTest: d.mockTest || 0,
        x: getSvgX(idx, displayData.length),
        y: paddingTop + plotAreaHeight / 2,
        fittedC1: displayFitted.c1[idx] ?? null,
        fittedC2: displayFitted.c2[idx] ?? null,
        fittedHw: displayFitted.hw[idx] ?? null,
        fittedMt: displayFitted.mt[idx] ?? null,
        predModel: 'EMA',
      });
    },
    [displayData, paddingLeft, plotAreaWidth, getSvgX, paddingTop, plotAreaHeight, displayFitted]
  );

  return (
    <div
      ref={chartWrapperRef}
      className="bg-white border-0 p-4 sm:p-5 rounded-2xl shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-col gap-4 relative select-none"
    >
      <ChartControls
        engine={engine}
        timePhases={timePhases}
        selectedPhaseId={selectedPhaseId}
        setSelectedPhaseId={setSelectedPhaseId}
        onOpenPhaseModal={onOpenPhaseModal}
        timeView={timeView}
        setTimeView={setTimeView}
        customRange={customRange}
        setCustomRange={setCustomRange}
        zoomLevel={zoomLevel}
        setZoomLevel={setZoomLevel}
        setPanOffset={setPanOffset}
        chartViewMode={chartViewMode}
        setChartViewMode={setChartViewMode}
        distributionStats={distributionStats}
        hideDistributionToggle={hideDistributionToggle}
        gradeTypesList={gradeTypesList}
        selectedGradeTypeFilter={selectedGradeTypeFilter}
        setSelectedGradeTypeFilter={setSelectedGradeTypeFilter}
        granularity={granularity}
        setGranularity={setGranularity}
        resolvedGranularity={resolvedGranularity}
        rawPointCount={sessionChartData.length}
        displayedPointCount={displayData.length}
        seriesList={seriesList}
        visibleSeries={visibleSeries}
        onToggleSeries={handleToggleSeries}
      />

      {chartViewMode === 'timeline' ? (
        displayData.length === 0 ? (
          <div className="h-[260px] flex items-center justify-center text-xs font-bold text-slate-400">
            Chưa có dữ liệu điểm số trong khoảng thời gian đã chọn.
          </div>
        ) : (
          <div className="relative flex w-full overflow-hidden rounded-xl bg-white">
            {/* Fixed Sticky Left Y-Axis (always readable even when scrolling horizontally) */}
            <div
              className="shrink-0 bg-white z-20 border-r border-slate-100 select-none"
              style={{ width: `${yAxisStripWidth}px`, height: `${chartHeight}px` }}
            >
              <svg width={yAxisStripWidth} height={chartHeight} className="block">
                {yBounds.ticks.map((val) => {
                  const y = getSvgY(val);
                  if (y < paddingTop - 10 || y > chartHeight - paddingBottom + 10) return null;
                  return (
                    <text
                      key={val}
                      x={yAxisStripWidth - 8}
                      y={y + 4}
                      fill="#64748b"
                      fontSize="11"
                      fontWeight="700"
                      textAnchor="end"
                      className="font-mono"
                    >
                      {val.toFixed(1)}
                    </text>
                  );
                })}
              </svg>
            </div>

            {/* Horizontally Scrollable / Zoomable Plot Canvas */}
            <div
              ref={timelineRef}
              onScroll={(e) => setScrollLeftPos(e.currentTarget.scrollLeft)}
              className={`relative flex-1 min-w-0 overflow-x-auto overflow-y-hidden ${
                isDragging ? 'cursor-grabbing' : isScrollable ? 'cursor-grab' : 'cursor-default'
              }`}
              style={{ WebkitOverflowScrolling: 'touch', overscrollBehaviorX: 'contain' }}
              onTouchStart={(e) => { if (e.touches[0]) handleTouch(e.touches[0].clientX); }}
              onTouchMove={(e) => { if (e.touches[0]) handleTouch(e.touches[0].clientX); }}
              onMouseDown={(e) => {
                if (isScrollable && e.button === 0 && timelineRef.current) {
                  setIsDragging(true);
                  dragOriginRef.current = {
                    clientX: e.clientX,
                    scrollLeft: timelineRef.current.scrollLeft,
                  };
                }
              }}
              onMouseMove={(e) => {
                if (isDragging && timelineRef.current) {
                  const delta = e.clientX - dragOriginRef.current.clientX;
                  timelineRef.current.scrollLeft = dragOriginRef.current.scrollLeft - delta;
                  setScrollLeftPos(timelineRef.current.scrollLeft);
                }
              }}
              onMouseUp={() => setIsDragging(false)}
              onMouseLeave={() => {
                setIsDragging(false);
                setHoveredPoint(null);
              }}
            >
              <ChartSvgPlot
                chartWidth={chartWidth}
                chartHeight={chartHeight}
                paddingLeft={paddingLeft}
                paddingRight={paddingRight}
                paddingTop={paddingTop}
                paddingBottom={paddingBottom}
                plotAreaWidth={plotAreaWidth}
                plotAreaHeight={plotAreaHeight}
                showInlineYAxis={false}
                selectedStudentId={selectedStudentId}
                selectedClassId={selectedClassId}
                timeView={timeView}
                yBounds={yBounds}
                getSvgX={getSvgX}
                getSvgY={getSvgY}
                sessionChartData={displayData}
                engine={engine}
                fittedLookup={displayFitted}
                hoveredPoint={hoveredPoint}
                setHoveredPoint={setHoveredPoint}
                visibleSeries={visibleSeries}
                showForecast={showForecast}
                gradeTypesList={gradeTypesList}
              />

              <ChartHoverTooltip
                hoveredPoint={hoveredPoint}
                chartWidth={chartWidth}
                viewportWidth={baseCanvasWidth}
                scrollLeft={scrollLeftPos}
                gradeTypesList={gradeTypesList}
              />
            </div>
          </div>
        )
      ) : (
        <DistributionPlot
          stats={distributionStats}
          selectedStudentId={selectedStudentId}
          selectedClassId={selectedClassId}
          selectedGradeTypeFilter={selectedGradeTypeFilter}
          setSelectedGradeTypeFilter={setSelectedGradeTypeFilter}
          selectedScoreBin={selectedScoreBin}
          onSelectScoreBin={onSelectScoreBin}
        />
      )}
    </div>
  );
};
