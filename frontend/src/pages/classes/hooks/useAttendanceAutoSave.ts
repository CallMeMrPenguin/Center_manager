import { useState, useEffect, useRef, useCallback, startTransition } from 'react';
import { AttendanceRecord } from '../types';
import { api } from '../../../api';
import { showToast } from '../../../components/Toast';
import { notifyDataChanged } from '../../../utils';
import { applyAutoAttendanceStatus, applyRecordFieldUpdate } from '../utils/attendanceHelpers';
import {
  persistAttendanceDraft,
  clearAttendanceDraft,
  sendKeepaliveAttendanceSave,
} from '../utils/attendanceDraftStorage';

export const FAST_SAVE_MS = 120;
export const DEBOUNCE_SAVE_MS = 500;
export const MAX_WAIT_SAVE_MS = 1500;

export function resolveAutoSaveDelayMs(
  mode: 'debounce' | 'fast',
  firstDirtyAt: number | null,
  now: number
): { delayMs: number; timerMode: 'debounce' | 'fast' } {
  const exceededMaxWait = firstDirtyAt !== null && now - firstDirtyAt >= MAX_WAIT_SAVE_MS;
  const useFast = mode === 'fast' || exceededMaxWait;
  return {
    delayMs: useFast ? FAST_SAVE_MS : DEBOUNCE_SAVE_MS,
    timerMode: useFast ? 'fast' : 'debounce',
  };
}

interface UseAttendanceAutoSaveParams {
  selectedClassId: number | null;
  attendanceDate: string;
  attendanceRecords: AttendanceRecord[];
  setAttendanceRecords: React.Dispatch<React.SetStateAction<AttendanceRecord[]>>;
  attendanceRecordsRef: React.MutableRefObject<AttendanceRecord[]>;
}

export function useAttendanceAutoSave({
  selectedClassId,
  attendanceDate,
  attendanceRecords,
  setAttendanceRecords,
  attendanceRecordsRef,
}: UseAttendanceAutoSaveParams) {
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  const isDirtyRef = useRef(false);
  const hasPendingStateSyncRef = useRef(false);
  const revisionRef = useRef(0);
  const lastSavedRevRef = useRef(0);
  const isSavingRef = useRef(false);
  const firstDirtyAtRef = useRef<number | null>(null);
  const currentClassIdRef = useRef<number | null>(selectedClassId);
  const currentDateRef = useRef<string>(attendanceDate);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoSaveTimerModeRef = useRef<'none' | 'debounce' | 'fast'>('none');
  const savedBadgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    currentClassIdRef.current = selectedClassId;
  }, [selectedClassId]);

  useEffect(() => {
    currentDateRef.current = attendanceDate;
  }, [attendanceDate]);

  const clearAutoSaveTimer = useCallback(() => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    autoSaveTimerModeRef.current = 'none';
  }, []);

  const resetDirtyState = useCallback((syncRev = true) => {
    clearAutoSaveTimer();
    isDirtyRef.current = false;
    hasPendingStateSyncRef.current = false;
    firstDirtyAtRef.current = null;
    if (syncRev) {
      lastSavedRevRef.current = revisionRef.current;
    }
  }, [clearAutoSaveTimer]);

  const markRestoredDraftDirty = useCallback(() => {
    isDirtyRef.current = true;
    firstDirtyAtRef.current = Date.now();
  }, []);

  const flushSaveAttendance = useCallback(async (silent = true) => {
    const classId = currentClassIdRef.current;
    const dateStr = currentDateRef.current;
    if (!isDirtyRef.current || !classId || !dateStr) return;

    clearAutoSaveTimer();
    try {
      const currentRecords = attendanceRecordsRef.current.length > 0 ? attendanceRecordsRef.current : attendanceRecords;
      const { records: finalRecords } = applyAutoAttendanceStatus(currentRecords);
      const revToSave = revisionRef.current;
      isDirtyRef.current = false;
      firstDirtyAtRef.current = null;
      lastSavedRevRef.current = revToSave;
      await api.saveClassAttendance(classId, dateStr, finalRecords);
      if (currentClassIdRef.current === classId && currentDateRef.current === dateStr) {
        clearAttendanceDraft(classId, dateStr);
        if (hasPendingStateSyncRef.current) {
          hasPendingStateSyncRef.current = false;
          setAttendanceRecords(attendanceRecordsRef.current);
        }
      }
      if (!silent) showToast('Đã tự động lưu bảng điểm!', 'success');
      notifyDataChanged(['attendance', 'reports', 'analytics']);
    } catch (err: any) {
      isDirtyRef.current = true;
      console.error('Tự động lưu bảng điểm thất bại:', err);
    }
  }, [attendanceRecords, attendanceRecordsRef, clearAutoSaveTimer, setAttendanceRecords]);

  const scheduleAutoSaveRef = useRef<(mode: 'debounce' | 'fast') => void>(() => {});

  const runAutoSave = useCallback(async () => {
    const classId = currentClassIdRef.current;
    const dateStr = currentDateRef.current;
    if (!isDirtyRef.current || !classId || !dateStr) return;
    if (isSavingRef.current) {
      scheduleAutoSaveRef.current('fast');
      return;
    }

    const revToSave = revisionRef.current;
    if (revToSave <= lastSavedRevRef.current) {
      isDirtyRef.current = false;
      firstDirtyAtRef.current = null;
      return;
    }

    const { records: snapshotRecords } = applyAutoAttendanceStatus([...attendanceRecordsRef.current]);
    isSavingRef.current = true;
    startTransition(() => setAutoSaveStatus('saving'));
    try {
      await api.saveClassAttendance(classId, dateStr, snapshotRecords);
      if (currentClassIdRef.current !== classId || currentDateRef.current !== dateStr) return;
      lastSavedRevRef.current = revToSave;
      if (revisionRef.current === revToSave) {
        isDirtyRef.current = false;
        firstDirtyAtRef.current = null;
        clearAttendanceDraft(classId, dateStr);
        notifyDataChanged(['attendance', 'reports', 'analytics']);
        startTransition(() => setAutoSaveStatus('saved'));
        if (savedBadgeTimerRef.current) clearTimeout(savedBadgeTimerRef.current);
        savedBadgeTimerRef.current = setTimeout(() => {
          startTransition(() => setAutoSaveStatus((c) => (c === 'saved' ? 'idle' : c)));
        }, 1800);
      } else {
        scheduleAutoSaveRef.current('fast');
      }
    } catch (e) {
      console.error('Tự động lưu bảng điểm thất bại:', e);
      startTransition(() => setAutoSaveStatus('idle'));
    } finally {
      isSavingRef.current = false;
    }
  }, [attendanceRecordsRef]);

  const scheduleAutoSave = useCallback((mode: 'debounce' | 'fast') => {
    const { delayMs, timerMode } = resolveAutoSaveDelayMs(mode, firstDirtyAtRef.current, Date.now());
    clearAutoSaveTimer();
    autoSaveTimerModeRef.current = timerMode;
    autoSaveTimerRef.current = setTimeout(() => {
      autoSaveTimerRef.current = null;
      autoSaveTimerModeRef.current = 'none';
      void runAutoSave();
    }, delayMs);
  }, [clearAutoSaveTimer, runAutoSave]);

  scheduleAutoSaveRef.current = scheduleAutoSave;

  // Guaranteed crash/close-safe flush on pagehide, beforeunload, tab hide, or unmount
  useEffect(() => {
    const flushKeepalive = () => {
      const classId = currentClassIdRef.current;
      const dateStr = currentDateRef.current;
      if (isDirtyRef.current && classId && dateStr) {
        const currentRecords = attendanceRecordsRef.current;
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
      clearAutoSaveTimer();
      if (savedBadgeTimerRef.current) clearTimeout(savedBadgeTimerRef.current);
      if (isDirtyRef.current) flushKeepalive();
    };
  }, [attendanceRecordsRef, clearAutoSaveTimer, flushSaveAttendance]);

  const handleUpdateRecord = useCallback(
    (studentId: number, field: string, value: any, immediate = false) => {
      const { records: newRecs, changed } = applyRecordFieldUpdate(
        attendanceRecordsRef.current,
        studentId,
        field,
        value
      );

      if (!changed) {
        if (immediate) {
          if (hasPendingStateSyncRef.current) {
            hasPendingStateSyncRef.current = false;
            startTransition(() => setAttendanceRecords(attendanceRecordsRef.current));
          }
          if (isDirtyRef.current && !isSavingRef.current && autoSaveTimerModeRef.current !== 'fast') {
            scheduleAutoSave('fast');
          }
        }
        return;
      }

      revisionRef.current += 1;
      attendanceRecordsRef.current = newRecs;
      isDirtyRef.current = true;
      if (firstDirtyAtRef.current === null) firstDirtyAtRef.current = Date.now();

      const cid = currentClassIdRef.current;
      const cdate = currentDateRef.current;
      if (cid && cdate) {
        persistAttendanceDraft(cid, cdate, newRecs);
      }

      if (field === 'status') {
        hasPendingStateSyncRef.current = false;
        setAttendanceRecords(newRecs);
      } else if (immediate) {
        hasPendingStateSyncRef.current = false;
        startTransition(() => setAttendanceRecords(newRecs));
      } else {
        hasPendingStateSyncRef.current = true;
      }

      scheduleAutoSave(immediate || field === 'status' ? 'fast' : 'debounce');
    },
    [attendanceRecordsRef, scheduleAutoSave, setAttendanceRecords]
  );

  return {
    autoSaveStatus,
    setAutoSaveStatus,
    currentClassIdRef,
    currentDateRef,
    isDirtyRef,
    clearAutoSaveTimer,
    resetDirtyState,
    markRestoredDraftDirty,
    handleUpdateRecord,
    flushSaveAttendance,
  };
}
