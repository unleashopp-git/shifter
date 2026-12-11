import { describe, expect, it } from "vitest";
import { generateDraft } from "./draft";
import { breakpoints, daySlots, weekTable, type Interval } from "./coverage";
import { addDays, dow, toTime, weekStartOf } from "./time";
import type { DayRequest, DraftInput, SchedRep, ScheduleSettings } from "./types";

const S: ScheduleSettings = {
  weekday_open: "07:00",
  weekday_close: "17:00",
  friday_open: "07:00",
  friday_close: "13:00",
  default_start: "08:00",
  default_end: "17:00",
  opener_window_end: "08:00",
  opener_min: 2,
  opener_start: "07:00",
  opener_end: "16:00",
  friday_start: "08:00",
  friday_end: "13:00",
  friday_min: 6,
  friday_max: 8,
  friday_openers: 1,
  friday_fill_from_rotation: true,
  auto_approve_constraints: true,
};

const WEEK = "2026-12-13"; // Sunday
const FRI = "2026-12-18";
const LAST_FRI = "2026-12-11";

const all = (start: string, end: string) => Object.fromEntries([0, 1, 2, 3, 4].map((d) => [d, { start, end }]));

function rep(id: string, over: Partial<SchedRep> = {}): SchedRep {
  return { id, name: id, isFixedOpener: false, fridayMode: "rotation", defaults: all("08:00", "17:00"), lastFriday: null, ...over };
}
const opener = (id: string, over: Partial<SchedRep> = {}) =>
  rep(id, { isFixedOpener: true, fridayMode: "none", defaults: all("07:00", "16:00"), ...over });

function input(reps: SchedRep[], requests: DayRequest[] = [], over: Partial<DraftInput> = {}): DraftInput {
  return {
    weekStart: WEEK,
    reps,
    requests,
    submitted: [...new Set(requests.map((r) => r.userId))],
    settings: S,
    openingsThisMonth: {},
    ...over,
  };
}

const on = (res: ReturnType<typeof generateDraft>, date: string) => res.assignments.filter((a) => a.date === date);
const find = (res: ReturnType<typeof generateDraft>, id: string, date: string) =>
  res.assignments.find((a) => a.userId === id && a.date === date);

describe("time helpers", () => {
  it("handles dates and weeks", () => {
    expect(dow(WEEK)).toBe(0);
    expect(addDays(WEEK, 5)).toBe(FRI);
    expect(weekStartOf("2026-12-17")).toBe(WEEK);
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(toTime(510)).toBe("08:30");
  });
});

describe("weekdays", () => {
  it("non-submitters get their fixed hours", () => {
    const res = generateDraft(input([opener("o1"), opener("o2"), rep("a", { defaults: all("08:00", "16:00") })]));
    expect(find(res, "a", WEEK)).toMatchObject({ start: "08:00", end: "16:00", source: "default" });
    expect(find(res, "o1", WEEK)).toMatchObject({ start: "07:00", end: "16:00" });
    expect(res.issues.find((i) => i.type === "not_submitted")).toEqual({ type: "not_submitted", userIds: ["o1", "o2", "a"] });
    expect(res.issues.some((i) => i.type === "opener_gap")).toBe(false);
  });

  it("falls back to settings default hours when a day has none", () => {
    const res = generateDraft(input([rep("a", { defaults: {} })]));
    expect(find(res, "a", WEEK)).toMatchObject({ start: "08:00", end: "17:00" });
  });

  it("applies constraints and days off, auto-approving harmless ones", () => {
    const reqs: DayRequest[] = [
      { userId: "a", date: WEEK, kind: "constraint", start: "10:00", end: "17:00" },
      { userId: "a", date: addDays(WEEK, 1), kind: "off" },
      { userId: "a", date: addDays(WEEK, 2), kind: "work" },
    ];
    const res = generateDraft(input([opener("o1"), opener("o2"), rep("a")], reqs));
    expect(find(res, "a", WEEK)).toMatchObject({ start: "10:00", end: "17:00", source: "constraint" });
    expect(find(res, "a", addDays(WEEK, 1))).toBeUndefined();
    expect(res.requestStatus[`a|${WEEK}`]).toBe("approved");
    expect(res.requestStatus[`a|${addDays(WEEK, 1)}`]).toBe("approved");
  });

  it("sends everything to the manager when auto-approve is off", () => {
    const reqs: DayRequest[] = [{ userId: "a", date: WEEK, kind: "constraint", start: "10:00", end: "17:00" }];
    const res = generateDraft(input([rep("a")], reqs, { settings: { ...S, auto_approve_constraints: false } }));
    expect(res.requestStatus[`a|${WEEK}`]).toBe("pending");
  });

  it("an opener starting later goes to the manager and flags the gap with candidates", () => {
    const reqs: DayRequest[] = [{ userId: "o1", date: addDays(WEEK, 1), kind: "constraint", start: "09:00", end: "17:00" }];
    const reps = [opener("o1"), opener("o2"), rep("a"), rep("b"), rep("c")];
    const res = generateDraft(input(reps, reqs, { openingsThisMonth: { a: 2, b: 0, c: 1 } }));
    expect(res.requestStatus[`o1|${addDays(WEEK, 1)}`]).toBe("pending");
    const gap = res.issues.find((i) => i.type === "opener_gap");
    expect(gap).toEqual({ type: "opener_gap", date: addDays(WEEK, 1), have: 1, need: 2, candidates: ["b", "c", "a"] });
  });

  it("an opener's day off is never auto-approved", () => {
    const reqs: DayRequest[] = [{ userId: "o1", date: WEEK, kind: "off" }];
    const res = generateDraft(input([opener("o1"), opener("o2"), rep("a")], reqs));
    expect(res.requestStatus[`o1|${WEEK}`]).toBe("pending");
    expect(res.issues.some((i) => i.type === "opener_gap" && i.date === WEEK)).toBe(true);
  });

  it("an opener constraint that still opens is auto-approved", () => {
    const reqs: DayRequest[] = [{ userId: "o1", date: WEEK, kind: "constraint", start: "07:00", end: "14:00" }];
    const res = generateDraft(input([opener("o1"), opener("o2")], reqs));
    expect(res.requestStatus[`o1|${WEEK}`]).toBe("approved");
  });

  it("candidates exclude reps with constraints", () => {
    const reqs: DayRequest[] = [{ userId: "a", date: WEEK, kind: "constraint", start: "10:00", end: "17:00" }];
    const res = generateDraft(input([opener("o1"), rep("a"), rep("b")], reqs));
    const gap = res.issues.find((i) => i.type === "opener_gap" && i.date === WEEK);
    expect(gap && gap.type === "opener_gap" && gap.candidates).toEqual(["b"]);
  });
});

describe("friday", () => {
  const friReq = (id: string, kind: "friday_request" | "friday_no" = "friday_request"): DayRequest => ({ userId: id, date: FRI, kind });

  it("fixed opener works 07:00–13:00, requesters 08:00–13:00", () => {
    const reps = [rep("fo", { fridayMode: "fixed_opener" }), ...["a", "b", "c", "d", "e"].map((id) => rep(id))];
    const res = generateDraft(input(reps, ["a", "b", "c", "d", "e"].map((id) => friReq(id))));
    expect(find(res, "fo", FRI)).toMatchObject({ start: "07:00", end: "13:00" });
    expect(find(res, "a", FRI)).toMatchObject({ start: "08:00", end: "13:00" });
    expect(on(res, FRI)).toHaveLength(6);
    expect(res.issues.some((i) => i.type.startsWith("friday"))).toBe(false);
  });

  it("more requests than max: drops whoever worked last Friday first", () => {
    const ids = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const reps = [
      rep("fo", { fridayMode: "fixed_opener" }),
      ...ids.map((id) => rep(id, { lastFriday: id === "c" ? LAST_FRI : id === "d" ? "2026-11-27" : null })),
    ];
    const res = generateDraft(input(reps, ids.map((id) => friReq(id))));
    expect(on(res, FRI)).toHaveLength(8);
    expect(find(res, "c", FRI)).toBeUndefined();
    const issue = res.issues.find((i) => i.type === "friday_overflow");
    expect(issue).toEqual({ type: "friday_overflow", date: FRI, requested: 8, max: 8, dropped: ["c"] });
  });

  it("among last-Friday workers, drops the most recent first then keeps longest-since", () => {
    const ids = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
    const reps = ids.map((id) => rep(id, { lastFriday: ["a", "b"].includes(id) ? LAST_FRI : id === "c" ? "2026-12-04" : null }));
    const res = generateDraft(input(reps, ids.map((id) => friReq(id))));
    expect(on(res, FRI)).toHaveLength(8);
    const issue = res.issues.find((i) => i.type === "friday_overflow");
    expect(issue && issue.type === "friday_overflow" && issue.dropped.sort()).toEqual(["a", "b"]);
  });

  it("fewer than min: fills from reps who did not work last Friday, longest since first", () => {
    const reps = [
      rep("fo", { fridayMode: "fixed_opener" }),
      rep("a"),
      rep("b"),
      rep("x", { lastFriday: LAST_FRI }),
      rep("y", { lastFriday: "2026-11-20" }),
      rep("z", { lastFriday: "2026-12-04" }),
      rep("w", { lastFriday: null }),
      rep("n", { fridayMode: "none" }),
    ];
    const res = generateDraft(input(reps, [friReq("a"), friReq("b")]));
    expect(on(res, FRI).map((a) => a.userId).sort()).toEqual(["a", "b", "fo", "w", "y", "z"].sort());
    const filled = res.issues.find((i) => i.type === "friday_filled");
    expect(filled).toEqual({ type: "friday_filled", date: FRI, added: ["w", "y", "z"] });
  });

  it("reports a short Friday when the pool runs out or filling is off", () => {
    const reps = [rep("a"), rep("b")];
    const res = generateDraft(input(reps, [friReq("a")], { settings: { ...S, friday_fill_from_rotation: false } }));
    expect(on(res, FRI)).toHaveLength(1);
    expect(res.issues.find((i) => i.type === "friday_short")).toEqual({ type: "friday_short", date: FRI, have: 1, min: 6 });
  });

  it("a fixed opener who says no leaves a Friday opener gap", () => {
    const reps = [rep("fo", { fridayMode: "fixed_opener" }), rep("a")];
    const res = generateDraft(input(reps, [friReq("fo", "friday_no")]));
    expect(find(res, "fo", FRI)).toBeUndefined();
    expect(res.issues.some((i) => i.type === "friday_opener_gap")).toBe(true);
  });
});

describe("coverage", () => {
  const iv = (userId: string, start: string, end: string, kind: Interval["kind"] = "default"): Interval => ({
    userId,
    name: userId,
    start,
    end,
    kind,
  });

  it("adds half-hour breakpoints from starts and ends", () => {
    const pts = breakpoints([iv("a", "08:30", "16:00")], "07:00", "17:00").map(toTime);
    expect(pts).toEqual(["07:00", "08:00", "08:30", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00"]);
  });

  it("counts confirmed reps covering the whole slot and flags the opening window", () => {
    const slots = daySlots([iv("o", "07:00", "16:00", "opener"), iv("a", "08:30", "17:00"), iv("p", "07:00", "16:00", "pending")], S, 1);
    expect(slots[0]).toMatchObject({ start: "07:00", end: "08:00", count: 1, short: true });
    expect(slots[0].people.map((p) => p.userId)).toEqual(["o", "p"]);
    expect(slots.find((s) => s.start === "08:00")).toMatchObject({ end: "08:30", count: 1 });
    expect(slots.find((s) => s.start === "08:30")).toMatchObject({ count: 2 });
    expect(slots.at(-1)).toMatchObject({ start: "16:00", end: "17:00", count: 1 });
  });

  it("does not show a pending request where the rep already works", () => {
    const slots = daySlots([iv("a", "08:00", "17:00"), iv("a", "07:00", "16:00", "pending")], S, 0);
    expect(slots.find((s) => s.start === "07:00")!.people).toHaveLength(1);
    expect(slots.find((s) => s.start === "09:00")!.people).toHaveLength(1);
  });

  it("week table closes Friday after its close time", () => {
    const days: Interval[][] = [[iv("a", "07:00", "16:00")], [], [], [], [], [iv("b", "07:00", "13:00")]];
    const rows = weekTable(days, S);
    const r13 = rows.find((r) => r.start === "13:00")!;
    expect(r13.cells[5]).toBeNull();
    expect(r13.cells[0]).toEqual({ n: 1, short: false });
    expect(rows[0].cells[0]).toEqual({ n: 1, short: true });
    expect(rows[0].cells[5]).toEqual({ n: 1, short: false });
  });
});
