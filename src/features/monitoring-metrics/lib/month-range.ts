/** The first month the portal can show: the metrics begin in 2025. */
export const FIRST_MONTH = "2025-01";
/** The longest period the server accepts, in months. */
export const MAX_MONTHS = 12;

const shortNames = [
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
];

function index(month: string): number {
  const [year, number] = month.split("-");
  return Number(year) * 12 + Number(number) - 1;
}

function fromIndex(value: number): string {
  const year = Math.floor(value / 12);
  return `${year}-${String((value % 12) + 1).padStart(2, "0")}`;
}

/** `2026-11` as `nov/2026`. */
export function monthLabel(month: string): string {
  const [year, number] = month.split("-");
  return `${shortNames[Number(number) - 1]}/${year}`;
}

export function addMonths(month: string, count: number): string {
  return fromIndex(index(month) + count);
}

/** Every month from `start` through `end`, oldest first. */
export function monthsBetween(start: string, end: string): string[] {
  const months: string[] = [];
  for (let current = index(start); current <= index(end); current += 1) {
    months.push(fromIndex(current));
  }
  return months;
}

/** The month of a Recife day (`YYYY-MM-DD`). */
export function monthOfDay(day: string): string {
  return day.slice(0, 7);
}

/** The month of a moment in Recife, which keeps a fixed UTC−03:00 offset. */
export function monthAt(timestamp: number): string {
  return new Date(timestamp - 3 * 3_600_000).toISOString().slice(0, 7);
}
