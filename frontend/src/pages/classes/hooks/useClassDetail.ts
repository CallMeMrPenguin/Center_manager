import { useState, useEffect, useRef, useCallback, startTransition } from 'react';
import { ClassItem, EnrolledStudent, AttendanceRecord, SessionBaseline } from '../types';
import { api } from '../../../api';
import { showToast } from '../../../components/Toast';
import { getLocalDateStr, notifyDataChanged } from '../../../utils';
import {
  parseAndFormatScore,
  applyAutoAttendanceStatus,
  downloadExportFile,
} from '../utils/attendanceHelpers';
import { loadAttendanceDraft, clearAttendanceDraft } from '../utils/attendanceDraftStorage';
import { useAttendanceAutoSave } from './useAttendanceAutoSave';

const DAY_NAME_MAP: Record<string, number> = {
  'Chủ nhật': 0, 'Thứ 2': 1, 'Thứ 3': 2, 'Thứ 4': 3, 'Thứ 5': 4, 'Thứ 6': 5, 'Thứ 7': 6,
};

export function useClassDetail(selectedClass: ClassItem | null) {
  const [enrolledStudents, setEnrolledStudents] = useState<EnrolledStudent[]>([]);
  const [attendanceDate, setAttendanceDate] = useState(() => {
    return sessionStorage.getItem('center_manager_last_att_date') || getLocalDateStr();
  });
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const attendanceRecordsRef = useRef<AttendanceRecord[]>([]);
  const [sessionBaseline, setSessionBaseline] = useState<SessionBaseline | null>(null);
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [selectedClassWeeklyDays, setSelectedClassWeeklyDays] = useState<number[]>([]);

  const {
    autoSaveStatus,
    setAutoSaveStatus,
    currentClassIdRef,
    currentDateRef,
    isDirtyRef,
    resetDirtyState,
    markRestoredDraftDirty,
    handleUpdateRecord,
    flushSaveAttendance,
  } = useAttendanceAutoSave({
    selectedClassId: selectedClass?.id ?? null,
    attendanceDate,
    attendanceRecords,
    setAttendanceRecords,
    attendanceRecordsRef,
  });

  const loadClassDetailData = useCallback(async (clsId: number, dateStr: string) => {
    try {
      resetDirtyState(true);
      const [attData, enrolled, slots] = await Promise.all([
        api.getClassAttendance(clsId, dateStr),
        api.getClassStudents(clsId),
        api.getClassWeeklySchedule(clsId).catch(() => []),
      ]);
      if (currentClassIdRef.current !== clsId || currentDateRef.current !== dateStr) return;

      let recs = attData?.records || [];
      const draftRecords = loadAttendanceDraft(clsId, dateStr);
      const restoredDraft = Boolean(draftRecords);
      if (draftRecords) {
        recs = draftRecords;
        markRestoredDraftDirty();
      }

      attendanceRecordsRef.current = recs;
      setAttendanceRecords(recs);
      setSessionBaseline(attData?.session_baseline || null);
      setEnrolledStudents(enrolled || []);

      if (restoredDraft) {
        const { records: finalRecs } = applyAutoAttendanceStatus([...recs]);
        api.saveClassAttendance(clsId, dateStr, finalRecs)
          .then(() => {
            if (currentClassIdRef.current === clsId && currentDateRef.current === dateStr) {
              resetDirtyState(true);
              clearAttendanceDraft(clsId, dateStr);
              notifyDataChanged(['attendance', 'reports', 'analytics']);
            }
          })
          .catch(() => {});
      }

      if (Array.isArray(slots)) {
        setSelectedClassWeeklyDays(
          slots.map((s: any) => DAY_NAME_MAP[s.day_of_week]).filter((d: any) => d !== undefined)
        );
      } else {
        setSelectedClassWeeklyDays([]);
      }
    } catch (err: any) {
      showToast('Không thể tải dữ liệu lớp học: ' + err.message, 'error');
    }
  }, [currentClassIdRef, currentDateRef, markRestoredDraftDirty, resetDirtyState]);

  useEffect(() => {
    if (selectedClass) {
      loadClassDetailData(selectedClass.id, attendanceDate);
    } else {
      resetDirtyState(true);
      setSelectedClassWeeklyDays([]);
      setEnrolledStudents([]);
      setAttendanceRecords([]);
      setSessionBaseline(null);
      attendanceRecordsRef.current = [];
    }
  }, [selectedClass?.id, attendanceDate, loadClassDetailData, resetDirtyState]);

  const loadAttendanceData = useCallback(async (clsId: number, dateStr: string) => {
    try {
      resetDirtyState(true);
      const data = await api.getClassAttendance(clsId, dateStr);
      const recs = data.records || [];
      attendanceRecordsRef.current = recs;
      setAttendanceRecords(recs);
      setSessionBaseline(data?.session_baseline || null);
    } catch (err: any) {
      showToast('Không thể tải bảng điểm danh: ' + err.message, 'error');
    }
  }, [resetDirtyState]);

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

  const handleDateChange = useCallback(async (newDate: string) => {
    if (newDate === attendanceDate) return;
    if (isDirtyRef.current && selectedClass) {
      await flushSaveAttendance(true);
    }
    sessionStorage.setItem('center_manager_last_att_date', newDate);
    setAttendanceDate(newDate);
  }, [attendanceDate, flushSaveAttendance, isDirtyRef, selectedClass]);

  const handleSaveAttendance = async () => {
    if (!selectedClass) return;
    resetDirtyState(true);
    setSavingAttendance(true);
    try {
      const currentRecords = attendanceRecordsRef.current.length > 0 ? attendanceRecordsRef.current : attendanceRecords;
      const { records: finalRecords } = applyAutoAttendanceStatus(currentRecords);
      attendanceRecordsRef.current = finalRecords;
      setAttendanceRecords(finalRecords);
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
      const res = await api.exportClassExcel(selectedClass.id, attendanceDate, recordsToExport, thresholds, undefined, thresholds?.visibleColumns);
      if (res?.filename) {
        downloadExportFile(res.filename);
        showToast(`Đã xuất Excel: ${res.filename}`, 'success');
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
      if (res?.filename) {
        downloadExportFile(res.filename);
        showToast(`Đã xuất Word: ${res.filename}`, 'success');
      }
    } catch (err: any) {
      showToast('Xuất Word thất bại: ' + err.message, 'error');
    }
  };

  const handleUnenrollStudent = async (stId: number) => {
    if (!selectedClass) return;
    resetDirtyState(true);
    clearAttendanceDraft(selectedClass.id, attendanceDate);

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
      loadEnrolledStudents(selectedClass.id);
      loadAttendanceData(selectedClass.id, attendanceDate);
    }
  };

  const handleDeleteAttendanceDate = async () => {
    if (!selectedClass || !attendanceDate) return;
    resetDirtyState(true);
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
    sessionBaseline,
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
