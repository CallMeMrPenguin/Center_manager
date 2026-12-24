import { trunc1Dec } from '../../../utils';
import { computeStudentOverallScore } from '../utils';

export function computeSmartGroups({
  studentRankings,
  selectedClassId,
}: {
  studentRankings: any[];
  selectedClassId: string;
  [key: string]: any;
}) {
  let pool = studentRankings || [];
  const hasSpecificClass = Boolean(selectedClassId && selectedClassId !== 'all');
  if (!hasSpecificClass) {
    pool = [];
  } else {
    pool = pool.filter((s) => String(s.class_id) === selectedClassId);
  }

  const getStudentScore = (s: any) => {
    const overall = computeStudentOverallScore(s);
    if (overall > 0) return overall;
    if (s.ema_level && Number(s.ema_level) > 0) return Number(s.ema_level);
    return 0.0;
  };

  const calcGroupStats = (studentsList: any[]) => {
    if (studentsList.length === 0) return { avgEma: 0, groupSd: 0, minScore: 0, maxScore: 0 };
    const scores = studentsList.map(getStudentScore);
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    const variance = scores.reduce((sum, sc) => sum + Math.pow(sc - avg, 2), 0) / scores.length;
    const sd = Math.sqrt(variance);
    return {
      avgEma: trunc1Dec(avg),
      groupSd: trunc1Dec(sd),
      minScore: trunc1Dec(Math.min(...scores)),
      maxScore: trunc1Dec(Math.max(...scores)),
    };
  };

  const gGioi: any[] = [];
  const gKha: any[] = [];
  const gTB: any[] = [];
  const gYeu: any[] = [];
  const gKem: any[] = [];

  pool.forEach((s) => {
    const score = getStudentScore(s);
    if (score >= 8.0) gGioi.push(s);
    else if (score >= 6.5) gKha.push(s);
    else if (score >= 5.0) gTB.push(s);
    else if (score >= 3.5) gYeu.push(s);
    else gKem.push(s);
  });

  gGioi.sort((a, b) => getStudentScore(b) - getStudentScore(a));
  gKha.sort((a, b) => getStudentScore(b) - getStudentScore(a));
  gTB.sort((a, b) => getStudentScore(b) - getStudentScore(a));
  gYeu.sort((a, b) => getStudentScore(b) - getStudentScore(a));
  gKem.sort((a, b) => getStudentScore(b) - getStudentScore(a));

  return [
    {
      id: 'tier-gioi',
      title: 'Giỏi',
      subtitle: '≥ 8.0 điểm',
      pedagogyAdvice: 'Luyện đề phân hóa chuyên sâu & nâng cao tư duy.',
      accentColor: '#059669',
      pillBg: 'bg-emerald-50 text-emerald-700',
      badgeCls: 'bg-emerald-50 text-emerald-700',
      ...calcGroupStats(gGioi),
      students: gGioi,
    },
    {
      id: 'tier-kha',
      title: 'Khá',
      subtitle: '6.5 – 7.9 điểm',
      pedagogyAdvice: 'Rèn tốc độ giải đề & củng cố kiến thức vững chắc.',
      accentColor: '#2563eb',
      pillBg: 'bg-blue-50 text-blue-700',
      badgeCls: 'bg-blue-50 text-blue-700',
      ...calcGroupStats(gKha),
      students: gKha,
    },
    {
      id: 'tier-tb',
      title: 'Trung Bình',
      subtitle: '5.0 – 6.4 điểm',
      pedagogyAdvice: 'Sửa lỗi sai cơ bản & tăng cường bài tập nền tảng.',
      accentColor: '#d97706',
      pillBg: 'bg-amber-50 text-amber-700',
      badgeCls: 'bg-amber-50 text-amber-700',
      ...calcGroupStats(gTB),
      students: gTB,
    },
    {
      id: 'tier-yeu',
      title: 'Yếu',
      subtitle: '3.5 – 4.9 điểm',
      pedagogyAdvice: 'Giảng lại lý thuyết cốt lõi & kèm sát từng buổi.',
      accentColor: '#ea580c',
      pillBg: 'bg-orange-50 text-orange-700',
      badgeCls: 'bg-orange-50 text-orange-700',
      ...calcGroupStats(gYeu),
      students: gYeu,
    },
    {
      id: 'tier-kem',
      title: 'Kém',
      subtitle: '< 3.5 điểm',
      pedagogyAdvice: 'Trao đổi phụ huynh & lên lộ trình phụ đạo khẩn cấp.',
      accentColor: '#e11d48',
      pillBg: 'bg-rose-50 text-rose-700',
      badgeCls: 'bg-rose-50 text-rose-700',
      ...calcGroupStats(gKem),
      students: gKem,
    },
  ];
}
