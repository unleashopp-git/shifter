import { redirect } from "next/navigation";
import { Suspense } from "react";
import { RepHeader } from "@/components/rep-header";
import { SubmissionForm } from "@/components/schedule/submission-form";
import { Loading } from "@/components/ui";
import { getCurrentProfile, isStaff } from "@/lib/auth";
import { repHeaderData } from "@/lib/scheduling/rep";
import { submissionProps } from "@/lib/scheduling/submission";
import { dayMonth } from "@/lib/scheduling/time";
import { loadWeek } from "@/lib/scheduling/week";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Week } from "@/lib/types";
import { he } from "@/messages/he";

export default function HomePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const me = await getCurrentProfile();
  if (isStaff(me)) redirect("/board");

  const supabase = await createClient();
  const [header, { data: week }] = await Promise.all([
    repHeaderData(supabase, me),
    supabase.from("weeks").select("*").eq("status", "open").order("start_date").limit(1).maybeSingle<Week>(),
  ]);
  const t = he.submit;

  return (
    <div className="w-full max-w-[480px] mx-auto min-h-full flex flex-col">
      <RepHeader profile={me} active="submit" {...header} />
      <main className="p-5 flex flex-col gap-3">
        {week ? (
          <Submission me={me} week={week} />
        ) : (
          <section className="bg-white border border-line rounded-[14px] p-4 flex flex-col gap-1.5">
            <span className="font-bold">{t.noneOpen}</span>
            <span className="text-sm text-muted">{t.noneOpenHint}</span>
          </section>
        )}
      </main>
    </div>
  );
}

async function Submission({ me, week }: { me: Profile; week: Week }) {
  const supabase = await createClient();
  const b = await loadWeek(supabase, week.start_date);
  const t = he.submit;
  const props = submissionProps(b, me);
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-2xl font-extrabold">{t.title}</h1>
        <span className="text-sm text-muted">
          {he.daysShort[0]} {dayMonth(b.dates[0])} – {he.daysShort[5]} {dayMonth(b.dates[5])}
        </span>
      </div>
      <div className="flex items-center gap-2 bg-warn-bg text-warn rounded-[10px] px-3 py-2.5 text-[13px] font-medium">
        {t.closesManual}
      </div>
      <span className="text-[13px] text-muted leading-normal">{t.intro}</span>
      <SubmissionForm {...props} key={`${props.submittedAt}`} />
    </>
  );
}
