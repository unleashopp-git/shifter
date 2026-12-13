import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SubmissionForm } from "@/components/schedule/submission-form";
import { StaffHeader } from "@/components/staff-header";
import { Loading } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { submissionProps, weekRange } from "@/lib/scheduling/submission";
import { loadWeek, resolveWeekStart } from "@/lib/scheduling/week";
import { createClient } from "@/lib/supabase/server";
import { he } from "@/messages/he";

export const metadata = { title: "הגשה בשם נציגה" };

export default function SubmitForPage(props: PageProps<"/board/submit/[userId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/board/submit/[userId]">) {
  const [{ userId }, sp] = await Promise.all([params, searchParams]);
  const me = await requireStaff();
  const supabase = await createClient();
  const weekStart = resolveWeekStart(sp.week);
  const b = await loadWeek(supabase, weekStart);
  const user = b.profiles.find((p) => p.id === userId);
  if (!user || !b.week) notFound();
  const back = `/board?week=${weekStart}`;

  return (
    <>
      <StaffHeader profile={me} active="board" />
      <main className="w-full max-w-[480px] mx-auto p-5 flex flex-col gap-3">
        <span className="text-[13px] text-muted">
          <Link href={back}>{he.board.title(weekRange(b.dates))}</Link> › {he.submit.titleFor(user.full_name)}
        </span>
        <h1 className="m-0 text-2xl font-extrabold">{he.submit.titleFor(user.full_name)}</h1>
        {b.week.status !== "open" ? (
          <p className="m-0 text-sm text-danger">{he.submit.closed}</p>
        ) : (
          <SubmissionForm {...submissionProps(b, user)} key={String(b.submissions.find((s) => s.user_id === userId)?.submitted_at)} />
        )}
        <Link href={back} className="text-sm font-semibold">
          {he.submit.back}
        </Link>
      </main>
    </>
  );
}
