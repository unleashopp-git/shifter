"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Role, Status } from "@/lib/types";
import { he } from "@/messages/he";

export type UserRow = {
  id: string;
  name: string;
  email: string;
  role: Role;
  isOpener: boolean;
  isFridayOpener: boolean;
  hours: string;
  status: Status;
  editable: boolean;
};

export const statusStyle: Record<Status, string> = {
  active: "bg-ok-bg text-ok",
  invited: "bg-warn-bg text-warn",
  disabled: "bg-line-soft text-muted",
};

function roleLabel(u: UserRow) {
  const parts: string[] = [he.roles[u.role]];
  if (u.isOpener) parts.push(he.users.opener);
  else if (u.isFridayOpener) parts.push(he.users.fridayOpener);
  return parts.join(" · ");
}

const control = "h-[42px] border border-field rounded-[10px] px-2.5 text-sm bg-white";
const cols = "grid grid-cols-6 gap-2";

export function UsersTable({ rows }: { rows: UserRow[] }) {
  const [q, setQ] = useState("");
  const [role, setRole] = useState<"" | Role>("");
  const [status, setStatus] = useState<"" | Status>("");
  const t = he.users;

  const counts = useMemo(
    () => ({
      active: rows.filter((r) => r.status === "active").length,
      invited: rows.filter((r) => r.status === "invited").length,
      disabled: rows.filter((r) => r.status === "disabled").length,
    }),
    [rows],
  );

  const filtered = rows.filter((r) => {
    const needle = q.trim().toLowerCase();
    if (needle && !r.name.toLowerCase().includes(needle) && !r.email.includes(needle)) return false;
    if (role && r.role !== role) return false;
    if (status && r.status !== status) return false;
    return true;
  });

  return (
    <section className="flex-[999_1_640px] min-w-0 flex flex-col gap-3.5">
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="m-0 text-2xl font-extrabold grow">{t.title}</h1>
        <span className="bg-ok-bg text-ok rounded-full px-3 py-1 text-[13px] font-semibold">{t.activeCount(counts.active)}</span>
        {counts.invited > 0 ? (
          <span className="bg-warn-bg text-warn rounded-full px-3 py-1 text-[13px] font-semibold">{t.invitedCount(counts.invited)}</span>
        ) : null}
        {counts.disabled > 0 ? (
          <span className="bg-line-soft text-muted rounded-full px-3 py-1 text-[13px] font-semibold">{t.disabledCount(counts.disabled)}</span>
        ) : null}
      </div>

      <div className="flex gap-2.5 flex-wrap">
        <label htmlFor="userSearch" className="sr-only">{t.search}</label>
        <input
          id="userSearch"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.searchPlaceholder}
          className={`${control} flex-[1_1_240px] px-3`}
        />
        <select aria-label={t.filterRole} value={role} onChange={(e) => setRole(e.target.value as Role | "")} className={control}>
          <option value="">{t.allRoles}</option>
          <option value="rep">{he.roles.rep}</option>
          <option value="manager">{he.roles.manager}</option>
          <option value="admin">{he.roles.admin}</option>
        </select>
        <select aria-label={t.filterStatus} value={status} onChange={(e) => setStatus(e.target.value as Status | "")} className={control}>
          <option value="">{t.allStatuses}</option>
          <option value="active">{he.statusFilter.active}</option>
          <option value="invited">{he.statusFilter.invited}</option>
          <option value="disabled">{he.statusFilter.disabled}</option>
        </select>
      </div>

      <div className="bg-white border border-line rounded-[14px] overflow-x-auto">
        <div className="min-w-[760px]">
          <div className={`${cols} px-4 py-2.5 bg-[#FAFBFC] border-b border-line text-xs font-bold text-muted`}>
            <span>{t.colName}</span>
            <span>{t.colEmail}</span>
            <span>{t.colRole}</span>
            <span>{t.colHours}</span>
            <span>{t.colStatus}</span>
            <span></span>
          </div>
          {filtered.length === 0 ? <div className="px-4 py-6 text-sm text-muted">{t.empty}</div> : null}
          {filtered.map((u) => (
            <div key={u.id} className={`${cols} items-center px-4 py-2.5 border-b border-line-soft text-sm`}>
              <span className="font-bold">{u.name || "—"}</span>
              <span dir="ltr" className="text-muted text-[13px] text-right overflow-hidden text-ellipsis">{u.email}</span>
              <span className="text-[13px]">{roleLabel(u)}</span>
              <span dir="ltr" className="text-[13px] text-muted text-right">{u.hours}</span>
              <span>
                <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${statusStyle[u.status]}`}>{he.status[u.status]}</span>
              </span>
              {u.editable ? (
                <Link href={`/users/${u.id}`} className="text-[13px] font-semibold text-left">{t.edit}</Link>
              ) : (
                <span />
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
