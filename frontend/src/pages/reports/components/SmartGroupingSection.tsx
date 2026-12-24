import React, { useState, useMemo, useCallback } from 'react';
import { Copy, Check, FileSpreadsheet } from 'lucide-react';
import { GroupCardItem } from './GroupCardItem';
import { computeSmartGroups } from '../utils/computeSmartGroups';
import { exportGroupingExcel } from '../utils/exportGroupingExcel';
import { showToast } from '../../../components/Toast';
import { format1Dec } from '../../../utils';
import { computeStudentOverallScore } from '../utils';

interface SmartGroupingSectionProps {
  filteredRankings: any[];
  studentRankings: any[];
  classes: any[];
  selectedClassId: string;
  onSelectRankingStudent?: (studentId: number) => void;
}

export const SmartGroupingSection: React.FC<SmartGroupingSectionProps> = ({
  filteredRankings,
  studentRankings,
  classes,
  selectedClassId,
  onSelectRankingStudent,
}) => {
  const [copiedGroupText, setCopiedGroupText] = useState(false);
  const [showEmptyGroups, setShowEmptyGroups] = useState(false);

  const smartGroups = useMemo(() => {
    return computeSmartGroups({ studentRankings, selectedClassId });
  }, [studentRankings, selectedClassId]);

  const populatedGroups = useMemo(
    () => smartGroups.filter((g) => g.students.length > 0),
    [smartGroups]
  );
  const emptyCount = smartGroups.length - populatedGroups.length;
  const visibleGroups = showEmptyGroups || populatedGroups.length === 0 ? smartGroups : populatedGroups;

  const gridColsClass =
    visibleGroups.length <= 1
      ? 'grid-cols-1 max-w-2xl'
      : visibleGroups.length === 2 || visibleGroups.length === 4
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3';

  const handleCopyGrouping = useCallback(() => {
    if (populatedGroups.length === 0) {
      showToast('Vui lòng chọn lớp học để xem và sao chép phân nhóm', 'warning');
      return;
    }
    const currentClass = classes.find((c) => String(c.id) === selectedClassId);
    const className = currentClass ? currentClass.class_name : 'Tất Cả Lớp';
    let text = `=== KẾT QUẢ PHÂN NHÓM HỌC TẬP ===\nLớp: ${className} — Tổng số: ${filteredRankings.length} học sinh\n\n`;
    populatedGroups.forEach((g) => {
      text += `[${g.title.toUpperCase()}] (${g.students.length} HS, TB: ${format1Dec(g.avgEma)}, σ: ${format1Dec(g.groupSd)})\nĐịnh hướng: ${g.pedagogyAdvice}\n`;
      g.students.forEach((s: any, idx: number) => {
        const sc = computeStudentOverallScore(s) || Number(s.ema_level || 0);
        const slope = Number(s.trend_slope || 0);
        const trendStr = slope > 0 ? `+${format1Dec(slope)}` : format1Dec(slope);
        const nick = s.nickname ? ` (${s.nickname})` : '';
        text += `  ${idx + 1}. ${s.full_name}${nick} — ${format1Dec(sc)}đ (${trendStr}/buổi)\n`;
      });
      text += '\n';
    });
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedGroupText(true);
        showToast('Đã sao chép danh sách phân nhóm!', 'success');
        setTimeout(() => setCopiedGroupText(false), 2500);
      })
      .catch(() => showToast('Không thể sao chép vào clipboard', 'error'));
  }, [populatedGroups, classes, selectedClassId, filteredRankings]);

  const handleExportExcel = useCallback(async () => {
    if (populatedGroups.length === 0) {
      showToast('Vui lòng chọn lớp học để xuất Excel phân nhóm', 'warning');
      return;
    }
    try {
      const currentClass = classes.find((c) => String(c.id) === selectedClassId);
      await exportGroupingExcel(smartGroups, currentClass?.class_name || 'Toan_Lop');
      showToast('Xuất file Excel phân nhóm thành công!', 'success');
    } catch {
      showToast('Có lỗi khi xuất file Excel', 'error');
    }
  }, [populatedGroups, smartGroups, classes, selectedClassId]);

  const isNoClass = !selectedClassId || selectedClassId === 'all';

  return (
    <div className="space-y-4 select-none">
      {/* Unified Header & 5-Tier Summary Strip */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
              Phân Nhóm Học Lực
            </h3>
            {isNoClass && (
              <span className="text-xs font-semibold text-slate-400">
                Chọn một lớp học cụ thể để phân nhóm
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {!isNoClass && emptyCount > 0 && populatedGroups.length > 0 && (
              <button
                type="button"
                onClick={() => setShowEmptyGroups((v) => !v)}
                className="h-8 px-2.5 rounded-lg bg-transparent hover:bg-slate-100 text-slate-600 hover:text-slate-900 text-xs font-bold transition cursor-pointer border-0 shadow-none"
              >
                {showEmptyGroups ? 'Ẩn nhóm trống' : `Hiện nhóm trống (${emptyCount})`}
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyGrouping}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-transparent hover:bg-slate-100 text-slate-600 hover:text-slate-900 text-xs font-bold transition cursor-pointer border-0 shadow-none"
            >
              {copiedGroupText ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
              <span>{copiedGroupText ? 'Đã chép' : 'Sao chép'}</span>
            </button>
            <span className="w-px h-4 bg-slate-200 mx-0.5" />
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-transparent hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 text-xs font-bold transition cursor-pointer border-0 shadow-none"
            >
              <FileSpreadsheet size={14} className="text-emerald-600" />
              <span>Xuất Excel</span>
            </button>
          </div>
        </div>

        {/* All 5 tier counts always glanceable in one neat row */}
        {!isNoClass && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
            {smartGroups.map((g) => (
              <span
                key={g.id}
                className={`inline-flex items-center gap-2 px-3 py-1 rounded-xl text-xs font-bold ${
                  g.students.length > 0 ? g.pillBg : 'bg-slate-50 text-slate-400'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: g.students.length > 0 ? g.accentColor : '#cbd5e1' }}
                />
                <span>{g.title}</span>
                <span className="font-mono font-black">{g.students.length}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Adaptive Grid (items-start prevents stretched blank voids) */}
      {isNoClass ? (
        <div className="bg-white rounded-2xl p-10 text-center text-xs font-semibold text-slate-400 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)]">
          Vui lòng chọn lớp học ở thanh bộ lọc phía trên để xem phân nhóm chi tiết.
        </div>
      ) : (
        <div className={`grid ${gridColsClass} gap-4 items-stretch`}>
          {visibleGroups.map((g) => (
            <GroupCardItem
              key={g.id}
              group={g}
              onSelectRankingStudent={onSelectRankingStudent}
            />
          ))}
        </div>
      )}
    </div>
  );
};
