"use client";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { subscribe } from "@/app/actions/account";
import type { Key } from "@/content/dictionary";
import type { Product } from "@/lib/catalog";
import { formatDate, weekdayName } from "@/lib/dates";
import { canKey, perWeekKey, weekKey } from "@/lib/plural";
import { buildSchedule, earliestDate, minDeliveriesPerWeek, subscriptionCost } from "@/lib/schedule";
import { useCart } from "../site/cart-store";
import { useFav } from "../site/fav-store";
import { Field } from "../site/form";
import { useI18n } from "../site/i18n";
import { useShopData } from "../site/shop-data";
import { Tag } from "../site/tag";
import { track } from "../site/track";

export type FlowPlan = { id: string; slug: string; name: string; blurb: string; cansPerWeek: number | null; minCans: number; maxCans: number; discountPct: number; featured: boolean };
type Rules = { roundingIqd: number; leadDays: number; cutoffHour: number; subscriptionMaxDaysPerDelivery: number; subscriptionMinWeeks: number; subscriptionMaxWeeks: number };
const DRAFT = "sehtak-sub-draft";
const even = (list: Product[], n: number) => { const m: Record<string, number> = {}; for (let i = 0; i < n && list.length; i++) { const v = list[i % list.length].variantId; m[v] = (m[v] ?? 0) + 1; } return m; };

export function Subscribe({ products, plans, rules }: { products: Product[]; plans: FlowPlan[]; rules: Rules }) {
  const { t, iqd, href, locale } = useI18n();
  const { districts } = useShopData();
  const { districtId, setDistrict, ready } = useCart();
  const { me, load } = useFav();
  const params = useSearchParams();
  const open = useMemo(() => products.filter((p) => p.purchasable), [products]);
  const flavour = open.find((p) => p.slug === params.get("flavour"));
  const [plan, setPlan] = useState(plans.find((p) => p.slug === params.get("plan")) ?? plans.find((p) => p.featured) ?? plans[0]);
  const [cans, setCans] = useState(plan?.cansPerWeek ?? 4);
  const [mix, setMix] = useState<Record<string, number>>(() => (flavour ? { [flavour.variantId]: plan?.cansPerWeek ?? 4 } : even(open, plan?.cansPerWeek ?? 4)));
  const [days, setDays] = useState<number[]>([]), [weeks, setWeeks] = useState(Math.min(4, rules.subscriptionMaxWeeks));
  const [adr, setAdr] = useState({ neighborhood: "", street: "", landmark: "", house: "", notes: "" });
  const [err, setErr] = useState(""), [bad, setBad] = useState<string[]>([]), [busy, setBusy] = useState(false), [done, setDone] = useState("");
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { try { const d = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null"); if (d) { const p = plans.find((x) => x.id === d.plan); if (p) { setPlan(p); setCans(d.cans); setMix(d.mix); setDays(d.days); setWeeks(d.weeks); setAdr(d.adr); } sessionStorage.removeItem(DRAFT); } } catch { /* storage unavailable */ } }, [plans]);

  const district = districts.find((d) => d.id === districtId && d.active);
  const allowed = district?.days ?? [];
  const chosen = days.filter((d) => allowed.includes(d));
  const total = Object.values(mix).reduce((a, b) => a + b, 0);
  const items = Object.entries(mix).filter(([, q]) => q > 0).map(([variantId, qty]) => ({ variantId, qty }));
  const shelf = Math.min(...items.map((i) => products.find((p) => p.variantId === i.variantId)?.shelfLifeDays ?? 999));
  const need = Math.min(minDeliveriesPerWeek(shelf === 999 ? null : shelf, rules.subscriptionMaxDaysPerDelivery), cans);
  const priceOf = (m: Record<string, number>) => Object.entries(m).reduce((n, [v, q]) => n + (products.find((p) => p.variantId === v)?.price ?? 0) * q, 0);
  const cost = subscriptionCost({ weeklyList: priceOf(mix), discountPct: plan?.discountPct ?? 0, deliveriesPerWeek: Math.max(chosen.length, 1), deliveryFee: district?.fee ?? 0, freeThreshold: district?.freeThreshold ?? null, weeks, roundingIqd: rules.roundingIqd });
  const schedule = chosen.length && total ? buildSchedule({ startDate: earliestDate(rules), weeks, deliveryDays: chosen, items }) : [];

  if (!plan) return null;
  if (!open.length) return <p className="lede">{t("subs.priceTba")}</p>;
  if (done) return <div className="py-6" role="status"><p className="display d-md max-w-[20ch]">{t("subs.done", { number: `\u200e${done}\u200e` })}</p><Link href={href("/account")} className="btn btn-dark mt-7">{t("nav.account")}</Link></div>;

  const choose = (p: FlowPlan) => { const n = p.cansPerWeek ?? Math.max(p.minCans, Math.min(p.maxCans, cans)); setPlan(p); setCans(n); setMix(even(open, n)); };
  const step = (v: string, d: number) => setMix((m) => ({ ...m, [v]: Math.max(0, (m[v] ?? 0) + d) }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBad([]);
    const missing = (["neighborhood", "street", "house", "landmark"] as const).filter((k) => adr[k].trim().length < (k === "landmark" ? 2 : 1));
    if (total !== cans) return setErr(t("subs.err.quantity"));
    if (!district) { setBad(["district"]); return setErr(t("checkout.err.districtId")); }
    if (!chosen.length) return setErr(t("subs.daysHint", { n: need }));
    if (missing.length) { setBad(missing); setErr(t("checkout.fail.invalid")); requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus()); return; }
    setBusy(true);
    const r = await subscribe({ locale, planId: plan.id, items, deliveryDays: chosen, weeks, districtId: district.id, ...adr }).catch(() => ({ ok: false as const, code: "other" }));
    setBusy(false);
    if (r.ok) { track("subscription_request", { plan: plan.slug, cans }); setDone(r.number); scrollTo({ top: 0, behavior: "smooth" }); }
    else setErr(t((["quantity", "days", "too_few_days", "too_many_days", "unavailable"].includes(r.code) ? `subs.err.${r.code}` : "subs.err.other") as Key));
  };
  const row = (title: string, children: React.ReactNode) => <fieldset className="grid gap-5 border-t-2 pt-5 pb-11 md:grid-cols-[11rem_1fr] md:gap-10"><legend className="contents"><span className="display d-sm">{title}</span></legend><div className="grid content-start gap-4">{children}</div></fieldset>;
  const pill = (on: boolean) => `grid min-h-13 min-w-13 cursor-pointer place-items-center rounded-tag border-2 px-3.5 font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-3 ${on ? "border-ink bg-ink text-paper" : "border-silver bg-white hover:border-ink"}`;
  const sum = (l: string, v: string, strong = false) => <div className={`flex items-baseline justify-between gap-4 ${strong ? "text-xl font-bold tracking-[-0.03em] rtl:tracking-normal" : ""}`}><dt className="first-letter:uppercase">{l}</dt><dd className="num whitespace-nowrap">{v}</dd></div>;

  return (
    <form ref={form} onSubmit={submit} noValidate className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12 xl:grid-cols-[minmax(0,1fr)_24rem] xl:gap-20">
      <div>
        {row(t("subs.compare"), <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">{plans.map((p) => { const on = p.id === plan.id, list = p.cansPerWeek ? priceOf(even(open, p.cansPerWeek)) : 0, save = subscriptionCost({ weeklyList: list, discountPct: p.discountPct, deliveriesPerWeek: 1, deliveryFee: 0, freeThreshold: null, weeks: 1, roundingIqd: rules.roundingIqd }); return (
          <li key={p.id}><label className={`flex h-full min-h-44 cursor-pointer flex-col justify-between rounded-frame border-2 p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-3 ${on ? "border-ink bg-ink text-paper" : "border-silver bg-white hover:border-ink"}`}>
            <input type="radio" name="plan" className="sr-only" checked={on} onChange={() => choose(p)} />
            <span className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1"><span><span className="display d-sm block !text-[1.45rem]">{p.name}</span><span className="soft mt-1 block text-[0.95rem]">{p.blurb}</span></span>{p.discountPct > 0 && <span className="shrink-0 text-[0.95rem] font-semibold">{t("box.save", { pct: p.discountPct })}</span>}</span>
            <span className="flex items-end justify-between gap-3"><span aria-hidden className="flex h-10 items-end gap-1.5">{Array.from({ length: p.cansPerWeek ?? 0 }, (_, i) => <i key={i} className="block h-full w-[7px] rounded-[2px] bg-current" />)}</span>
              <span className="text-end">{p.cansPerWeek ? <><b className="num text-3xl leading-none font-extrabold">{p.cansPerWeek}</b> {t(perWeekKey(p.cansPerWeek, locale))}<span className="num block text-[0.95rem]">{iqd(save.weeklyGoods)} {t("subs.perWeekShort")}</span></> : <><b dir="ltr" className="num inline-block text-3xl leading-none font-extrabold">{p.minCans}–{p.maxCans}</b> {t("subs.perWeek")}</>}</span></span>
          </label></li>); })}</ul>)}
        {row(t("subs.mix"), <>
          {plan.cansPerWeek == null && <label className="flex items-center gap-4"><span className="sr-only">{t("subs.perWeek")}</span><input type="range" className="h-11 flex-1 accent-ink" min={plan.minCans} max={plan.maxCans} value={cans} onChange={(e) => { const n = Number(e.target.value); setCans(n); setMix(even(open, n)); }} /><output className="font-semibold"><b className="num text-2xl font-extrabold">{cans}</b> {t(perWeekKey(cans, locale))}</output></label>}
          <ul className="border-t-2">{open.map((p) => { const q = mix[p.variantId] ?? 0; return <li key={p.id} className="grid grid-cols-[2.4rem_1fr_auto] items-center gap-4 border-b-2 py-2.5">{p.hero && <Image src={p.hero.url} alt="" width={38} height={58} className="h-auto w-[38px]" />}<span><Tag color={p.tagColor}>{p.name}</Tag></span><span className="flex items-center" role="group" aria-label={p.name}><button type="button" className="grid size-12 place-items-center rounded-s-tag border-2 border-e-0 text-xl disabled:opacity-35" disabled={!q} onClick={() => step(p.variantId, -1)} aria-label={`${t("product.less")}, ${p.name}`}>−</button><output className="num grid h-12 w-11 place-items-center border-y-2 text-lg font-semibold">{q}</output><button type="button" className="grid size-12 place-items-center rounded-e-tag bg-ink text-xl text-paper disabled:opacity-35" disabled={total >= cans} onClick={() => step(p.variantId, 1)} aria-label={`${t("product.more")}, ${p.name}`}>+</button></span></li>; })}</ul>
          <p role="status" className="font-semibold">{total < cans ? t("box.left", { n: cans - total }) : `${cans} ${t(perWeekKey(cans, locale))}`}</p>
        </>)}
        {row(t("subs.days"), <>
          <div className="max-w-[22rem]"><label htmlFor="sub-d" className="mb-1.5 block font-semibold">{t("checkout.district")}</label><select id="sub-d" className="field" value={ready ? districtId ?? "" : ""} aria-invalid={bad.includes("district")} onChange={(e) => { setDistrict(e.target.value || null); setDays([]); }}><option value="">{t("cart.deliveryPick")}</option>{districts.filter((d) => d.active).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
          {district ? <><div className="flex flex-wrap gap-2">{allowed.map((d) => <label key={d} className={pill(chosen.includes(d))}><input type="checkbox" className="sr-only" checked={chosen.includes(d)} onChange={() => setDays(chosen.includes(d) ? chosen.filter((x) => x !== d) : [...chosen, d])} />{weekdayName(d, locale, "long")}</label>)}</div><p>{t("subs.daysHint", { n: need })}</p></> : <p>{t("checkout.pickDistrict")}</p>}
        </>)}
        {row(t("subs.duration"), <div className="flex flex-wrap gap-2">{[...new Set([2, 4, 8, 12, rules.subscriptionMaxWeeks])].filter((w) => w >= rules.subscriptionMinWeeks && w <= rules.subscriptionMaxWeeks).sort((a, b) => a - b).map((w) => <label key={w} className={pill(weeks === w)}><input type="radio" name="weeks" className="sr-only" checked={weeks === w} onChange={() => setWeeks(w)} /><span><span className="num">{w}</span> {t(weekKey(w, locale))}</span></label>)}</div>)}
        {row(t("subs.address"), <div className="grid gap-5 sm:grid-cols-2">{(["neighborhood", "street", "house", "landmark"] as const).map((k) => <Field key={k} name={k} label={t(`checkout.${k}`)} value={adr[k]} onChange={(e) => setAdr({ ...adr, [k]: e.target.value })} error={bad.includes(k) ? t(`checkout.err.${k}`) : undefined} />)}<Field name="notes" label={t("checkout.notes")} optional area className="sm:col-span-2" value={adr.notes} onChange={(e) => setAdr({ ...adr, notes: e.target.value })} /></div>)}
      </div>
      <aside>
        <div className="frame grid gap-5 bg-white p-5 lg:sticky lg:top-24">
          <h2 className="display d-sm">{plan.name}</h2>
          <div className="grid gap-2" aria-live="polite"><dl className="grid gap-2">
            {sum(t("common.cans"), `${cans} ${t("subs.perWeekShort")}`)}
            {cost.weeklySaving > 0 && sum(t("subs.saving"), iqd(cost.weeklySaving))}
            {sum(t("subs.deliveryFees"), district ? (cost.weeklyDelivery ? iqd(cost.weeklyDelivery) : t("common.free")) : t("box.deliveryLater"))}
            </dl><dl className="mt-1 grid gap-2 border-t-2 pt-3">{sum(t("subs.weekly"), iqd(cost.weekly), true)}{sum(t("subs.monthly"), iqd(cost.monthly))}{chosen.length > 0 && sum(t("subs.deliveries"), String(schedule.length))}</dl>
          </div>
          {schedule.length > 0 && <div><h3 className="mb-1.5 font-bold">{t("subs.schedule")}</h3><ul>{schedule.slice(0, 4).map((d) => <li key={d.deliverOn} className="flex justify-between border-b border-mist py-1.5"><span>{formatDate(d.deliverOn, locale)}</span><span>{d.cans} {t(canKey(d.cans, locale))}</span></li>)}</ul></div>}
          {err && <p role="alert" className="font-semibold text-alert">{err}</p>}
          {me && !me.signedIn ? <div className="grid gap-2.5"><Link href={`${href("/account")}?next=${encodeURIComponent(href("/subscriptions"))}`} className="btn btn-dark" onClick={() => { try { sessionStorage.setItem(DRAFT, JSON.stringify({ plan: plan.id, cans, mix, days: chosen, weeks, adr })); } catch { /* storage unavailable */ } }} data-testid="sub-signin">{t("subs.signin")}</Link><p className="text-[0.95rem]">{t("subs.signinBody")}</p></div>
            : <button className="btn btn-dark" disabled={busy || !me} data-testid="sub-submit">{t("subs.submit")}</button>}
          <p className="soft text-[0.95rem]">{t("subs.note")}</p>
        </div>
      </aside>
    </form>
  );
}
