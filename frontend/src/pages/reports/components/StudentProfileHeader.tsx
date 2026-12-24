import React, { useState } from 'react';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import { getStudentTier, StudentTier } from '../types';
import { format1Dec } from '../../../utils';
import { Button } from '../../../components/button';
import { UserAvatar } from '../../../components/avatar';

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
  const [profileOpen, setProfileOpen] = useState(false);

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

  // Only list personal fields that actually have real data (no "Chưa cập nhật" filler)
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
    <div className="select-none bg-white border-0 p-4 sm:p-5 rounded-2xl shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <Button
            variant="secondary"
            size="sm"
            type="button"
            onClick={onClearStudent}
            leftIcon={<ArrowLeft size={14} />}
            className="shrink-0"
          >
            Bảng xếp hạng
          </Button>

          <UserAvatar
            seed={`student-${student.id || student.student_id || student.full_name}`}
            name={student.full_name}
            size="lg"
            rounded="xl"
          />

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
              <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 font-bold font-mono">
                Chuyên cần {stats.attendancePct}%
                {stats.sessionCount ? ` (${stats.sessionCount} buổi)` : ''}
              </span>
              {piScore && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold font-mono">
                  PI {piScore}/100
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

          {personalFields.length > 0 && (
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer border-0"
            >
              <span>Hồ sơ</span>
              <ChevronDown
                size={13}
                className={`transition-transform duration-200 ${profileOpen ? 'rotate-180' : ''}`}
              />
            </button>
          )}
        </div>
      </div>

      {profileOpen && personalFields.length > 0 && (
        <div className="pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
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
