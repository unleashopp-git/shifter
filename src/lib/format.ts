import type { RepDefault } from "./types";

/** "08:00:00" → "08:00" */
export const hhmm = (t: string) => t.slice(0, 5);

export const firstName = (fullName: string) => fullName.trim().split(/\s+/)[0] ?? "";

/** One range when every weekday is the same, otherwise null. */
export function uniformHours(defaults: RepDefault[]): string | null {
  if (defaults.length === 0) return null;
  const ranges = new Set(defaults.map((d) => `${hhmm(d.start_time)}–${hhmm(d.end_time)}`));
  return ranges.size === 1 ? [...ranges][0] : null;
}

const dtf = new Intl.DateTimeFormat("he-IL", {
  timeZone: "Asia/Jerusalem",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const tf = new Intl.DateTimeFormat("he-IL", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit" });

export function formatDate(iso: string): string {
  return dtf.format(new Date(iso)).replace(/\//g, ".");
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const today = dtf.format(new Date());
  const day = dtf.format(d);
  return `${day === today ? "היום" : day.replace(/\//g, ".")}, ${tf.format(d)}`;
}

/** At least 8 characters, with a letter and a digit. */
export function passwordChecks(pw: string, confirm?: string) {
  return {
    length: pw.length >= 8,
    mix: /\p{L}/u.test(pw) && /\d/.test(pw),
    match: confirm === undefined ? true : pw.length > 0 && pw === confirm,
  };
}

export function isValidPassword(pw: string) {
  const c = passwordChecks(pw);
  return c.length && c.mix;
}
