"use client";

import { useActionState, useState } from "react";
import { ActionNotice } from "@/components/ui";
import type { FridayMode } from "@/lib/types";
import { he } from "@/messages/he";
import { saveSubmission } from "@/app/(app)/submission-actions";

export type DayInit = { name: string; date: string; mode: "work" | "constraint" | "off"; start: string; end: string; fixed: string };

type Props = {
  weekId: string;
  userId: string;
  days: DayInit[];
  friday: { date: string; request: boolean; mode: FridayMode; hours: string; hint: string };
  note: string;
  alreadySubmitted: boolean;
  submittedAt: string | null;
};

const seg = (on: boolean) =>
  `flex-1 min-h-10 border-0 rounded-lg text-sm cursor-pointer ${on ? "bg-white text-ink font-bold shadow-[0_1px_2px_rgba(0,0,0,0.12)]" : "bg-transparent text-muted font-medium"}`;

export function SubmissionForm(props: Props) {
  const t = he.submit;
  const [state, action, pending] = useActionState(saveSubmission.bind(null, props.weekId, props.userId), undefined);
  const [days, setDays] = useState(props.days);
  const [fri, setFri] = useState(props.friday.request);
  const set = (i: number, patch: Partial<DayInit>) => setDays((d) => d.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const work = days.filter((d) => d.mode !== "off").length;
  const cons = days.filter((d) => d.mode === "constraint").length;
  const off = days.filter((d) => d.mode === "off").length;
  const isOpener = props.friday.mode === "fixed_opener";

  return (
    <form action={action} className="flex flex-col gap-3">
      {days.map((d, i) => (
        <section key={d.date} className="bg-white border border-line rounded-[14px] p-3 flex flex-col gap-2.5">
          <input type="hidden" name={`mode_${i}`} value={d.mode} />
          <div className="flex items-baseline gap-2">
            <span className="font-bold text-[15px]">{d.name}</span>
            <span className="text-[13px] text-muted grow">{d.date}</span>
            <span
              dir="ltr"
              className={`text-[13px] font-semibold ${d.mode === "off" ? "text-[#1F5FA8]" : d.mode === "constraint" ? "text-[#A1268F]" : "text-muted"}`}
            >
              {d.mode === "off" ? t.off : d.mode === "work" ? d.fixed : `${d.start}–${d.end}`}
            </span>
          </div>
          <div className="flex bg-line-soft rounded-[10px] p-[3px] gap-[3px]" role="radiogroup" aria-label={d.name}>
            {(["work", "constraint", "off"] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={d.mode === m} className={seg(d.mode === m)} onClick={() => set(i, { mode: m })}>
                {t[m]}
              </button>
            ))}
          </div>
          {d.mode === "constraint" ? (
            <div className="flex flex-col gap-2 bg-[#FDF3FC] border border-[#F1C6EC] rounded-[10px] p-2.5">
              <div className="flex gap-2.5">
                <label className="flex-1 flex flex-col gap-1 text-xs font-semibold">
                  {t.start}
                  <input
                    type="time"
                    name={`start_${i}`}
                    value={d.start}
                    onChange={(e) => set(i, { start: e.target.value })}
                    required
                    dir="ltr"
                    className="h-[42px] border border-field rounded-lg px-2 text-base bg-white"
                  />
                </label>
                <label className="flex-1 flex flex-col gap-1 text-xs font-semibold">
                  {t.end}
                  <input
                    type="time"
                    name={`end_${i}`}
                    value={d.end}
                    onChange={(e) => set(i, { end: e.target.value })}
                    required
                    dir="ltr"
                    className="h-[42px] border border-field rounded-lg px-2 text-base bg-white"
                  />
                </label>
              </div>
              <span className="text-xs text-muted">{t.defaultIs(d.fixed)}</span>
            </div>
          ) : null}
        </section>
      ))}

      <section className="bg-white border border-line rounded-[14px] p-3 flex flex-col gap-2.5">
        <input type="hidden" name="friday" value={fri ? "request" : "no"} />
        <div className="flex items-baseline gap-2">
          <span className="font-bold text-[15px]">{t.friday}</span>
          <span className="text-[13px] text-muted grow">
            {props.friday.date} · <span dir="ltr">{props.friday.hours}</span>
          </span>
        </div>
        <div className="flex bg-line-soft rounded-[10px] p-[3px] gap-[3px]" role="radiogroup" aria-label={t.friday}>
          <button type="button" role="radio" aria-checked={fri} className={seg(fri)} onClick={() => setFri(true)}>
            {isOpener ? t.friOpenerWork : t.friRequest}
          </button>
          <button type="button" role="radio" aria-checked={!fri} className={seg(!fri)} onClick={() => setFri(false)}>
            {isOpener ? t.friOpenerNo : t.friNo}
          </button>
        </div>
        <span className="text-xs text-muted leading-normal">{props.friday.hint}</span>
      </section>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="note" className="text-sm font-semibold">
          {t.note}
        </label>
        <textarea
          id="note"
          name="note"
          rows={3}
          defaultValue={props.note}
          placeholder={t.notePlaceholder}
          className="border border-field rounded-xl px-3 py-2.5 text-sm resize-none bg-white"
        />
      </div>

      <div className="sticky bottom-0 bg-white border-t border-line -mx-5 px-5 pt-3.5 pb-5 flex flex-col gap-2.5 mt-2">
        <ActionNotice state={state} />
        <span className="text-[13px] text-muted text-center">{t.summary(work, cons, off, fri)}</span>
        <button
          type="submit"
          disabled={pending}
          className="h-[52px] border-0 rounded-[14px] bg-brand text-white text-base font-bold cursor-pointer hover:bg-brand-dark disabled:opacity-60"
        >
          {props.alreadySubmitted || state?.ok ? t.update : t.send}
        </button>
        <span className="text-xs text-muted text-center">{props.submittedAt ? t.sentAt(props.submittedAt) : t.canUpdate}</span>
      </div>
    </form>
  );
}
