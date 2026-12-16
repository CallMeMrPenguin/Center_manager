import React from 'react';
import { KpiCard } from '../../../components/layout';
import { DashboardStats } from '../types';
import { format1Dec } from '../../../utils';

interface DashboardStatsGridProps {
  stats: DashboardStats;
  onNavigate: (tab: string) => void;
}

export const DashboardStatsGrid: React.FC<DashboardStatsGridProps> = ({ stats, onNavigate }) => {
  const attendanceMeta =
    stats.todaySessionsCount > 0
      ? `${stats.attendanceCompletedCount}/${stats.todaySessionsCount} ca đã điểm danh`
      : `${stats.weekSessionsTotal} ca trong tuần này`;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <KpiCard
        label="Học sinh đang học"
        value={stats.activeStudents}
        accent="blue"
        meta={`Tổng ${stats.totalStudents} hồ sơ quản lý`}
        onClick={() => onNavigate('students')}
      />

      <KpiCard
        label="Lớp hoạt động"
        value={stats.activeClasses}
        accent="purple"
        meta={`${stats.totalTeachers} nhân sự phụ trách`}
        onClick={() => onNavigate('classes')}
      />

      <KpiCard
        label="Ca học hôm nay"
        value={stats.todaySessionsCount}
        accent="emerald"
        meta={attendanceMeta}
        onClick={() => onNavigate('schedule')}
      />

      <KpiCard
        label="Điểm trung bình"
        value={stats.centerAvgScore !== null ? format1Dec(stats.centerAvgScore) : '-'}
        suffix={stats.centerAvgScore !== null ? '/ 10' : undefined}
        accent="amber"
        meta={`Chuyên cần ${stats.attendanceRate}%`}
        onClick={() => onNavigate('reports')}
      />
    </div>
  );
};
