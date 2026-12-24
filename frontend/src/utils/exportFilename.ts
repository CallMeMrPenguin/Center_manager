import { formatExportTimestamp } from '../utils';

/**
 * Strips Windows-illegal filename characters while preserving full Vietnamese diacritics,
 * spaces, dots (e.g. "Kid 8.1"), and clean hyphens.
 */
export function sanitizeFilenamePart(raw?: string | null): string {
  return (raw || '')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Converts YYYY-MM-DD (ISO) into Vietnamese DD-MM-YYYY for filenames.
 */
export function formatVnDateForFilename(dateStr?: string | null): string {
  const s = (dateStr || '').trim();
  const match = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}-${match[2]}-${match[1]}`;
  return sanitizeFilenamePart(s);
}

function isRealClassName(className?: string | null): boolean {
  const clean = sanitizeFilenamePart(className);
  if (!clean) return false;
  if (/^(all|tất cả|tat ca|toàn bộ|toan bo|toàn trung tâm|lớp)$/i.test(clean)) return false;
  if (/^tất cả\s+/i.test(clean)) return false;
  return true;
}

/**
 * Builds clean Vietnamese export base name with class FIRST (when specified) then topic:
 * - With class:    "Kid 8.1 - Ma Trận Nắm Vững Kiến Thức"
 * - Without class: "Danh Sách Học Sinh"
 */
export function buildExportFilename(topic: string, className?: string | null): string {
  const cleanTopic = sanitizeFilenamePart(topic) || 'Báo Cáo Dữ Liệu';
  if (isRealClassName(className)) {
    return `${sanitizeFilenamePart(className)} - ${cleanTopic}`;
  }
  return cleanTopic;
}

/**
 * Builds complete timestamped Vietnamese filename:
 * "[Tên Lớp - ]Nội Dung Có Dấu - HHhMM_DD-MM-YYYY.ext"
 */
export function buildTimestampedExportFilename(
  topic: string,
  className?: string | null,
  ext = 'xlsx',
  now: Date = new Date()
): string {
  const base = buildExportFilename(topic, className);
  const ts = formatExportTimestamp(now);
  const cleanExt = ext.replace(/^\./, '').trim();
  return cleanExt ? `${base} - ${ts}.${cleanExt}` : `${base} - ${ts}`;
}

/**
 * Backwards-compatible alias delegating to class-first Vietnamese buildExportFilename.
 */
export const appendClassToFilename = buildExportFilename;
