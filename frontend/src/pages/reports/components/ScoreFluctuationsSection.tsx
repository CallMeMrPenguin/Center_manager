import React, { useState, useMemo } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Activity, ChevronDown, ChevronUp, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { DataTable } from '../../../components/DataTable';
import { format1Dec, trunc1Dec } from '../../../utils';
import { appendClassToFilename } from '../../../utils/excelTheme';
import { exportFluctuationsExcel } from '../utils/exportReportSections';

interface ScoreFluctuationsSectionProps {
  loading: boolean;
  studentRankings: any[];
  sessionRecords: any[];
  selectedClassId: string;
  selectedStudentId: string;
  onSelectRankingStudent: (studentId: number) => void;
}

export const ScoreFluctuationsSection: React.FC<ScoreFluctuationsSectionProps> = ({
  loading,
  studentRankings,
  sessionRecords,
  selectedClassId,
  selectedStudentId,
  onSelectRankingStudent,
}) => {
  const isNoClass = !selectedClassId || selectedClassId === 'all';

  const scoreFluctuations = useMemo(() => {
    if (isNoClass) return [];
    const rawList = selectedClassId ? studentRankings.filter(r => String(r.class_id) === selectedClassId) : studentRankings;
    if (!rawList || rawList.length === 0) return [];

    const studentSessionsMap: Record<number, any[]> = {};
    sessionRecords.forEach(r => {
      const sid = r.student_id;
      if (sid) {
        if (!studentSessionsMap[sid]) studentSessionsMap[sid] = [];
        studentSessionsMap[sid].push(r);
      }
    });

    const list: any[] = [];
    rawList.forEach(s => {
      const sSessions = (studentSessionsMap[s.student_id] || [])
        .filter(r => Number(r.check_1) > 0 || Number(r.check_2) > 0 || Number(r.homework) > 0 || Number(r.mock_test) > 0)
        .sort((a, b) => (a.date > b.date ? 1 : -1));

      const getSessionScore = (r: any) => {
        const c1 = Number(r.check_1 || 0);
        const c2 = Number(r.check_2 || 0);
        const hw = Number(r.homework || 0);
        const mt = Number(r.mock_test || 0);
        let wSum = 0;
        let wTot = 0;
        if (c1 > 0) { wSum += c1 * 0.30; wTot += 0.30; }
        if (c2 > 0) { wSum += c2 * 0.30; wTot += 0.30; }
        if (hw > 0) { wSum += hw * 0.05; wTot += 0.05; }
        if (mt > 0) { wSum += mt * 0.35; wTot += 0.35; }
        return wTot > 0 ? wSum / wTot : 0;
      };

      let baseline = 0;
      let current = 0;
      let delta = 0;

      if (sSessions.length >= 1) {
        const sampleCount = Math.min(3, sSessions.length);
        const firstSample = sSessions.slice(0, sampleCount).map(getSessionScore);
        baseline = trunc1Dec(firstSample.reduce((a, b) => a + b, 0) / firstSample.length);

        const latestSample = sSessions.slice(-sampleCount).map(getSessionScore);
        current = trunc1Dec(latestSample.reduce((a, b) => a + b, 0) / latestSample.length);
        delta = trunc1Dec(current - baseline);
      } else {
        const ema = Number(s.ema_level || 0);
        baseline = trunc1Dec(ema);
        current = trunc1Dec(ema);
        delta = 0.0;
      }

      let statusLabel = 'Duy trì ổn định';
      let statusType: 'breakthrough' | 'improving' | 'stable' | 'declining' | 'critical' = 'stable';
      const isHighTier = current >= 8.0 || baseline >= 8.5;

      if (delta >= 1.5) {
        statusLabel = `Bứt phá mạnh (+${format1Dec(delta)})`;
        statusType = 'breakthrough';
      } else if (delta >= 0.5) {
        statusLabel = `Tiến bộ tốt (+${format1Dec(delta)})`;
        statusType = 'improving';
      } else if (isHighTier && delta >= -0.8) {
        statusLabel = delta >= 0 ? `Giữ vững phong độ cao (+${format1Dec(delta)})` : `Duy trì xuất sắc (${format1Dec(delta)})`;
        statusType = 'stable';
      } else if (delta <= -1.5) {
        statusLabel = `Sụt giảm nghiêm trọng (${format1Dec(delta)})`;
        statusType = 'critical';
      } else if (delta <= -0.5) {
        statusLabel = isHighTier ? `Giảm nhẹ ở mức giỏi (${format1Dec(delta)})` : `Có chiều hướng giảm (${format1Dec(delta)})`;
        statusType = isHighTier ? 'stable' : 'declining';
      } else {
        statusLabel = delta > 0 ? `Tăng nhẹ (+${format1Dec(delta)})` : delta < 0 ? `Biến động nhẹ (${format1Dec(delta)})` : 'Duy trì ổn định';
        statusType = 'stable';
      }

      list.push({
        student_id: s.student_id,
        full_name: s.full_name,
        nickname: s.nickname,
        class_name: s.class_name,
        class_id: s.class_id,
        baseline,
        current,
        delta,
        statusLabel,
        statusType,
        sessionCount: sSessions.length,
        ema: Number(s.ema_level || 0)
      });
    });

    return list.sort((a, b) => b.delta - a.delta);
  }, [studentRankings, sessionRecords, selectedClassId]);

  const fluctuationColumns = useMemo<ColumnDef<any>[]>(() => [
    {
      id: 'stt',
      header: () => <div className="text-center w-full">STT</div>,
      meta: { headerText: 'STT', exportValue: (_: any, idx: number) => idx + 1 },
      cell: ({ row }) => <div className="text-center font-bold text-slate-400">{row.index + 1}</div>,
      enableSorting: false,
      enableGlobalFilter: false,
    },
    {
      accessorKey: 'full_name',
      header: 'Họ và Tên',
      meta: { headerText: 'Họ và Tên', exportValue: (r: any) => `${r.full_name}${r.nickname ? ` (${r.nickname})` : ''}` },
      cell: ({ row }) => {
        const r = row.original;
        return (
          <div className="font-extrabold text-slate-900 dark:text-white text-sm flex items-center justify-between gap-2">
            <span>{r.full_name}{r.nickname ? ` - ${r.nickname}` : ''}</span>
          </div>
        );
      },
    },
    {
      accessorKey: 'class_name',
      header: 'Lớp Học',
      meta: { headerText: 'Lớp Học', exportValue: (r: any) => r.class_name || 'Lớp học' },
      cell: (info) => (
        <span className="inline-block px-2.5 py-0.5 rounded-lg text-xs font-black bg-indigo-50 dark:bg-[#1c2442] text-indigo-600 dark:text-indigo-300">
          {info.getValue<string>() || 'Lớp học'}
        </span>
      ),
    },
    {
      accessorKey: 'baseline',
      header: () => <div className="text-center w-full">Đầu Vào (3 buổi đầu)</div>,
      meta: { headerText: 'Đầu Vào (3 buổi đầu)', exportValue: (r: any) => r.baseline > 0 ? format1Dec(r.baseline) : '-' },
      cell: ({ getValue }) => <div className="text-center font-mono font-bold text-slate-700 dark:text-slate-300 text-sm">{getValue<number>() > 0 ? format1Dec(getValue<number>()) : '-'}</div>,
    },
    {
      accessorKey: 'current',
      header: () => <div className="text-center w-full">Hiện Tại (3 buổi gần nhất)</div>,
      meta: { headerText: 'Hiện Tại (3 buổi gần nhất)', exportValue: (r: any) => r.current > 0 ? format1Dec(r.current) : '-' },
      cell: ({ getValue }) => <div className="text-center font-mono font-black text-indigo-300 text-sm">{getValue<number>() > 0 ? format1Dec(getValue<number>()) : '-'}</div>,
    },
    {
      accessorKey: 'delta',
      header: () => <div className="text-center w-full">Mức Biến Động</div>,
      meta: { headerText: 'Mức Biến Động', exportValue: (r: any) => r.delta > 0 ? `+${format1Dec(r.delta)}` : format1Dec(r.delta) },
      cell: ({ row }) => {
        const delta = Number(row.original.delta || 0);
        const isUp = delta > 0.05;
        const isDown = delta < -0.05;
        return (
          <div className="text-center">
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-mono font-black ${isUp ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' :
              isDown ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400' :
                'bg-slate-500/15 text-slate-700 dark:text-slate-300'
              }`}>
              {isUp ? <TrendingUp size={13} /> : isDown ? <TrendingDown size={13} /> : <Minus size={13} />}
              <span>{delta > 0 ? `+${format1Dec(delta)}` : format1Dec(delta)}</span>
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: 'statusLabel',
      header: () => <div className="text-center w-full">Đánh Giá Xu Hướng</div>,
      meta: { headerText: 'Đánh Giá Xu Hướng', exportValue: (r: any) => r.statusLabel },
      cell: ({ row }) => {
        const type = row.original.statusType;
        const label = row.original.statusLabel;
        const cls =
          type === 'breakthrough' ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300' :
            type === 'improving' ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300' :
              type === 'declining' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' :
                type === 'critical' ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300' :
                  'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300';

        return (
          <div className="text-center">
            <span className={`inline-block px-2.5 py-0.5 rounded-lg text-[10px] font-black ${cls}`}>{label}</span>
          </div>
        );
      },
    },
    {
      accessorKey: 'sessionCount',
      header: () => <div className="text-center w-full">Số Buổi Đã Học</div>,
      meta: { headerText: 'Số Buổi', exportValue: (r: any) => r.sessionCount },
      cell: ({ getValue }) => <div className="text-center font-mono font-bold text-slate-700 dark:text-slate-300 text-sm">{getValue<number>()} buổi</div>,
    },
    {
      id: 'actions',
      header: () => <div className="text-center w-full">Thao Tác</div>,
      meta: { headerText: 'Thao Tác' },
      enableSorting: false,
      enableGlobalFilter: false,
      cell: ({ row }) => (
        <div className="text-center">
          <button
            onClick={(e) => { e.stopPropagation(); onSelectRankingStudent(row.original.student_id); }}
            className="px-2.5 py-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition cursor-pointer inline-flex items-center text-[11px] font-bold"
          >
            <span>Xem chi tiết</span>
          </button>
        </div>
      ),
    },
  ], [selectedStudentId, onSelectRankingStudent]);

  return (
    <div className="bg-white dark:bg-[#0b0f19] rounded-2xl p-6 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08),0_2px_4px_-1px_rgba(15,23,42,0.04)] dark:shadow-xl space-y-6 animate-cascade-4">
      <div className="flex flex-wrap items-center justify-between gap-4 select-none pb-1">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wider">
            Biến Động Điểm Số
          </h3>
          {isNoClass && (
            <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
              (Chưa chọn lớp học)
            </span>
          )}
        </div>
      </div>

      <DataTable
        tableId="reports-fluctuations-table"
        exportFilename={appendClassToFilename(
          'Biến Động Điểm Số',
          scoreFluctuations[0]?.class_name
        )}
        exportVisibleColumnsOnly={true}
        onExportExcel={() =>
          exportFluctuationsExcel({
            rankings: selectedClassId
              ? studentRankings.filter((r) => String(r.class_id) === selectedClassId)
              : studentRankings,
            sessionRecords,
            className: scoreFluctuations[0]?.class_name,
          })
        }
        data={scoreFluctuations}
        columns={fluctuationColumns}
        loading={loading}
        searchPlaceholder="Tìm học sinh theo tên..."
        emptyMessage={isNoClass ? "Vui lòng chọn lớp học để xem biến động điểm số." : "Không có dữ liệu biến động điểm số."}
        pageSize={20}
        borderless={true}
        onRowClick={(r: any) => onSelectRankingStudent(r.student_id)}
        getRowClassName={(row: any) =>
          String(row.student_id) === String(selectedStudentId)
            ? '!bg-blue-500/15 dark:!bg-blue-600/25 hover:!bg-blue-500/25 dark:hover:!bg-blue-600/35 font-black ring-1 ring-inset ring-blue-500/50 shadow-inner'
            : ''
        }
      />
    </div>
  );
};
