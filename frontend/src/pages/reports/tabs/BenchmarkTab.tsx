import React, { useEffect } from 'react';
import { HeadToHeadDuel } from '../components/HeadToHeadDuel';

interface BenchmarkTabProps {
  loading: boolean;
  classes: any[];
  studentRankings: any[];
  sessionRecords: any[];
  compareClassAId: string;
  setCompareClassAId: (id: string) => void;
  compareClassBId: string;
  setCompareClassBId: (id: string) => void;
  selectedClassId: string;
  analyticsSummary: any;
  classAnalyticsMap: Record<string, any>;
}

export const BenchmarkTab: React.FC<BenchmarkTabProps> = ({
  classes,
  studentRankings,
  sessionRecords,
  compareClassAId,
  setCompareClassAId,
  compareClassBId,
  setCompareClassBId,
  selectedClassId,
  analyticsSummary,
  classAnalyticsMap,
}) => {
  const isNoClass = !selectedClassId || selectedClassId === 'all';

  useEffect(() => {
    if (!isNoClass && selectedClassId !== compareClassAId) {
      setCompareClassAId(selectedClassId);
      if (compareClassBId === selectedClassId) {
        const other = classes.find((c) => String(c.id) !== selectedClassId);
        if (other) setCompareClassBId(String(other.id));
      }
    }
  }, [isNoClass, selectedClassId, compareClassAId, compareClassBId, classes, setCompareClassAId, setCompareClassBId]);

  if (isNoClass) {
    return (
      <div className="space-y-4 select-none">
        <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
              So Sánh Lớp
            </h3>
            <span className="text-xs font-semibold text-slate-400">
              Chọn một lớp học cụ thể để so sánh đối đầu
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-10 text-center text-xs font-semibold text-slate-400 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)]">
          Vui lòng chọn lớp học ở thanh bộ lọc phía trên để xem so sánh chi tiết giữa các lớp.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 mb-8">
      {/* 2-CLASS HEAD-TO-HEAD COMPARISON DUEL */}
      <div className="animate-cascade-1">
        <HeadToHeadDuel
          classes={classes}
          studentRankings={studentRankings}
          sessionRecords={sessionRecords}
          compareClassAId={compareClassAId}
          setCompareClassAId={setCompareClassAId}
          compareClassBId={compareClassBId}
          setCompareClassBId={setCompareClassBId}
          selectedClassId={selectedClassId}
          analyticsSummary={analyticsSummary}
          classAnalyticsMap={classAnalyticsMap}
        />
      </div>
    </div>
  );
};
