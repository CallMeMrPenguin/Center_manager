import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../../../api';
import { getLocalDateStr, trunc1Dec, format1Dec } from '../../../utils';
import { showToast } from '../../../components/Toast';
import { getDeterministicClassColor } from '../../../theme';
import {
  DashboardStats,
  TodaySessionItem,
  StudentAlertItem,
  ActiveClassItem,
  WeeklyDayLoad,
  ScoreTierBucket,
  TrendPoint,
} from '../types';

const DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function getCurrentWeekDates(todayStr: string): { dateStr: string; dayLabel: string; shortDate: string; isToday: boolean }[] {
  const [y, m, d] = todayStr.split('-').map(Number);
  const now = new Date(y, (m || 1) - 1, d || 1);
  const dow = now.getDay();
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset);

  return DAY_LABELS.map((label, idx) => {
    const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const shortDate = `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;
    return { dateStr: iso, dayLabel: label, shortDate, isToday: iso === todayStr };
  });
}

function resolveRankingScore(r: any): number | null {
  const direct = Number(r?.overallAvg ?? r?.overall_avg ?? r?.ema_level ?? 0);
  if (direct > 0) return trunc1Dec(direct);
  const c1 = Number(r?.avg_vocab ?? r?.avg_check_1 ?? 0);
  const c2 = Number(r?.avg_grammar ?? r?.avg_check_2 ?? 0);
  const hw = Number(r?.avg_homework ?? 0);
  const mt = Number(r?.avg_mock_test ?? r?.mock_test ?? 0);
  let sum = 0;
  let w = 0;
  if (c1 > 0) { sum += c1 * 0.30; w += 0.30; }
  if (c2 > 0) { sum += c2 * 0.30; w += 0.30; }
  if (hw > 0) { sum += hw * 0.05; w += 0.05; }
  if (mt > 0) { sum += mt * 0.35; w += 0.35; }
  return w > 0 ? trunc1Dec(sum / w) : null;
}

export function useDashboardData(isActive = true) {
  const todayStr = getLocalDateStr();
  const [loading, setLoading] = useState(true);
  const reqIdRef = useRef(0);
  const hasLoadedOnceRef = useRef(false);
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    activeStudents: 0,
    totalTeachers: 0,
    activeClasses: 0,
    todaySessionsCount: 0,
    attendanceCompletedCount: 0,
    weekSessionsTotal: 0,
    centerAvgScore: null,
    attendanceRate: 100,
    activeAssignments: 0,
  });
  const [todaySessions, setTodaySessions] = useState<TodaySessionItem[]>([]);
  const [upcomingSessions, setUpcomingSessions] = useState<TodaySessionItem[]>([]);
  const [weeklyLoad, setWeeklyLoad] = useState<WeeklyDayLoad[]>([]);
  const [scoreTiers, setScoreTiers] = useState<ScoreTierBucket[]>([]);
  const [recentTrend, setRecentTrend] = useState<TrendPoint[]>([]);
  const [activeClasses, setActiveClasses] = useState<ActiveClassItem[]>([]);
  const [studentAlerts, setStudentAlerts] = useState<StudentAlertItem[]>([]);

  const loadDashboardData = useCallback(async (silent = false) => {
    const reqId = ++reqIdRef.current;
    if (!silent) setLoading(true);
    try {
      const weekDates = getCurrentWeekDates(todayStr);
      const uniqueMonths = Array.from(new Set(weekDates.map((d) => d.dateStr.slice(0, 7))));

      const [studentsRes, teachersRes, classesRes, analyticsRes, assignmentsRes, ...sessionBuckets] =
        await Promise.all([
          api.getStudents().catch(() => []),
          api.getTeachersCM().catch(() => []),
          api.getClasses().catch(() => []),
          api.getGradeAnalytics(undefined, undefined, false).catch(() => null),
          api.getAssignments().catch(() => []),
          ...uniqueMonths.map((m) => api.getClassSessions(0, m).catch(() => [])),
        ]);
      if (reqId !== reqIdRef.current) return;

      const students = Array.isArray(studentsRes) ? studentsRes : [];
      const teachers = Array.isArray(teachersRes) ? teachersRes : [];
      const classes = Array.isArray(classesRes) ? classesRes : [];
      const assignments = Array.isArray(assignmentsRes) ? assignmentsRes : [];

      // Deduplicate sessions by class_id + date
      const sessionMap = new Map<string, any>();
      sessionBuckets.flat().forEach((s: any) => {
        if (s?.class_id && s?.date) {
          const key = `${s.class_id}_${s.date}`;
          const prev = sessionMap.get(key);
          if (!prev || (prev.id < 0 && s.id > 0) || s.id > prev.id) {
            sessionMap.set(key, s);
          }
        }
      });
      const allSessions = Array.from(sessionMap.values());

      const classLookup = new Map<number, any>();
      classes.forEach((c: any) => classLookup.set(c.id, c));

      const mapSession = (s: any): TodaySessionItem => {
        const cls = classLookup.get(s.class_id);
        const hasAttendance = Boolean(
          (s.attendance_total && s.attendance_total > 0) || (s.attended_count && s.attended_count > 0)
        );
        return {
          id: s.id,
          class_id: s.class_id,
          class_name: s.class_name || cls?.class_name || 'Lớp học',
          date: s.date,
          start_time: s.start_time || '00:00',
          duration: s.duration || 90,
          teacher_name: s.teacher_name || cls?.teacher_name || 'Chưa phân công',
          room: s.room || cls?.room || 'Chưa xếp phòng',
          status: s.status || 'Sắp diễn ra',
          color: getDeterministicClassColor(s.class_id, cls?.color, cls?.notes),
          isAttendanceRecorded: hasAttendance,
        };
      };

      const todayList = allSessions
        .filter((s) => s.date === todayStr && s.status !== 'Nghỉ')
        .map(mapSession)
        .sort((a, b) => a.start_time.localeCompare(b.start_time));

      const attendanceCompleted = todayList.filter((s) => s.isAttendanceRecorded).length;

      // Upcoming non-today sessions within the current week
      const weekDateSet = new Set(weekDates.map((d) => d.dateStr));
      const upcomingList = allSessions
        .filter((s) => s.date > todayStr && weekDateSet.has(s.date) && s.status !== 'Nghỉ')
        .map(mapSession)
        .sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time))
        .slice(0, 6);

      // Build 7-day weekly bar chart data
      let weekTotal = 0;
      const weeklyData: WeeklyDayLoad[] = weekDates.map((day) => {
        const daySessions = allSessions
          .filter((s) => s.date === day.dateStr && s.status !== 'Nghỉ')
          .map(mapSession)
          .sort((a, b) => a.start_time.localeCompare(b.start_time));
        weekTotal += daySessions.length;
        return {
          ...day,
          count: daySessions.length,
          completedCount: daySessions.filter((s) => s.isAttendanceRecorded).length,
          classes: daySessions.map((s) => ({
            id: s.class_id,
            name: s.class_name,
            time: s.start_time,
            color: s.color,
          })),
        };
      });

      // Academic analytics: unique student scores, tier distribution, center average, trend sparkline
      const rankings: any[] = analyticsRes?.all_student_rankings || analyticsRes?.student_rankings || [];
      const records: any[] = analyticsRes?.all_session_records || analyticsRes?.session_records || [];
      const classAnalyticsMap: Record<string, any> = analyticsRes?.class_analytics_map || {};

      const uniqueStudentsMap = new Map<string, { score: number; raw: any }>();
      rankings.forEach((r) => {
        const sid = String(r.student_id || r.id || '');
        const sc = resolveRankingScore(r);
        if (sid && sc !== null && sc > 0 && !uniqueStudentsMap.has(sid)) {
          uniqueStudentsMap.set(sid, { score: sc, raw: r });
        }
      });

      const scoredEntries = Array.from(uniqueStudentsMap.values());
      const centerAvg =
        scoredEntries.length > 0
          ? trunc1Dec(scoredEntries.reduce((acc, cur) => acc + cur.score, 0) / scoredEntries.length)
          : null;

      let presentCount = 0;
      records.forEach((r) => {
        if (r.status === 'Có mặt' || r.attendance === 'present') presentCount++;
      });
      const attRate = records.length > 0 ? Math.trunc((presentCount / records.length) * 100) : 100;

      // Score tier buckets
      const totalScored = scoredEntries.length;
      const countGioi = scoredEntries.filter((x) => x.score >= 8.0).length;
      const countKha = scoredEntries.filter((x) => x.score >= 6.5 && x.score < 8.0).length;
      const countTb = scoredEntries.filter((x) => x.score >= 5.0 && x.score < 6.5).length;
      const countYeu = scoredEntries.filter((x) => x.score < 5.0).length;
      const pct = (n: number) => (totalScored > 0 ? trunc1Dec((n / totalScored) * 100) : 0);

      const tiers: ScoreTierBucket[] = [
        { key: 'gioi', label: 'Giỏi & Xuất sắc', range: '8.0 - 10', count: countGioi, pct: pct(countGioi), color: '#059669', pillClass: 'bg-emerald-50 text-emerald-700' },
        { key: 'kha', label: 'Khá', range: '6.5 - 7.9', count: countKha, pct: pct(countKha), color: '#2563eb', pillClass: 'bg-blue-50 text-blue-700' },
        { key: 'tb', label: 'Trung bình', range: '5.0 - 6.4', count: countTb, pct: pct(countTb), color: '#d97706', pillClass: 'bg-amber-50 text-amber-700' },
        { key: 'yeu', label: 'Cần hỗ trợ', range: '< 5.0', count: countYeu, pct: pct(countYeu), color: '#dc2626', pillClass: 'bg-rose-50 text-rose-700' },
      ];

      // Recent center score trend (last 10 session dates)
      const byDate = new Map<string, number[]>();
      records.forEach((r) => {
        if (!r.date) return;
        const vals = [Number(r.check_1), Number(r.check_2), Number(r.homework), Number(r.mock_test)].filter(
          (v) => v > 0
        );
        if (vals.length === 0) return;
        const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
        const arr = byDate.get(r.date) || [];
        arr.push(avg);
        byDate.set(r.date, arr);
      });
      const trendPts: TrendPoint[] = Array.from(byDate.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .slice(-10)
        .map(([dt, vals]) => {
          const parts = dt.split('-');
          return {
            date: dt,
            label: parts.length === 3 ? `${parts[2]}/${parts[1]}` : dt,
            score: trunc1Dec(vals.reduce((a, b) => a + b, 0) / vals.length),
          };
        });

      // Attention radar: low-performing students + paused/on-hold students
      const alerts: StudentAlertItem[] = [];
      const alertedIds = new Set<number>();
      scoredEntries
        .filter((x) => x.score < 5.5)
        .sort((a, b) => a.score - b.score)
        .slice(0, 4)
        .forEach((x) => {
          const sid = Number(x.raw.student_id || x.raw.id);
          alertedIds.add(sid);
          alerts.push({
            student_id: sid,
            student_name: x.raw.full_name || x.raw.student_name || 'Học sinh',
            class_name: x.raw.class_name || x.raw.grade || 'Lớp học',
            issue: `TB ${format1Dec(x.score)}`,
            severity: 'high',
          });
        });

      students.forEach((st: any) => {
        if ((st.status === 'Tạm dừng' || st.status === 'Bảo lưu') && !alertedIds.has(st.id)) {
          alerts.push({
            student_id: st.id,
            student_name: st.full_name,
            class_name: st.grade || 'Học sinh',
            issue: st.status,
            severity: 'medium',
          });
        }
      });

      // Active classes enriched with deterministic color and average score
      const activeList: ActiveClassItem[] = classes
        .filter((c: any) => c.status !== 'Đã kết thúc')
        .map((c: any) => {
          const ca = classAnalyticsMap[String(c.id)];
          const rawAvg = ca?.ema_level ?? ca?.overall_avg ?? null;
          return {
            id: c.id,
            class_name: c.class_name,
            teacher_name: c.teacher_name,
            grade: c.grade,
            subject: c.subject,
            room: c.room,
            student_count: c.student_count || 0,
            status: c.status || 'Đang hoạt động',
            color: getDeterministicClassColor(c.id, c.color, c.notes),
            avg_score: rawAvg && Number(rawAvg) > 0 ? trunc1Dec(Number(rawAvg)) : null,
          };
        });

      const activeStudentCount = students.filter((s: any) => s.status === 'Đang học').length;
      const openAssignments = assignments.filter((a: any) => !a.due_date || a.due_date >= todayStr).length;

      setStats({
        totalStudents: students.filter((s: any) => s.status !== 'Đã nghỉ').length,
        activeStudents: activeStudentCount,
        totalTeachers: teachers.length,
        activeClasses: activeList.length,
        todaySessionsCount: todayList.length,
        attendanceCompletedCount: attendanceCompleted,
        weekSessionsTotal: weekTotal,
        centerAvgScore: centerAvg,
        attendanceRate: attRate,
        activeAssignments: openAssignments,
      });
      setTodaySessions(todayList);
      setUpcomingSessions(upcomingList);
      setWeeklyLoad(weeklyData);
      setScoreTiers(tiers);
      setRecentTrend(trendPts);
      setActiveClasses(activeList);
      setStudentAlerts(alerts.slice(0, 6));
      hasLoadedOnceRef.current = students.length > 0 || classes.length > 0 || teachers.length > 0;
    } catch (err: any) {
      if (!silent) showToast('Lỗi khi tải dữ liệu bảng điều khiển: ' + err.message, 'error');
    } finally {
      if (reqId === reqIdRef.current) {
        setLoading(false);
      }
    }
  }, [todayStr]);

  useEffect(() => {
    loadDashboardData();
    const onChanged = () => loadDashboardData(true);
    window.addEventListener('data-changed', onChanged);
    return () => window.removeEventListener('data-changed', onChanged);
  }, [loadDashboardData]);

  // Recover cleanly if the tab becomes active after an earlier transient failure or empty boot
  useEffect(() => {
    if (isActive && !hasLoadedOnceRef.current) {
      loadDashboardData(true);
    }
  }, [isActive, loadDashboardData]);

  return {
    todayStr,
    loading,
    stats,
    todaySessions,
    upcomingSessions,
    weeklyLoad,
    scoreTiers,
    recentTrend,
    activeClasses,
    studentAlerts,
  };
}
