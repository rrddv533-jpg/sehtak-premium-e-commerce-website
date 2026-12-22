"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { forgot, login, register, resetPassword, type AccState } from "@/app/actions/account";
import type { Key } from "@/content/dictionary";
import { Field, Trap } from "../site/form";
import { useI18n } from "../site/i18n";

const useAuth = (action: (s: AccState, f: FormData) => Promise<AccState>) => {
  const { t, locale } = useI18n();
  const [s, act, busy] = useActionState(action, {});
  const [keep, setKeep] = useState<Record<string, string>>({});
  const code: Key | null = s.ok === false ? ({ bad: "acc.err.bad", exists: "acc.err.exists", short: "acc.err.short", weak: "acc.err.weak", rate: "acc.err.rate", expired: "acc.resetBad" } as Record<string, Key>)[s.code ?? ""] ?? "acc.err.fields" : null;
  return {
    s, busy, hidden: <input type="hidden" name="locale" value={locale} />, note: code && <p role="alert" className="font-semibold text-alert">{t(code)}</p>,
    form: { action: act, noValidate: true, onSubmit: (e: React.FormEvent<HTMLFormElement>) => setKeep(Object.fromEntries([...new FormData(e.currentTarget)].filter(([k]) => k !== "password").map(([k, v]) => [k, String(v)]))) },
    val: (k: string) => ({ defaultValue: keep[k] }), err: (k: string, m: Key) => (s.fields?.includes(k) ? t(m) : undefined),
  };
};

export function SignIn({ next }: { next?: string }) {
  const { t, href } = useI18n();
  const f = useAuth(login);
  return (
    <form {...f.form} className="grid max-w-[30rem] gap-5">{f.hidden}{next && <input type="hidden" name="next" value={next} />}
      <Field name="email" label={t("acc.email")} type="email" autoComplete="email" dir="ltr" {...f.val("email")} /><Field name="password" label={t("acc.password")} type="password" autoComplete="current-password" dir="ltr" />
      {f.note}<button className="btn btn-dark" disabled={f.busy} data-testid="signin">{t("acc.signin")}</button>
      <div className="flex flex-wrap justify-between gap-x-6"><Link className="link py-2" href={`${href("/account")}?mode=register${next ? `&next=${encodeURIComponent(next)}` : ""}`}>{t("acc.toRegister")}</Link><Link className="link py-2" href={href("/forgot")}>{t("acc.forgot")}</Link></div>
    </form>
  );
}
export function Register({ next, invite }: { next?: string; invite?: string }) {
  const { t, href } = useI18n();
  const f = useAuth(register);
  return (
    <form {...f.form} className="grid max-w-[30rem] gap-5"><Trap />{f.hidden}{next && <input type="hidden" name="next" value={next} />}
      <Field name="name" label={t("acc.name")} autoComplete="name" error={f.err("name", "checkout.err.name")} {...f.val("name")} /><Field name="phone" label={t("checkout.phone")} type="tel" inputMode="tel" autoComplete="tel" dir="ltr" hint={t("checkout.phoneHint")} error={f.err("phone", "checkout.err.phone")} {...f.val("phone")} />
      <Field name="email" label={t("acc.email")} type="email" autoComplete="email" dir="ltr" error={f.err("email", "common.required")} {...f.val("email")} /><Field name="password" label={t("acc.password")} type="password" autoComplete="new-password" dir="ltr" hint={t("acc.passwordHint")} error={f.err("password", f.s.code === "weak" ? "acc.err.weak" : "acc.err.short")} />
      {invite !== undefined && <Field name="ref" label={t("acc.inviteCode")} optional dir="ltr" maxLength={8} {...(invite ? { defaultValue: invite } : f.val("ref"))} />}
      <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" name="consent" className="size-5 shrink-0 accent-ink" />{t("acc.consent")}</label>
      {f.note}<button className="btn btn-dark" disabled={f.busy} data-testid="register">{t("acc.register")}</button>
      <Link className="link justify-self-start py-2" href={`${href("/account")}${next ? `?next=${encodeURIComponent(next)}` : ""}`}>{t("acc.toSignin")}</Link>
    </form>
  );
}
export function Forgot() {
  const { t } = useI18n();
  const f = useAuth(forgot);
  if (f.s.ok) return <p role="status" className="frame max-w-[34rem] p-6 text-xl font-bold">{t("acc.forgotDone")}</p>;
  return <form {...f.form} className="grid max-w-[30rem] gap-5">{f.hidden}<Field name="email" label={t("acc.email")} type="email" autoComplete="email" dir="ltr" {...f.val("email")} />{f.note}<button className="btn btn-dark" disabled={f.busy}>{t("acc.forgotSend")}</button></form>;
}
export function Reset({ token }: { token: string }) {
  const { t, href } = useI18n();
  const f = useAuth(resetPassword);
  if (f.s.ok) return <div role="status" className="grid gap-5"><p className="text-xl font-bold">{t("acc.resetDone")}</p><Link href={href("/account")} className="btn btn-dark justify-self-start">{t("acc.signin")}</Link></div>;
  return <form {...f.form} className="grid max-w-[30rem] gap-5"><input type="hidden" name="token" value={token} /><Field name="password" label={t("acc.password")} type="password" autoComplete="new-password" dir="ltr" hint={t("acc.passwordHint")} error={f.err("password", f.s.code === "weak" ? "acc.err.weak" : "acc.err.short")} />{f.note}<button className="btn btn-dark" disabled={f.busy}>{t("acc.resetSave")}</button></form>;
}
