import Link from "next/link";
import { Suspense } from "react";
import { StaffHeader } from "@/components/staff-header";
import { Loading } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { uniformHours } from "@/lib/format";
import { getDefaults, getScheduledProfiles, getSettings } from "@/lib/scheduling/data";
import { createClient } from "@/lib/supabase/server";
import { he } from "@/messages/he";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "הגדרות" };

export default function SettingsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const me = await requireStaff();
  const supabase = await createClient();
  const [settings, reps] = await Promise.all([getSettings(supabase), getScheduledProfiles(supabase)]);
  const defaults = await getDefaults(supabase, reps.map((r) => r.id));
  const t = he.settings;

  const rows = reps.map((p) => {
    const d = defaults.filter((x) => x.user_id === p.id);
    return {
      id: p.id,
      name: p.full_name || p.email,
      week: uniformHours(d) ?? (d.length ? he.profile.variesByDay : `${settings.default_start}–${settings.default_end}`),
      fri: he.fridayShort[p.friday_mode],
      role: p.is_fixed_opener ? t.openerRole : p.friday_mode === "fixed_opener" ? t.fridayOpenerRole : t.repRole,
      special: p.is_fixed_opener || p.friday_mode === "fixed_opener",
    };
  });

  return (
    <>
      <StaffHeader profile={me} active="settings" />
      <main className="max-w-[1280px] w-full box-border mx-auto px-7 py-6 flex flex-col gap-[18px]">
        <SettingsForm settings={settings} isAdmin={me.role === "admin"} key={JSON.stringify(settings)}>
          <section className="bg-white border border-line rounded-[14px] p-[18px] flex flex-col gap-3">
            <h2 className="m-0 text-[17px] font-extrabold">{t.reps}</h2>
            <span className="text-[13px] text-muted">{t.repsHint(reps.filter((r) => r.status === "active").length)}</span>
            <div className="overflow-x-auto">
              <div className="min-w-[520px] flex flex-col gap-1.5">
                <div className="grid grid-cols-4 text-xs text-muted px-2.5">
                  <span>{t.colName}</span>
                  <span>{t.colWeek}</span>
                  <span>{t.colFri}</span>
                  <span>{t.colRole}</span>
                </div>
                {rows.map((r) => (
                  <Link
                    key={r.id}
                    href={`/users/${r.id}`}
                    className="grid grid-cols-4 items-center text-sm border border-line rounded-[10px] px-2.5 py-[9px] no-underline !text-ink hover:bg-brand-tint"
                  >
                    <span className="font-bold">{r.name}</span>
                    <span dir="ltr" className="text-right">{r.week}</span>
                    <span className="text-muted text-[13px]">{r.fri}</span>
                    <span className={`text-[13px] font-semibold ${r.special ? "text-ok-strong" : "text-muted"}`}>{r.role}</span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        </SettingsForm>
      </main>
    </>
  );
}
