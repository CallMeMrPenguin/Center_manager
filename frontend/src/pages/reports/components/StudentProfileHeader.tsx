import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { getStudentTier, StudentTier } from '../types';
import { format1Dec } from '../../../utils';

interface StudentProfileHeaderProps {
  student: any;
  stats: {
    overall: string | number;
    c1?: string | number;
    c2?: string | number;
    hw?: string | number;
    attendancePct: number;
    sessionCount?: number;
    rank: string;
    level: string;
  };
  onClearStudent: () => void;
}

export const StudentProfileHeader: React.FC<StudentProfileHeaderProps> = ({
  student,
  stats,
  onClearStudent,
}) => {
  if (!student) return null;

  const scoreNum =
    typeof stats.overall === 'number'
      ? stats.overall
      : parseFloat(String(stats.overall)) || 0;
  const tier: StudentTier = getStudentTier(scoreNum);

  const studentIdStr = (student.id || student.student_id || 1)
    .toString()
    .padStart(4, '0');

  const rawGrade = student.grade || student.student_grade || student.class_grade;
  const gradeDisplay = student.class_name
    ? student.class_name
    : student.enrolled_classes
    ? student.enrolled_classes
    : rawGrade
    ? String(rawGrade).startsWith('Lớp') || String(rawGrade).startsWith('Khối')
      ? rawGrade
      : `Lớp ${rawGrade}`
    : '';

  const rawPi =
    student?.performance_index != null
      ? Number(student.performance_index)
      : scoreNum > 0
      ? scoreNum * 10
      : 0;
  const piScore = rawPi > 0 ? format1Dec(rawPi) : null;

  const personalFields = [
    { label: 'Trường học', value: student.school },
    { label: 'Ngày sinh', value: student.date_of_birth },
    { label: 'Giới tính', value: student.gender },
    { label: 'Phụ huynh', value: student.father_name || student.mother_name },
    { label: 'Điện thoại', value: student.father_phone || student.mother_phone || student.phone },
    { label: 'Địa chỉ', value: student.address },
    { label: 'Nhập học', value: student.enroll_date },
  ].filter((f) => Boolean(f.value && String(f.value).trim()));

  return (
    <div className="select-none bg-white border-0 p-4 sm:p-5 rounded-2xl shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={onClearStudent}
            title="Quay lại bảng xếp hạng"
            aria-label="Quay lại bảng xếp hạng"
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 flex items-center justify-center transition cursor-pointer shrink-0 border-0"
          >
            <ArrowLeft size={16} strokeWidth={2.5} />
          </button>

          <div className="w-11 h-11 rounded-xl bg-blue-600 text-white font-black text-base flex items-center justify-center shrink-0">
            {student.full_name?.slice(0, 2)?.toUpperCase() || 'HS'}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="text-xl font-black text-slate-900 tracking-tight truncate">
                {student.full_name}
              </h2>
              {student.nickname && (
                <span className="text-sm font-bold text-blue-600">({student.nickname})</span>
              )}
              {stats.rank && stats.rank !== '-' && (
                <span className="text-base font-black text-amber-500 font-mono">
                  {stats.rank}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs">
              <span className="font-mono font-bold text-slate-400">HS-{studentIdStr}</span>
              {gradeDisplay && (
                <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold">
                  {gradeDisplay}
                </span>
              )}
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold font-mono">
                Chuyên cần {stats.attendancePct}%
                {stats.hw && stats.hw !== '-' ? ` · BTVN ${stats.hw}` : ''}
              </span>
              {piScore && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold font-mono">
                  Năng lực PI {piScore}/100
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {scoreNum > 0 ? (
            <div className={`flex items-center gap-3 pl-2.5 pr-3.5 py-1.5 rounded-xl ${tier.bg}`}>
              <div className="w-12 h-12 flex items-center justify-center shrink-0 overflow-visible">
                <img
                  src={tier.badge}
                  alt={tier.name}
                  className={`w-12 h-12 object-contain ${tier.scale || ''}`}
                />
              </div>
              <div className="leading-tight">
                <span className={`text-sm font-black block ${tier.text}`}>{tier.name}</span>
                <span className="text-[11px] font-bold text-slate-600 block">{tier.title}</span>
              </div>
            </div>
          ) : (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-500">
              Chưa xếp hạng
            </span>
          )}
        </div>
      </div>

      {/* Full student info always expanded */}
      {personalFields.length > 0 && (
        <div className="pt-3.5 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 text-xs">
          {personalFields.map((f) => (
            <div key={f.label} className="bg-slate-50 rounded-xl px-3 py-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                {f.label}
              </span>
              <span className="font-bold text-slate-800 block truncate mt-0.5">{f.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
