import { coversWindow } from "./coverage";
import { addDays, toMin } from "./time";
import type { ApprovalStatus, DraftAssignment, DraftInput, DraftIssue, DraftResult, SchedRep } from "./types";

const key = (userId: string, date: string) => `${userId}|${date}`;

/** Older last Friday first; never worked = oldest of all. Ties by name. */
function byLongestSinceFriday(a: SchedRep, b: SchedRep) {
  const la = a.lastFriday ?? "";
  const lb = b.lastFriday ?? "";
  return la < lb ? -1 : la > lb ? 1 : a.name.localeCompare(b.name, "he");
}

/**
 * Builds the weekly draft from fixed hours, submitted requests and the rules
 * in settings. Pure: no I/O, so it is unit-tested directly.
 *
 * Weekdays (Sun–Thu)
 * - "work" or no submission → the rep's fixed hours.
 * - "constraint" → the requested hours; "off" → not scheduled.
 * - Constraints/off are auto-approved when the setting is on and they do not
 *   touch the opening window (a fixed opener asking to start later or take
 *   the day off always goes to the manager).
 * - Fewer reps than opener_min cover the opening window → an opener_gap issue
 *   with candidates ordered by fewest openings this month.
 *
 * Friday
 * - Fixed Friday openers work friday_open–friday_end unless they said no.
 * - Rotation reps who asked: if more than fit under friday_max, drop whoever
 *   worked last Friday first (then the most recent Friday).
 * - Fewer than friday_min: fill from reps who did not work last Friday and
 *   did not ask, longest since their last Friday first (setting).
 */
export function generateDraft(input: DraftInput): DraftResult {
  const { weekStart, reps, requests, settings: s, openingsThisMonth } = input;
  const submitted = new Set(input.submitted);
  const req = new Map(requests.filter((r) => submitted.has(r.userId)).map((r) => [key(r.userId, r.date), r]));
  const assignments: DraftAssignment[] = [];
  const requestStatus: Record<string, ApprovalStatus> = {};
  const issues: DraftIssue[] = [];

  const notSubmitted = reps.filter((r) => !submitted.has(r.id)).map((r) => r.id);
  if (notSubmitted.length) issues.push({ type: "not_submitted", userIds: notSubmitted });

  // ---- Sunday–Thursday ----
  for (let weekday = 0; weekday <= 4; weekday++) {
    const date = addDays(weekStart, weekday);
    for (const rep of reps) {
      const fixed = rep.defaults[weekday] ?? { start: s.default_start, end: s.default_end };
      const r = req.get(key(rep.id, date));
      const opensWindow = coversWindow(fixed.start, fixed.end, s.weekday_open, s.opener_window_end);

      if (r?.kind === "off") {
        requestStatus[key(rep.id, date)] = s.auto_approve_constraints && !opensWindow ? "approved" : "pending";
        continue;
      }
      if (r?.kind === "constraint" && r.start && r.end && toMin(r.end) > toMin(r.start)) {
        const keepsWindow = coversWindow(r.start, r.end, s.weekday_open, s.opener_window_end);
        const touchesWindow = opensWindow && !keepsWindow;
        requestStatus[key(rep.id, date)] = s.auto_approve_constraints && !touchesWindow ? "approved" : "pending";
        assignments.push({ userId: rep.id, date, start: r.start, end: r.end, source: "constraint" });
        continue;
      }
      assignments.push({ userId: rep.id, date, start: fixed.start, end: fixed.end, source: "default" });
    }

    const day = assignments.filter((a) => a.date === date);
    const covering = day.filter((a) => coversWindow(a.start, a.end, s.weekday_open, s.opener_window_end));
    if (covering.length < s.opener_min) {
      const coveringIds = new Set(covering.map((a) => a.userId));
      const candidates = day
        .filter((a) => !coveringIds.has(a.userId) && a.source === "default")
        .map((a) => reps.find((r) => r.id === a.userId)!)
        .sort(
          (a, b) =>
            (openingsThisMonth[a.id] ?? 0) - (openingsThisMonth[b.id] ?? 0) || a.name.localeCompare(b.name, "he"),
        )
        .map((r) => r.id);
      issues.push({ type: "opener_gap", date, have: covering.length, need: s.opener_min, candidates });
    }
  }

  // ---- Friday ----
  const friday = addDays(weekStart, 5);
  const previousFriday = addDays(friday, -7);
  const fri = (id: string) => req.get(key(id, friday))?.kind;
  const chosen: { rep: SchedRep; opener: boolean }[] = [];

  const openers = reps.filter((r) => r.fridayMode === "fixed_opener" && fri(r.id) !== "friday_no");
  for (const rep of openers) chosen.push({ rep, opener: true });
  if (openers.length < s.friday_openers) {
    issues.push({ type: "friday_opener_gap", date: friday, have: openers.length, need: s.friday_openers });
  }

  const requested = reps.filter((r) => r.fridayMode !== "fixed_opener" && fri(r.id) === "friday_request");
  const capacity = Math.max(0, s.friday_max - openers.length);
  if (requested.length > capacity) {
    const workedLast = (r: SchedRep) => (r.lastFriday === previousFriday ? 1 : 0);
    const ranked = [...requested].sort((a, b) => workedLast(a) - workedLast(b) || byLongestSinceFriday(a, b));
    const kept = ranked.slice(0, capacity);
    const dropped = ranked.slice(capacity);
    kept.forEach((rep) => chosen.push({ rep, opener: false }));
    issues.push({
      type: "friday_overflow",
      date: friday,
      requested: requested.length,
      max: s.friday_max,
      dropped: dropped.map((r) => r.id),
    });
  } else {
    requested.forEach((rep) => chosen.push({ rep, opener: false }));
  }

  if (chosen.length < s.friday_min && s.friday_fill_from_rotation) {
    const taken = new Set(chosen.map((c) => c.rep.id));
    const pool = reps
      .filter((r) => r.fridayMode === "rotation" && !taken.has(r.id) && r.lastFriday !== previousFriday)
      .sort(byLongestSinceFriday);
    const added = pool.slice(0, s.friday_min - chosen.length);
    added.forEach((rep) => chosen.push({ rep, opener: false }));
    if (added.length) issues.push({ type: "friday_filled", date: friday, added: added.map((r) => r.id) });
  }
  if (chosen.length < s.friday_min) {
    issues.push({ type: "friday_short", date: friday, have: chosen.length, min: s.friday_min });
  }

  for (const { rep, opener } of chosen) {
    assignments.push({
      userId: rep.id,
      date: friday,
      start: opener ? s.friday_open : s.friday_start,
      end: s.friday_end,
      source: "default",
    });
  }

  return { assignments, requestStatus, issues };
}
