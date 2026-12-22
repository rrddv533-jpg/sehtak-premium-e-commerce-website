"use client";
import { useActionState } from "react";
import { setPref, staffLogin, verifyMfa } from "@/app/admin/actions/auth";
import { useAdmin } from "./kit";

export function LoginForm() {
  const { L } = useAdmin(), [s, act, busy] = useActionState(staffLogin, null);
  return (
    <form action={act} className="grid gap-4">
      <div><label htmlFor="e" className="mb-1 block font-semibold">{L("Email", "البريد الإلكتروني")}</label><input id="e" name="email" type="email" required autoComplete="username" dir="ltr" className="in" /></div>
      <div><label htmlFor="p" className="mb-1 block font-semibold">{L("Password", "كلمة المرور")}</label><input id="p" name="password" type="password" required autoComplete="current-password" dir="ltr" className="in" /></div>
      {s && !s.ok && <p role="alert" className="font-semibold text-(--bad)">{L(s.en, s.ar)}</p>}
      <button className="b b-main" disabled={busy} data-testid="staff-signin">{L("Sign in", "تسجيل الدخول")}</button>
    </form>
  );
}
export function VerifyForm() {
  const { L } = useAdmin(), [s, act, busy] = useActionState(verifyMfa, null);
  return (
    <form action={act} className="grid gap-4">
      <div><label htmlFor="c" className="mb-1 block font-semibold">{L("Code from your authenticator app, or a recovery code", "الرمز من تطبيق المصادقة، أو رمز استرداد")}</label><input id="c" name="code" required autoFocus autoComplete="one-time-code" dir="ltr" className="in !text-xl tracking-[0.2em]" /></div>
      {s && !s.ok && <p role="alert" className="font-semibold text-(--bad)">{L(s.en, s.ar)}</p>}
      <button className="b b-main" disabled={busy}>{L("Continue", "متابعة")}</button>
    </form>
  );
}
export function LangSwitch({ className = "link soft" }: { className?: string }) {
  const { l } = useAdmin();
  return <button type="button" className={className} lang={l === "ar" ? "en" : "ar"} onClick={() => setPref("lang", l === "ar" ? "en" : "ar")}>{l === "ar" ? "English" : "العربية"}</button>;
}
