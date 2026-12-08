const TWO_DIGIT_YEAR_BASE = 2000;
const DAYS_IN_WEEK = 7;
const HOURS_IN_DAY = 24;
const MINUTES_IN_HOUR = 60;
const DATE_PATTERN = /^(\d{1,2})[/.\-\s](\d{1,2})[/.\-\s](\d{2}|\d{4})$/;
const COMPACT_DATE_PATTERN = /^(\d{2})(\d{2})(\d{4})$/;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{1,2})(?:[:.h\s]?(\d{2}))?$/;
const COMPACT_TIME_PATTERN = /^(\d{1,2})(\d{2})$/;

export const padTime = (value: number) => String(value).padStart(2, "0");
export const toTime = (hour: number, minute: number) => `${padTime(hour)}:${padTime(minute)}`;

export function toIsoDate(date: Date) {
  return `${date.getFullYear()}-${padTime(date.getMonth() + 1)}-${padTime(date.getDate())}`;
}

export function parseIsoDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function formatShortDate(value: string) {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

export function parseTypedDate(text: string) {
  const trimmed = text.trim();
  const iso = trimmed.match(ISO_DATE_PATTERN);
  const typed = trimmed.match(DATE_PATTERN) ?? trimmed.match(COMPACT_DATE_PATTERN);
  if (!iso && !typed) return null;
  const [year, month, day] = iso
    ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    : [
        typed![3].length === 2 ? TWO_DIGIT_YEAR_BASE + Number(typed![3]) : Number(typed![3]),
        Number(typed![2]),
        Number(typed![1]),
      ];
  const date = new Date(year, month - 1, day);
  const isRealDate =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return isRealDate ? toIsoDate(date) : null;
}

export function parseTypedTime(text: string) {
  const trimmed = text.trim().toLowerCase();
  const compact = trimmed.match(COMPACT_TIME_PATTERN);
  const match = trimmed.match(TIME_PATTERN);
  if (!compact && !match) return null;
  const [hour, minute] = compact
    ? [Number(compact[1]), Number(compact[2])]
    : [Number(match![1]), Number(match![2] ?? 0)];
  if (!(hour >= 0 && hour < HOURS_IN_DAY && minute >= 0 && minute < MINUTES_IN_HOUR)) return null;
  return toTime(hour, minute);
}

export const isOutOfRange = (value: string, min?: string, max?: string) =>
  Boolean((min && value < min) || (max && value > max));

export function isMonthOutOfRange(year: number, month: number, min?: string, max?: string) {
  const firstDay = toIsoDate(new Date(year, month, 1));
  const lastDay = toIsoDate(new Date(year, month + 1, 0));
  return Boolean((min && lastDay < min) || (max && firstDay > max));
}

export function monthGrid(month: Date) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const mondayOffset = (firstDay.getDay() + DAYS_IN_WEEK - 1) % DAYS_IN_WEEK;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cellCount = Math.ceil((mondayOffset + daysInMonth) / DAYS_IN_WEEK) * DAYS_IN_WEEK;
  return Array.from(
    { length: cellCount },
    (_, index) => new Date(month.getFullYear(), month.getMonth(), index - mondayOffset + 1),
  );
}

export const HOURS = Array.from({ length: HOURS_IN_DAY }, (_, hour) => hour);

export function minutesWithStep(step: number) {
  return Array.from({ length: Math.floor(MINUTES_IN_HOUR / step) }, (_, index) => index * step);
}
