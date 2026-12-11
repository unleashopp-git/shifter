"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { ActionNotice } from "@/components/ui";
import type { ActionState, FridayMode, Profile, Role } from "@/lib/types";
import { he } from "@/messages/he";
import { resendInvite, saveUser, sendPasswordReset, setDisabled } from "../actions";
import { statusStyle } from "../users-table";

type Hours = { start: string; end: string }[];

const input =
  "h-11 border border-field rounded-[10px] px-3 text-[15px] bg-white outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
const section = "bg-white border border-line rounded-[14px] p-[18px] flex flex-col";
const timeInput = "h-10 border border-field rounded-lg px-2 text-[15px] bg-white";

export function UserEditForm(props: {
  user: Profile;
  hours: Hours;
  isAdmin: boolean;
  isSelf: boolean;
  lastSignIn: string;
  created: string;
  lastFriday: string;
}) {
  const { user, isAdmin, isSelf } = props;
  const t = he.userEdit;
  const [state, action, pending] = useActionState(saveUser.bind(null, user.id), undefined);

  const [hours, setHours] = useState<Hours>(props.hours);
  const [same, setSame] = useState(props.hours.every((h) => h.start === props.hours[0].start && h.end === props.hours[0].end));
  const [opener, setOpener] = useState(user.is_fixed_opener);
  const [role, setRole] = useState<Role>(user.role);
  const [friday, setFriday] = useState<FridayMode>(user.friday_mode);

  const setHour = (day: number, key: "start" | "end", value: string) =>
    setHours((prev) => prev.map((h, i) => (same || i === day ? { ...h, [key]: value } : h)));

  const toggleOpener = (on: boolean) => {
    setOpener(on);
    if (on) setHours((prev) => prev.map(() => ({ start: "07:00", end: "16:00" })));
  };

  const showHours = role !== "admin";

  return (
    <main className="max-w-[1280px] w-full box-border mx-auto px-7 py-6">
      <form action={action} className="flex flex-col gap-[18px]">
        <div className="flex items-center gap-3.5 flex-wrap">
          <div className="flex flex-col gap-0.5 grow">
            <span className="text-[13px] text-muted">
              <Link href="/users">{he.nav.users}</Link> › {t.breadcrumb}
            </span>
            <h1 className="m-0 text-2xl font-extrabold">{user.full_name || user.email}</h1>
          </div>
          <Link
            href="/users"
            className="h-[42px] px-4 border border-field rounded-[10px] bg-white !text-ink text-sm font-semibold flex items-center no-underline"
          >
            {t.cancel}
          </Link>
          <button
            type="submit"
            disabled={pending}
            className="h-[42px] px-5 border-0 rounded-[10px] bg-brand text-white text-sm font-bold cursor-pointer hover:bg-brand-dark disabled:opacity-60"
          >
            {t.save}
          </button>
        </div>
        <ActionNotice state={state} />

        <div className="flex flex-wrap gap-[18px] items-start">
          <div className="flex-[2_1_560px] min-w-0 flex flex-col gap-[18px]">
            <section className={`${section} gap-3.5`}>
              <h2 className="m-0 text-[17px] font-extrabold">{t.personal}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="eName" className="text-[13px] font-semibold">{t.fullName}</label>
                  <input id="eName" name="full_name" required defaultValue={user.full_name} className={input} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="ePhone" className="text-[13px] font-semibold">{t.phone}</label>
                  <input id="ePhone" name="phone" type="tel" dir="ltr" defaultValue={user.phone ?? ""} className={`${input} text-left`} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="eEmail" className="text-[13px] font-semibold">{t.email}</label>
                  <input
                    id="eEmail"
                    name="email"
                    type="email"
                    inputMode="email"
                    lang="en"
                    dir="ltr"
                    autoCapitalize="off"
                    required
                    defaultValue={user.email}
                    className={`${input} text-left`}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="eStart" className="text-[13px] font-semibold">{t.startDate}</label>
                  <input id="eStart" name="start_date" type="date" dir="ltr" defaultValue={user.start_date ?? ""} className={input} />
                </div>
              </div>
            </section>

            {showHours ? (
              <>
                <section className={`${section} gap-3`}>
                  <div className="flex justify-between items-center gap-2.5 flex-wrap">
                    <h2 className="m-0 text-[17px] font-extrabold">{t.hoursTitle}</h2>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} className="w-[18px] h-[18px] m-0 accent-brand" />
                      {t.sameHours}
                    </label>
                  </div>
                  <span className="text-[13px] text-muted">{t.hoursHint}</span>
                  {he.days.map((day, i) => (
                    <div key={day} className="flex items-center gap-3">
                      <span className="w-[60px] text-sm font-bold">{day}</span>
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

                <section className={`${section} gap-2.5`}>
                  <h2 className="m-0 text-[17px] font-extrabold">{t.friday}</h2>
                  {(["none", "rotation", "fixed_opener"] as const).map((m) => (
                    <label key={m} className="flex items-center gap-2.5 text-sm min-h-10">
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
                  <span className="text-[13px] text-muted">
                    {t.lastFriday} {props.lastFriday}
                  </span>
                </section>
              </>
            ) : (
              <>
                {/* Admins are not scheduled: keep the stored values. */}
                <input type="hidden" name="friday_mode" value={friday} />
                {hours.map((h, i) => (
                  <span key={i} hidden>
                    <input type="hidden" name={`start_${i}`} value={h.start} />
                    <input type="hidden" name={`end_${i}`} value={h.end} />
                  </span>
                ))}
                {opener ? <input type="hidden" name="is_fixed_opener" value="on" /> : null}
              </>
            )}
          </div>

          <div className="flex-[1_1_320px] min-w-[280px] flex flex-col gap-[18px]">
            <section className={`${section} gap-2.5`}>
              <h2 className="m-0 text-[17px] font-extrabold">{t.roleTitle}</h2>
              {(["rep", "manager", "admin"] as const).map((r) => {
                const on = role === r;
                const locked = !isAdmin || isSelf;
                return (
                  <label
                    key={r}
                    className={`flex items-start gap-2.5 border rounded-[10px] px-3 py-2.5 ${on ? "border-brand bg-brand-tint" : "border-line bg-white"} ${locked && !on ? "opacity-60" : ""}`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value={r}
                      checked={on}
                      disabled={locked && !on}
                      onChange={() => setRole(r)}
                      className="w-[18px] h-[18px] mt-0.5 accent-brand"
                    />
                    <span className="flex flex-col gap-0.5">
                      <b className="text-sm">{he.roles[r]}</b>
                      <span className="text-xs text-muted leading-normal">{he.roleDesc[r]}</span>
                    </span>
                  </label>
                );
              })}
              {!isAdmin ? <span className="text-xs text-muted">{t.roleAdminOnly}</span> : null}
            </section>

            <AccountPanel {...props} />
          </div>
        </div>
      </form>
    </main>
  );
}

function AccountPanel({ user, isSelf, lastSignIn, created }: { user: Profile; isSelf: boolean; lastSignIn: string; created: string }) {
  const t = he.userEdit;
  const [result, setResult] = useState<ActionState>(undefined);
  const [busy, startTransition] = useTransition();
  const run = (fn: () => Promise<ActionState>) => startTransition(async () => setResult(await fn()));

  return (
    <section className={`${section} gap-2.5`}>
      <h2 className="m-0 text-[17px] font-extrabold">{t.account}</h2>
      <div className="flex justify-between text-sm">
        <span className="text-muted">{t.status}</span>
        <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${statusStyle[user.status]}`}>{he.status[user.status]}</span>
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-muted">{t.lastLogin}</span>
        <span>{lastSignIn}</span>
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-muted">{t.created}</span>
        <span>{created}</span>
      </div>
      <ActionNotice state={result} />
      {user.status === "invited" ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => resendInvite(user.id))}
          className="h-[42px] border border-field rounded-[10px] bg-white text-sm font-semibold cursor-pointer disabled:opacity-60"
        >
          {t.resendInvite}
        </button>
      ) : null}
      {user.status === "active" ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => sendPasswordReset(user.id))}
          className="h-[42px] border border-field rounded-[10px] bg-white text-sm font-semibold cursor-pointer disabled:opacity-60"
        >
          {t.sendReset}
        </button>
      ) : null}
      {!isSelf ? (
        user.status === "disabled" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => setDisabled(user.id, false))}
            className="h-[42px] border border-brand rounded-[10px] bg-white text-brand text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {t.enable}
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => setDisabled(user.id, true))}
            className="h-[42px] border border-danger-line rounded-[10px] bg-white text-danger text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {t.disable}
          </button>
        )
      ) : null}
      <span className="text-xs text-muted leading-normal">{t.disableHint}</span>
    </section>
  );
}
