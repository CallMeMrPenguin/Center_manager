import React, { useMemo, useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { DataTable } from '../../../components/DataTable';
import { SegmentedControl } from '../../../components/SegmentedControl';
import { format1Dec } from '../../../utils';
import { appendClassToFilename } from '../../../utils/excelTheme';
import { getMasteryRateStyle, useMasteryRateColors } from './heatmapUtils';
import { exportUnitBreakdownExcel } from '../utils/exportReportSections';

export interface UnitBreakdownItem {
  skill: string;
  unit_key: string;
  unit_name?: string;
  grammar_topic?: string;
  avg_score: number;
  student_count: number;
  mastered_count: number;
  partial_count: number;
  regressed_count: number;
  weak_count: number;
  mastery_pct: number;
  recommendation: string;
}

interface UnitBreakdownTableProps {
  data: UnitBreakdownItem[];
  classNameLabel?: string;
}

export const UnitBreakdownTable: React.FC<UnitBreakdownTableProps> = ({ data, classNameLabel }) => {
  const masteryColorConfig = useMasteryRateColors();
  const [skillFilter, setSkillFilter] = useState<'all' | 'vocab' | 'grammar'>('all');

  const filteredData = useMemo(() => {
    if (skillFilter === 'all') return data;
    return data.filter((d) => d.skill === skillFilter);
  }, [data, skillFilter]);

  const columns = useMemo<ColumnDef<UnitBreakdownItem>[]>(
    () => [
      {
        id: 'stt',
        size: 52,
        header: () => <div className="text-center w-full">STT</div>,
        meta: { headerText: 'STT', exportValue: (_: any, idx: number) => idx + 1 },
        cell: ({ row }) => (
          <div className="text-center font-mono font-bold text-slate-400 text-xs">{row.index + 1}</div>
        ),
        enableSorting: false,
        enableGlobalFilter: false,
      },
      {
        accessorKey: 'unit_key',
        header: 'Unit & Chủ Đề',
        meta: {
          headerText: 'Unit & Chủ Đề',
          exportValue: (r: UnitBreakdownItem) => {
            const sub = r.unit_name || (r.skill === 'grammar' ? r.grammar_topic : '');
            return sub && !r.unit_key.includes(sub) ? `${r.unit_key} - ${sub}` : r.unit_key;
          },
        },
        cell: ({ row }) => {
          const isGrammar = row.original.skill === 'grammar';
          const colorClass = isGrammar ? 'text-purple-700' : 'text-blue-700';
          const subTitle = row.original.unit_name || (isGrammar && row.original.grammar_topic ? row.original.grammar_topic : '');
          return (
            <div className="flex flex-col py-0.5">
              <span className="font-extrabold text-slate-900 text-sm">
                {row.original.unit_key}
              </span>
              {subTitle && !row.original.unit_key.includes(subTitle) && (
                <span className={`text-xs font-semibold ${colorClass}`}>
                  {subTitle}
                </span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'skill',
        size: 130,
        header: 'Kỹ Năng',
        meta: {
          headerText: 'Kỹ Năng',
          exportValue: (r: UnitBreakdownItem) =>
            r.skill === 'grammar' ? 'Ngữ Pháp' : r.skill === 'vocab' ? 'Từ Vựng' : 'Tổng Hợp',
        },
        cell: ({ row }) => {
          const isGrammar = row.original.skill === 'grammar';
          const isVocab = row.original.skill === 'vocab';
          return (
            <span
              className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                isGrammar
                  ? 'bg-purple-50 text-purple-700'
                  : isVocab
                  ? 'bg-blue-50 text-blue-700'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {isGrammar ? 'Ngữ Pháp' : isVocab ? 'Từ Vựng' : 'Tổng Hợp'}
            </span>
          );
        },
      },
      {
        accessorKey: 'avg_score',
        size: 110,
        header: () => <div className="text-center w-full">Điểm TB</div>,
        meta: {
          headerText: 'Điểm TB',
          exportValue: (r: UnitBreakdownItem) => format1Dec(r.avg_score),
        },
        cell: ({ getValue }) => {
          const score = getValue<number>();
          const badgeCls =
            score >= 8.0
              ? 'bg-emerald-50 text-emerald-700'
              : score >= 6.5
              ? 'bg-blue-50 text-blue-700'
              : score >= 5.0
              ? 'bg-amber-50 text-amber-700'
              : 'bg-rose-50 text-rose-700';
          return (
            <div className="text-center">
              <span className={`inline-flex px-2.5 py-0.5 rounded-lg font-mono font-black text-sm ${badgeCls}`}>
                {format1Dec(score)}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: 'student_count',
        size: 95,
        header: () => <div className="text-center w-full">Số HS</div>,
        meta: {
          headerText: 'Số HS',
          exportValue: (r: UnitBreakdownItem) => r.student_count,
        },
        cell: ({ getValue }) => (
          <div className="text-center text-sm text-slate-800 font-mono font-extrabold">
            {getValue<number>()}
          </div>
        ),
      },
      {
        accessorKey: 'mastery_pct',
        header: 'Tỷ Lệ Nắm Vững',
        size: 165,
        minSize: 145,
        meta: {
          headerText: 'Tỷ Lệ Nắm Vững',
          exportValue: (r: UnitBreakdownItem) => `${r.mastery_pct}% (${r.mastered_count}/${r.student_count} HS)`,
        },
        cell: ({ row }) => {
          const pct = row.original.mastery_pct;
          const mastered = row.original.mastered_count;
          const total = row.original.student_count;
          const rateStyle = getMasteryRateStyle(pct, masteryColorConfig);

          return (
            <div className="min-w-[130px] max-w-[160px] space-y-1.5 py-0.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className={`font-black font-mono shrink-0 ${rateStyle.textColor}`}>{pct}%</span>
                <span className="text-[11px] text-slate-500 font-mono shrink-0 font-bold">
                  {mastered}/{total} HS
                </span>
              </div>
              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${rateStyle.barColor}`}
                  style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                />
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'weak_count',
        size: 115,
        header: () => <div className="text-center w-full">Cần Phụ Đạo</div>,
        meta: {
          headerText: 'Cần Phụ Đạo',
          exportValue: (r: UnitBreakdownItem) => `${r.weak_count} HS`,
        },
        cell: ({ getValue }) => {
          const count = getValue<number>();
          return (
            <div className="text-center">
              <span
                className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-mono font-extrabold ${
                  count === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                }`}
              >
                {count} HS
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: 'recommendation',
        header: 'Định Hướng',
        size: 300,
        minSize: 220,
        meta: {
          headerText: 'Định Hướng',
          exportValue: (r: UnitBreakdownItem) => r.recommendation || '',
        },
        cell: ({ getValue }) => (
          <span className="text-xs text-slate-700 font-medium leading-relaxed block py-1">
            {getValue<string>()}
          </span>
        ),
      },
    ],
    [masteryColorConfig]
  );

  return (
    <div className="bg-white border-0 rounded-2xl p-5 space-y-4 select-none shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] animate-cascade-3">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-100">
        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
          Thống Kê Từng Unit & Chủ Đề
        </h3>

        <SegmentedControl<'all' | 'vocab' | 'grammar'>
          flat
          value={skillFilter}
          onChange={setSkillFilter}
          options={[
            { value: 'all', label: 'Tất Cả' },
            { value: 'vocab', label: 'Từ Vựng' },
            { value: 'grammar', label: 'Ngữ Pháp' },
          ]}
          size="sm"
        />
      </div>

      <DataTable<UnitBreakdownItem>
        tableId="unit-breakdown-table"
        exportVisibleColumnsOnly={true}
        data={filteredData}
        columns={columns}
        pageSize={20}
        searchPlaceholder="Tìm theo bài học, kỹ năng..."
        emptyMessage="Chưa có dữ liệu bài học nào."
        exportFilename={appendClassToFilename('Thống Kê Kỹ Năng & Unit', classNameLabel)}
        onExportExcel={() => exportUnitBreakdownExcel({ units: filteredData, className: classNameLabel })}
        borderless={true}
        initialSorting={[{ id: 'avg_score', desc: false }]}
      />
    </div>
  );
};
