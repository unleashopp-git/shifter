"use client";

import { useState } from "react";
import type { FridayMode } from "@/lib/types";
import { he } from "@/messages/he";

export type Hours = { start: string; end: string }[];

export const DEFAULT_HOURS: Hours = [0, 1, 2, 3, 4].map(() => ({ start: "08:00", end: "17:00" }));

const timeInput = "h-10 border border-field rounded-lg px-2 text-[15px] bg-white min-w-0";

/**
 * A rep's fixed terms: weekday hours, fixed opener and Friday. Used when
 * opening a user and when editing one. `compact` shows one row while the
 * hours are the same every day.
 */
export function RepTermsFields(props: {
  hours: Hours;
  opener: boolean;
  friday: FridayMode;
  sectionClass: string;
  headingClass: string;
  compact?: boolean;
  lastFriday?: string;
}) {
  const t = he.userEdit;
  const { sectionClass, headingClass, compact, lastFriday } = props;
  const [hours, setHours] = useState<Hours>(props.hours);
  const [same, setSame] = useState(props.hours.every((h) => h.start === props.hours[0].start && h.end === props.hours[0].end));
  const [opener, setOpener] = useState(props.opener);
  const [friday, setFriday] = useState<FridayMode>(props.friday);

  const setHour = (day: number, key: "start" | "end", value: string) =>
    setHours((prev) => prev.map((h, i) => (same || i === day ? { ...h, [key]: value } : h)));

  // In compact mode only one row shows, so every day must really match it.
  const toggleSame = (on: boolean) => {
    setSame(on);
    if (on && compact) setHours((prev) => prev.map(() => prev[0]));
  };

  const toggleOpener = (on: boolean) => {
    setOpener(on);
    if (on) setHours((prev) => prev.map(() => ({ start: "07:00", end: "16:00" })));
  };

  const oneRow = Boolean(compact && same);
  const rows = oneRow ? [t.allDays] : he.days;

  return (
    <>
      <section className={`${sectionClass} gap-3`}>
        <div className="flex justify-between items-center gap-2.5 flex-wrap">
          <h2 className={headingClass}>{t.hoursTitle}</h2>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={same} onChange={(e) => toggleSame(e.target.checked)} className="w-[18px] h-[18px] m-0 accent-brand" />
            {t.sameHours}
          </label>
        </div>
        {compact ? null : <span className="text-[13px] text-muted">{t.hoursHint}</span>}
        {rows.map((day, i) => (
          <div key={day} className={`flex items-center ${compact ? "gap-2" : "gap-3"}`}>
            <span className={`${compact ? "w-[48px]" : "w-[60px]"} text-sm font-bold`}>{day}</span>
            <input
              type="time"
              name={`start_${i}`}
              dir="ltr"
              required
              aria-label={t.startLabel(day)}
              value={hours[i].start}
              onChange={(e) => setHour(i, "start", e.target.value)}
              className={timeInput}
            />
            <span className="text-muted">{t.until}</span>
            <input
              type="time"
              name={`end_${i}`}
              dir="ltr"
              required
              aria-label={t.endLabel(day)}
              value={hours[i].end}
              onChange={(e) => setHour(i, "end", e.target.value)}
              className={timeInput}
            />
          </div>
        ))}
        {oneRow
          ? hours.slice(1).map((h, i) => (
              <span key={i} hidden>
                <input type="hidden" name={`start_${i + 1}`} value={h.start} />
                <input type="hidden" name={`end_${i + 1}`} value={h.end} />
              </span>
            ))
          : null}
        <label className="flex items-center gap-2.5 text-sm min-h-10 border-t border-[#EEF0F3] pt-2.5">
          <input
            type="checkbox"
            name="is_fixed_opener"
            checked={opener}
            onChange={(e) => toggleOpener(e.target.checked)}
            className="w-[18px] h-[18px] m-0 accent-brand"
          />
          <span className="flex flex-col">
            <b className="font-semibold">{t.fixedOpener}</b>
            <span className="text-xs text-muted">{t.fixedOpenerHint}</span>
          </span>
        </label>
      </section>

      <section className={`${sectionClass} ${compact ? "gap-1" : "gap-2.5"}`}>
        <h2 className={headingClass}>{t.friday}</h2>
        {(["none", "rotation", "fixed_opener"] as const).map((m) => (
          <label key={m} className={`flex items-center gap-2.5 text-sm ${compact ? "min-h-9" : "min-h-10"}`}>
            <input
              type="radio"
              name="friday_mode"
              value={m}
              checked={friday === m}
              onChange={() => setFriday(m)}
              className="w-[18px] h-[18px] m-0 accent-brand"
            />
            {he.fridayMode[m]}
          </label>
        ))}
        {lastFriday !== undefined ? (
          <span className="text-[13px] text-muted">
            {t.lastFriday} {lastFriday}
          </span>
        ) : null}
      </section>
    </>
  );
}
