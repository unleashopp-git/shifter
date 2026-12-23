import { Suspense } from "react";
import { CalendarLogo } from "@/components/ui";
import { he } from "@/messages/he";
import { LoginForm } from "./login-form";

export const metadata = { title: "כניסה למערכת" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="flex-1 w-full max-w-[440px] mx-auto box-border flex flex-col px-6 pt-14 pb-7 gap-7">
      <div className="flex flex-col items-center gap-2.5">
        <CalendarLogo />
        <h1 className="m-0 text-2xl font-extrabold">{he.app.name}</h1>
        <span className="text-sm text-muted">{he.app.tagline}</span>
      </div>

      <Suspense fallback={<div className="h-[340px]" />}>
        <LoginFormWithError searchParams={searchParams} />
      </Suspense>

      <span className="mt-auto text-[13px] text-muted text-center leading-normal">{he.login.noSignup}</span>
    </div>
  );
}

async function LoginFormWithError({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { error } = await searchParams;
  const message = error === "disabled" ? he.login.disabled : error === "link" ? he.login.linkInvalid : undefined;
  return <LoginForm initialError={message} startInForgot={error === "link"} />;
}
