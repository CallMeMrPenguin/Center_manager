import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { api } from '../../../api';
import { MasteryHeatmap } from '../components/MasteryHeatmap';
import { UnitBreakdownTable } from '../components/UnitBreakdownTable';
import { StudentWeaknessDiagnosisCard } from '../components/StudentWeaknessDiagnosisCard';
import { SkillOverviewCards } from '../components/SkillOverviewCards';
import { SegmentedControl } from '../../../components/SegmentedControl';
import { computeWeaknessRemedialList } from '../utils/computeWeaknessRemedial';
import { exportRemedialExcel } from '../utils/exportRemedialExcel';
import { exportMasteryExcel } from '../utils/exportMasteryExcel';
import { getDeterministicClassColor } from '../../../theme';

interface SkillBreakdownTabProps {
  selectedClassId: string;
  selectedStudentId: string;
  onSelectRankingStudent: (studentId: number) => void;
  sessionRecords?: any[];
  studentRankings?: any[];
  classes?: any[];
  onSelectClass?: (classId: string) => void;
}

export const SkillBreakdownTab: React.FC<SkillBreakdownTabProps> = ({
  selectedClassId,
  selectedStudentId,
  onSelectRankingStudent,
  sessionRecords = [],
  studentRankings = [],
  classes = [],
  onSelectClass,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'diagnosis' | 'heatmap' | 'units'>('diagnosis');
  const [loading, setLoading] = useState(false);
  const [apiReportData, setApiReportData] = useState<any>(null);
  const cacheRef = useRef<Map<string, any>>(new Map());

  const selectedStudent = useMemo(() => {
    if (!selectedStudentId) return null;
    return studentRankings.find((s) => String(s.student_id) === String(selectedStudentId)) || null;
  }, [selectedStudentId, studentRankings]);

  const effectiveClassId = useMemo(() => {
    if (selectedClassId && selectedClassId !== 'all') return selectedClassId;
    if (selectedStudent?.class_id) return String(selectedStudent.class_id);
    return '';
  }, [selectedClassId, selectedStudent]);

  const cacheKey = `${effectiveClassId}_${selectedStudentId || 'all'}`;

  const fetchSkillData = useCallback(
    async (force = false) => {
      if (!effectiveClassId) {
        setApiReportData(null);
        return;
      }

      if (!force && cacheRef.current.has(cacheKey)) {
        setApiReportData(cacheRef.current.get(cacheKey));
        return;
      }

      setLoading(true);
      try {
        const cid = parseInt(effectiveClassId, 10);
        const sid = selectedStudentId ? parseInt(selectedStudentId, 10) : undefined;
        const res = await api.getSkillBreakdown(cid, sid);
        cacheRef.current.set(cacheKey, res);
        setApiReportData(res);
      } catch {
        setApiReportData(null);
      } finally {
        setLoading(false);
      }
    },
    [effectiveClassId, selectedStudentId, cacheKey]
  );

  useEffect(() => {
    fetchSkillData();
  }, [fetchSkillData]);

  const reportData = useMemo(() => {
    if (!effectiveClassId) return null;
    return apiReportData || (cacheRef.current.has(cacheKey) ? cacheRef.current.get(cacheKey) : null);
  }, [effectiveClassId, apiReportData, cacheKey]);

  const selectedClass = useMemo(() => {
    if (!effectiveClassId) return null;
    return classes.find((c) => String(c.id) === String(effectiveClassId)) || null;
  }, [effectiveClassId, classes]);

  const unitBreakdown = reportData?.unit_breakdown || [];
  const heatmapUnits = reportData?.mastery_heatmap?.units || [];
  const heatmapStudents = reportData?.mastery_heatmap?.students || [];
  const overviewStats = reportData?.overview || null;

  const remedialCount = useMemo(() => {
    if (!effectiveClassId) return 0;
    return computeWeaknessRemedialList({
      heatmapStudents,
      sessionRecords,
      selectedClassId: effectiveClassId,
      selectedStudentId,
    }).length;
  }, [effectiveClassId, heatmapStudents, sessionRecords, selectedStudentId]);

  if (!effectiveClassId) {
    return (
      <div className="bg-white border-0 rounded-2xl p-8 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] text-center space-y-4 select-none">
        <h3 className="text-base font-black text-slate-900">
          Chọn Lớp Học Để Xem Kỹ Năng & Ma Trận Unit
        </h3>
        {classes.length > 0 && onSelectClass && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 max-w-2xl mx-auto">
            {classes.map((cls) => {
              const clsColor = getDeterministicClassColor(cls.id, cls.color, cls.notes);
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => onSelectClass(String(cls.id))}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-blue-50 text-slate-800 hover:text-blue-700 text-xs font-extrabold transition cursor-pointer border-0 shadow-2xs"
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: clsColor }} />
                  <span>{cls.class_name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (loading && !reportData) {
    return (
      <div className="bg-white border-0 rounded-2xl py-20 text-center text-slate-500 text-xs font-bold flex flex-col items-center justify-center gap-3 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)]">
        <RefreshCw size={22} className="text-blue-600 animate-spin" />
        <span className="text-slate-700 font-extrabold">Đang tải phân tích kỹ năng & Unit...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 mb-8 select-none">
      {/* 0. Active Student Filter Banner */}
      {selectedStudent && (
        <div className="bg-white border-0 px-4 py-3 rounded-2xl flex items-center justify-between gap-4 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] animate-cascade-1">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white font-black text-xs flex items-center justify-center shrink-0">
              {selectedStudent.full_name?.slice(0, 2)?.toUpperCase() || 'HS'}
            </div>
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h3 className="text-sm font-black text-slate-900 truncate">
                {selectedStudent.full_name}
                {selectedStudent.nickname && (
                  <span className="text-blue-600 font-bold ml-1">({selectedStudent.nickname})</span>
                )}
              </h3>
              <span className="text-[11px] px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold">
                {selectedStudent.class_name}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectRankingStudent(0)}
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition cursor-pointer border-0"
            title="Bỏ lọc học sinh"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* 1. Compact 4-KPI Summary Row */}
      {overviewStats && (
        <SkillOverviewCards stats={overviewStats} remedialStudentCount={remedialCount} />
      )}

      {/* 2. Elevated Sub-Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl<'diagnosis' | 'heatmap' | 'units'>
          value={activeSubTab}
          onChange={setActiveSubTab}
          options={[
            { value: 'diagnosis', label: 'Phụ Đạo', badge: remedialCount },
            { value: 'heatmap', label: 'Ma Trận', badge: heatmapUnits.length },
            { value: 'units', label: 'Unit', badge: unitBreakdown.length },
          ]}
          size="md"
        />

        {loading && (
          <div className="flex items-center gap-1.5 text-xs text-blue-600 font-bold">
            <RefreshCw size={12} className="animate-spin" />
            <span>Đang cập nhật...</span>
          </div>
        )}
      </div>

      {/* 3. Active Sub-Tab View */}
      {activeSubTab === 'diagnosis' && (
        <div className="animate-cascade-1">
          <StudentWeaknessDiagnosisCard
            sessionRecords={sessionRecords}
            studentRankings={studentRankings}
            selectedClassId={effectiveClassId}
            selectedStudentId={selectedStudentId}
            heatmapStudents={heatmapStudents}
            classNameLabel={selectedClass?.class_name}
            onExportExcel={(rows, sf) =>
              exportRemedialExcel({
                rows,
                className: selectedClass?.class_name,
                skillFilter: sf,
                skipCommentary: Boolean(selectedStudentId),
              })
            }
            onSelectStudent={(sid) => {
              onSelectRankingStudent(sid);
              setActiveSubTab('heatmap');
            }}
          />
        </div>
      )}

      {activeSubTab === 'heatmap' && (
        <div className="animate-cascade-1">
          <MasteryHeatmap
            units={heatmapUnits}
            students={heatmapStudents}
            onSelectStudent={onSelectRankingStudent}
            grade={selectedClass?.grade}
            classNameLabel={selectedClass?.class_name}
            onExportExcel={(unitsToExport, studentsToExport) =>
              exportMasteryExcel({
                units: unitsToExport,
                students: studentsToExport,
                className: selectedClass?.class_name,
                grade: selectedClass?.grade,
                skipCommentary: Boolean(selectedStudentId),
              })
            }
          />
        </div>
      )}

      {activeSubTab === 'units' && (
        <div className="animate-cascade-1">
          <UnitBreakdownTable data={unitBreakdown} classNameLabel={selectedClass?.class_name} />
        </div>
      )}
    </div>
  );
};
