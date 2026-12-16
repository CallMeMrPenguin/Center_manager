export interface DashboardStats {
  totalStudents: number;
  activeStudents: number;
  totalTeachers: number;
  activeClasses: number;
  todaySessionsCount: number;
  attendanceCompletedCount: number;
  weekSessionsTotal: number;
  centerAvgScore: number | null;
  attendanceRate: number;
  activeAssignments: number;
}

export interface TodaySessionItem {
  id: number;
  class_id: number;
  class_name: string;
  date: string;
  start_time: string;
  duration: number;
  teacher_name?: string;
  room?: string;
  status: string;
  color: string;
  isAttendanceRecorded: boolean;
}

export interface WeeklyDayLoad {
  dateStr: string;
  dayLabel: string;
  shortDate: string;
  isToday: boolean;
  count: number;
  completedCount: number;
  classes: { id: number; name: string; time: string; color: string }[];
}

export interface ScoreTierBucket {
  key: string;
  label: string;
  range: string;
  count: number;
  pct: number;
  color: string;
  pillClass: string;
}

export interface TrendPoint {
  date: string;
  label: string;
  score: number;
}

export interface StudentAlertItem {
  student_id: number;
  student_name: string;
  class_name: string;
  issue: string;
  severity: 'high' | 'medium';
}

export interface ActiveClassItem {
  id: number;
  class_name: string;
  teacher_name?: string;
  grade?: string;
  subject?: string;
  room?: string;
  student_count: number;
  status: string;
  color: string;
  avg_score: number | null;
}
