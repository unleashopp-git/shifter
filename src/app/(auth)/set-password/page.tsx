import { Suspense } from "react";
import { BrandName } from "@/components/ui";
import { getCurrentProfile } from "@/lib/auth";
import { firstName } from "@/lib/format";
import { he } from "@/messages/he";
import { SetPasswordForm } from "./set-password-form";

export const metadata = { title: "הגדרת סיסמה" };

export default function SetPasswordPage({ searchParams }: PageProps<"/set-password">) {
  return (
    <div className="flex-1 w-full max-w-[440px] mx-auto box-border flex flex-col px-6 pt-12 pb-7 gap-[22px]">
      <BrandName className="text-[15px]" />
      <Suspense fallback={<div className="h-[520px]" />}>
        <Content searchParams={searchParams} />
      </Suspense>
      <span className="mt-auto text-[13px] text-muted text-center leading-normal">{he.setPassword.linkValidity}</span>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/set-password">["searchParams"] }) {
  const [{ mode }, profile] = await Promise.all([searchParams, getCurrentProfile()]);
  const isInvite = mode !== "reset" && profile.status === "invited";
  const t = he.setPassword;

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold text-brand">{isInvite ? t.inviteKicker : t.resetKicker}</span>
        <h1 className="m-0 text-[26px] font-extrabold">
          {isInvite ? t.welcome(firstName(profile.full_name)) : t.resetTitle}
        </h1>
        <span className="text-sm text-muted leading-normal">{isInvite ? t.inviteIntro : t.resetIntro}</span>
      </div>
      <SetPasswordForm email={profile.email} />
    </>
  );
}
