// Pure time and date helpers. Times are "HH:MM" strings, dates "YYYY-MM-DD".

/** "08:30" or "08:30:00" → minutes since midnight. */
export function toMin(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}

/** minutes since midnight → "HH:MM". */
export function toTime(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

/** "08:00:00" → "08:00" */
export const hm = (t: string) => t.slice(0, 5);

const parse = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const fmt = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function addDays(iso: string, n: number): string {
  return fmt(parse(iso) + n * 86_400_000);
}

/** 0 = Sunday … 6 = Saturday */
export function dow(iso: string): number {
  return new Date(parse(iso)).getUTCDay();
}

/** Sunday of the week that contains `iso`. */
export function weekStartOf(iso: string): string {
  return addDays(iso, -dow(iso));
}

/** Sunday–Friday dates of the week starting on `sunday`. */
export function weekDates(sunday: string): string[] {
  return [0, 1, 2, 3, 4, 5].map((i) => addDays(sunday, i));
}

/** Today's date in Israel. */
export function israelToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(now);
}

/** "2026-12-13" → "13.12" */
export function dayMonth(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${Number(d)}.${m}`;
}

export const isValidTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
