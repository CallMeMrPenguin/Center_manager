import React from 'react';
import { KpiCard } from '../../../components/layout';

interface ScheduleKpiCardsProps {
  total: number;
  done: number;
  upcoming?: number;
  off?: number;
}

export const ScheduleKpiCards: React.FC<ScheduleKpiCardsProps> = ({
  total,
  done,
  upcoming = 0,
  off = 0,
}) => {
  return (
    <div className="grid grid-cols-3 gap-3 sm:gap-4 shrink-0">
      <KpiCard
        label="Tổng ca học"
        value={total}
        accent="blue"
        meta={upcoming > 0 ? `${upcoming} ca sắp diễn ra` : undefined}
      />
      <KpiCard
        label="Đã hoàn thành"
        value={done}
        accent="emerald"
      />
      <KpiCard
        label="Nghỉ / Hủy"
        value={off}
        accent="rose"
      />
    </div>
  );
};
