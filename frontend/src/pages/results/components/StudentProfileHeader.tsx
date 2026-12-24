import React, { useMemo, useState } from 'react';
import { User, BookOpen, ChevronDown } from 'lucide-react';
import { CustomSelect, SelectOption } from '../../../components/CustomSelect';
import { StudentProfileSummary } from '../types';
import { getStudentTier, StudentTier } from '../../reports/types';
import { isStudentUser } from '../../../utils/authUtils';
import { format1Dec } from '../../../utils';
import { UserAvatar } from '../../../components/avatar';

interface StudentProfileHeaderProps {
  students: any[];
  selectedStudentId: number | null;
  onSelectStudent: (id: number) => void;
  classes: any[];
  selectedClassId: string;
  onSelectClass: (cid: string) => void;
  summary: StudentProfileSummary | null;
  stats?: any;
  loading: boolean;
  onRefresh: () => void;
  isStudent?: boolean;
}

export const StudentProfileHeader: React.FC<StudentProfileHeaderProps> = ({
  students,
  selectedStudentId,
  onSelectStudent,
  classes,
  selectedClassId,
  onSelectClass,
  summary,
  stats,
  isStudent = false,
}) => {
  const isStudentMode = isStudent || isStudentUser();
  const [profileOpen, setProfileOpen] = useState(false);

  const studentOptions: SelectOption[] = useMemo(() => {
    return students.map((s) => ({
      value: s.id,
      label: `${s.full_name}${s.nickname ? ` (${s.nickname})` : ''} - ${s.grade || 'Lớp ?'}`,
    }));
  }, [students]);

  const classOptions: SelectOption[] = useMemo(() => {
    const opts: SelectOption[] = [{ value: 'all', label: 'Tất cả lớp học' }];
    classes.forEach((c) => {
      opts.push({ value: String(c.id), label: c.class_name });
    });
    return opts;
  }, [classes]);

  const scoreNum =
    stats && stats.overall !== undefined && stats.overall !== null && stats.overall !== '-'
      ? typeof stats.overall === 'number'
        ? stats.overall
        : parseFloat(String(stats.overall)) || 0
      : summary?.overall_avg != null
      ? Number(summary.overall_avg)
      : 0;

  const tier: StudentTier = getStudentTier(scoreNum);
  const studentIdStr = summary ? String(summary.student_id).padStart(4, '0') : '0000';

  const rawGrade = summary?.grade;
  const gradeDisplay = summary?.enrolled_classes
    ? summary.enrolled_classes
    : rawGrade
    ? String(rawGrade).startsWith('Lớp') || String(rawGrade).startsWith('Khối')
      ? rawGrade
      : `Lớp ${rawGrade}`
    : '';

  const rawPi =
    summary?.performance_index != null
      ? Number(summary.performance_index)
      : scoreNum > 0
      ? scoreNum * 10
      : 0;
  const piScore = rawPi > 0 ? format1Dec(rawPi) : null;

  const attendanceDisplay =
    stats?.attendancePct !== undefined
      ? stats.attendancePct
      : Math.trunc(summary?.attendance_rate ?? 100);
  const sessionCountDisplay =
    stats?.sessionCount !== undefined ? stats.sessionCount : summary?.total_sessions ?? 0;
  const rankDisplay = stats?.rank && stats.rank !== '-' ? String(stats.rank) : '';

  const personalFields = summary
    ? [
        { label: 'Trường học', value: summary.school },
        { label: 'Ngày sinh', value: summary.date_of_birth },
        { label: 'Giới tính', value: summary.gender },
        { label: 'Phụ huynh', value: summary.father_name || summary.mother_name },
        { label: 'Điện thoại', value: summary.father_phone || summary.mother_phone },
        { label: 'Địa chỉ', value: summary.address },
      ].filter((f) => Boolean(f.value && String(f.value).trim()))
    : [];

  return (
    <div className="select-none bg-white border-0 p-4 sm:p-5 rounded-2xl shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] space-y-4">
      {!isStudentMode && (
        <div className="flex flex-wrap items-center gap-3 pb-3.5 border-b border-slate-100">
          <div className="w-52 max-w-full">
            <CustomSelect
              value={selectedClassId}
              onChange={(val) => onSelectClass(String(val))}
              options={classOptions}
              placeholder="Chọn lớp học..."
              icon={<BookOpen size={14} className="text-blue-600" />}
            />
          </div>

          <div className="w-72 max-w-full">
            <CustomSelect
              value={selectedStudentId || ''}
              onChange={(val) => onSelectStudent(Number(val))}
              options={studentOptions}
              placeholder={students.length > 0 ? 'Chọn học sinh...' : 'Không có học sinh trong lớp'}
              searchable
              searchPlaceholder="Tìm tên học sinh..."
              disabled={students.length === 0}
              icon={<User size={14} className="text-sky-600" />}
            />
          </div>
        </div>
      )}

      {summary ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <UserAvatar
                seed={`student-${summary.student_id || summary.full_name}`}
                name={summary.full_name}
                size="xl"
                rounded="xl"
              />

              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2 className="text-xl font-black text-slate-900 tracking-tight truncate">
                    {summary.full_name}
                  </h2>
                  {summary.nickname && (
                    <span className="text-sm font-bold text-blue-600">({summary.nickname})</span>
                  )}
                  {rankDisplay && (
                    <span className="text-base font-black text-amber-500 font-mono">{rankDisplay}</span>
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
                    Chuyên cần {attendanceDisplay}%
                    {sessionCountDisplay > 0 ? ` (${sessionCountDisplay} buổi)` : ''}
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
            <div className="pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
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
      ) : (
        <div className="py-6 text-center text-slate-400 text-xs font-semibold">
          Chưa chọn học sinh hoặc không tìm thấy dữ liệu.
        </div>
      )}
    </div>
  );
};
