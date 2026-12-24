/**
 * Vietnam National Holidays & Commemorative Dates Engine
 * Combines official Vietnam Public Holidays (Nghỉ lễ Nhà nước) with live
 * Google Calendar Vietnam iCal + Nager.Date VN auto-sync from backend.
 */

export interface HolidayInfo {
  date: string; // YYYY-MM-DD
  name: string;
  isPublicHoliday: boolean; // Nghỉ lễ chính thức của nhà nước
  shortName?: string;
}

// Verified Lunar & State Holiday baseline (2024 - 2030) for instant offline rendering
const VARIABLE_HOLIDAYS: Record<string, { name: string; isPublic: boolean; short?: string }> = {
  // 2024
  '2024-02-08': { name: '29 Tết Giáp Thìn', isPublic: true, short: 'Nghỉ Tết' },
  '2024-02-09': { name: '30 Tết (Giao thừa)', isPublic: true, short: 'Giao thừa' },
  '2024-02-10': { name: 'Mùng 1 Tết Giáp Thìn', isPublic: true, short: 'Mùng 1 Tết' },
  '2024-02-11': { name: 'Mùng 2 Tết Giáp Thìn', isPublic: true, short: 'Mùng 2 Tết' },
  '2024-02-12': { name: 'Mùng 3 Tết Giáp Thìn', isPublic: true, short: 'Mùng 3 Tết' },
  '2024-02-13': { name: 'Mùng 4 Tết Giáp Thìn', isPublic: true, short: 'Nghỉ Tết' },
  '2024-02-14': { name: 'Mùng 5 Tết Giáp Thìn', isPublic: true, short: 'Nghỉ Tết' },
  '2024-04-18': { name: 'Giỗ Tổ Hùng Vương (10/3 AL)', isPublic: true, short: 'Giỗ Tổ' },
  '2024-09-17': { name: 'Tết Trung thu (15/8 AL)', isPublic: false, short: 'Trung thu' },

  // 2025
  '2025-01-25': { name: '26 Tết Ất Tỵ (Nghỉ Tết)', isPublic: true, short: 'Nghỉ Tết' },
  '2025-01-26': { name: '27 Tết Ất Tỵ (Nghỉ Tết)', isPublic: true, short: 'Nghỉ Tết' },
  '2025-01-27': { name: '28 Tết Ất Tỵ (Nghỉ Tết)', isPublic: true, short: 'Nghỉ Tết' },
  '2025-01-28': { name: '29 Tết (Giao thừa)', isPublic: true, short: 'Giao thừa' },
  '2025-01-29': { name: 'Mùng 1 Tết Ất Tỵ', isPublic: true, short: 'Mùng 1 Tết' },
  '2025-01-30': { name: 'Mùng 2 Tết Ất Tỵ', isPublic: true, short: 'Mùng 2 Tết' },
  '2025-01-31': { name: 'Mùng 3 Tết Ất Tỵ', isPublic: true, short: 'Mùng 3 Tết' },
  '2025-02-01': { name: 'Mùng 4 Tết (Nghỉ Tết)', isPublic: true, short: 'Mùng 4 Tết' },
  '2025-02-02': { name: 'Mùng 5 Tết (Nghỉ Tết)', isPublic: true, short: 'Mùng 5 Tết' },
  '2025-04-07': { name: 'Giỗ Tổ Hùng Vương (10/3 AL)', isPublic: true, short: 'Giỗ Tổ' },
  '2025-10-06': { name: 'Tết Trung thu (15/8 AL)', isPublic: false, short: 'Trung thu' },

  // 2026
  '2026-02-14': { name: '27 Tết Bính Ngọ (Nghỉ Tết)', isPublic: true, short: 'Nghỉ Tết' },
  '2026-02-15': { name: '28 Tết Bính Ngọ (Nghỉ Tết)', isPublic: true, short: 'Nghỉ Tết' },
  '2026-02-16': { name: '29 Tết (Giao thừa)', isPublic: true, short: 'Giao thừa' },
  '2026-02-17': { name: 'Mùng 1 Tết Bính Ngọ', isPublic: true, short: 'Mùng 1 Tết' },
  '2026-02-18': { name: 'Mùng 2 Tết Bính Ngọ', isPublic: true, short: 'Mùng 2 Tết' },
  '2026-02-19': { name: 'Mùng 3 Tết Bính Ngọ', isPublic: true, short: 'Mùng 3 Tết' },
  '2026-02-20': { name: 'Mùng 4 Tết (Nghỉ bù)', isPublic: true, short: 'Mùng 4 Tết' },
  '2026-02-21': { name: 'Mùng 5 Tết (Nghỉ bù)', isPublic: true, short: 'Mùng 5 Tết' },
  '2026-02-22': { name: 'Mùng 6 Tết (Nghỉ Tết)', isPublic: true, short: 'Nghỉ Tết' },
  '2026-04-26': { name: 'Giỗ Tổ Hùng Vương (10/3 AL)', isPublic: true, short: 'Giỗ Tổ' },
  '2026-04-27': { name: 'Nghỉ bù Giỗ Tổ Hùng Vương', isPublic: true, short: 'Nghỉ bù' },
  '2026-09-01': { name: 'Nghỉ Lễ Quốc khánh', isPublic: true, short: 'Nghỉ Quốc khánh' },
  '2026-09-25': { name: 'Tết Trung thu (15/8 AL)', isPublic: false, short: 'Trung thu' },

  // 2027
  '2027-02-05': { name: '29 Tết Đinh Mùi (Giao thừa)', isPublic: true, short: 'Giao thừa' },
  '2027-02-06': { name: 'Mùng 1 Tết Đinh Mùi', isPublic: true, short: 'Mùng 1 Tết' },
  '2027-02-07': { name: 'Mùng 2 Tết Đinh Mùi', isPublic: true, short: 'Mùng 2 Tết' },
  '2027-02-08': { name: 'Mùng 3 Tết Đinh Mùi', isPublic: true, short: 'Mùng 3 Tết' },
  '2027-02-09': { name: 'Mùng 4 Tết Đinh Mùi', isPublic: true, short: 'Nghỉ Tết' },
  '2027-02-10': { name: 'Mùng 5 Tết Đinh Mùi', isPublic: true, short: 'Nghỉ Tết' },
  '2027-04-16': { name: 'Giỗ Tổ Hùng Vương (10/3 AL)', isPublic: true, short: 'Giỗ Tổ' },
  '2027-09-15': { name: 'Tết Trung thu (15/8 AL)', isPublic: false, short: 'Trung thu' },

  // 2028
  '2028-01-25': { name: '30 Tết Mậu Thân (Giao thừa)', isPublic: true, short: 'Giao thừa' },
  '2028-01-26': { name: 'Mùng 1 Tết Mậu Thân', isPublic: true, short: 'Mùng 1 Tết' },
  '2028-01-27': { name: 'Mùng 2 Tết Mậu Thân', isPublic: true, short: 'Mùng 2 Tết' },
  '2028-01-28': { name: 'Mùng 3 Tết Mậu Thân', isPublic: true, short: 'Mùng 3 Tết' },
  '2028-01-29': { name: 'Mùng 4 Tết Mậu Thân', isPublic: true, short: 'Nghỉ Tết' },
  '2028-01-30': { name: 'Mùng 5 Tết Mậu Thân', isPublic: true, short: 'Nghỉ Tết' },
  '2028-04-04': { name: 'Giỗ Tổ Hùng Vương (10/3 AL)', isPublic: true, short: 'Giỗ Tổ' },
  '2028-10-03': { name: 'Tết Trung thu (15/8 AL)', isPublic: false, short: 'Trung thu' },

  // 2029
  '2029-02-12': { name: '30 Tết Kỷ Dậu (Giao thừa)', isPublic: true, short: 'Giao thừa' },
  '2029-02-13': { name: 'Mùng 1 Tết Kỷ Dậu', isPublic: true, short: 'Mùng 1 Tết' },
  '2029-02-14': { name: 'Mùng 2 Tết Kỷ Dậu', isPublic: true, short: 'Mùng 2 Tết' },
  '2029-02-15': { name: 'Mùng 3 Tết Kỷ Dậu', isPublic: true, short: 'Mùng 3 Tết' },
  '2029-02-16': { name: 'Mùng 4 Tết Kỷ Dậu', isPublic: true, short: 'Nghỉ Tết' },
  '2029-04-23': { name: 'Giỗ Tổ Hùng Vương (10/3 AL)', isPublic: true, short: 'Giỗ Tổ' },
  '2029-09-22': { name: 'Tết Trung thu (15/8 AL)', isPublic: false, short: 'Trung thu' },

  // 2030
  '2030-02-02': { name: '30 Tết Canh Tuất (Giao thừa)', isPublic: true, short: 'Giao thừa' },
  '2030-02-03': { name: 'Mùng 1 Tết Canh Tuất', isPublic: true, short: 'Mùng 1 Tết' },
  '2030-02-04': { name: 'Mùng 2 Tết Canh Tuất', isPublic: true, short: 'Mùng 2 Tết' },
  '2030-02-05': { name: 'Mùng 3 Tết Canh Tuất', isPublic: true, short: 'Mùng 3 Tết' },
  '2030-02-06': { name: 'Mùng 4 Tết Canh Tuất', isPublic: true, short: 'Nghỉ Tết' },
  '2030-04-12': { name: 'Giỗ Tổ Hùng Vương (10/3 AL)', isPublic: true, short: 'Giỗ Tổ' },
  '2030-09-12': { name: 'Tết Trung thu (15/8 AL)', isPublic: false, short: 'Trung thu' },
};

// Fixed solar holidays occurring every year
const FIXED_ANNUAL_HOLIDAYS: Record<string, { name: string; isPublic: boolean; short?: string }> = {
  '01-01': { name: 'Tết Dương lịch', isPublic: true, short: 'Tết DL' },
  '02-14': { name: 'Lễ Tình nhân (Valentine)', isPublic: false, short: 'Valentine' },
  '03-08': { name: 'Quốc tế Phụ nữ (8/3)', isPublic: false, short: '8/3' },
  '04-30': { name: 'Ngày Giải phóng Miền Nam', isPublic: true, short: '30/4' },
  '05-01': { name: 'Quốc tế Lao động', isPublic: true, short: '1/5' },
  '06-01': { name: 'Quốc tế Thiếu nhi', isPublic: false, short: '1/6' },
  '09-02': { name: 'Quốc khánh nước CHXHCN Việt Nam', isPublic: true, short: 'Quốc khánh' },
  '10-20': { name: 'Ngày Phụ nữ Việt Nam (20/10)', isPublic: false, short: '20/10' },
  '11-20': { name: 'Ngày Nhà giáo Việt Nam (20/11)', isPublic: false, short: '20/11' },
  '12-22': { name: 'Ngày thành lập QĐND Việt Nam', isPublic: false, short: '22/12' },
  '12-25': { name: 'Lễ Giáng sinh (Noel)', isPublic: false, short: 'Noel' },
};

const dynamicGoogleHolidays: Map<string, HolidayInfo> = new Map();
const holidayListeners: Set<() => void> = new Set();

export function subscribeHolidays(listener: () => void): () => void {
  holidayListeners.add(listener);
  return () => {
    holidayListeners.delete(listener);
  };
}

/**
 * Register holidays fetched from Google Calendar / Nager.Date backend sync
 * and notify subscribed calendar views to re-render immediately.
 */
export function registerGoogleHolidays(holidays: Array<Partial<HolidayInfo> & { is_public?: boolean }>) {
  if (!Array.isArray(holidays) || holidays.length === 0) return;
  let updated = false;
  for (const raw of holidays) {
    if (!raw || !raw.date || !raw.name) continue;
    const normalized: HolidayInfo = {
      date: raw.date,
      name: raw.name,
      isPublicHoliday: Boolean(raw.isPublicHoliday ?? raw.is_public),
      shortName: raw.shortName || raw.name,
    };
    const prev = dynamicGoogleHolidays.get(raw.date);
    if (!prev || prev.name !== normalized.name || prev.isPublicHoliday !== normalized.isPublicHoliday) {
      dynamicGoogleHolidays.set(raw.date, normalized);
      updated = true;
    }
  }
  if (updated) {
    holidayListeners.forEach((fn) => fn());
  }
}

/**
 * Get holiday details for any given date string 'YYYY-MM-DD'
 */
export function getVietnamHoliday(dateStr: string): HolidayInfo | null {
  if (!dateStr || dateStr.length < 10) return null;

  if (dynamicGoogleHolidays.has(dateStr)) {
    return dynamicGoogleHolidays.get(dateStr)!;
  }

  if (VARIABLE_HOLIDAYS[dateStr]) {
    const item = VARIABLE_HOLIDAYS[dateStr];
    return {
      date: dateStr,
      name: item.name,
      isPublicHoliday: item.isPublic,
      shortName: item.short || item.name,
    };
  }

  const mmdd = dateStr.slice(5, 10);
  if (FIXED_ANNUAL_HOLIDAYS[mmdd]) {
    const item = FIXED_ANNUAL_HOLIDAYS[mmdd];
    return {
      date: dateStr,
      name: item.name,
      isPublicHoliday: item.isPublic,
      shortName: item.short || item.name,
    };
  }

  return null;
}
