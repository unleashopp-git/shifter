"use client";

import { useActionState, type ReactNode } from "react";
import { ActionNotice } from "@/components/ui";
import type { SettingsRow } from "@/lib/scheduling/data";
import { he } from "@/messages/he";
import { saveSettings } from "./actions";

const section = "bg-white border border-line rounded-[14px] p-[18px] flex flex-col";
const box = "flex flex-col gap-2 bg-[#F7F8FA] rounded-[10px] p-3";
const num = "w-[60px] h-[38px] box-border border border-field rounded-lg text-center text-sm bg-white disabled:bg-page";
const time = "h-[38px] border border-field rounded-lg px-2 text-sm bg-white disabled:bg-page";
const check = "w-5 h-5 m-0 accent-brand";

export function SettingsForm({ settings: s, isAdmin, children }: { settings: SettingsRow; isAdmin: boolean; children: ReactNode }) {
  const t = he.settings;
  const [state, action, pending] = useActionState(saveSettings, undefined);
  const dis = !isAdmin;

  const timeField = (name: keyof SettingsRow, label: string) => (
    <label key={name} className="flex items-center gap-1.5 text-sm">
      <span className="text-muted">{label}</span>
      <input type="time" name={name} defaultValue={String(s[name])} required disabled={dis} className={time} dir="ltr" />
    </label>
  );
  const numField = (name: keyof SettingsRow, label: string) => (
    <label key={name} className="flex items-center gap-1.5 text-sm">
      <span>{label}</span>
      <input type="number" min={0} max={50} name={name} defaultValue={Number(s[name])} required disabled={dis} className={num} />
    </label>
  );
  const checkField = (name: keyof SettingsRow, children: ReactNode) => (
    <label key={name} className="flex items-center gap-2.5 text-sm min-h-10">
      <input type="checkbox" name={name} defaultChecked={Boolean(s[name])} disabled={dis} className={check} />
      {children}
    </label>
  );

  const cycle = [
    { label: t.cycleOpen, when: `${he.daysShort[s.cycle_open_dow] ?? "ש׳"} ${s.cycle_open_time}` },
    { label: t.cycleReminder, when: `${he.daysShort[s.cycle_reminder_dow] ?? "ש׳"} ${s.cycle_reminder_time}` },
    { label: t.cycleLock, when: `${he.daysShort[s.cycle_lock_dow] ?? "ש׳"} ${s.cycle_lock_time}` },
    { label: t.cycleSend, when: t.cycleSendWhen },
  ];

  return (
    <form action={action} className="flex flex-col gap-[18px]">
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="m-0 text-2xl font-extrabold grow">{t.title}</h1>
        {isAdmin ? (
          <button
            type="submit"
            disabled={pending}
            className="h-10 px-[18px] border-0 rounded-[10px] bg-brand text-white text-sm font-bold cursor-pointer hover:bg-brand-dark disabled:opacity-60"
          >
            {t.save}
          </button>
        ) : (
          <span className="text-sm text-muted">{t.adminOnly}</span>
        )}
      </div>
      <ActionNotice state={state} />

      <div className="flex flex-wrap gap-[18px] items-start">
        <div className="flex-[1_1_460px] min-w-0 flex flex-col gap-[18px]">
          <section className={`${section} gap-3`}>
            <h2 className="m-0 text-[17px] font-extrabold">{t.centerHours}</h2>
            <div className="flex items-center gap-3 flex-wrap border border-line rounded-[10px] px-3 py-2">
              <span className="font-bold text-sm w-[70px]">{t.sunThu}</span>
              {timeField("weekday_open", t.from)}
              {timeField("weekday_close", t.to)}
            </div>
            <div className="flex items-center gap-3 flex-wrap border border-line rounded-[10px] px-3 py-2">
              <span className="font-bold text-sm w-[70px]">{t.fri}</span>
              {timeField("friday_open", t.from)}
              {timeField("friday_close", t.to)}
            </div>
            <div className="flex items-center gap-3 border border-line rounded-[10px] px-3 py-2">
              <span className="font-bold text-sm w-[70px]">{t.sat}</span>
              <span className="text-muted text-[15px] font-semibold">{t.closed}</span>
            </div>
            <div className="flex items-center gap-3 flex-wrap border border-line rounded-[10px] px-3 py-2">
              <span className="font-bold text-sm grow">{t.defaultHours}</span>
              {timeField("default_start", t.from)}
              {timeField("default_end", t.to)}
            </div>
          </section>

          <section className={`${section} gap-3.5`}>
            <h2 className="m-0 text-[17px] font-extrabold">{t.coverage}</h2>
            <div className={box}>
              <span className="text-sm font-bold">{t.openerTitle}</span>
              <div className="flex gap-3 items-center flex-wrap">
                {timeField("opener_window_end", t.openerWindowEnd)}
                {numField("opener_min", t.openerMin)}
              </div>
              <div className="flex gap-3 items-center flex-wrap">
                <span className="text-sm">{t.openerHours}</span>
                {timeField("opener_start", t.from)}
                {timeField("opener_end", t.to)}
              </div>
              <span className="text-xs text-muted">{t.openerHint}</span>
            </div>
            <div className={box}>
              <span className="text-sm font-bold">{t.fridayTitle}</span>
              <div className="flex gap-3 items-center flex-wrap">
                <span className="text-sm">{t.fridayHours}</span>
                {timeField("friday_start", t.from)}
                {timeField("friday_end", t.to)}
              </div>
              <div className="flex gap-3 items-center flex-wrap">
                {numField("friday_min", t.fridayMin)}
                {numField("friday_max", t.fridayMax)}
                {numField("friday_openers", t.fridayOpeners)}
              </div>
              {checkField("friday_fill_from_rotation", <><span>{t.fridayFill}</span></>)}
              <span className="text-xs text-muted">{t.fridayHint}</span>
            </div>
            {checkField("auto_approve_constraints", <><span className="flex flex-col">
                <b className="font-semibold">{t.autoApprove}</b>
                <span className="text-xs text-muted">{t.autoApproveHint}</span>
              </span></>)}
          </section>

          <section className="bg-white border border-dashed border-field rounded-[14px] p-[18px] flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <h2 className="m-0 text-[17px] font-extrabold">{t.load}</h2>
              <span className="bg-warn-bg text-warn rounded-md px-2 py-0.5 text-xs font-bold">{t.later}</span>
            </div>
            <span className="text-[13px] text-muted leading-normal">{t.loadHint}</span>
          </section>
        </div>

        <div className="flex-[1_1_560px] min-w-0 flex flex-col gap-[18px]">
          {children}
          <section className={`${section} gap-3`}>
            <h2 className="m-0 text-[17px] font-extrabold">{t.cycle}</h2>
            {cycle.map((c, i) => (
              <div key={c.label} className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-brand-soft text-brand text-[13px] font-bold flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <span className="text-sm grow">{c.label}</span>
                <span className="text-[13px] font-semibold bg-page rounded-lg px-2.5 py-1.5">{c.when}</span>
              </div>
            ))}
            <span className="text-xs text-muted">{t.cycleHint}</span>
            {checkField("email_includes_team", <><span>{t.emailTeam}</span></>)}
          </section>
        </div>
      </div>
    </form>
  );
}
