"use client";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { applyWholesale, findOrder, requestArea, sendContact, type FormState } from "@/app/actions/public";
import type { Key } from "@/content/dictionary";
import type { PublicDistrict } from "@/lib/catalog";
import { weekdayName } from "@/lib/dates";
import { useCart } from "../site/cart-store";
import { Field, Trap } from "../site/form";
import { useI18n } from "../site/i18n";
import { track } from "../site/track";
import { WAYS_LIST } from "./ways";

const useForm = <S extends FormState>(action: (s: S, f: FormData) => Promise<S>) => {
  const { t } = useI18n();
  const [s, act, busy] = useActionState(action as (s: Awaited<S>, f: FormData) => Promise<S>, {} as Awaited<S>);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (s.fields?.length) ref.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [s]);
  const err = (k: string, msg?: Key) => (s.fields?.includes(k) ? t(msg ?? ({ phone: "checkout.err.phone", branches: "ws.branchesError", email: "ws.emailError" } as Record<string, Key>)[k] ?? "common.required") : undefined);
  const note = s.ok === false && <p role="alert" className="font-semibold text-alert">{t(s.code === "rate" ? "checkout.fail.rate" : s.code === "fields" ? "checkout.fail.invalid" : "track.none")}</p>;
  // React clears uncontrolled fields after an action; keep what the visitor typed when something needs fixing.
  const [keep, setKeep] = useState<Record<string, string>>({});
  const onSubmit = () => { const f = new FormData(ref.current!); setKeep(Object.fromEntries([...f].map(([k, v]) => [k, String(v)]))); };
  return { s, act, busy, ref, err, note, onSubmit, val: (k: string) => ({ defaultValue: keep[k] }) };
};
const Done = ({ children }: { children: React.ReactNode }) => <p role="status" className="frame p-6 text-xl font-bold tracking-[-0.02em] rtl:tracking-normal">{children}</p>;
const PHONE = { type: "tel", inputMode: "tel" as const, autoComplete: "tel", dir: "ltr" };

export function ContactForm() {
  const { t } = useI18n();
  const f = useForm(sendContact);
  if (f.s.ok) return <Done>{t("common.sent")}</Done>;
  return (
    <form ref={f.ref} action={f.act} onSubmit={f.onSubmit} noValidate className="grid gap-5"><Trap />
      <div className="grid gap-5 sm:grid-cols-2"><Field name="name" label={t("contact.name")} autoComplete="name" error={f.err("name")} {...f.val("name")} /><Field name="phone" label={t("checkout.phone")} {...PHONE} error={f.err("phone")} {...f.val("phone")} /></div>
      <Field name="topic" label={t("contact.topic")} optional maxLength={120} {...f.val("topic")} /><Field name="message" label={t("contact.message")} area maxLength={2000} error={f.err("message")} {...f.val("message")} />
      {f.note}<button className="btn btn-dark justify-self-start" disabled={f.busy}>{t("common.send")}</button>
    </form>
  );
}

export function TrackForm() {
  const { t, href } = useI18n();
  const router = useRouter();
  const f = useForm(findOrder);
  useEffect(() => { if (f.s.token) router.push(href(`/order/${f.s.token}`)); }, [f.s.token, router, href]);
  return (
    <form ref={f.ref} action={f.act} onSubmit={f.onSubmit} noValidate className="grid max-w-[34rem] gap-5">
      <Field name="number" label={t("order.number")} dir="ltr" placeholder="STK-0001" autoCapitalize="characters" error={f.err("number")} {...f.val("number")} />
      <Field name="phone" label={t("checkout.phone")} {...PHONE} hint={t("checkout.phoneHint")} error={f.err("phone")} {...f.val("phone")} />
      {f.note}<button className="btn btn-dark" disabled={f.busy || !!f.s.token}>{t("track.submit")}</button>
    </form>
  );
}

export function AreaForm({ area = "" }: { area?: string }) {
  const { t } = useI18n();
  const f = useForm(requestArea);
  if (f.s.ok) return <Done>{t("common.sent")}</Done>;
  return (
    <form ref={f.ref} action={f.act} onSubmit={f.onSubmit} noValidate className="grid gap-5"><Trap />
      <Field name="area" label={t("del.area")} error={f.err("area")} {...f.val("area")} key={`a${area}${f.s.at ?? 0}`} defaultValue={area || f.val("area").defaultValue} />
      <div className="grid gap-5 sm:grid-cols-2"><Field name="name" label={t("contact.name")} optional autoComplete="name" {...f.val("name")} /><Field name="phone" label={t("checkout.phone")} {...PHONE} error={f.err("phone")} {...f.val("phone")} /></div>
      {f.note}<button className="btn btn-light justify-self-start" disabled={f.busy}>{t("del.request")}</button>
    </form>
  );
}

const TYPES = ["gym", "cafe", "restaurant", "supermarket", "university", "hotel", "office", "sports", "distributor", "other"] as const;

export function WholesaleForm() {
  const { t, locale } = useI18n();
  const f = useForm(applyWholesale);
  useEffect(() => { if (f.s.ok) track("wholesale_application"); }, [f.s.ok]);
  if (f.s.ok) return <Done>{t("ws.done")}</Done>;
  const sel = (name: string, label: Key, opts: [string, Key][]) => (
    <div><label htmlFor={`f-${name}`} className="mb-1.5 block font-semibold">{t(label)}</label><select key={f.s.at ?? 0} id={`f-${name}`} name={name} className="field" aria-invalid={!!f.err(name)} defaultValue={f.val(name).defaultValue ?? ""}><option value="">—</option>{opts.map(([v, k]) => <option key={v} value={v}>{t(k)}</option>)}</select>{f.err(name) && <p className="mt-1.5 text-[0.95rem] font-semibold text-alert">{f.err(name)}</p>}</div>
  );
  const fld = (name: string, label: Key, p: Partial<React.ComponentProps<typeof Field>> = {}) => <Field name={name} label={t(label)} error={f.err(name)} {...p} {...f.val(name)} />;
  return (
    <form ref={f.ref} action={f.act} onSubmit={f.onSubmit} noValidate className="grid gap-5 sm:grid-cols-2"><Trap /><input type="hidden" name="locale" value={locale} />
      {fld("fullName", "ws.fullName", { autoComplete: "name" })}{fld("company", "ws.company", { autoComplete: "organization" })}
      {sel("businessType", "ws.type", TYPES.map((x) => [x, `ws.type.${x}` as Key]))}{sel("partnershipType", "ws.partnership", WAYS_LIST.map((x) => [x, `ws.${x}` as Key]))}
      {fld("phone", "ws.phone", PHONE)}{fld("email", "ws.email", { type: "email", autoComplete: "email", dir: "ltr", optional: true })}
      {fld("instagram", "ws.instagram", { optional: true, dir: "ltr" })}{fld("city", "ws.city")}
      {fld("district", "ws.district", { optional: true })}{fld("branches", "ws.branches", { optional: true, inputMode: "numeric" })}
      <Field name="monthlyDemand" label={t("ws.demand")} optional className="sm:col-span-2" {...f.val("monthlyDemand")} />
      <label className="flex min-h-12 cursor-pointer items-center gap-3 sm:col-span-2"><input type="checkbox" name="hasRefrigeration" className="size-5 accent-ink" defaultChecked={f.val("hasRefrigeration").defaultValue === "on"} />{t("ws.fridge")}</label>
      <Field name="message" label={t("ws.message")} optional area maxLength={2000} className="sm:col-span-2" {...f.val("message")} />
      <div className="grid gap-4 sm:col-span-2">{f.note}<button className="btn btn-dark justify-self-start" disabled={f.busy} data-testid="ws-submit">{t("ws.submit")}</button></div>
    </form>
  );
}

const fold = (s: string) => s.toLowerCase().replace(/[\u064b-\u065f'’`\-]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\bal\s?/g, "").replace(/\s+/g, " ").trim();
export function AreaCheck({ districts }: { districts: PublicDistrict[] }) {
  const { t, iqd, locale } = useI18n();
  const { setDistrict, districtId } = useCart();
  const [q, setQ] = useState("");
  const hits = useMemo(() => { const k = fold(q); return k ? districts.filter((d) => fold(`${d.name} ${d.altName}`).includes(k)).slice(0, 6) : []; }, [q, districts]);
  const [chosen, choose] = useState<PublicDistrict | null>(null);
  const open = districts.filter((d) => d.active), later = districts.filter((d) => !d.active);
  const pick = (d: PublicDistrict) => { choose(d); setQ(d.name); if (d.active) setDistrict(d.id); };
  const detail = (d: PublicDistrict) => (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
      {([["del.fee", d.fee ? iqd(d.fee) : t("common.free")], ["del.min", d.minOrder ? iqd(d.minOrder) : t("del.none")], ...(d.freeThreshold ? [["del.free", iqd(d.freeThreshold)]] : []), ["del.days", d.days.length === 7 ? "7/7" : d.days.map((x) => weekdayName(x, locale)).join(locale === "ar" ? "، " : ", ")]] as [Key, string][]).map(([k, v]) => <div key={k}><dt className="soft text-[0.95rem]">{t(k)}</dt><dd className="font-bold">{v}</dd></div>)}
    </dl>
  );
  return (
    <>
      <div data-tone="light" className="wrap grid gap-8 border-t-2 bg-paper py-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16 lg:py-14">
        <div>
          <label htmlFor="area-q" className="mb-2 block text-xl font-bold">{t("del.check")}</label>
          <input id="area-q" type="search" className="field !min-h-16 !text-lg" value={q} autoComplete="off" onChange={(e) => { setQ(e.target.value); choose(null); }} placeholder={t("del.area")} data-testid="area-search" />
          {!chosen && hits.length > 0 && <ul className="mt-2 rounded-tag border-2 border-ink bg-white">{hits.map((d) => <li key={d.id} className="not-last:border-b-2 border-mist"><button type="button" onClick={() => pick(d)} className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-start hover:bg-mist"><span className="font-semibold">{d.name} <span className="soft font-normal">{d.altName}</span></span><span className="text-[0.95rem]">{t(d.active ? "del.open" : "del.soon")}</span></button></li>)}</ul>}
        </div>
        <div role="status" className="min-h-24">
          {chosen ? <><p className="display d-md">{t(chosen.active ? "del.yes" : "del.no", { name: chosen.name })}</p>{chosen.active ? <div className="mt-6">{detail(chosen)}{(chosen.eta || chosen.notes) && <p className="mt-4">{[chosen.eta, chosen.notes].filter(Boolean).join(". ")}</p>}</div> : <a href="#interest" className="btn btn-dark mt-6">{t("del.request")}</a>}</> : q.trim() && !hits.length ? <><p className="display d-md">{t("del.unknown")}</p><a href="#interest" className="btn btn-dark mt-6">{t("del.request")}</a></> : null}
        </div>
      </div>
      <div data-tone="light" className="wrap bg-paper pb-16 lg:pb-24">
        {open.length > 0 && <><h2 className="display d-md border-t-2 pt-6 pb-5">{t("del.open")}</h2><ul className="border-t-2">{open.map((d) => <li key={d.id} className="grid gap-4 border-b-2 py-4 lg:grid-cols-[1fr_2fr_auto] lg:items-center lg:gap-10"><span className="text-2xl font-bold tracking-[-0.03em] rtl:tracking-normal">{d.name}</span>{detail(d)}<button type="button" aria-pressed={districtId === d.id} className={`btn ${districtId === d.id ? "btn-dark" : "btn-line"} lg:min-w-32`} onClick={() => setDistrict(districtId === d.id ? null : d.id)}>{t(districtId === d.id ? "subs.chosen" : "subs.choose")}</button></li>)}</ul></>}
        {later.length > 0 && <><h2 className="display d-md pt-14 pb-5">{t("del.soon")}</h2><ul className="flex flex-wrap gap-2">{later.map((d) => <li key={d.id} className="rounded-tag border-2 border-silver px-3 py-1.5 font-semibold">{d.name}</li>)}</ul></>}
      </div>
      <section id="interest" data-tone="dark" className="sect wrap grid gap-10 bg-ink text-paper lg:grid-cols-2 lg:gap-20"><div><h2 className="display d-lg">{t("del.interest")}</h2><p className="lede mt-5 max-w-[26rem]">{t("del.interestBody")}</p></div><AreaForm area={chosen && !chosen.active ? chosen.name : !hits.length ? q : ""} /></section>
    </>
  );
}
