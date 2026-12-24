import { useState, useEffect, useRef, useCallback, startTransition } from 'react';
import { ClassItem, EnrolledStudent, AttendanceRecord } from '../types';
import { api } from '../../../api';
import { showToast } from '../../../components/Toast';
import { getLocalDateStr, notifyDataChanged } from '../../../utils';
import { parseAndFormatScore, applyAutoAttendanceStatus } from '../utils/attendanceHelpers';
import {
  persistAttendanceDraft,
  loadAttendanceDraft,
  clearAttendanceDraft,
  sendKeepaliveAttendanceSave,
} from '../utils/attendanceDraftStorage';

export function useClassDetail(selectedClass: ClassItem | null) {
  const [enrolledStudents, setEnrolledStudents] = useState<EnrolledStudent[]>([]);
  const [attendanceDate, setAttendanceDate] = useState(() => {
    return sessionStorage.getItem('center_manager_last_att_date') || getLocalDateStr();
  });
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const attendanceRecordsRef = useRef<AttendanceRecord[]>([]);
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [selectedClassWeeklyDays, setSelectedClassWeeklyDays] = useState<number[]>([]);

  const isDirtyRef = useRef(false);
  const revisionRef = useRef(0);
  const lastSavedRevRef = useRef(0);
  const isSavingRef = useRef(false);
  const currentClassIdRef = useRef<number | null>(selectedClass?.id ?? null);
  const currentDateRef = useRef<string>(attendanceDate);
  const stateUpdateTimerRef = useRef<NodeJS.Timeout | null>(null);
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    currentClassIdRef.current = selectedClass?.id ?? null;
  }, [selectedClass?.id]);

  useEffect(() => {
    currentDateRef.current = attendanceDate;
  }, [attendanceDate]);

  // Parallelized loader for class students, attendance records, and schedule
  const loadClassDetailData = useCallback(async (clsId: number, dateStr: string) => {
    try {
      const [attData, enrolled, slots] = await Promise.all([
        api.getClassAttendance(clsId, dateStr),
        api.getClassStudents(clsId),
        api.getClassWeeklySchedule(clsId).catch(() => [])
      ]);

      let recs = attData?.records || [];
      const draftRecords = loadAttendanceDraft(clsId, dateStr);
      const restoredDraft = Boolean(draftRecords);
      if (draftRecords) {
        recs = draftRecords;
        isDirtyRef.current = true;
      }

      attendanceRecordsRef.current = recs;
      setAttendanceRecords(recs);
      setEnrolledStudents(enrolled || []);
      if (!restoredDraft) {
        isDirtyRef.current = false;
      } else {
        const { records: finalRecs } = applyAutoAttendanceStatus([...recs]);
        api.saveClassAttendance(clsId, dateStr, finalRecs)
          .then(() => {
            if (currentClassIdRef.current === clsId && currentDateRef.current === dateStr) {
              isDirtyRef.current = false;
              clearAttendanceDraft(clsId, dateStr);
              notifyDataChanged(['attendance', 'reports', 'analytics']);
            }
          })
          .catch(() => {});
      }

      if (slots && Array.isArray(slots)) {
        const dayMap: Record<string, number> = {
          'Chủ nhật': 0, 'Thứ 2': 1, 'Thứ 3': 2, 'Thứ 4': 3, 'Thứ 5': 4, 'Thứ 6': 5, 'Thứ 7': 6,
        };
        const days = slots.map((s: any) => dayMap[s.day_of_week]).filter((d: any) => d !== undefined);
        setSelectedClassWeeklyDays(days);
      } else {
        setSelectedClassWeeklyDays([]);
      }
    } catch (err: any) {
      showToast('Không thể tải dữ liệu lớp học: ' + err.message, 'error');
    }
  }, []);

  // Single unified effect on class selection or date change
  useEffect(() => {
    if (selectedClass) {
      loadClassDetailData(selectedClass.id, attendanceDate);
    } else {
      setSelectedClassWeeklyDays([]);
      setEnrolledStudents([]);
      setAttendanceRecords([]);
      attendanceRecordsRef.current = [];
      isDirtyRef.current = false;
    }
  }, [selectedClass?.id, attendanceDate, loadClassDetailData]);

  const loadAttendanceData = useCallback(async (clsId: number, dateStr: string) => {
    try {
      const data = await api.getClassAttendance(clsId, dateStr);
      const recs = data.records || [];
      attendanceRecordsRef.current = recs;
      setAttendanceRecords(recs);
      isDirtyRef.current = false;
    } catch (err: any) {
      showToast('Không thể tải bảng điểm danh: ' + err.message, 'error');
    }
  }, []);

  const loadEnrolledStudents = useCallback(async (clsId: number) => {
    try {
      const enrolled = await api.getClassStudents(clsId);
      setEnrolledStudents(enrolled);
      return enrolled;
    } catch (err: any) {
      showToast('Lỗi khi tải học sinh lớp: ' + err.message, 'error');
      return [];
    }
  }, []);

  // Save changes silently to backend DB and invalidate caches (on tab change, unmount, etc.)
  const flushSaveAttendance = useCallback(async (silent = true) => {
    const classId = currentClassIdRef.current;
    const dateStr = currentDateRef.current;
    if (!isDirtyRef.current || !classId || !dateStr) return;

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }

    try {
      const currentRecords = attendanceRecordsRef.current.length > 0 ? attendanceRecordsRef.current : attendanceRecords;
      const { records: finalRecords } = applyAutoAttendanceStatus(currentRecords);
      isDirtyRef.current = false;
      lastSavedRevRef.current = revisionRef.current;
      await api.saveClassAttendance(classId, dateStr, finalRecords);
      clearAttendanceDraft(classId, dateStr);
      if (!silent) {
        showToast('Đã tự động lưu bảng điểm!', 'success');
      }
      notifyDataChanged(['attendance', 'reports', 'analytics']);
    } catch (err: any) {
      isDirtyRef.current = true;
      console.error('Tự động lưu bảng điểm thất bại:', err);
    }
  }, [applyAutoAttendanceStatus, attendanceRecords]);

  // Guaranteed crash/close-safe flush on pagehide, beforeunload, tab hide, or unmount
  useEffect(() => {
    const flushKeepalive = () => {
      const classId = currentClassIdRef.current;
      const dateStr = currentDateRef.current;
      if (isDirtyRef.current && classId && dateStr) {
        const currentRecords = attendanceRecordsRef.current.length > 0 ? attendanceRecordsRef.current : [];
        if (currentRecords.length === 0) return;
        const { records: finalRecords } = applyAutoAttendanceStatus(currentRecords);
        persistAttendanceDraft(classId, dateStr, finalRecords);
        sendKeepaliveAttendanceSave(classId, dateStr, finalRecords);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && isDirtyRef.current) {
        flushKeepalive();
        flushSaveAttendance(true);
      }
    };

    window.addEventListener('beforeunload', flushKeepalive);
    window.addEventListener('pagehide', flushKeepalive);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', flushKeepalive);
      window.removeEventListener('pagehide', flushKeepalive);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (isDirtyRef.current) {
        flushKeepalive();
      }
    };
  }, [applyAutoAttendanceStatus, flushSaveAttendance]);

  const handleUpdateRecord = useCallback(
    (studentId: number, field: string, value: any, immediate = false) => {
      const prev = attendanceRecordsRef.current;
      const newRecs = prev.map((rec) => {
        if (rec.student_id !== studentId) return rec;
        const updated = { ...rec, [field]: value };
        const c1 = updated.check_1 !== null && updated.check_1 !== undefined && updated.check_1 !== '' ? Number(updated.check_1) : null;
        const c2 = updated.check_2 !== null && updated.check_2 !== undefined && updated.check_2 !== '' ? Number(updated.check_2) : null;
        const hw = updated.homework !== null && updated.homework !== undefined && updated.homework !== '' ? Number(updated.homework) : null;
        const mock = updated.mock_test !== null && updated.mock_test !== undefined && updated.mock_test !== '' ? Number(updated.mock_test) : null;
        const hasScore = (c1 !== null && c1 > 0) || (c2 !== null && c2 > 0) || (hw !== null && hw > 0) || (mock !== null && mock > 0);

        if (field !== 'status' && hasScore && updated.status === 'Vắng mặt') {
          updated.status = 'Có mặt';
        }
        return updated;
      });

      revisionRef.current += 1;
      attendanceRecordsRef.current = newRecs;
      isDirtyRef.current = true;

      // Crash-safe checkpoint in localStorage on every single edit
      const cid = currentClassIdRef.current;
      const cdate = currentDateRef.current;
      if (cid && cdate) {
        persistAttendanceDraft(cid, cdate, newRecs);
      }

      if (stateUpdateTimerRef.current) {
        clearTimeout(stateUpdateTimerRef.current);
        stateUpdateTimerRef.current = null;
      }
      if (field === 'status' || immediate) {
        setAttendanceRecords(newRecs);
      }

      // Fast Background Auto-Save (500ms debounce + follow-up re-flush if edited during save)
      const scheduleAutoSave = () => {
        if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = setTimeout(async () => {
          const classId = currentClassIdRef.current;
          const dateStr = currentDateRef.current;
          if (!isDirtyRef.current || !classId || !dateStr) return;
          if (isSavingRef.current) {
            scheduleAutoSave();
            return;
          }

          const revToSave = revisionRef.current;
          if (revToSave <= lastSavedRevRef.current) return;

          const { records: snapshotRecords } = applyAutoAttendanceStatus([...attendanceRecordsRef.current]);
          isSavingRef.current = true;
          startTransition(() => setAutoSaveStatus('saving'));
          try {
            await api.saveClassAttendance(classId, dateStr, snapshotRecords);
            lastSavedRevRef.current = revToSave;
            if (revisionRef.current === revToSave) {
              isDirtyRef.current = false;
              clearAttendanceDraft(classId, dateStr);
              notifyDataChanged(['attendance', 'reports', 'analytics']);
              startTransition(() => setAutoSaveStatus('saved'));
              setTimeout(() => {
                startTransition(() => setAutoSaveStatus((c) => (c === 'saved' ? 'idle' : c)));
              }, 1800);
            } else {
              scheduleAutoSave();
            }
          } catch (e) {
            console.error('Tự động lưu bảng điểm thất bại:', e);
            startTransition(() => setAutoSaveStatus('idle'));
          } finally {
            isSavingRef.current = false;
          }
        }, 500);
      };
      scheduleAutoSave();
    },
    [applyAutoAttendanceStatus]
  );

  const handleDateChange = useCallback(async (newDate: string) => {
    if (newDate === attendanceDate) return;
    if (isDirtyRef.current && selectedClass) {
      try {
        await api.saveClassAttendance(selectedClass.id, attendanceDate, attendanceRecordsRef.current);
        clearAttendanceDraft(selectedClass.id, attendanceDate);
        isDirtyRef.current = false;
        notifyDataChanged(['attendance', 'reports', 'analytics']);
      } catch (e) {}
    }
    sessionStorage.setItem('center_manager_last_att_date', newDate);
    setAttendanceDate(newDate);
  }, [attendanceDate, selectedClass]);

  const handleSaveAttendance = async () => {
    if (!selectedClass) return;
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    setSavingAttendance(true);
    try {
      const currentRecords = attendanceRecordsRef.current.length > 0 ? attendanceRecordsRef.current : attendanceRecords;
      const { records: finalRecords } = applyAutoAttendanceStatus(currentRecords);
      attendanceRecordsRef.current = finalRecords;
      setAttendanceRecords(finalRecords);
      isDirtyRef.current = false;
      lastSavedRevRef.current = revisionRef.current;
      await api.saveClassAttendance(selectedClass.id, attendanceDate, finalRecords);
      clearAttendanceDraft(selectedClass.id, attendanceDate);
      startTransition(() => setAutoSaveStatus('saved'));
      showToast('Đã lưu bảng điểm danh và điểm học sinh vào cơ sở dữ liệu!', 'success');
      notifyDataChanged(['attendance', 'reports', 'analytics']);
      setTimeout(() => setAutoSaveStatus('idle'), 2500);
    } catch (err: any) {
      showToast('Lưu thất bại: ' + err.message, 'error');
    } finally {
      setSavingAttendance(false);
    }
  };

  const handleExportExcel = async (thresholds?: any) => {
    if (!selectedClass) return;
    try {
      const recordsToExport = attendanceRecordsRef.current.length > 0 ? attendanceRecordsRef.current : attendanceRecords;
      const visibleCols = thresholds?.visibleColumns;
      const res = await api.exportClassExcel(selectedClass.id, attendanceDate, recordsToExport, thresholds, undefined, visibleCols);
      if (res && res.filename) {
        const link = document.createElement('a');
        link.href = `/api/files/download/${encodeURIComponent(res.filename)}`;
        link.download = res.filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast(`Đã xuất và tải xuống file Excel: ${res.filename}`, 'success');
      }
    } catch (err: any) {
      showToast('Xuất Excel thất bại: ' + err.message, 'error');
    }
  };

  const handleExportDocx = async () => {
    if (!selectedClass) return;
    try {
      const recordsToExport = attendanceRecordsRef.current.length > 0 ? attendanceRecordsRef.current : attendanceRecords;
      const res = await api.exportClassDocx(selectedClass.id, attendanceDate, recordsToExport);
      if (res && res.filename) {
        const link = document.createElement('a');
        link.href = `/api/files/download/${encodeURIComponent(res.filename)}`;
        link.download = res.filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast(`Đã xuất và tải xuống file Word: ${res.filename}`, 'success');
      }
    } catch (err: any) {
      showToast('Xuất Word thất bại: ' + err.message, 'error');
    }
  };

  const handleUnenrollStudent = async (stId: number) => {
    if (!selectedClass) return;
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    isDirtyRef.current = false;
    clearAttendanceDraft(selectedClass.id, attendanceDate);

    // Optimistically update enrolled students and attendance records immediately for 0ms lag
    setEnrolledStudents((prev) => prev.filter((s) => s.id !== stId));
    const nextRecs = attendanceRecordsRef.current.filter((r) => r.student_id !== stId);
    attendanceRecordsRef.current = nextRecs;
    setAttendanceRecords(nextRecs);

    try {
      await api.unenrollStudent(selectedClass.id, stId);
      showToast('Đã xoá học sinh khỏi lớp!', 'success');
      await Promise.all([
        loadEnrolledStudents(selectedClass.id),
        loadAttendanceData(selectedClass.id, attendanceDate),
      ]);
      notifyDataChanged(['classes', 'students', 'attendance', 'seating']);
    } catch (err: any) {
      showToast('Không thể bỏ ghi danh: ' + err.message, 'error');
      // Rollback on failure
      loadEnrolledStudents(selectedClass.id);
      loadAttendanceData(selectedClass.id, attendanceDate);
    }
  };

  const handleDeleteAttendanceDate = async () => {
    if (!selectedClass || !attendanceDate) return;
    isDirtyRef.current = false;
    try {
      await api.deleteClassAttendance(selectedClass.id, attendanceDate);
      showToast(`Đã xóa lịch học và điểm danh ngày ${attendanceDate}!`, 'success');
      await loadAttendanceData(selectedClass.id, attendanceDate);
      notifyDataChanged(['attendance', 'schedule', 'sessions', 'reports', 'analytics', 'classes']);
    } catch (err: any) {
      showToast('Xóa lịch học thất bại: ' + err.message, 'error');
    }
  };

  return {
    enrolledStudents,
    attendanceDate,
    setAttendanceDate: handleDateChange,
    attendanceRecords,
    savingAttendance,
    autoSaveStatus,
    selectedClassWeeklyDays,
    loadAttendanceData,
    loadEnrolledStudents,
    handleUpdateRecord,
    parseAndFormatScore,
    handleSaveAttendance,
    flushSaveAttendance,
    handleDeleteAttendanceDate,
    handleExportExcel,
    handleExportDocx,
    handleUnenrollStudent,
  };
}
