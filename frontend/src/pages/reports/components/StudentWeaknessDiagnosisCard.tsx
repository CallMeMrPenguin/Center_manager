import React, { useState, useMemo } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { DataTable } from '../../../components/DataTable';
import { SegmentedControl } from '../../../components/tabs/SegmentedControl';
import { format1Dec } from '../../../utils';
import {
  computeWeaknessRemedialList,
  StudentRemedialSummaryRow,
  StudentWeakUnitItem,
} from '../utils/computeWeaknessRemedial';

export type { StudentWeakUnitItem, StudentRemedialSummaryRow };

interface StudentWeaknessDiagnosisCardProps {
  sessionRecords: any[];
  studentRankings: any[];
  selectedClassId: string;
  selectedStudentId?: string;
  classNameLabel?: string;
  onSelectStudent?: (studentId: number) => void;
  heatmapStudents?: any[];
  onExportExcel?: (rows: StudentRemedialSummaryRow[], skillFilter: 'all' | 'grammar' | 'vocab') => void;
}

export const StudentWeaknessDiagnosisCard: React.FC<StudentWeaknessDiagnosisCardProps> = ({
  sessionRecords,
  selectedClassId,
  selectedStudentId,
  classNameLabel,
  onSelectStudent,
  heatmapStudents,
  onExportExcel,
}) => {
  const [skillFilter, setSkillFilter] = useState<'all' | 'grammar' | 'vocab'>('all');
  const [expandedRowIds, setExpandedRowIds] = useState<Record<number, boolean>>({});

  const studentRemedialList = useMemo<StudentRemedialSummaryRow[]>(() => {
    return computeWeaknessRemedialList({
      heatmapStudents,
      sessionRecords,
      selectedClassId,
      selectedStudentId,
    });
  }, [heatmapStudents, sessionRecords, selectedClassId, selectedStudentId]);

  const filteredData = useMemo(() => {
    if (skillFilter === 'all') return studentRemedialList;
    if (skillFilter === 'grammar') {
      return studentRemedialList
        .filter((r) => r.grammar_count > 0)
        .map((r) => {
          const gUnits = r.weak_units.filter((u) => u.skill === 'grammar');
          const isUrgent = gUnits.some((u) => u.avg_score < 5.0);
          return {
            ...r,
            weak_units: gUnits,
            total_weak_count: gUnits.length,
            status: isUrgent ? 'Cần Phụ Đạo Gấp' : 'Cần Củng Cố',
            urgent_count: gUnits.filter((u) => u.avg_score < 5.0).length,
          };
        });
    }
    return studentRemedialList
      .filter((r) => r.vocab_count > 0)
      .map((r) => {
        const vUnits = r.weak_units.filter((u) => u.skill === 'vocab');
        const isUrgent = vUnits.some((u) => u.avg_score < 5.0);
        return {
          ...r,
          weak_units: vUnits,
          total_weak_count: vUnits.length,
          status: isUrgent ? 'Cần Phụ Đạo Gấp' : 'Cần Củng Cố',
          urgent_count: vUnits.filter((u) => u.avg_score < 5.0).length,
        };
      });
  }, [studentRemedialList, skillFilter]);

  const stats = useMemo(() => {
    const totalStudents = studentRemedialList.length;
    const grammarStudents = studentRemedialList.filter((r) => r.grammar_count > 0).length;
    const vocabStudents = studentRemedialList.filter((r) => r.vocab_count > 0).length;
    const urgentCount = studentRemedialList.filter((r) => r.urgent_count > 0).length;
    const urgentGrammarCount = studentRemedialList.filter((r) =>
      r.weak_units.some((u) => u.skill === 'grammar' && u.avg_score < 5.0)
    ).length;
    const urgentVocabCount = studentRemedialList.filter((r) =>
      r.weak_units.some((u) => u.skill === 'vocab' && u.avg_score < 5.0)
    ).length;
    const totalGrammarWeak = studentRemedialList.reduce((sum, r) => sum + r.grammar_count, 0);
    const totalVocabWeak = studentRemedialList.reduce((sum, r) => sum + r.vocab_count, 0);
    return {
      totalStudents,
      grammarStudents,
      vocabStudents,
      urgentCount,
      urgentGrammarCount,
      urgentVocabCount,
      totalGrammarWeak,
      totalVocabWeak,
    };
  }, [studentRemedialList]);

  const columns = useMemo<ColumnDef<StudentRemedialSummaryRow>[]>(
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
        accessorKey: 'student_name',
        size: 190,
        header: 'Học Sinh',
        meta: {
          headerText: 'Học Sinh',
          exportValue: (r: StudentRemedialSummaryRow) => `${r.student_name}${r.nickname ? ` (${r.nickname})` : ''}`,
        },
        cell: ({ row }) => {
          const r = row.original;
          return (
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-extrabold text-slate-900 text-sm truncate">
                {r.student_name}
                {r.nickname ? <span className="text-blue-600 font-bold ml-1">({r.nickname})</span> : null}
              </span>
              {r.class_name && (
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-bold shrink-0">
                  {r.class_name}
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: 'status_badge',
        size: 145,
        header: () => <div className="text-center w-full">Mức Độ</div>,
        meta: { headerText: 'Mức Độ', exportValue: (r: StudentRemedialSummaryRow) => r.status },
        accessorFn: (r: StudentRemedialSummaryRow) => (r.urgent_count > 0 ? 2 : 1),
        cell: ({ row }) => {
          const r = row.original;
          const isUrgent = r.urgent_count > 0;
          return (
            <div className="text-center">
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-black whitespace-nowrap ${
                  isUrgent ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'
                }`}
              >
                {r.status}
              </span>
            </div>
          );
        },
      },
      {
        id: 'weak_topics_list',
        size: 360,
        header:
          skillFilter === 'grammar'
            ? 'Chuyên Đề Ngữ Pháp Yếu'
            : skillFilter === 'vocab'
            ? 'Chuyên Đề Từ Vựng Yếu'
            : 'Chuyên Đề Cần Ôn Tập',
        meta: {
          headerText: 'Chuyên Đề Yếu',
          exportValue: (r: StudentRemedialSummaryRow) =>
            r.weak_units
              .map(
                (u: StudentWeakUnitItem) =>
                  `[${u.skill === 'grammar' ? 'Ngữ Pháp' : 'Từ Vựng'}] ${u.topic_name}: ${format1Dec(u.avg_score)}đ`
              )
              .join('\n'),
        },
        cell: ({ row }) => {
          const units = row.original.weak_units;
          const sid = row.original.student_id;
          const isExpanded = !!expandedRowIds[sid];
          const MAX_PREVIEW = 3;
          const visibleUnits = isExpanded ? units : units.slice(0, MAX_PREVIEW);
          const remaining = units.length - visibleUnits.length;

          return (
            <div className="flex flex-wrap items-center gap-1.5 py-1">
              {visibleUnits.map((u, i) => {
                const isGrammar = u.skill === 'grammar';
                return (
                  <span
                    key={`${u.unit_key}-${i}`}
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-xs font-bold ${
                      isGrammar ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'
                    }`}
                  >
                    <span className="text-[10px] font-black uppercase opacity-75">
                      {isGrammar ? 'NP' : 'TV'}
                    </span>
                    <span className="truncate max-w-[180px]">{u.topic_name}</span>
                    <span
                      className={`font-mono font-black text-[11px] ${
                        u.avg_score < 5.0
                          ? 'text-rose-600'
                          : u.avg_score < 6.5
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                      }`}
                    >
                      {format1Dec(u.avg_score)}
                    </span>
                  </span>
                );
              })}

              {units.length > MAX_PREVIEW && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedRowIds((prev) => ({ ...prev, [sid]: !prev[sid] }));
                  }}
                  className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-extrabold cursor-pointer border-0 transition"
                >
                  {isExpanded ? 'Thu gọn' : `+${remaining} chuyên đề`}
                </button>
              )}
            </div>
          );
        },
      },
      {
        id: 'weak_counts',
        size: 130,
        header: () => <div className="text-center w-full">Số Chuyên Đề</div>,
        meta: { headerText: 'Số Chuyên Đề', exportValue: (r: StudentRemedialSummaryRow) => r.total_weak_count },
        accessorFn: (r: StudentRemedialSummaryRow) => r.total_weak_count,
        cell: ({ row }) => {
          const r = row.original;
          if (skillFilter === 'grammar') {
            return (
              <div className="text-center font-mono text-xs">
                <span className="text-purple-700 font-black text-sm">{r.weak_units.length}</span>{' '}
                <span className="text-slate-500 font-semibold">NP</span>
              </div>
            );
          }
          if (skillFilter === 'vocab') {
            return (
              <div className="text-center font-mono text-xs">
                <span className="text-blue-700 font-black text-sm">{r.weak_units.length}</span>{' '}
                <span className="text-slate-500 font-semibold">TV</span>
              </div>
            );
          }
          return (
            <div className="text-center font-mono text-xs space-x-1">
              <span className="text-slate-900 font-black text-sm">{r.total_weak_count}</span>
              <span className="text-slate-500 font-semibold">
                ({r.grammar_count} NP, {r.vocab_count} TV)
              </span>
            </div>
          );
        },
      },
    ],
    [skillFilter, expandedRowIds]
  );

  const exportBaseName = classNameLabel
    ? `danh_sach_hoc_sinh_can_phu_dao_${classNameLabel.replace(/[\\/:*?"<>|\s]+/g, '_')}`
    : 'danh_sach_hoc_sinh_can_phu_dao';

  return (
    <div className="space-y-4 select-none">
      {/* 1. Elevated KPI Strip on page canvas so each card stands out clearly */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-xs">
        <div className="bg-white p-4 rounded-2xl shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-1.5">
          <span className="text-slate-500 block text-[10.5px] uppercase font-black tracking-wider">
            Học Sinh Cần Bổ Trợ
          </span>
          <span className="text-xl font-black text-amber-600 font-mono tabular-nums">
            {skillFilter === 'grammar'
              ? stats.grammarStudents
              : skillFilter === 'vocab'
              ? stats.vocabStudents
              : stats.totalStudents}{' '}
            em
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-1.5">
          <span className="text-rose-600 block text-[10.5px] uppercase font-black tracking-wider">
            Phụ Đạo Gấp (&lt;5.0)
          </span>
          <span className="text-xl font-black text-rose-700 font-mono tabular-nums">
            {skillFilter === 'grammar'
              ? stats.urgentGrammarCount
              : skillFilter === 'vocab'
              ? stats.urgentVocabCount
              : stats.urgentCount}{' '}
            em
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSkillFilter(skillFilter === 'grammar' ? 'all' : 'grammar')}
          className={`text-left p-4 rounded-2xl cursor-pointer transition-all border-0 flex flex-col justify-between gap-1.5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] ${
            skillFilter === 'grammar'
              ? 'bg-purple-50 ring-2 ring-purple-400/60'
              : 'bg-white hover:bg-purple-50/40'
          }`}
        >
          <span className="text-purple-700 block text-[10.5px] uppercase font-black tracking-wider">
            Lượt Hổng Ngữ Pháp
          </span>
          <span className="text-xl font-black text-purple-700 font-mono tabular-nums">
            {stats.totalGrammarWeak} chuyên đề
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSkillFilter(skillFilter === 'vocab' ? 'all' : 'vocab')}
          className={`text-left p-4 rounded-2xl cursor-pointer transition-all border-0 flex flex-col justify-between gap-1.5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] ${
            skillFilter === 'vocab'
              ? 'bg-blue-50 ring-2 ring-blue-400/60'
              : 'bg-white hover:bg-blue-50/40'
          }`}
        >
          <span className="text-blue-700 block text-[10.5px] uppercase font-black tracking-wider">
            Lượt Hổng Từ Vựng
          </span>
          <span className="text-xl font-black text-blue-700 font-mono tabular-nums">
            {stats.totalVocabWeak} chuyên đề
          </span>
        </button>
      </div>

      {/* 2. Clean Table Card */}
      <div className="bg-white border-0 rounded-2xl p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-100">
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
            Danh Sách Cần Phụ Đạo {classNameLabel ? `· ${classNameLabel}` : ''}
          </h3>

          <SegmentedControl<'all' | 'grammar' | 'vocab'>
            value={skillFilter}
            onChange={setSkillFilter}
            options={[
              { value: 'all', label: 'Tất Cả', badge: stats.totalStudents },
              { value: 'grammar', label: 'Ngữ Pháp', badge: stats.grammarStudents },
              { value: 'vocab', label: 'Từ Vựng', badge: stats.vocabStudents },
            ]}
            size="sm"
          />
        </div>

        <DataTable
          tableId="student-weakness-diagnosis-table"
          exportFilename={exportBaseName}
          data={filteredData}
          columns={columns}
          searchPlaceholder="Tìm học sinh theo tên..."
          emptyMessage="Không có học sinh nào cần phụ đạo trong phạm vi này."
          pageSize={20}
          borderless={true}
          onExportExcel={onExportExcel ? () => onExportExcel(filteredData, skillFilter) : undefined}
          onRowDoubleClick={(row) => onSelectStudent?.(row.student_id)}
        />
      </div>
    </div>
  );
};
