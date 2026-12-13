"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import type { Slot } from "@/lib/scheduling/coverage";
import type { ActionState } from "@/lib/types";
import { he } from "@/messages/he";

/** Runs a bound server action; optional two-step confirm; shows an error inline. */
export function ActionButton({
  action,
  children,
  className = "",
  confirm,
}: {
  action: () => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  confirm?: string;
}) {
  const [pending, start] = useTransition();
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        disabled={pending}
        className={`cursor-pointer disabled:opacity-60 disabled:cursor-wait ${className}`}
        onClick={() => {
          if (confirm && !armed) {
            setArmed(true);
            return;
          }
          setArmed(false);
          start(async () => {
            const res = await action();
            setError(res?.error ?? null);
          });
        }}
      >
        {armed ? confirm : children}
      </button>
      {error ? (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      ) : null}
    </span>
  );
}

export type CellLook = "default" | "opener" | "constraint" | "pending" | "off" | "none";

export type Cell = {
  date: string;
  dayLabel: string;
  look: CellLook;
  text: string;
  sub: string;
  start: string;
  end: string;
};

export type GridRow = { userId: string; name: string; role: string; cells: Cell[] };

const looks: Record<CellLook, string> = {
  default: "bg-white text-ink border-line font-medium",
  opener: "bg-ok-bg text-ok border-[#BFE3CC] font-semibold",
  constraint: "bg-[#FDF3FC] text-[#A1268F] border-[#F1C6EC] font-bold",
  pending: "bg-warn-bg text-warn border-[#D9874D] border-dashed font-bold",
  off: "bg-[#EAF3FF] text-[#1F5FA8] border-[#EAF3FF] font-semibold",
  none: "bg-[#FAFBFC] text-faint border-[#FAFBFC] font-normal",
};

type CellAction = (userId: string, date: string, mode: "hours" | "off" | "fixed", start?: string, end?: string) => Promise<ActionState>;

export function BoardGrid({
  heads,
  rows,
  setCell,
  editable,
}: {
  heads: { name: string; date: string }[];
  rows: GridRow[];
  setCell: CellAction;
  editable: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [edit, setEdit] = useState<{ row: GridRow; cell: Cell } | null>(null);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const t = he.board;

  const open = (row: GridRow, cell: Cell) => {
    setEdit({ row, cell });
    setStart(cell.start);
    setEnd(cell.end);
    setError(null);
    dialog.current?.showModal();
  };
  const run = (mode: "hours" | "off" | "fixed") => {
    if (!edit) return;
    startTransition(async () => {
      const res = await setCell(edit.row.userId, edit.cell.date, mode, start, end);
      if (res?.error) setError(res.error);
      else dialog.current?.close();
    });
  };

  return (
    <div className="bg-white border border-line rounded-[14px] overflow-x-auto">
      <div className="min-w-[820px]">
        <div className="grid grid-cols-[160px_repeat(6,minmax(0,1fr))] bg-[#FAFBFC] border-b border-line text-[13px] font-bold">
          <span className="px-3.5 py-2.5">{t.rep}</span>
          {heads.map((h) => (
            <span key={h.date} className="p-2.5 border-r border-line">
              {h.name} <span className="font-normal text-muted">{h.date}</span>
            </span>
          ))}
        </div>
        {rows.map((r) => (
          <div key={r.userId} className="grid grid-cols-[160px_repeat(6,minmax(0,1fr))] border-b border-[#EEF0F3]">
            <div className="px-3.5 py-2 flex flex-col justify-center">
              <span className="text-sm font-semibold">{r.name}</span>
              {r.role ? <span className="text-[11px] text-ok-strong font-semibold">{r.role}</span> : null}
            </div>
            {r.cells.map((c) => (
              <div key={c.date} className="border-r border-[#EEF0F3] p-[5px]">
                <button
                  type="button"
                  disabled={!editable}
                  onClick={() => open(r, c)}
                  aria-label={`${r.name} ${c.dayLabel}: ${c.text} ${c.sub}`}
                  className={`w-full h-full min-h-8 box-border rounded-[7px] border flex flex-col items-center justify-center text-[13px] ${looks[c.look]} ${
                    editable ? "cursor-pointer hover:ring-2 hover:ring-brand/30" : "cursor-default"
                  }`}
                >
                  <span dir="ltr">{c.text}</span>
                  {c.sub ? <span className="text-[10px] font-semibold">{c.sub}</span> : null}
                </button>
              </div>
            ))}
          </div>
        ))}
        <div className="flex gap-4 flex-wrap px-3.5 py-2.5 text-xs text-muted items-center">
          <Legend className="bg-[#EAF3FF]">{t.legendOff}</Legend>
          <Legend className="bg-[#FDF3FC] border border-[#F1C6EC]">{t.legendConstraint}</Legend>
          <Legend className="bg-ok-bg">{t.legendOpener}</Legend>
          <Legend className="bg-warn-bg border border-dashed border-[#D9874D]">{t.legendPending}</Legend>
          {editable ? <span className="ms-auto">{t.clickToEdit}</span> : null}
        </div>
      </div>

      <dialog
        ref={dialog}
        className="m-auto rounded-[14px] border border-line p-0 backdrop:bg-black/30 w-[min(360px,92vw)]"
        onClose={() => setEdit(null)}
      >
        {edit ? (
          <div dir="rtl" className="p-[18px] flex flex-col gap-3">
            <h2 className="m-0 text-[17px] font-extrabold">{t.edit.title(edit.row.name, edit.cell.dayLabel)}</h2>
            <div className="flex gap-2.5">
              <label className="flex-1 flex flex-col gap-1 text-xs font-semibold">
                {t.edit.start}
                <input type="time" value={start} onChange={(e) => setStart(e.target.value)} dir="ltr" className="h-[42px] border border-field rounded-lg px-2 text-base" />
              </label>
              <label className="flex-1 flex flex-col gap-1 text-xs font-semibold">
                {t.edit.end}
                <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} dir="ltr" className="h-[42px] border border-field rounded-lg px-2 text-base" />
              </label>
            </div>
            {error ? (
              <span role="alert" className="text-sm text-danger">
                {error}
              </span>
            ) : null}
            <button
              type="button"
              disabled={pending}
              onClick={() => run("hours")}
              className="h-11 border-0 rounded-[10px] bg-brand text-white font-bold cursor-pointer disabled:opacity-60"
            >
              {t.edit.save}
            </button>
            <div className="flex gap-2">
              <button type="button" disabled={pending} onClick={() => run("fixed")} className="flex-1 h-10 border border-field rounded-[10px] bg-white text-sm font-semibold cursor-pointer">
                {t.edit.fixed}
              </button>
              <button type="button" disabled={pending} onClick={() => run("off")} className="flex-1 h-10 border border-field rounded-[10px] bg-white text-sm font-semibold cursor-pointer">
                {t.edit.off}
              </button>
            </div>
            <button type="button" onClick={() => dialog.current?.close()} className="h-9 border-0 bg-transparent text-sm text-muted cursor-pointer">
              {t.edit.cancel}
            </button>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}

function Legend({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`w-3.5 h-3.5 rounded ${className}`} />
      {children}
    </span>
  );
}

const barColor = {
  default: "bg-[#DCE4FB] text-brand-dark",
  opener: "bg-[#CFEBDA] text-ok",
  constraint: "bg-[#F7D6F1] text-[#8E1F7E]",
  pending: "bg-[#FBE0CB] text-warn",
} as const;

/** Per-day bar chart: one bar per slot, first names stacked inside. */
export function CoverageChart({ tabs, days }: { tabs: string[]; days: Slot[][] }) {
  const [day, setDay] = useState(() => Math.max(0, days.findIndex((d) => d.some((s) => s.people.length))));
  const t = he.board;
  const slots = days[Math.max(0, day)] ?? [];
  const tallest = Math.max(1, ...slots.map((s) => s.people.length));
  return (
    <div id="coverage" className="bg-white border border-line rounded-[14px] p-[18px] flex flex-col gap-3.5 scroll-mt-4">
      <div className="flex justify-between items-center flex-wrap gap-2.5">
        <h2 className="m-0 text-[17px] font-extrabold">{t.coverageTitle}</h2>
        <div className="flex bg-line-soft rounded-[10px] p-[3px] gap-[3px]">
          {tabs.map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => setDay(i)}
              aria-pressed={i === day}
              className={`min-w-11 h-9 border-0 rounded-lg text-[13px] cursor-pointer ${i === day ? "bg-white text-ink font-bold" : "bg-transparent text-muted font-medium"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-[18px] flex-wrap text-xs text-muted items-center">
        <Legend className="bg-[#DCE4FB] border border-[#9FB2EE]">{t.legendDefault}</Legend>
        <Legend className="bg-[#F7D6F1] border border-[#DFA2D5]">{t.subConstraint}</Legend>
        <Legend className="bg-[#CFEBDA] border border-[#93CDA9]">{t.subOpener}</Legend>
        <Legend className="bg-[#FBE0CB] border border-[#E5A97C]">{t.subPending}</Legend>
      </div>
      <div dir="ltr" className="flex flex-col gap-1.5 overflow-x-auto">
        <div className="flex items-end gap-1 min-w-[560px]" style={{ height: tallest * 18 + 28 }}>
          {slots.map((s) => (
            <div key={s.start} className="flex-1 min-w-0 flex flex-col items-stretch justify-end gap-[3px]">
              <span className={`text-center text-[13px] font-extrabold ${s.short ? "text-danger" : "text-ink"}`}>{s.count}</span>
              <div
                className={`flex flex-col-reverse rounded-t-[5px] overflow-hidden ${s.short ? "outline-2 outline-dashed outline-danger outline-offset-1" : ""}`}
              >
                {s.people.map((p) => (
                  <span
                    key={p.userId + p.kind}
                    title={p.name}
                    className={`h-[18px] box-border border-t border-white text-[10.5px] font-semibold leading-[17px] text-center whitespace-nowrap overflow-hidden text-ellipsis px-0.5 ${barColor[p.kind]}`}
                  >
                    {p.name}
                  </span>
                ))}
                {s.people.length === 0 ? <span className="h-0.5 bg-danger" /> : null}
              </div>
            </div>
          ))}
        </div>
        <div className="flex gap-1 border-t border-field pt-1.5 min-w-[560px]">
          {slots.map((s) => (
            <span key={s.start} className="flex-1 min-w-0 text-center text-[11px] text-muted">
              {s.start}
            </span>
          ))}
        </div>
      </div>
      <span className="text-[13px] text-muted leading-normal">{t.coverageHint}</span>
    </div>
  );
}

/** Friday selection: a checkbox per candidate. */
export function FridayList({
  items,
  toggle,
}: {
  items: { userId: string; name: string; on: boolean; note: string; warn: boolean }[];
  toggle: (userId: string, on: boolean) => Promise<ActionState>;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col">
      {items.map((f) => (
        <label key={f.userId} className="flex items-center gap-2.5 min-h-9 text-sm">
          <input
            type="checkbox"
            checked={f.on}
            disabled={pending}
            onChange={(e) => {
              const on = e.target.checked;
              start(async () => setError((await toggle(f.userId, on))?.error ?? null));
            }}
            className="w-[18px] h-[18px] m-0 accent-brand"
          />
          <span className="grow font-semibold">{f.name}</span>
          <span className={`text-[11px] ${f.warn ? "text-warn" : "text-muted"}`}>{f.note}</span>
        </label>
      ))}
      {error ? (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export type SubCell = {
  date: string;
  dayLabel: string;
  friday: boolean;
  kind: "work" | "constraint" | "off" | "friday_request" | "friday_no";
  text: string;
  cls: string;
  start: string;
  end: string;
  flag: string;
};
export type SubRow = { userId: string; name: string; submitted: boolean; note: string | null; cells: SubCell[] };

type SetDay = (
  userId: string,
  date: string,
  kind: SubCell["kind"],
  start?: string,
  end?: string,
) => Promise<ActionState>;

/** Submissions overview: click an hour to edit it in a popup; click Friday to flip request/no. */
export function SubmissionsGrid({ heads, rows, setDay }: { heads: { name: string; date: string }[]; rows: SubRow[]; setDay: SetDay }) {
  const t = he.board;
  const s = he.submit;
  const dialog = useRef<HTMLDialogElement>(null);
  const [edit, setEdit] = useState<{ row: SubRow; cell: SubCell } | null>(null);
  const [mode, setMode] = useState<"work" | "constraint" | "off">("work");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const click = (row: SubRow, cell: SubCell) => {
    setError(null);
    if (cell.friday) {
      setBusy(row.userId + cell.date);
      startTransition(async () => {
        const res = await setDay(row.userId, cell.date, cell.kind === "friday_request" ? "friday_no" : "friday_request");
        setError(res?.error ?? null);
        setBusy(null);
      });
      return;
    }
    setEdit({ row, cell });
    setMode(cell.kind === "constraint" ? "constraint" : cell.kind === "off" ? "off" : "work");
    setStart(cell.start);
    setEnd(cell.end);
    dialog.current?.showModal();
  };
  const save = () => {
    if (!edit) return;
    startTransition(async () => {
      const res = await setDay(edit.row.userId, edit.cell.date, mode, start, end);
      if (res?.error) setError(res.error);
      else dialog.current?.close();
    });
  };
  const seg = (on: boolean) =>
    `flex-1 min-h-10 border-0 rounded-lg text-sm cursor-pointer ${on ? "bg-white text-ink font-bold shadow-[0_1px_2px_rgba(0,0,0,0.12)]" : "bg-transparent text-muted font-medium"}`;

  return (
    <section className="bg-white border border-line rounded-[14px] overflow-x-auto">
      <div className="min-w-[900px]">
        <div className="grid grid-cols-[170px_100px_repeat(6,minmax(0,1fr))] bg-[#FAFBFC] border-b border-line text-[13px] font-bold">
          <span className="px-3.5 py-2.5">{t.rep}</span>
          <span className="p-2.5" />
          {heads.map((h) => (
            <span key={h.date} className="p-2.5 border-r border-line">
              {h.name} <span className="font-normal text-muted">{h.date}</span>
            </span>
          ))}
        </div>
        {rows.map((r) => (
          <div key={r.userId} className="grid grid-cols-[170px_100px_repeat(6,minmax(0,1fr))] border-b border-[#EEF0F3] items-stretch text-[13px]">
            <span className="px-3.5 py-2 font-semibold text-sm self-center">{r.name}</span>
            <span className={`px-2.5 font-semibold self-center ${r.submitted ? "text-ok-strong" : "text-warn"}`}>
              {r.submitted ? `✓ ${t.submitted}` : t.notSubmitted}
            </span>
            {r.cells.map((c) => (
              <div key={c.date} className="border-r border-[#EEF0F3] p-[5px]">
                <button
                  type="button"
                  onClick={() => click(r, c)}
                  disabled={pending && busy === r.userId + c.date}
                  aria-label={`${r.name} ${c.dayLabel}: ${c.text}`}
                  className={`w-full h-full min-h-9 rounded-[7px] border border-transparent bg-transparent hover:bg-brand-tint hover:border-line cursor-pointer flex flex-col items-center justify-center disabled:opacity-50 ${c.cls}`}
                >
                  <span dir={c.kind === "work" || c.kind === "constraint" || /\d/.test(c.text) ? "ltr" : undefined}>{c.text}</span>
                  {c.flag ? <span className="text-[10px] font-semibold text-warn">{c.flag}</span> : null}
                </button>
              </div>
            ))}
            {r.note ? <span className="col-span-full px-3.5 pb-2 text-xs text-muted">“{r.note}”</span> : null}
          </div>
        ))}
        <div className="px-3.5 py-2.5 text-xs text-muted">{t.subHint}</div>
        {error && !edit ? (
          <div role="alert" className="px-3.5 pb-2.5 text-xs text-danger">
            {error}
          </div>
        ) : null}
      </div>

      <dialog ref={dialog} className="m-auto rounded-[14px] border border-line p-0 backdrop:bg-black/30 w-[min(380px,92vw)]" onClose={() => setEdit(null)}>
        {edit ? (
          <div dir="rtl" className="p-[18px] flex flex-col gap-3">
            <h2 className="m-0 text-[17px] font-extrabold">{t.edit.title(edit.row.name, edit.cell.dayLabel)}</h2>
            <div className="flex bg-line-soft rounded-[10px] p-[3px] gap-[3px]">
              {(["work", "constraint", "off"] as const).map((m) => (
                <button key={m} type="button" className={seg(mode === m)} onClick={() => setMode(m)}>
                  {s[m]}
                </button>
              ))}
            </div>
            {mode === "constraint" ? (
              <div className="flex gap-2.5">
                <label className="flex-1 flex flex-col gap-1 text-xs font-semibold">
                  {s.start}
                  <input type="time" value={start} onChange={(e) => setStart(e.target.value)} dir="ltr" className="h-[42px] border border-field rounded-lg px-2 text-base" />
                </label>
                <label className="flex-1 flex flex-col gap-1 text-xs font-semibold">
                  {s.end}
                  <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} dir="ltr" className="h-[42px] border border-field rounded-lg px-2 text-base" />
                </label>
              </div>
            ) : null}
            {error ? (
              <span role="alert" className="text-sm text-danger">
                {error}
              </span>
            ) : null}
            <button type="button" disabled={pending} onClick={save} className="h-11 border-0 rounded-[10px] bg-brand text-white font-bold cursor-pointer disabled:opacity-60">
              {t.subEditSave}
            </button>
            <button type="button" onClick={() => dialog.current?.close()} className="h-9 border-0 bg-transparent text-sm text-muted cursor-pointer">
              {t.edit.cancel}
            </button>
          </div>
        ) : null}
      </dialog>
    </section>
  );
}
