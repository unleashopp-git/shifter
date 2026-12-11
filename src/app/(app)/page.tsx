import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { getCurrentProfile, isStaff } from "@/lib/auth";
import { firstName } from "@/lib/format";
import { he } from "@/messages/he";

export default function HomePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const profile = await getCurrentProfile();
  if (isStaff(profile)) redirect("/users");

  // Rep home. The weekly submission screen replaces this in stage 3.
  return (
    <main className="w-full max-w-[480px] mx-auto p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="m-0 text-[22px] font-extrabold">{he.home.hello(firstName(profile.full_name))}</h1>
        <Link
          href="/profile"
          aria-label={he.nav.myProfile}
          className="w-10 h-10 rounded-full bg-brand-soft font-bold flex items-center justify-center no-underline"
        >
          {firstName(profile.full_name).charAt(0) || "?"}
        </Link>
      </div>
      <section className="bg-white border border-line rounded-[14px] p-4 flex flex-col gap-3">
        <span className="text-sm text-muted">{he.home.comingSoon}</span>
        <Link href="/profile" className="text-sm font-semibold">
          {he.home.toProfile}
        </Link>
      </section>
    </main>
  );
}
