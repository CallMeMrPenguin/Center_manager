import React from 'react';
import { KpiCard } from '../../../components/layout';

interface AssignmentsKpiCardsProps {
  kpis: {
    total: number;
    dueUpcoming: number;
    avgRate: number;
    avgScore: string;
  };
}

export const AssignmentsKpiCards: React.FC<AssignmentsKpiCardsProps> = ({ kpis }) => {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <KpiCard
        label="Tổng số bài tập"
        value={kpis.total}
        accent="blue"
        meta="Đã giao cho các lớp"
      />
      <KpiCard
        label="Đang mở"
        value={kpis.dueUpcoming}
        accent="purple"
        meta="Còn hạn nộp"
      />
      <KpiCard
        label="Tỷ lệ nộp bài"
        value={`${kpis.avgRate}%`}
        accent="emerald"
        meta="Trung bình toàn bộ"
      />
      <KpiCard
        label="Điểm BTVN TB"
        value={kpis.avgScore}
        suffix={kpis.avgScore !== '-' ? '/ 10' : undefined}
        accent="amber"
      />
    </div>
  );
};
