/** A calendar date sent by the API as `YYYY-MM-DD`, with no time or zone. */
export type CivilDate = string;

const CIVIL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_ABBREVIATIONS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
] as const;
const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;
/** From Thursday, the weekday of 1970-01-01, the first day number. */
const WEEKDAYS_FROM_THURSDAY = [
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
] as const;
const DAY_MS = 86_400_000;
/** Recife keeps a fixed UTC−03:00 offset, as the API's business calendar does. */
const RECIFE_OFFSET_MS = -3 * 60 * 60 * 1000;

/** Days since 1970-01-01 for a civil date, computed in UTC only. */
function toDayNumber(date: CivilDate): number {
  const match = date.match(CIVIL_DATE_PATTERN);
  if (!match) {
    throw new TypeError("Civil dates must use YYYY-MM-DD.");
  }
  const [year, month, day] = [match[1], match[2], match[3]].map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  const check = new Date(timestamp);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new RangeError("The date contains invalid calendar values.");
  }
  return timestamp / DAY_MS;
}

function fromDayNumber(dayNumber: number): CivilDate {
  return new Date(dayNumber * DAY_MS).toISOString().slice(0, 10);
}

/** Formats `YYYY-MM-DD` as `dd/mm/aaaa`, keeping the same calendar day. */
export function formatCivilDate(date: CivilDate): string {
  const civil = fromDayNumber(toDayNumber(date));
  return `${civil.slice(8, 10)}/${civil.slice(5, 7)}/${civil.slice(0, 4)}`;
}

/** Formats `YYYY-MM-DD` as `dd/mm`, keeping the same calendar day. */
export function formatCivilDayMonth(date: CivilDate): string {
  return formatCivilDate(date).slice(0, 5);
}

/** Formats `YYYY-MM-DD` as `Segunda, 7 de dezembro`, keeping the same calendar day. */
export function formatCivilLongDate(date: CivilDate): string {
  const dayNumber = toDayNumber(date);
  const civil = fromDayNumber(dayNumber);
  const weekday = WEEKDAYS_FROM_THURSDAY[((dayNumber % 7) + 7) % 7];
  const month = MONTH_NAMES[Number(civil.slice(5, 7)) - 1];
  return `${weekday}, ${Number(civil.slice(8, 10))} de ${month}`;
}

/** Formats a civil month (`YYYY-MM`) with its Brazilian Portuguese abbreviation. */
export function formatYearMonth(month: string): string {
  const abbreviation = MONTH_ABBREVIATIONS[Number(month.slice(5)) - 1];
  return `${abbreviation}/${month.slice(0, 4)}`;
}

/** Adds whole calendar days to a civil date. */
export function addDays(date: CivilDate, days: number): CivilDate {
  return fromDayNumber(toDayNumber(date) + days);
}

/** Days since 1970-01-01 of the calendar day in Recife at `now`. */
function recifeDayNumber(now: number): number {
  return Math.floor((now + RECIFE_OFFSET_MS) / DAY_MS);
}

/** The calendar day in Recife at the instant `now` (Unix milliseconds). */
export function todayInRecife(now: number): CivilDate {
  return fromDayNumber(recifeDayNumber(now));
}

/** Monday of the last fully closed Monday-to-Sunday week in Recife. */
export function lastClosedWeekStart(now: number): CivilDate {
  const today = recifeDayNumber(now);
  // 1970-01-01 was a Thursday; shift so that Monday is 0.
  const daysSinceMonday = (((today + 3) % 7) + 7) % 7;
  return fromDayNumber(today - daysSinceMonday - 7);
}

/** Whole calendar days from `start` to `end`; negative when `end` comes first. */
export function daysBetween(start: CivilDate, end: CivilDate): number {
  return toDayNumber(end) - toDayNumber(start);
}
