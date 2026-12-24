import React, { useState, useMemo, useEffect } from 'react';
import { Palette, Search, FileSpreadsheet } from 'lucide-react';
import { SegmentedControl } from '../../../components/SegmentedControl';
import { format1Dec, trunc1Dec } from '../../../utils';
import {
  HeatmapUnit,
  HeatmapStudent,
  StudentUnitData,
  parseHeatmapUnits,
  getBadgeStyle,
  useMasteryRateColors,
} from './heatmapUtils';
import {
  MasteryTooltip,
  HoveredColState,
  HoveredCellState,
} from './MasteryTooltip';
import { MasteryColorModal } from './MasteryColorModal';

export * from './heatmapUtils';

interface MasteryHeatmapProps {
  units: HeatmapUnit[];
  students: HeatmapStudent[];
  onSelectStudent?: (studentId: number) => void;
  grade?: string;
  classNameLabel?: string;
  onExportExcel?: (filteredUnits: HeatmapUnit[], filteredStudents: HeatmapStudent[]) => void;
}

export const MasteryHeatmap: React.FC<MasteryHeatmapProps> = ({
  units,
  students,
  onSelectStudent,
  grade,
  classNameLabel,
  onExportExcel,
}) => {
  const [skillFilter, setSkillFilter] = useState<'all' | 'vocab' | 'grammar'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredCol, setHoveredCol] = useState<HoveredColState | null>(null);
  const [hoveredCell, setHoveredCell] = useState<HoveredCellState | null>(null);
  const [hoveredRowId, setHoveredRowId] = useState<number | null>(null);
  const [hoveredUnitKey, setHoveredUnitKey] = useState<string | null>(null);
  const [isColorModalOpen, setIsColorModalOpen] = useState(false);
  const masteryColorConfig = useMasteryRateColors();

  useEffect(() => {
    const handleScroll = () => {
      setHoveredCol(null);
      setHoveredCell(null);
    };
    window.addEventListener('scroll', handleScroll, true);
    return () => window.removeEventListener('scroll', handleScroll, true);
  }, []);

  const filteredUnits = useMemo(() => {
    if (skillFilter === 'all') return units;
    return units.filter((u) => u.skill === skillFilter);
  }, [units, skillFilter]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = q
      ? students.filter(
          (s) =>
            (s.student_name || '').toLowerCase().includes(q) ||
            (s.nickname || '').toLowerCase().includes(q)
        )
      : students;
    return [...list].sort((a, b) => (a.student_name || '').localeCompare(b.student_name || '', 'vi'));
  }, [students, searchQuery]);

  const parsedUnits = useMemo(() => parseHeatmapUnits(filteredUnits, grade), [filteredUnits, grade]);

  // Per-student average across visible units & per-unit class averages
  const { studentAvgMap, unitAvgMap } = useMemo(() => {
    const sMap = new Map<number, number | null>();
    const uTotals = new Map<string, { sum: number; count: number }>();

    filteredStudents.forEach((st) => {
      let sum = 0;
      let cnt = 0;
      parsedUnits.forEach(({ unit, colKey }) => {
        const uData = st.units?.[colKey] || st.units?.[unit.unit_key];
        const ema = uData?.ema_score;
        if (ema !== undefined && ema !== null && ema >= 0) {
          sum += Number(ema);
          cnt += 1;
          const prev = uTotals.get(colKey) || { sum: 0, count: 0 };
          uTotals.set(colKey, { sum: prev.sum + Number(ema), count: prev.count + 1 });
        }
      });
      sMap.set(st.student_id, cnt > 0 ? trunc1Dec(sum / cnt) : null);
    });

    const uMap = new Map<string, number | null>();
    uTotals.forEach((v, k) => {
      uMap.set(k, v.count > 0 ? trunc1Dec(v.sum / v.count) : null);
    });

    return { studentAvgMap: sMap, unitAvgMap: uMap };
  }, [filteredStudents, parsedUnits]);

  const handleHeaderEnter = (e: React.MouseEvent<HTMLElement>, unit: HeatmapUnit, colKey: string) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setHoveredUnitKey(colKey);
    setHoveredCell(null);
    setHoveredCol({
      unit,
      targetRect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height, bottom: rect.bottom },
      grade,
    });
  };

  const handleCellEnter = (
    e: React.MouseEvent<HTMLElement>,
    student: HeatmapStudent,
    unit: HeatmapUnit,
    colKey: string,
    data?: StudentUnitData
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setHoveredRowId(student.student_id);
    setHoveredUnitKey(colKey);
    setHoveredCol(null);
    setHoveredCell({
      student,
      unit,
      data,
      targetRect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height, bottom: rect.bottom },
      grade: student.grade || grade,
    });
  };

  const clearHover = () => {
    setHoveredCol(null);
    setHoveredCell(null);
    setHoveredRowId(null);
    setHoveredUnitKey(null);
  };

  return (
    <div className="bg-white border-0 rounded-2xl p-5 space-y-4 select-none shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)]">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
            Ma Trận Nắm Vững {classNameLabel ? `· ${classNameLabel}` : ''}
          </h3>
          <SegmentedControl
            value={skillFilter}
            onChange={(val) => setSkillFilter(val as 'all' | 'vocab' | 'grammar')}
            options={[
              { value: 'all', label: 'Tất Cả' },
              { value: 'vocab', label: 'Từ Vựng' },
              { value: 'grammar', label: 'Ngữ Pháp' },
            ]}
            size="sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <div className="relative mr-1">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm học sinh..."
              className="pl-8 pr-3 h-8 w-44 sm:w-52 rounded-xl bg-slate-100/80 hover:bg-slate-100 focus:bg-white focus:ring-2 focus:ring-blue-500/25 text-xs font-semibold text-slate-800 placeholder:text-slate-400 outline-none border-0 shadow-none transition"
            />
          </div>

          <button
            type="button"
            onClick={() => setIsColorModalOpen(true)}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-transparent hover:bg-slate-100 text-slate-600 hover:text-slate-900 text-xs font-bold border-0 shadow-none transition cursor-pointer"
          >
            <Palette size={13} />
            <span>Thang Màu</span>
          </button>

          {onExportExcel && (
            <>
              <span className="w-px h-4 bg-slate-200 mx-0.5" />
              <button
                type="button"
                onClick={() => onExportExcel(filteredUnits, filteredStudents)}
                disabled={filteredStudents.length === 0 || filteredUnits.length === 0}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-transparent hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 text-xs font-bold border-0 shadow-none disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <FileSpreadsheet size={14} className="text-emerald-600" />
                <span>Xuất Excel</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Pinned-Column Interactive Heatmap Grid */}
      {filteredStudents.length === 0 || parsedUnits.length === 0 ? (
        <div className="py-16 text-center text-xs font-bold text-slate-400 bg-slate-50/70 rounded-xl">
          {students.length === 0
            ? 'Vui lòng chọn lớp học để xem ma trận kỹ năng.'
            : 'Chưa có dữ liệu điểm Unit nào khớp bộ lọc.'}
        </div>
      ) : (
        <div
          onMouseLeave={clearHover}
          className="relative max-h-[68vh] overflow-auto rounded-xl border border-slate-100 scrollbar-thin"
        >
          <table className="w-max min-w-full border-separate border-spacing-0 text-xs">
            <thead>
              <tr>
                <th className="sticky top-0 left-0 z-40 w-[44px] min-w-[44px] bg-slate-50 border-b border-slate-200 px-2 py-2.5 text-center text-[11px] font-black text-slate-500 uppercase">
                  STT
                </th>
                <th className="sticky top-0 left-[44px] z-40 w-[184px] min-w-[184px] bg-slate-50 border-b border-slate-200 px-3 py-2.5 text-left text-[11px] font-black text-slate-700 uppercase">
                  Học Sinh
                </th>
                <th className="sticky top-0 left-[228px] z-40 w-[58px] min-w-[58px] bg-slate-50 border-b border-slate-200 px-2 py-2.5 text-center text-[11px] font-black text-slate-700 uppercase shadow-[4px_0_8px_-4px_rgba(15,23,42,0.1)]">
                  TB
                </th>

                {parsedUnits.map(({ unit, colKey, isGrammar, unitLabel, topicLabel }) => {
                  const isColHovered = hoveredUnitKey === colKey;
                  return (
                    <th
                      key={colKey}
                      onMouseEnter={(e) => handleHeaderEnter(e, unit, colKey)}
                      onMouseLeave={() => {
                        setHoveredCol(null);
                        setHoveredUnitKey(null);
                      }}
                      className={`sticky top-0 z-30 w-[112px] min-w-[112px] max-w-[132px] border-b border-slate-200 px-2 py-2 align-top cursor-pointer transition-colors ${
                        isColHovered ? 'bg-blue-50' : 'bg-slate-50'
                      }`}
                    >
                      <div className="flex flex-col items-center gap-1">
                        <div className="flex items-center gap-1">
                          <span className={`text-[11px] font-black ${isColHovered ? 'text-blue-700' : 'text-slate-900'}`}>
                            {unitLabel}
                          </span>
                          <span
                            className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded-md ${
                              isGrammar
                                ? 'bg-purple-100 text-purple-700'
                                : 'bg-blue-100 text-blue-700'
                            }`}
                          >
                            {isGrammar ? 'NP' : 'TV'}
                          </span>
                        </div>
                        <span className="text-[10px] font-semibold text-slate-500 leading-tight line-clamp-2 text-center">
                          {topicLabel}
                        </span>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {filteredStudents.map((student, idx) => {
                const isRowHovered = hoveredRowId === student.student_id;
                const stAvg = studentAvgMap.get(student.student_id) ?? null;
                const avgStyle = getBadgeStyle(stAvg ?? undefined);
                const rowBg = isRowHovered
                  ? 'bg-blue-50/70'
                  : idx % 2 === 1
                  ? 'bg-slate-50/40'
                  : 'bg-white';
                const stickyBg = isRowHovered
                  ? 'bg-[#eff6ff]'
                  : idx % 2 === 1
                  ? 'bg-[#f8fafc]'
                  : 'bg-white';

                return (
                  <tr
                    key={student.student_id}
                    onMouseEnter={() => setHoveredRowId(student.student_id)}
                    className={`${rowBg} transition-colors`}
                  >
                    <td className={`sticky left-0 z-20 ${stickyBg} border-b border-slate-100 px-2 py-2 text-center font-mono font-bold text-slate-400`}>
                      {idx + 1}
                    </td>

                    <td
                      onClick={() => onSelectStudent?.(student.student_id)}
                      className={`sticky left-[44px] z-20 ${stickyBg} border-b border-slate-100 px-3 py-2 cursor-pointer group`}
                    >
                      <div className="font-extrabold text-slate-900 group-hover:text-blue-600 transition text-xs truncate max-w-[164px]">
                        {student.student_name}
                        {student.nickname ? (
                          <span className="text-blue-600 font-bold ml-1">({student.nickname})</span>
                        ) : null}
                      </div>
                    </td>

                    <td className={`sticky left-[228px] z-20 ${stickyBg} border-b border-slate-100 px-1.5 py-1.5 text-center shadow-[4px_0_8px_-4px_rgba(15,23,42,0.08)]`}>
                      <span className={`inline-flex items-center justify-center w-11 h-7 rounded-lg font-mono text-xs ${avgStyle.badgeClass}`}>
                        {stAvg !== null ? format1Dec(stAvg) : '-'}
                      </span>
                    </td>

                    {parsedUnits.map(({ unit, colKey }) => {
                      const uData = student.units?.[colKey] || student.units?.[unit.unit_key];
                      const ema = uData?.ema_score;
                      const style = getBadgeStyle(ema);
                      const isColHovered = hoveredUnitKey === colKey;
                      const isTarget = isRowHovered && isColHovered;

                      return (
                        <td
                          key={colKey}
                          onMouseEnter={(e) => handleCellEnter(e, student, unit, colKey, uData)}
                          onMouseLeave={() => setHoveredCell(null)}
                          className={`border-b border-slate-100 px-1.5 py-1.5 text-center transition-colors ${
                            isTarget
                              ? 'bg-blue-100/60'
                              : isColHovered
                              ? 'bg-blue-50/50'
                              : ''
                          }`}
                        >
                          <span
                            className={`inline-flex items-center justify-center w-12 h-7 rounded-lg font-mono text-xs transition-transform ${
                              isTarget ? 'scale-105' : ''
                            } ${style.badgeClass}`}
                          >
                            {ema !== undefined && ema !== null && ema >= 0 ? format1Dec(ema) : '-'}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>

            {/* Sticky Bottom Class Average Row */}
            <tfoot>
              <tr>
                <td
                  colSpan={2}
                  className="sticky bottom-0 left-0 z-30 bg-slate-100 border-t border-slate-200 px-3 py-2 text-left text-[11px] font-black text-slate-700 uppercase"
                >
                  Trung Bình Lớp
                </td>
                <td className="sticky bottom-0 left-[228px] z-30 bg-slate-100 border-t border-slate-200 px-1.5 py-2 text-center font-mono font-black text-slate-900 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.1)]">
                  {(() => {
                    const vals = Array.from(studentAvgMap.values()).filter((v): v is number => v !== null);
                    return vals.length > 0 ? format1Dec(vals.reduce((a, b) => a + b, 0) / vals.length) : '-';
                  })()}
                </td>
                {parsedUnits.map(({ colKey }) => {
                  const avg = unitAvgMap.get(colKey) ?? null;
                  const style = getBadgeStyle(avg ?? undefined);
                  return (
                    <td
                      key={colKey}
                      className="sticky bottom-0 z-20 bg-slate-100 border-t border-slate-200 px-1.5 py-2 text-center"
                    >
                      <span className={`inline-flex items-center justify-center w-12 h-6 rounded-md font-mono text-[11px] ${style.badgeClass}`}>
                        {avg !== null ? format1Dec(avg) : '-'}
                      </span>
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* Minimal 1-Line Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[11px]">
        <div className="flex flex-wrap items-center gap-3.5">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-emerald-500 block" />
            <span className="text-emerald-700 font-bold">Nắm Vững (&ge; 8.0)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-blue-500 block" />
            <span className="text-blue-700 font-bold">Khá (6.5 – 7.9)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-amber-500 block" />
            <span className="text-amber-700 font-bold">Trung Bình (5.0 – 6.4)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-rose-500 block" />
            <span className="text-rose-700 font-bold">Cần Phụ Đạo (&lt; 5.0)</span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-slate-500 font-bold">
          <span>
            <strong className="text-blue-700">TV</strong> Từ Vựng
          </span>
          <span>
            <strong className="text-purple-700">NP</strong> Ngữ Pháp
          </span>
        </div>
      </div>

      <MasteryTooltip
        hoveredCol={hoveredCol}
        hoveredCell={hoveredCell}
        masteryColorConfig={masteryColorConfig}
      />

      <MasteryColorModal
        isOpen={isColorModalOpen}
        onClose={() => setIsColorModalOpen(false)}
      />
    </div>
  );
};
