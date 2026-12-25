import React from 'react';
import { SegmentedControl } from '../../../components/SegmentedControl';
import { ZoomButtonGroup, ViewModeButton } from '../../../components/button';
import { DistributionStats, GradeTypeFilterKey } from '../utils/distributionAnalytics';
import { ChartGranularity, ChartSeriesKey, ResolvedGranularity } from '../utils/chartDataUtils';

export interface SeriesToggleMeta {
  key: ChartSeriesKey;
  label: string;
  color: string;
  hasData: boolean;
}

interface ChartControlsProps {
  engine: any;
  timePhases?: any[];
  selectedPhaseId?: string;
  setSelectedPhaseId?: (id: string) => void;
  onOpenPhaseModal?: () => void;
  timeView?: '1m' | '2m' | '3m' | 'all';
  setTimeView?: (v: '1m' | '2m' | '3m' | 'all') => void;
  customRange?: { startStr: string; endStr: string } | null;
  setCustomRange?: (r: { startStr: string; endStr: string } | null) => void;
  zoomLevel: number;
  setZoomLevel: React.Dispatch<React.SetStateAction<number>>;
  setPanOffset: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
  chartViewMode: 'timeline' | 'distribution';
  setChartViewMode: (mode: 'timeline' | 'distribution') => void;
  distributionStats?: DistributionStats;
  hideDistributionToggle?: boolean;
  gradeTypesList?: any[];
  selectedGradeTypeFilter?: GradeTypeFilterKey;
  setSelectedGradeTypeFilter?: (key: GradeTypeFilterKey) => void;
  granularity?: ChartGranularity;
  setGranularity?: (g: ChartGranularity) => void;
  resolvedGranularity?: ResolvedGranularity;
  rawPointCount?: number;
  displayedPointCount?: number;
  seriesList?: SeriesToggleMeta[];
  visibleSeries?: Record<ChartSeriesKey, boolean>;
  onToggleSeries?: (key: ChartSeriesKey) => void;
}

export const ChartControls: React.FC<ChartControlsProps> = ({
  zoomLevel,
  setZoomLevel,
  setPanOffset,
  chartViewMode,
  setChartViewMode,
  hideDistributionToggle = false,
  selectedGradeTypeFilter,
  setSelectedGradeTypeFilter,
  granularity = 'auto',
  setGranularity,
  resolvedGranularity = 'session',
  rawPointCount = 0,
  displayedPointCount = 0,
  seriesList = [],
  visibleSeries,
  onToggleSeries,
}) => {
  const unitLabel =
    resolvedGranularity === 'month'
      ? 'tháng'
      : resolvedGranularity === 'week'
      ? 'tuần'
      : 'buổi';

  return (
    <div className="flex flex-col gap-3 border-b border-slate-100 pb-3.5">
      {chartViewMode === 'timeline' ? (
        <>
          {/* Row 1: Title + Range summary + Granularity + Zoom + Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider shrink-0">
                Tiến Độ Học Tập
              </h3>
              {rawPointCount > 0 && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                  {resolvedGranularity === 'session'
                    ? `${rawPointCount} buổi`
                    : `${displayedPointCount} ${unitLabel} (${rawPointCount} buổi)`}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 justify-end">
              {setGranularity && rawPointCount > 8 && (
                <SegmentedControl<ChartGranularity>
                  flat
                  value={granularity}
                  onChange={setGranularity}
                  options={[
                    { value: 'auto', label: 'Tự Động' },
                    { value: 'session', label: 'Buổi' },
                    { value: 'week', label: 'Tuần' },
                    { value: 'month', label: 'Tháng' },
                  ]}
                  activeColor="bg-[#2563eb]"
                  size="sm"
                />
              )}

              <ZoomButtonGroup
                zoomLevel={zoomLevel}
                setZoomLevel={setZoomLevel}
                setPanOffset={setPanOffset}
                minZoom={1.0}
                maxZoom={4.0}
                step={0.5}
              />

              {!hideDistributionToggle && (
                <ViewModeButton
                  currentMode={chartViewMode}
                  onToggle={setChartViewMode}
                />
              )}
            </div>
          </div>

          {/* Row 2: Interactive Series Legend Toggles */}
          {seriesList.length > 0 && visibleSeries && onToggleSeries && (
            <div className="flex flex-wrap items-center gap-1.5">
              {seriesList
                .filter((s) => s.hasData)
                .map((s) => {
                  const active = visibleSeries[s.key];
                  return (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => onToggleSeries(s.key)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer border-0 shadow-none ${
                        active
                          ? 'bg-slate-100 text-slate-900'
                          : 'bg-slate-50 text-slate-400 opacity-60 hover:opacity-85'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 transition-opacity"
                        style={{
                          backgroundColor: active ? s.color : '#cbd5e1',
                        }}
                      />
                      <span>{s.label}</span>
                    </button>
                  );
                })}
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 w-full">
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider shrink-0">
            Phổ Điểm
          </h3>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {selectedGradeTypeFilter && setSelectedGradeTypeFilter && (
              <SegmentedControl<GradeTypeFilterKey>
                flat
                value={selectedGradeTypeFilter}
                onChange={setSelectedGradeTypeFilter}
                options={[
                  { value: 'overall', label: 'Tất Cả' },
                  { value: 'check_1', label: 'Từ Vựng' },
                  { value: 'check_2', label: 'Ngữ Pháp' },
                  { value: 'mock_test', label: 'Luyện Đề' },
                  { value: 'homework', label: 'BTVN' },
                ]}
                activeColor="bg-[#2563eb]"
                size="sm"
              />
            )}

            {!hideDistributionToggle && (
              <ViewModeButton
                currentMode={chartViewMode}
                onToggle={setChartViewMode}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ChartControls;
