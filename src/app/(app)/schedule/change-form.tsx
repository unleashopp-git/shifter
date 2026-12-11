"use client";

import { useActionState, useState } from "react";
import { ActionNotice } from "@/components/ui";
import { he } from "@/messages/he";
import { requestChange } from "../rep-actions";

export function ChangeButton({ weekId, date, dayLabel, start, end }: { weekId: string; date: string; dayLabel: string; start: string; end: string }) {
  const t = he.schedule;
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"off" | "hours">("off");
  const [state, action, pending] = useActionState(requestChange.bind(null, weekId, date), undefined);

  if (state?.ok) return <span className="text-xs text-ok-strong font-semibold">{t.changeSent}</span>;
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="border border-field bg-white rounded-[10px] px-2.5 h-10 text-[13px] font-semibold text-brand whitespace-nowrap cursor-pointer"
      >
        {t.change}
      </button>
    );
  const seg = (on: boolean) =>
    `flex-1 min-h-9 border-0 rounded-lg text-sm cursor-pointer ${on ? "bg-white font-bold shadow-[0_1px_2px_rgba(0,0,0,0.12)]" : "bg-transparent text-muted"}`;
  return (
    <form action={action} className="basis-full flex flex-col gap-2 bg-page rounded-[10px] p-2.5">
      <span className="text-sm font-bold">{t.changeTitle(dayLabel)}</span>
      <input type="hidden" name="kind" value={kind} />
      <div className="flex bg-line-soft rounded-[10px] p-[3px] gap-[3px]">
        <button type="button" className={seg(kind === "off")} onClick={() => setKind("off")}>
          {t.changeOff}
        </button>
        <button type="button" className={seg(kind === "hours")} onClick={() => setKind("hours")}>
          {t.changeHours}
        </button>
      </div>
      {kind === "hours" ? (
        <div className="flex gap-2">
          <input type="time" name="start" defaultValue={start} required dir="ltr" className="flex-1 h-10 border border-field rounded-lg px-2 bg-white" aria-label={he.submit.start} />
          <input type="time" name="end" defaultValue={end} required dir="ltr" className="flex-1 h-10 border border-field rounded-lg px-2 bg-white" aria-label={he.submit.end} />
        </div>
      ) : null}
      <input name="note" placeholder={t.changeNote} className="h-10 border border-field rounded-lg px-2.5 bg-white text-sm" />
      <ActionNotice state={state} />
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="flex-1 h-10 border-0 rounded-[10px] bg-brand text-white font-bold cursor-pointer disabled:opacity-60">
          {t.changeSend}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="h-10 px-3 border border-field rounded-[10px] bg-white cursor-pointer">
          {t.changeCancel}
        </button>
      </div>
    </form>
  );
}
