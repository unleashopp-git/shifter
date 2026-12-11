import Link from "next/link";
import { Suspense } from "react";
import { Loading, Notice } from "@/components/ui";
import { getCurrentProfile } from "@/lib/auth";
import { firstName, uniformHours } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { RepDefault } from "@/lib/types";
import { he } from "@/messages/he";
import { signOut } from "../../(auth)/actions";
import { PasswordForm, ProfileForm } from "./profile-forms";

export const metadata = { title: "הפרופיל שלי" };

export default function ProfilePage({ searchParams }: PageProps<"/profile">) {
  return (
    <div className="w-full max-w-[480px] mx-auto flex flex-col min-h-full">
      <header className="bg-white border-b border-line px-5 py-3.5 flex items-center gap-2.5">
        <Link
          href="/"
          aria-label={he.nav.back}
          className="w-11 h-11 border border-line rounded-xl flex items-center justify-center"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#161A23" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M9 6l6 6-6 6"></path>
          </svg>
        </Link>
        <h1 className="m-0 text-xl font-extrabold">{he.profile.title}</h1>
      </header>
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/profile">["searchParams"] }) {
  const [{ email: emailParam }, profile] = await Promise.all([searchParams, getCurrentProfile()]);
  const supabase = await createClient();
  const { data } = await supabase.from("rep_defaults").select("*").eq("user_id", profile.id).order("weekday");
  const defaults = (data ?? []) as RepDefault[];
  const t = he.profile;
  const hours = uniformHours(defaults);

  return (
    <main className="p-5 flex flex-col gap-3.5">
      {emailParam === "changed" ? <Notice kind="ok">{he.userEdit.emailChanged}</Notice> : null}

      <div className="flex items-center gap-3.5">
        <div className="w-16 h-16 rounded-full bg-brand-soft text-brand text-[26px] font-extrabold flex items-center justify-center">
          {firstName(profile.full_name).charAt(0) || "?"}
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-lg font-extrabold">{profile.full_name}</span>
          <span className="text-[13px] text-muted">
            {he.roles[profile.role]} · {t.fullTime}
          </span>
        </div>
      </div>

      <ProfileForm profile={profile}>
        {profile.role !== "admin" ? (
          <section className="bg-white border border-line rounded-[14px] p-4 flex flex-col gap-2">
            <h2 className="m-0 text-base font-extrabold">{t.myHours}</h2>
            {hours ? (
              <div className="flex justify-between text-sm">
                <span>{t.sunThu}</span>
                <b dir="ltr">{hours}</b>
              </div>
            ) : (
              defaults.map((d) => (
                <div key={d.weekday} className="flex justify-between text-sm">
                  <span>{he.days[d.weekday]}</span>
                  <b dir="ltr">
                    {d.start_time.slice(0, 5)}–{d.end_time.slice(0, 5)}
                  </b>
                </div>
              ))
            )}
            <div className="flex justify-between text-sm">
              <span>{t.friday}</span>
              <b>{he.fridayShort[profile.friday_mode]}</b>
            </div>
            <span className="text-xs text-muted">{t.hoursHint}</span>
          </section>
        ) : null}
      </ProfileForm>

      <PasswordForm />

      <form action={signOut} className="flex">
        <button type="submit" className="grow h-11 border-0 bg-transparent text-danger text-sm font-semibold cursor-pointer">
          {t.signOut}
        </button>
      </form>
    </main>
  );
}
