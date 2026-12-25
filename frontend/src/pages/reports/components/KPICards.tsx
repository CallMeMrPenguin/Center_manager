import React from 'react';
import { KpiCard } from '../../../components/layout';
import type { ChartSeriesKey } from '../utils/chartDataUtils';
import type { GradeTypeFilterKey } from '../utils/distributionAnalytics';

interface KPICardsProps {
  stats: {
    c1: string | number;
    c2: string | number;
    hw: string | number;
    mockTest?: string | number;
    overall: string | number;
    attendancePct: number;
    diligencePct?: number;
    diligenceLabel?: string;
    sessionCount: number;
    c1Diff: string;
    c2Diff: string;
    hwDiff: string;
    mockTestDiff?: string;
    overallDiff: string;
    rank: string;
    level: string;
  };
  engine: any;
  hasSelectedStudent: boolean;
  visibleSeries?: Record<ChartSeriesKey, boolean>;
  chartViewMode?: 'timeline' | 'distribution';
  selectedGradeTypeFilter?: GradeTypeFilterKey;
}

export const KPICards: React.FC<KPICardsProps> = React.memo(({
  stats,
  visibleSeries,
  chartViewMode = 'timeline',
  selectedGradeTypeFilter = 'overall',
}) => {
  const hasMockTest = stats.mockTest !== undefined && stats.mockTest !== null && stats.mockTest !== '-';

  const allCards: Array<{
    key: ChartSeriesKey;
    distKey: GradeTypeFilterKey;
    label: string;
    value: string | number;
    accent: 'blue' | 'purple' | 'cyan' | 'emerald';
    meta: string;
    available: boolean;
  }> = [
    {
      key: 'check1',
      distKey: 'check_1',
      label: 'Từ vựng',
      value: stats.c1,
      accent: 'blue',
      meta: `${stats.c1Diff} so với kỳ trước`,
      available: true,
    },
    {
      key: 'check2',
      distKey: 'check_2',
      label: 'Ngữ pháp',
      value: stats.c2,
      accent: 'purple',
      meta: `${stats.c2Diff} so với kỳ trước`,
      available: true,
    },
    {
      key: 'mockTest',
      distKey: 'mock_test',
      label: 'Luyện đề',
      value: stats.mockTest ?? '-',
      accent: 'cyan',
      meta: `${stats.mockTestDiff || '+0.0'} so với kỳ trước`,
      available: hasMockTest,
    },
    {
      key: 'homework',
      distKey: 'homework',
      label: 'BTVN',
      value: stats.hw,
      accent: 'emerald',
      meta: `${stats.hwDiff} so với kỳ trước`,
      available: true,
    },
  ];

  const cards = allCards.filter((card) => {
    if (!card.available) return false;
    if (chartViewMode === 'distribution') {
      return selectedGradeTypeFilter === 'overall' || selectedGradeTypeFilter === card.distKey;
    }
    return visibleSeries ? visibleSeries[card.key] !== false : true;
  });

  if (cards.length === 0) return null;

  const gridColsClass =
    cards.length === 1
      ? 'grid-cols-1'
      : cards.length === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : cards.length === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : 'grid-cols-2 lg:grid-cols-4';

  return (
    <div className={`grid ${gridColsClass} gap-3.5 sm:gap-4 select-none`}>
      {cards.map((card) => (
        <KpiCard
          key={card.key}
          label={card.label}
          value={card.value}
          suffix="/ 10"
          accent={card.accent}
          meta={card.meta}
        />
      ))}
    </div>
  );
});
