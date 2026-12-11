import "server-only";
import type { DayInit } from "@/components/schedule/submission-form";
import { formatDateTime } from "@/lib/format";
import type { Profile } from "@/lib/types";
import { he } from "@/messages/he";
import { dayMonth } from "./time";
import { fixedHours, type WeekBundle } from "./week";

/** Initial values for the submission form: saved requests, else fixed hours. */
export function submissionProps(b: WeekBundle, user: Profile) {
  const s = b.settings;
  const mine = b.requests.filter((r) => r.user_id === user.id);
  const sub = b.submissions.find((x) => x.user_id === user.id);
  const days: DayInit[] = b.dates.slice(0, 5).map((date, i) => {
    const f = fixedHours(b, user.id, i);
    const r = mine.find((x) => x.date === date);
    const mode = r?.kind === "constraint" ? "constraint" : r?.kind === "off" ? "off" : "work";
    return {
      name: he.daysFull[i],
      date: dayMonth(date),
      mode,
      start: r?.start_time ?? f.start,
      end: r?.end_time ?? f.end,
      fixed: `${f.start}–${f.end}`,
    };
  });
  const friReq = mine.find((x) => x.date === b.dates[5]);
  const isOpener = user.friday_mode === "fixed_opener";
  const last = b.lastFridays[user.id];
  return {
    weekId: b.week!.id,
    userId: user.id,
    days,
    friday: {
      date: dayMonth(b.dates[5]),
      request: friReq ? friReq.kind === "friday_request" : isOpener,
      mode: user.friday_mode,
      hours: `${isOpener ? s.friday_open : s.friday_start}–${s.friday_end}`,
      hint: he.submit.friHint(s.friday_min, s.friday_max, last ? dayMonth(last) : null),
    },
    note: sub?.note ?? "",
    alreadySubmitted: Boolean(sub),
    submittedAt: sub ? formatDateTime(sub.submitted_at) : null,
  };
}

/** "13–18.12" */
export function weekRange(dates: string[]) {
  const a = dayMonth(dates[0]);
  const b = dayMonth(dates[5]);
  return a.split(".")[1] === b.split(".")[1] ? `${a.split(".")[0]}–${b}` : `${a}–${b}`;
}
