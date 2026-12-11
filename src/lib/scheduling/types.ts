import type { FridayMode } from "@/lib/types";

/** Everything the generator and coverage need from the settings row. Times are "HH:MM". */
export type ScheduleSettings = {
  weekday_open: string;
  weekday_close: string;
  friday_open: string;
  friday_close: string;
  default_start: string;
  default_end: string;
  opener_window_end: string;
  opener_min: number;
  opener_start: string;
  opener_end: string;
  friday_start: string;
  friday_end: string;
  friday_min: number;
  friday_max: number;
  friday_openers: number;
  friday_fill_from_rotation: boolean;
  auto_approve_constraints: boolean;
};

export type SchedRep = {
  id: string;
  name: string;
  isFixedOpener: boolean;
  fridayMode: FridayMode;
  /** Fixed hours by weekday 0–4. A missing day falls back to the settings default. */
  defaults: Record<number, { start: string; end: string }>;
  /** Last Friday this rep worked (published weeks), or null. */
  lastFriday: string | null;
};

export type RequestKind = "work" | "constraint" | "off" | "friday_request" | "friday_no";

export type DayRequest = {
  userId: string;
  date: string;
  kind: RequestKind;
  start?: string | null;
  end?: string | null;
};

export type Source = "default" | "constraint" | "opener_request" | "manual";

export type DraftAssignment = {
  userId: string;
  date: string;
  start: string;
  end: string;
  source: Source;
};

export type ApprovalStatus = "pending" | "approved" | "rejected";

export type DraftIssue =
  | { type: "not_submitted"; userIds: string[] }
  | { type: "opener_gap"; date: string; have: number; need: number; candidates: string[] }
  | { type: "friday_opener_gap"; date: string; have: number; need: number }
  | { type: "friday_overflow"; date: string; requested: number; max: number; dropped: string[] }
  | { type: "friday_filled"; date: string; added: string[] }
  | { type: "friday_short"; date: string; have: number; min: number };

export type DraftInput = {
  weekStart: string;
  reps: SchedRep[];
  requests: DayRequest[];
  submitted: string[];
  settings: ScheduleSettings;
  /** Openings (07:00 window) each rep did this month, for ordering opener candidates. */
  openingsThisMonth: Record<string, number>;
};

export type DraftResult = {
  assignments: DraftAssignment[];
  /** New status for each submitted constraint/off request, keyed `${userId}|${date}`. */
  requestStatus: Record<string, ApprovalStatus>;
  issues: DraftIssue[];
};
