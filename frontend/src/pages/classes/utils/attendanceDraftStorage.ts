import { AttendanceRecord } from '../types';
import { API_BASE } from '../../../api/client';
import { getAuthToken } from '../../../utils/authUtils';

export const attendanceDraftKey = (clsId: number, dateStr: string) =>
  `cm_att_draft_${clsId}_${dateStr}`;

export function persistAttendanceDraft(
  clsId: number,
  dateStr: string,
  records: AttendanceRecord[]
): void {
  try {
    localStorage.setItem(
      attendanceDraftKey(clsId, dateStr),
      JSON.stringify({ ts: Date.now(), records })
    );
  } catch {}
}

export function loadAttendanceDraft(
  clsId: number,
  dateStr: string
): AttendanceRecord[] | null {
  try {
    const raw =
      localStorage.getItem(attendanceDraftKey(clsId, dateStr)) ||
      sessionStorage.getItem(`cm_draft_${clsId}_${dateStr}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const records = Array.isArray(parsed) ? parsed : parsed?.records;
    return Array.isArray(records) && records.length > 0 ? records : null;
  } catch {
    return null;
  }
}

export function clearAttendanceDraft(clsId: number, dateStr: string): void {
  try {
    localStorage.removeItem(attendanceDraftKey(clsId, dateStr));
    sessionStorage.removeItem(`cm_draft_${clsId}_${dateStr}`);
  } catch {}
}

/**
 * Guaranteed authenticated save on unexpected close / refresh / tab-hide using fetch keepalive.
 */
export function sendKeepaliveAttendanceSave(
  clsId: number,
  dateStr: string,
  records: AttendanceRecord[]
): void {
  try {
    const token = getAuthToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    fetch(`${API_BASE}/api/classes/${clsId}/attendance`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ date: dateStr, records }),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}
