import React from 'react';
import { PageHeader } from '../../components/layout';
import { Button } from '../../components/button';
import { useDashboardData } from './hooks/useDashboardData';
import { DashboardStatsGrid } from './components/DashboardStatsGrid';
import { TodaySessionsList } from './components/TodaySessionsList';
import { DashboardAnalyticsRow } from './components/DashboardAnalyticsRow';
import { ActiveClassesOverview } from './components/ActiveClassesOverview';
import { DashboardSidebar } from './components/DashboardSidebar';

function formatVietnameseToday(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  return `${days[dt.getDay()]}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

export default function DashboardPage({ isActive = true }: { isActive?: boolean }) {
  const {
    todayStr,
    stats,
    todaySessions,
    upcomingSessions,
    weeklyLoad,
    scoreTiers,
    recentTrend,
    activeClasses,
    studentAlerts,
  } = useDashboardData(isActive);

  const navigateTo = (tab: string, extraData?: { classId?: number }) => {
    if (extraData?.classId) {
      sessionStorage.setItem('cm_active_class_id', String(extraData.classId));
      window.dispatchEvent(new CustomEvent('navigate-to-class', { detail: { classId: extraData.classId } }));
    }
    window.dispatchEvent(new CustomEvent('navigate-to-tab', { detail: { tabId: tab } }));
  };

  return (
    <div className="h-full w-full overflow-y-auto p-4 sm:p-6 bg-[#f1f5f9] text-slate-900 select-none font-sans scrollbar-thin">
      <div className="w-full space-y-5">
        {/* 1. Unified Page Header */}
        <PageHeader
          title="Bảng Điều Khiển"
          meta={
            <span className="px-2.5 py-0.5 rounded-full bg-white text-slate-600 text-xs font-bold shadow-2xs">
              {formatVietnameseToday(todayStr)}
            </span>
          }
          actions={
            <>
              <Button variant="white" size="md" type="button" onClick={() => navigateTo('schedule')}>
                Lịch Học
              </Button>
              <Button variant="primary" size="md" type="button" onClick={() => navigateTo('classes')}>
                Vào Lớp Học
              </Button>
            </>
          }
        />

        {/* 2. Executive KPI Row */}
        <DashboardStatsGrid stats={stats} onNavigate={navigateTo} />

        {/* 3. Main 12-Column Operational & Analytics Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-5 min-w-0">
            <TodaySessionsList
              sessions={todaySessions}
              upcomingSessions={upcomingSessions}
              onNavigate={navigateTo}
            />

            <DashboardAnalyticsRow
              weeklyLoad={weeklyLoad}
              scoreTiers={scoreTiers}
              recentTrend={recentTrend}
              onNavigate={navigateTo}
            />

            <ActiveClassesOverview classes={activeClasses} onNavigate={navigateTo} />
          </div>

          <div className="lg:col-span-4 min-w-0">
            <DashboardSidebar alerts={studentAlerts} onNavigate={navigateTo} />
          </div>
        </div>
      </div>
    </div>
  );
}
