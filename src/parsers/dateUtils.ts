const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const NON_ISO_DATE_LIKE_REGEX =
  /^(\d{1,2})[/. -](\d{1,2})[/. -](\d{2,4})$|^(\d{4})[/. ](\d{1,2})[/. ](\d{1,2})$/;

const MS_PER_DAY = 86_400_000;

export interface IsoValidationResult {
  valid: boolean;
  isNonIsoFormat: boolean;
  dayIndex?: number;
  normalized?: string;
}

/**
 * Strictly validates ISO YYYY-MM-DD calendar dates without using timezone-dependent Date parsing.
 */
export function validateIsoDate(raw: string | null | undefined): IsoValidationResult {
  const value = (raw ?? '').trim();
  if (!value) {
    return {valid: false, isNonIsoFormat: false};
  }

  const match = ISO_DATE_REGEX.exec(value);
  if (!match) {
    return {
      valid: false,
      isNonIsoFormat: NON_ISO_DATE_LIKE_REGEX.test(value) || value.includes('/'),
    };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return {valid: false, isNonIsoFormat: false};
  }

  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return {valid: false, isNonIsoFormat: false};
  }

  return {
    valid: true,
    isNonIsoFormat: false,
    dayIndex: Math.floor(utcMs / MS_PER_DAY),
    normalized: value,
  };
}

export function isoToDayIndex(iso: string): number {
  const res = validateIsoDate(iso);
  if (!res.valid || res.dayIndex === undefined) {
    throw new Error(`Invalid ISO date: ${iso}`);
  }
  return res.dayIndex;
}

export function dayIndexToIso(dayIndex: number): string {
  const date = new Date(dayIndex * MS_PER_DAY);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns 0 = Sunday, 1 = Monday, ..., 6 = Saturday in UTC.
 */
export function getDayOfWeek(dayIndex: number): number {
  const date = new Date(dayIndex * MS_PER_DAY);
  return date.getUTCDay();
}

export function isWeekend(dayIndex: number): boolean {
  const dow = getDayOfWeek(dayIndex);
  return dow === 0 || dow === 6;
}

/**
 * Working-days (Mon–Fri) end date calculation.
 * Rule:
 * - durationDays <= 0 => milestone on startDayIndex.
 * - durationDays >= 1 => inclusive count of Mon–Fri working days starting from startDayIndex
 *   (if startDayIndex falls on a weekend, counting begins on the next Monday).
 *   Example: Monday + 5 working days => Friday of the same week.
 */
export function addWorkingDays(startDayIndex: number, durationDays: number): number {
  const rounded = Math.round(durationDays);
  if (rounded <= 0) {
    return startDayIndex;
  }

  let cursor = startDayIndex;
  while (isWeekend(cursor)) {
    cursor += 1;
  }

  let remaining = rounded - 1;
  while (remaining > 0) {
    cursor += 1;
    if (!isWeekend(cursor)) {
      remaining -= 1;
    }
  }
  return cursor;
}

/**
 * Counts inclusive Mon–Fri working days between startDayIndex and endDayIndex.
 */
export function countWorkingDays(startDayIndex: number, endDayIndex: number): number {
  if (endDayIndex < startDayIndex) return 0;
  let count = 0;
  for (let d = startDayIndex; d <= endDayIndex; d += 1) {
    if (!isWeekend(d)) count += 1;
  }
  return count;
}

export function getSystemTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYearMonth(dayIndex: number): {year: number; month: number; day: number} {
  const date = new Date(dayIndex * MS_PER_DAY);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}
