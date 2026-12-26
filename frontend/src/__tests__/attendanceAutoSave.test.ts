import { describe, it, expect } from 'vitest';
import {
  applyRecordFieldUpdate,
  normalizeAttendanceFieldValue,
  parseAndFormatScore,
  applyAutoAttendanceStatus,
} from '../pages/classes/utils/attendanceHelpers';
import { resolveNextLinearIndex } from '../pages/classes/utils/scoreInputNavigation';
import {
  resolveAutoSaveDelayMs,
  FAST_SAVE_MS,
  DEBOUNCE_SAVE_MS,
  MAX_WAIT_SAVE_MS,
} from '../pages/classes/hooks/useAttendanceAutoSave';
import type { AttendanceRecord } from '../pages/classes/types';

const makeRecords = (): AttendanceRecord[] => [
  {
    student_id: 1,
    student_name: 'Nguyễn An',
    status: 'Có mặt',
    check_1: null,
    check_2: '7.5',
    homework: null,
    homework_2: null,
    mock_test: null,
  },
  {
    student_id: 2,
    student_name: 'Trần Bình',
    status: 'Vắng mặt',
    check_1: null,
    check_2: null,
    homework: null,
    homework_2: null,
    mock_test: null,
  },
];

describe('attendance auto-save field updates & no-op guards', () => {
  it('treats tabbing through unchanged empty or identical score cells as a no-op', () => {
    const base = makeRecords();

    const emptyNoOp = applyRecordFieldUpdate(base, 1, 'check_1', '');
    expect(emptyNoOp.changed).toBe(false);
    expect(emptyNoOp.records).toBe(base);

    const sameScoreNoOp = applyRecordFieldUpdate(base, 1, 'check_2', '7.5');
    expect(sameScoreNoOp.changed).toBe(false);
    expect(sameScoreNoOp.records).toBe(base);

    const numericEquivNoOp = applyRecordFieldUpdate(base, 1, 'check_2', 7.5);
    expect(numericEquivNoOp.changed).toBe(false);
  });

  it('commits real edits, preserves untouched row references, and stores cleared scores as null', () => {
    const base = makeRecords();

    const edited = applyRecordFieldUpdate(base, 1, 'check_1', '8.5');
    expect(edited.changed).toBe(true);
    expect(edited.records[0].check_1).toBe('8.5');
    // Untouched row keeps exact object identity so MemoizedDataTableRow skips re-render
    expect(edited.records[1]).toBe(base[1]);

    const cleared = applyRecordFieldUpdate(edited.records, 1, 'check_1', '');
    expect(cleared.changed).toBe(true);
    expect(cleared.records[0].check_1).toBeNull();
  });

  it('auto-marks an absent student as present when a positive score is entered (including homework_2)', () => {
    const base = makeRecords();
    const updated = applyRecordFieldUpdate(base, 2, 'homework_2', '8');
    expect(updated.changed).toBe(true);
    expect(updated.records[1].status).toBe('Có mặt');
    expect(updated.records[1].homework_2).toBe('8');
  });

  it('truncates scores to 1 decimal without rounding and preserves null for blank entries', () => {
    expect(parseAndFormatScore('8.89')).toBe('8.8');
    expect(parseAndFormatScore('05')).toBe('0.5');
    expect(parseAndFormatScore('85')).toBe('8.5');
    expect(normalizeAttendanceFieldValue('check_1', null)).toBe('');
    expect(normalizeAttendanceFieldValue('check_1', '8.0')).toBe('8');

    const { records } = applyAutoAttendanceStatus(makeRecords());
    expect(records[0].check_1).toBeNull();
    expect(records[0].check_2).toBe('7.5');
  });
});

describe('score input left-to-right and vertical index wrapping', () => {
  it('advances left-to-right across fields and wraps cleanly at boundaries', () => {
    expect(resolveNextLinearIndex(0, 8, false)).toBe(1);
    expect(resolveNextLinearIndex(3, 8, false)).toBe(4);
    expect(resolveNextLinearIndex(7, 8, false)).toBe(0);
  });

  it('moves right-to-left on Shift+Tab / Shift+Enter and wraps cleanly at start', () => {
    expect(resolveNextLinearIndex(4, 8, true)).toBe(3);
    expect(resolveNextLinearIndex(0, 8, true)).toBe(7);
    expect(resolveNextLinearIndex(-1, 8, false)).toBe(0);
    expect(resolveNextLinearIndex(-1, 8, true)).toBe(7);
    expect(resolveNextLinearIndex(0, 0, false)).toBe(-1);
  });
});

describe('auto-save scheduling timing (Tab fast flush & max-wait anti-starvation)', () => {
  it('uses fast flush on Tab/Enter/Blur commits and debounce while typing', () => {
    expect(resolveAutoSaveDelayMs('fast', 1000, 1100)).toEqual({
      delayMs: FAST_SAVE_MS,
      timerMode: 'fast',
    });
    expect(resolveAutoSaveDelayMs('debounce', 1000, 1200)).toEqual({
      delayMs: DEBOUNCE_SAVE_MS,
      timerMode: 'debounce',
    });
  });

  it('promotes continuous typing debounce to fast flush once max-wait threshold is reached', () => {
    expect(resolveAutoSaveDelayMs('debounce', 1000, 1000 + MAX_WAIT_SAVE_MS)).toEqual({
      delayMs: FAST_SAVE_MS,
      timerMode: 'fast',
    });
  });
});
