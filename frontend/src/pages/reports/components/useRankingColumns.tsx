import React, { useMemo } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { MiniTrendSparkline } from './MiniTrendSparkline';
import { getStudentTier } from '../types';
import { format1Dec } from '../../../utils';
import { computeStudentOverallScore } from '../utils';

interface UseRankingColumnsProps {
  studentSessionsMap: Record<string, any[]>;
  selectedStudentId?: string;
}

export function useRankingColumns({ studentSessionsMap }: UseRankingColumnsProps) {
  // Pre-compute recent 5 weighted session scores once per student so MiniTrendSparkline memoization stays stable
  const recentScoresByStudent = useMemo(() => {
    const map = new Map<string, number[]>();
    Object.entries(studentSessionsMap || {}).forEach(([sid, list]) => {
      const valid = (list || []).filter(
        (sess) =>
          Number(sess.check_1) > 0 ||
          Number(sess.check_2) > 0 ||
          Number(sess.homework) > 0 ||
          Number(sess.homework_2) > 0 ||
          Number(sess.mock_test) > 0
      );
      const pts = valid
        .slice(-5)
        .map((sess) => {
          const c1 = Number(sess.check_1 || 0);
          const c2 = Number(sess.check_2 || 0);
          const mt = Number(sess.mock_test || 0);
          let wSum = 0;
          let wTot = 0;
          if (c1 > 0) { wSum += c1 * 0.30; wTot += 0.30; }
          if (c2 > 0) { wSum += c2 * 0.30; wTot += 0.30; }
          if (mt > 0) { wSum += mt * 0.40; wTot += 0.40; }
          return wTot > 0 ? wSum / wTot : 0;
        })
        .filter((v) => v > 0);
      map.set(String(sid), pts);
    });
    return map;
  }, [studentSessionsMap]);

  const rankingColumns = useMemo<ColumnDef<any>[]>(() => [
    {
      id: 'stt',
      size: 46,
      header: () => <div className="text-center w-full">STT</div>,
      meta: { headerText: 'STT', exportValue: (_: any, idx: number) => idx + 1 },
      cell: ({ row }) => (
        <div className="text-center font-extrabold text-slate-600 text-sm">{row.index + 1}</div>
      ),
      enableSorting: false,
      enableGlobalFilter: false,
    },
    {
      accessorKey: 'full_name',
      size: 160,
      header: 'Họ và Tên',
      meta: { headerText: 'Họ và Tên', exportValue: (r: any) => `${r.full_name}${r.nickname ? ` (${r.nickname})` : ''}` },
      cell: ({ row }) => {
        const r = row.original;
        return (
          <div className="font-extrabold text-slate-900 text-sm truncate">
            <span>{r.full_name}{r.nickname ? ` (${r.nickname})` : ''}</span>
          </div>
        );
      },
    },
    {
      accessorKey: 'class_name',
      size: 86,
      header: 'Lớp',
      meta: { headerText: 'Lớp Học', exportValue: (r: any) => r.class_name || 'Lớp học' },
      cell: (info) => (
        <span className="font-bold text-slate-700 text-xs whitespace-nowrap">
          {info.getValue<string>() || 'Lớp học'}
        </span>
      ),
    },
    {
      id: 'present_count',
      size: 96,
      accessorFn: (r) => (r.total_sessions > 0 ? (r.present_count / r.total_sessions) * 100 : 100),
      header: () => <div className="text-center w-full">Chuyên cần</div>,
      meta: {
        headerText: 'Chuyên cần',
        exportValue: (r: any) => {
          const total = r.total_sessions || 0;
          const present = r.present_count || 0;
          const pct = total > 0 ? Math.round((present / total) * 100) : 100;
          const hw = Number(r.avg_homework || 0);
          return hw > 0 ? `${pct}% (${present}/${total}, BTVN ${format1Dec(hw)})` : `${pct}% (${present}/${total})`;
        },
      },
      cell: ({ row }) => {
        const r = row.original;
        const total = r.total_sessions || 0;
        const present = r.present_count || 0;
        const pct = total > 0 ? Math.round((present / total) * 100) : 100;
        const hw = Number(r.avg_homework || 0);
        const dilLabel = r.diligence_label || '';

        let pctColor = 'text-emerald-700';
        if (total > 0) {
          if (pct < 50) pctColor = 'text-rose-700';
          else if (pct < 75) pctColor = 'text-orange-700';
          else if (pct < 90) pctColor = 'text-amber-700';
        }

        return (
          <div
            className="text-center leading-tight"
            title={`Đi học ${present}/${total} buổi (${pct}%)${hw > 0 ? ` — BTVN TB ${format1Dec(hw)}đ` : ''}${dilLabel ? ` — ${dilLabel}` : ''}`}
          >
            <div className={`font-mono font-extrabold text-sm ${pctColor}`}>{pct}%</div>
            <div className="text-[10px] font-mono font-semibold text-slate-400">
              {present}/{total}
            </div>
          </div>
        );
      },
    },
    {
      id: 'avg_vocab',
      size: 78,
      accessorFn: (r) => Number(r.avg_vocab ?? r.avg_check_1 ?? 0),
      header: () => <div className="text-center w-full">Từ Vựng</div>,
      meta: {
        headerText: 'Từ Vựng',
        exportValue: (r: any) => {
          const v = Number(r.avg_vocab ?? r.avg_check_1);
          return v > 0 ? format1Dec(v) : '-';
        },
      },
      cell: ({ row }) => {
        const val = Number(row.original.avg_vocab ?? row.original.avg_check_1) || 0;
        const pred = Number(row.original.pred_c1 ?? row.original.pred_vocab) || 0;
        return (
          <div
            className="text-center font-mono font-extrabold text-blue-600 text-sm"
            title={pred > 0 ? `Dự đoán buổi tới: ${format1Dec(pred)}` : undefined}
          >
            {val > 0 ? format1Dec(val) : '-'}
          </div>
        );
      },
    },
    {
      id: 'avg_grammar',
      size: 82,
      accessorFn: (r) => Number(r.avg_grammar ?? r.avg_check_2 ?? 0),
      header: () => <div className="text-center w-full">Ngữ Pháp</div>,
      meta: {
        headerText: 'Ngữ Pháp',
        exportValue: (r: any) => {
          const v = Number(r.avg_grammar ?? r.avg_check_2);
          return v > 0 ? format1Dec(v) : '-';
        },
      },
      cell: ({ row }) => {
        const val = Number(row.original.avg_grammar ?? row.original.avg_check_2) || 0;
        const pred = Number(row.original.pred_c2 ?? row.original.pred_grammar) || 0;
        return (
          <div
            className="text-center font-mono font-extrabold text-purple-600 text-sm"
            title={pred > 0 ? `Dự đoán buổi tới: ${format1Dec(pred)}` : undefined}
          >
            {val > 0 ? format1Dec(val) : '-'}
          </div>
        );
      },
    },
    {
      accessorKey: 'avg_homework',
      id: 'avg_homework',
      size: 72,
      header: () => <div className="text-center w-full">BTVN</div>,
      meta: {
        headerText: 'BTVN',
        exportValue: (r: any) =>
          Number(r.avg_homework) > 0 ? format1Dec(Number(r.avg_homework)) : '-',
      },
      cell: ({ row, getValue }) => {
        const val = Number(getValue()) || 0;
        const pred = Number(row.original.pred_hw ?? row.original.pred_homework) || 0;
        return (
          <div
            className="text-center font-mono font-extrabold text-emerald-600 text-sm"
            title={pred > 0 ? `Dự đoán buổi tới: ${format1Dec(pred)}` : undefined}
          >
            {val > 0 ? format1Dec(val) : '-'}
          </div>
        );
      },
    },
    {
      accessorKey: 'avg_mock_test',
      id: 'avg_mock_test',
      size: 82,
      header: () => <div className="text-center w-full">Luyện Đề</div>,
      meta: {
        headerText: 'Luyện Đề',
        exportValue: (r: any) =>
          Number(r.avg_mock_test) > 0 ? format1Dec(Number(r.avg_mock_test)) : '-',
      },
      cell: ({ row, getValue }) => {
        const val = Number(getValue()) || 0;
        const pred = Number(row.original.pred_mt ?? row.original.pred_mock_test) || 0;
        return (
          <div
            className="text-center font-mono font-extrabold text-amber-600 text-sm"
            title={pred > 0 ? `Dự đoán buổi tới: ${format1Dec(pred)}` : undefined}
          >
            {val > 0 ? format1Dec(val) : '-'}
          </div>
        );
      },
    },
    {
      id: 'trend_sparkline',
      size: 108,
      header: () => <div className="text-center w-full">Xu Hướng</div>,
      meta: {
        headerText: 'Xu Hướng',
        exportValue: (r: any) =>
          Number(r.trend_slope || 0) > 0
            ? `+${format1Dec(Number(r.trend_slope))}/buổi`
            : `${format1Dec(Number(r.trend_slope || 0))}/buổi`,
      },
      enableSorting: false,
      enableGlobalFilter: false,
      cell: ({ row }) => {
        const r = row.original;
        const recentScores = recentScoresByStudent.get(String(r.student_id)) || [];
        const slope = Number(r.trend_slope || 0);
        const ema = Number(r.ema_level || 0);
        return <MiniTrendSparkline points={recentScores} slope={slope} ema={ema} />;
      },
    },
    {
      id: 'overallAvg',
      size: 176,
      header: () => <div className="text-center w-full">Tổng điểm</div>,
      meta: {
        headerText: 'Tổng điểm',
        exportValue: (r: any) => {
          const avg = computeStudentOverallScore(r);
          if (avg === 0) return 'Chưa có điểm';
          const tier = getStudentTier(avg);
          return `${format1Dec(avg)} (${tier.name} - ${tier.title})`;
        },
      },
      accessorFn: (r: any) => computeStudentOverallScore(r),
      cell: ({ getValue }) => {
        const avg = getValue<number>();
        if (avg === 0) {
          return (
            <div className="text-center">
              <span className="font-mono font-bold text-slate-400 text-xs">-</span>
            </div>
          );
        }
        const tier = getStudentTier(avg);
        return (
          <div className="flex items-center justify-center gap-2.5" title={`${tier.name} — ${tier.title}`}>
            <span className={`font-mono font-black text-base ${tier.text}`}>
              {format1Dec(avg)}
            </span>
            <div className="w-10 h-10 flex items-center justify-center shrink-0 overflow-visible">
              <img
                src={tier.badge}
                alt={tier.name}
                className={`w-9 h-9 object-contain ${tier.scale || ''}`}
              />
            </div>
            <span className={`text-[11px] font-extrabold whitespace-nowrap ${tier.text}`}>
              {tier.name}
            </span>
          </div>
        );
      },
    },
  ], [recentScoresByStudent]);

  return { rankingColumns };
}
