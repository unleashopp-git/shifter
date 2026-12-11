import { toMin, toTime } from "./time";
import type { ScheduleSettings } from "./types";

export type CoverKind = "default" | "constraint" | "opener" | "pending";

export type Interval = {
  userId: string;
  name: string;
  start: string;
  end: string;
  /** "pending" = a manager request not yet answered; not counted. */
  kind: CoverKind;
};

export type Slot = {
  start: string;
  end: string;
  /** Confirmed people covering the whole slot, openers first, then pending. */
  people: Interval[];
  /** Confirmed only. */
  count: number;
  /** Inside the opening window and below the minimum. */
  short: boolean;
};

/** Hours and opening-window rule for a day of the week (0–4 weekday, 5 Friday). */
export function dayRules(s: ScheduleSettings, weekday: number) {
  const fri = weekday === 5;
  return {
    open: fri ? s.friday_open : s.weekday_open,
    close: fri ? s.friday_close : s.weekday_close,
    windowEnd: fri ? s.friday_start : s.opener_window_end,
    need: fri ? s.friday_openers : s.opener_min,
  };
}

/** Does an interval cover the whole opening window? */
export function coversWindow(start: string, end: string, open: string, windowEnd: string) {
  return toMin(start) <= toMin(open) && toMin(end) >= toMin(windowEnd);
}

/**
 * Slot boundaries: every full hour between open and close, plus any start or
 * end inside the day (08:30 splits 08:00–09:00 into 08:00–08:30 and 08:30–09:00).
 */
export function breakpoints(intervals: Pick<Interval, "start" | "end">[], open: string, close: string): number[] {
  const a = toMin(open);
  const b = toMin(close);
  const pts = new Set<number>([a, b]);
  for (let m = Math.ceil(a / 60) * 60; m < b; m += 60) if (m > a) pts.add(m);
  for (const iv of intervals) {
    for (const t of [toMin(iv.start), toMin(iv.end)]) if (t > a && t < b) pts.add(t);
  }
  return [...pts].sort((x, y) => x - y);
}

const kindOrder: Record<CoverKind, number> = { opener: 0, default: 1, constraint: 2, pending: 3 };

/** Coverage slots for one day. */
export function daySlots(intervals: Interval[], s: ScheduleSettings, weekday: number): Slot[] {
  const r = dayRules(s, weekday);
  const bp = breakpoints(intervals, r.open, r.close);
  const winEnd = toMin(r.windowEnd);
  const slots: Slot[] = [];
  for (let i = 0; i < bp.length - 1; i++) {
    const a = bp[i];
    const b = bp[i + 1];
    const covering = intervals.filter((iv) => toMin(iv.start) <= a && toMin(iv.end) >= b);
    const confirmed = covering.filter((iv) => iv.kind !== "pending");
    const confirmedIds = new Set(confirmed.map((iv) => iv.userId));
    // A pending request only shows where the rep is not already working.
    const pending = covering.filter((iv) => iv.kind === "pending" && !confirmedIds.has(iv.userId));
    const people = [...confirmed, ...pending].sort(
      (x, y) => kindOrder[x.kind] - kindOrder[y.kind] || x.name.localeCompare(y.name, "he"),
    );
    slots.push({
      start: toTime(a),
      end: toTime(b),
      people,
      count: confirmed.length,
      short: a < winEnd && confirmed.length < r.need,
    });
  }
  return slots;
}

export type WeekRow = { start: string; end: string; cells: ({ n: number; short: boolean } | null)[] };

/**
 * Weekly numbers table: slots × days (Sun–Fri). Rows span the widest day;
 * a cell is null where the day is closed.
 */
export function weekTable(days: Interval[][], s: ScheduleSettings): WeekRow[] {
  const all = days.flat();
  const open = Math.min(toMin(s.weekday_open), toMin(s.friday_open));
  const close = Math.max(toMin(s.weekday_close), toMin(s.friday_close));
  const bp = breakpoints(all, toTime(open), toTime(close));
  // Friday breakpoints must also appear (its close splits a row).
  const extra = [toMin(s.friday_close), toMin(s.weekday_close)].filter((t) => t > open && t < close);
  const pts = [...new Set([...bp, ...extra])].sort((x, y) => x - y);
  const rows: WeekRow[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    rows.push({
      start: toTime(a),
      end: toTime(b),
      cells: days.map((ivs, d) => {
        const r = dayRules(s, d);
        if (a < toMin(r.open) || b > toMin(r.close)) return null;
        const n = ivs.filter((iv) => iv.kind !== "pending" && toMin(iv.start) <= a && toMin(iv.end) >= b).length;
        return { n, short: a < toMin(r.windowEnd) && n < r.need };
      }),
    });
  }
  return rows;
}
