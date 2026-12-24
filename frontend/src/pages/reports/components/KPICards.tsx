import React from 'react';
import { KpiCard } from '../../../components/layout';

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
}

export const KPICards: React.FC<KPICardsProps> = React.memo(({ stats }) => {
  const hasMockTest = stats.mockTest !== undefined && stats.mockTest !== null && stats.mockTest !== '-';
  const hasHw = stats.hw !== undefined && stats.hw !== null && stats.hw !== '-';
  const diligenceVal = stats.diligencePct != null ? `${stats.diligencePct}%` : `${stats.attendancePct}%`;
  const diligenceMeta = hasHw
    ? `Đi học ${stats.attendancePct}% · BTVN ${stats.hw}`
    : `Đi học ${stats.attendancePct}%`;

  return (
    <div className={`grid grid-cols-2 md:grid-cols-3 ${hasMockTest ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-3 sm:gap-4 select-none`}>
      <KpiCard
        label="Từ vựng"
        value={stats.c1}
        suffix="/ 10"
        accent="blue"
        meta={`${stats.c1Diff} so với kỳ trước`}
      />
      <KpiCard
        label="Ngữ pháp"
        value={stats.c2}
        suffix="/ 10"
        accent="purple"
        meta={`${stats.c2Diff} so với kỳ trước`}
      />
      {hasMockTest && (
        <KpiCard
          label="Luyện đề"
          value={stats.mockTest}
          suffix="/ 10"
          accent="cyan"
          meta={`${stats.mockTestDiff || '+0.0'} so với kỳ trước`}
        />
      )}
      <KpiCard
        label="Năng lực"
        value={stats.overall}
        suffix="/ 10"
        accent="amber"
        meta={`${stats.overallDiff} so với kỳ trước`}
      />
      <KpiCard
        label="Chuyên cần"
        value={diligenceVal}
        accent="emerald"
        meta={diligenceMeta}
      />
    </div>
  );
});
