"use client";
import Image from "next/image";
import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { defaultAddress, deleteAccount, logout, removeAddress, saveAddress, saveProfile, subscriptionAction } from "@/app/actions/account";
import type { Key } from "@/content/dictionary";
import type { Product } from "@/lib/catalog";
import { formatDate, weekdayName } from "@/lib/dates";
import { canKey, perWeekKey } from "@/lib/plural";
import { useCart } from "../site/cart-store";
import { Field } from "../site/form";
import { useI18n } from "../site/i18n";
import { Pack } from "../site/pack";
import { useShopData } from "../site/shop-data";
import { Tag } from "../site/tag";
import type { SavedAddress } from "../shop/checkout";

export type AccountOrder = { id: string; number: string; token: string; status: string; date: string; total: number; items: { variantId: string; name: string; qty: number }[] };
export type AccountSub = { id: string; number: string; plan: string; status: string; cansPerWeek: number; days: number[]; endDate: string; weekly: number; renewalRequested: boolean; mix: { variantId: string; qty: number }[]; address: { neighborhood: string; street: string; landmark: string; house: string }; next: { id: string; deliverOn: string; cans: number; status: string; locked: boolean }[] };
type Props = { name: string; phone: string; consent: boolean; orders: AccountOrder[]; subs: AccountSub[]; addresses: SavedAddress[]; favourites: Product[]; products: Product[]; codes: { code: string; text: string }[]; points: number | null; invite: string | null };

const Section = ({ title, children, id }: { title: string; children: React.ReactNode; id: string }) => <section id={id} className="grid gap-6 border-t-2 py-10 lg:grid-cols-[16rem_1fr] lg:gap-16 lg:py-14"><h2 className="display d-md">{title}</h2><div className="min-w-0">{children}</div></section>;

export function Dashboard(p: Props) {
  const { t, iqd, href, locale } = useI18n();
  const add = useCart((s) => s.add);
  const reorder = (o: AccountOrder) => { const ok = o.items.filter((i) => p.products.find((x) => x.variantId === i.variantId)?.purchasable); ok.forEach((i) => add(i.variantId, i.qty)); };
  return (
    <div data-tone="light" className="wrap bg-paper pb-28">
      <Section id="orders" title={t("acc.orders")}>
        {p.orders.length ? <ul className="border-t-2">{p.orders.map((o) => (
          <li key={o.id} className="grid gap-3 border-b-2 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
            <div><p className="flex flex-wrap items-baseline gap-x-4"><span className="num text-xl font-extrabold ltr-iso">{o.number}</span><span className="font-semibold">{t(`status.${o.status}` as Key)}</span><span className="soft">{formatDate(o.date, locale)}</span></p><p className="mt-1">{o.items.map((i) => `${i.name} × ${i.qty}`).join(locale === "ar" ? "، " : ", ")}</p></div>
            <div className="flex items-center gap-4"><span className="num font-bold">{iqd(o.total)}</span><Link href={href(`/order/${o.token}`)} className="link py-2">{t("acc.view")}</Link><button type="button" className="btn btn-line !min-h-11 !px-4" onClick={() => reorder(o)}>{t("acc.reorder")}</button></div>
          </li>))}</ul> : <p className="text-lg">{t("acc.noOrders")} <Link href={href("/shop")} className="link">{t("nav.shop")}</Link></p>}
      </Section>
      <Section id="subs" title={t("acc.subs")}>{p.subs.length ? <div className="grid gap-5">{p.subs.map((s) => <Sub key={s.id} s={s} products={p.products} />)}</div> : <p className="text-lg">{t("acc.noSubs")} <Link href={href("/subscriptions")} className="link">{t("subs.compare")}</Link></p>}</Section>
      <Section id="addresses" title={t("acc.addresses")}><Addresses list={p.addresses} /></Section>
      <Section id="favourites" title={t("acc.favourites")}>{p.favourites.length ? <ul className="flex flex-wrap gap-x-10 gap-y-6">{p.favourites.map((x) => <li key={x.id}><Link href={href(`/shop/${x.slug}`)} className="flex items-center gap-4"><span className="w-14"><Pack media={x.hero} sizes="56px" decorative /></span><Tag color={x.tagColor}>{x.name}</Tag></Link></li>)}</ul> : <p className="text-lg">{t("acc.noFavourites")}</p>}</Section>
      <Section id="codes" title={t("acc.codes")}>{p.codes.length ? <ul className="grid gap-2 sm:grid-cols-2">{p.codes.map((c) => <li key={c.code} className="frame flex items-center justify-between gap-4 bg-white p-4"><span>{c.text}</span><b className="num text-lg ltr-iso">{c.code}</b></li>)}</ul> : <p className="text-lg">{t("acc.noCodes")}</p>}{p.points != null && <p className="mt-6 text-lg"><b>{t("acc.club")}</b> <span className="num text-3xl font-extrabold">{p.points}</span> {t("acc.points")}</p>}{p.invite && <p className="mt-3 text-lg">{t("acc.invite")} <span className="font-semibold break-all select-all ltr-iso">{p.invite}</span></p>}</Section>
      <Section id="settings" title={t("acc.settings")}><Profile {...p} /><Remove /></Section>
    </div>
  );
}

function Sub({ s, products }: { s: AccountSub; products: Product[] }) {
  const { t, iqd, locale } = useI18n();
  const [busy, go] = useTransition();
  const [err, setErr] = useState(false), [panel, setPanel] = useState<"" | "mix" | "address">("");
  const [mix, setMix] = useState(() => Object.fromEntries(s.mix.map((m) => [m.variantId, m.qty])) as Record<string, number>), [adr, setAdr] = useState(s.address);
  const run = (a: Parameters<typeof subscriptionAction>[1]) => go(async () => { const r = await subscriptionAction(s.id, a).catch(() => ({ ok: false })); setErr(!r.ok); if (r.ok) setPanel(""); });
  const total = Object.values(mix).reduce((a, b) => a + b, 0), live = ["active", "paused", "requested"].includes(s.status);
  const b = "btn btn-line !min-h-11 !px-4";
  return (
    <article className={`frame bg-white p-5 transition-opacity ${busy ? "opacity-60" : ""}`} aria-busy={busy}>
      <div className="flex flex-wrap items-start justify-between gap-4"><div><h3 className="display d-sm">{s.plan}</h3><p className="mt-1"><span className="ltr-iso">{s.number}</span>, {s.cansPerWeek} {t(perWeekKey(s.cansPerWeek, locale))}</p></div><p className="text-end"><b className="block text-lg">{t(`sub.status.${s.status}` as Key)}</b><span className="num">{iqd(s.weekly)}</span> {t("subs.perWeekShort")}</p></div>
      <p className="mt-3">{s.days.map((d) => weekdayName(d, locale, "long")).join(locale === "ar" ? "، " : ", ")}. {t("sub.ends")} {formatDate(s.endDate, locale, { day: "numeric", month: "long", year: "numeric" })}.</p>
      {s.next.length > 0 && <div className="mt-5"><h4 className="mb-1 font-bold">{t("sub.next")}</h4><ul>{s.next.map((d) => <li key={d.id} className="flex min-h-12 items-center justify-between gap-4 border-b border-mist"><span className={d.status === "skipped" ? "line-through" : ""}>{formatDate(d.deliverOn, locale)}, {d.cans} {t(canKey(d.cans, locale))}</span>{d.status === "skipped" ? <span className="soft">{t("sub.skipped")}</span> : s.status === "active" && !d.locked && <button type="button" className="link min-h-11" disabled={busy} onClick={() => run({ op: "skip", deliveryId: d.id })}>{t("sub.skip")}</button>}</li>)}</ul></div>}
      <div className="mt-5 flex flex-wrap gap-2.5">
        {s.status === "active" && <button type="button" className={b} disabled={busy} onClick={() => run({ op: "pause" })}>{t("sub.pause")}</button>}
        {s.status === "paused" && <button type="button" className={b} disabled={busy} onClick={() => run({ op: "resume" })}>{t("sub.resume")}</button>}
        {live && <><button type="button" className={b} aria-expanded={panel === "mix"} onClick={() => setPanel(panel === "mix" ? "" : "mix")}>{t("sub.mix")}</button><button type="button" className={b} aria-expanded={panel === "address"} onClick={() => setPanel(panel === "address" ? "" : "address")}>{t("sub.address")}</button></>}
        {["active", "completed"].includes(s.status) && <button type="button" className={b} disabled={busy || s.renewalRequested} onClick={() => run({ op: "renew" })}>{t(s.renewalRequested ? "sub.renewed" : "sub.renew")}</button>}
        {live && <button type="button" className="link min-h-11 px-2" disabled={busy} onClick={() => run({ op: "cancel" })}>{t("sub.cancel")}</button>}
      </div>
      {err && <p role="alert" className="mt-4 font-semibold text-alert">{t("sub.err")}</p>}
      {panel === "mix" && <div className="mt-5 border-t-2 pt-4"><ul>{products.filter((p) => p.purchasable || mix[p.variantId]).map((p) => <li key={p.id} className="flex items-center justify-between gap-4 py-2"><span className="flex items-center gap-3">{p.hero && <Image src={p.hero.url} alt="" width={30} height={46} className="h-auto w-[30px]" />}<Tag color={p.tagColor}>{p.name}</Tag></span><span className="flex items-center"><button type="button" className="grid size-11 place-items-center border-2 text-xl disabled:opacity-35" disabled={!mix[p.variantId]} onClick={() => setMix({ ...mix, [p.variantId]: mix[p.variantId] - 1 })} aria-label={`${t("product.less")}, ${p.name}`}>−</button><output className="num w-11 text-center text-lg font-semibold">{mix[p.variantId] ?? 0}</output><button type="button" className="grid size-11 place-items-center border-2 text-xl disabled:opacity-35" disabled={total >= s.cansPerWeek || !p.purchasable} onClick={() => setMix({ ...mix, [p.variantId]: (mix[p.variantId] ?? 0) + 1 })} aria-label={`${t("product.more")}, ${p.name}`}>+</button></span></li>)}</ul><button type="button" className="btn btn-dark mt-3" disabled={busy || total !== s.cansPerWeek} onClick={() => run({ op: "mix", items: Object.entries(mix).filter(([, q]) => q > 0).map(([variantId, qty]) => ({ variantId, qty })) })}>{total === s.cansPerWeek ? t("common.save") : t("box.left", { n: s.cansPerWeek - total })}</button></div>}
      {panel === "address" && <div className="mt-5 grid gap-4 border-t-2 pt-4 sm:grid-cols-2">{(["neighborhood", "street", "house", "landmark"] as const).map((k) => <Field key={k} name={`${s.id}-${k}`} label={t(`checkout.${k}`)} value={adr[k]} onChange={(e) => setAdr({ ...adr, [k]: e.target.value })} />)}<button type="button" className="btn btn-dark justify-self-start" disabled={busy || Object.values(adr).some((x) => !x.trim())} onClick={() => run({ op: "address", ...adr })}>{t("common.save")}</button></div>}
    </article>
  );
}

function Addresses({ list }: { list: SavedAddress[] }) {
  const { t } = useI18n();
  const { districts } = useShopData();
  const [edit, setEdit] = useState<SavedAddress | "new" | null>(null);
  const [s, act, busy] = useActionState(saveAddress, {});
  const [, go] = useTransition();
  useEffect(() => { if (s.ok) setEdit(null); }, [s]);
  const e = edit === "new" ? null : edit;
  return (
    <div>
      {list.length > 0 && <ul className="border-t-2">{list.map((a) => <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 border-b-2 py-4"><div><p className="text-lg font-bold">{a.label || a.neighborhood}{a.isDefault && <span className="soft font-normal"> ({t("acc.default")})</span>}</p><p>{[districts.find((d) => d.id === a.districtId)?.name, a.neighborhood, a.street, a.house, a.landmark].filter(Boolean).join(", ")}</p></div><div className="flex gap-4">{!a.isDefault && <button type="button" className="link min-h-11" onClick={() => go(() => defaultAddress(a.id))}>{t("acc.makeDefault")}</button>}<button type="button" className="link min-h-11" onClick={() => setEdit(a)}>{t("cart.edit")}</button><button type="button" className="link min-h-11" onClick={() => go(() => removeAddress(a.id))}>{t("acc.delete")}</button></div></li>)}</ul>}
      {edit ? (
        <form key={e?.id ?? "new"} action={act} className="mt-6 grid gap-5 sm:grid-cols-2">{e && <input type="hidden" name="id" value={e.id} />}
          <Field name="label" label={t("acc.addressLabel")} optional defaultValue={e?.label} maxLength={40} />
          <div><label htmlFor="f-districtId" className="mb-1.5 block font-semibold">{t("checkout.district")}</label><select id="f-districtId" name="districtId" className="field" defaultValue={e?.districtId ?? ""} required aria-invalid={s.fields?.includes("districtId")}><option value="">{t("cart.deliveryPick")}</option>{districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
          {(["neighborhood", "street", "house", "landmark"] as const).map((k) => <Field key={k} name={k} label={t(`checkout.${k}`)} defaultValue={e?.[k]} error={s.fields?.includes(k) ? t(`checkout.err.${k}`) : undefined} />)}
          <div className="flex gap-2.5 sm:col-span-2"><button className="btn btn-dark" disabled={busy}>{t("common.save")}</button><button type="button" className="btn btn-line" onClick={() => setEdit(null)}>{t("common.cancel")}</button></div>
        </form>
      ) : <button type="button" className="btn btn-line mt-6" onClick={() => setEdit("new")}>{t("acc.addAddress")}</button>}
    </div>
  );
}

function Profile({ name, phone, consent }: Props) {
  const { t, locale } = useI18n();
  const [s, act, busy] = useActionState(saveProfile, {});
  return (
    <form action={act} className="grid gap-5 sm:grid-cols-2">
      <Field key={`n${name}`} name="name" label={t("acc.name")} defaultValue={name} error={s.fields?.includes("name") ? t("checkout.err.name") : undefined} /><Field key={`p${phone}`} name="phone" label={t("checkout.phone")} type="tel" dir="ltr" defaultValue={phone} error={s.fields?.includes("phone") ? t("checkout.err.phone") : undefined} />
      <label className="flex min-h-11 cursor-pointer items-center gap-3 sm:col-span-2"><input key={String(consent)} type="checkbox" name="consent" defaultChecked={consent} className="size-5 accent-ink" />{t("acc.consent")}</label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><button className="btn btn-dark" disabled={busy}>{t("common.save")}</button><button type="button" className="btn btn-line" onClick={() => logout(locale)}>{t("acc.signout")}</button>{s.ok && !busy && <span role="status" className="font-semibold text-ok">{t("common.saved")}</span>}</div>
    </form>
  );
}
function Remove() {
  const { t, locale } = useI18n();
  const [s, act, busy] = useActionState(deleteAccount, {});
  return (
    <details className="mt-12 border-t-2 pt-4"><summary className="link inline-block list-none py-2 font-semibold">{t("acc.deleteTitle")}</summary>
      <form action={act} className="mt-4 grid max-w-[34rem] gap-5"><input type="hidden" name="locale" value={locale} /><p>{t("acc.deleteBody")}</p><Field name="password" label={t("acc.deleteConfirm")} type="password" autoComplete="current-password" dir="ltr" error={s.code === "bad" ? t("acc.err.bad") : s.code === "rate" ? t("acc.err.rate") : undefined} /><button className="btn justify-self-start border-alert text-alert" disabled={busy}>{t("acc.deleteTitle")}</button></form>
    </details>
  );
}
