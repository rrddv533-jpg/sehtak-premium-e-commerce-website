"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { submitOrder } from "@/app/actions/public";
import { addDays, formatDate } from "@/lib/dates";
import { normalizeIraqiPhone } from "@/lib/phone";
import { cartCount, refreshQuote, useCart } from "../site/cart-store";
import { IssueText, Totals } from "../site/cart-view";
import { useFav } from "../site/fav-store";
import { Field } from "../site/form";
import { useI18n } from "../site/i18n";
import { useShopData } from "../site/shop-data";
import { track } from "../site/track";

export type SavedAddress = { id: string; label: string; districtId: string | null; neighborhood: string; street: string; landmark: string; house: string; isDefault: boolean };
type Opts = { days: { date: string; full: boolean }[]; slots: { id: string; label: string }[] };
const FORM = "sehtak-checkout", KEY = "sehtak-order-key";
const blank = { name: "", phone: "", neighborhood: "", street: "", landmark: "", house: "", notes: "" };

export function Checkout({ splitFrom }: { splitFrom: number }) {
  const { t, locale, href } = useI18n();
  const { districts } = useShopData();
  const router = useRouter();
  const cart = useCart();
  const { quote: q, ready } = cart;
  const { me, load } = useFav();
  const [v, setV] = useState(blank);
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null), [pinState, setPinState] = useState<"" | "busy" | "fail">("");
  const [opts, setOpts] = useState<Opts | "none" | null>(null), [date, setDate] = useState(""), [slot, setSlot] = useState("");
  const [split, setSplit] = useState(false), [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({}), [fail, setFail] = useState(""), [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SavedAddress[]>([]);
  const sent = useRef(false), form = useRef<HTMLFormElement>(null);
  const cans = cartCount(cart);

  useEffect(() => { load(); try { setV((o) => ({ ...o, ...JSON.parse(localStorage.getItem(FORM) ?? "{}") })); } catch { /* storage unavailable */ } }, [load]);
  useEffect(() => { if (!me?.signedIn) return; setV((o) => ({ ...o, name: o.name || me.name || "", phone: o.phone || me.phone?.replace("+964", "0") || "" })); fetch("/api/me/addresses").then((r) => r.json()).then(setSaved).catch(() => {}); }, [me]);
  const began = useRef(false);
  useEffect(() => { if (q && !began.current) { began.current = true; track("checkout_start", { value: q.total, currency: "IQD" }); } }, [q]);
  useEffect(() => {
    if (!cart.districtId) { setOpts(null); return; }
    let on = true; setOpts(null);
    fetch(`/api/delivery-options?district=${cart.districtId}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((o: Opts) => { if (!on) return; setOpts(o.days.length ? o : "none"); const first = o.days.find((d) => !d.full)?.date ?? ""; setDate((d) => (o.days.some((x) => x.date === d && !x.full) ? d : first)); setSlot((s) => (o.slots.some((x) => x.id === s) ? s : o.slots[0]?.id ?? "")); }).catch(() => on && setOpts("none"));
    return () => { on = false; };
  }, [cart.districtId]);

  const upd = (k: keyof typeof blank) => (e: { target: { value: string } }) => { const n = { ...v, [k]: e.target.value }; setV(n); setErrors(({ [k]: _, ...r }) => r); try { const { notes: _n, ...keep } = n; localStorage.setItem(FORM, JSON.stringify(keep)); } catch { /* storage unavailable */ } };
  const check = () => {
    const e: Record<string, string> = {};
    if (v.name.trim().length < 2) e.name = t("checkout.err.name");
    if (!normalizeIraqiPhone(v.phone)) e.phone = t("checkout.err.phone");
    if (!cart.districtId) e.districtId = t("checkout.err.districtId");
    for (const k of ["neighborhood", "street", "house"] as const) if (!v[k].trim()) e[k] = t(`checkout.err.${k}`);
    if (v.landmark.trim().length < 2) e.landmark = t("checkout.err.landmark");
    if (cart.districtId && !date) e.deliveryDate = t("checkout.err.deliveryDate");
    return e;
  };
  const focusFirst = () => requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (sent.current) return;
    const e = check(); setErrors(e); setFail("");
    if (Object.keys(e).length) { setFail(t("checkout.fail.invalid")); focusFirst(); return; }
    sent.current = true; setBusy(true);
    // One key per cart: repeated taps, refreshes and retries all resolve to the same order. A changed cart is a new order.
    const sig = JSON.stringify([cart.items, cart.boxes, cart.code]);
    let [was, key] = JSON.parse(sessionStorage.getItem(KEY) ?? "[null,null]") as [string | null, string | null];
    if (!key || was !== sig) { key = crypto.randomUUID(); was = sig; sessionStorage.setItem(KEY, JSON.stringify([was, key])); }
    const r = await submitOrder({ idempotencyKey: key, locale, cart: { items: cart.items, boxes: cart.boxes }, code: cart.code, ...v, districtId: cart.districtId, lat: pin?.lat ?? null, lng: pin?.lng ?? null, deliveryDate: date, slotId: slot || null, split: split && canSplit, paymentMethod: "cod", marketingConsent: consent, adConsent: localStorage.getItem("sehtak-consent") === "yes" }).catch(() => ({ ok: false as const, failure: { code: "server" as const } }));
    if (r.ok) {
      track("order_placed", { value: q?.total ?? 0, currency: "IQD" });
      sessionStorage.removeItem(KEY); cart.clear(); router.push(href(`/order/${r.token}`)); return;
    }
    sent.current = false; setBusy(false);
    const f = r.failure;
    if (f.code === "invalid") { setErrors(Object.fromEntries(f.fields.map((x) => [x, t((`checkout.err.${x}`) as "checkout.err.name")]))); focusFirst(); }
    if (f.code === "cart") useCart.setState({ quote: f.quote });
    if (f.code === "date_full" || f.code === "date_unavailable") { setDate(""); cart.setDistrict(null); }
    setFail(t(`checkout.fail.${f.code}`)); refreshQuote(locale, 0);
  };

  if (ready && !cans && !busy) return <div className="py-10"><p className="display d-md">{t("cart.empty")}</p><Link href={href("/shop")} className="btn btn-dark mt-6">{t("nav.shop")}</Link></div>;
  const field = (k: keyof typeof blank, extra: Partial<React.ComponentProps<typeof Field>> = {}) => <Field name={k} label={t(`checkout.${k}`)} value={v[k]} onChange={upd(k)} error={errors[k]} {...extra} />;
  const days = opts && opts !== "none" ? opts.days : [];
  const canSplit = cans >= splitFrom && !!date && days.some((d) => d.date >= addDays(date, 3));
  const step = (title: string, children: React.ReactNode) => <fieldset className="grid gap-5 border-t-2 pt-5 pb-10 md:grid-cols-[11rem_1fr] md:gap-10"><legend className="float-start contents"><span className="display d-sm">{title}</span></legend><div className="grid gap-5">{children}</div></fieldset>;
  const pill = (on: boolean) => `grid min-h-14 cursor-pointer content-center rounded-tag border-2 px-2 text-center font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-3 ${on ? "border-ink bg-ink text-paper" : "border-silver bg-white hover:border-ink"}`;

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_25rem] lg:gap-20">
      <form ref={form} onSubmit={submit} noValidate>
        {step(t("checkout.who"), <><div className="grid gap-5 sm:grid-cols-2">{field("name", { autoComplete: "name" })}{field("phone", { type: "tel", inputMode: "tel", autoComplete: "tel", dir: "ltr", hint: t("checkout.phoneHint") })}</div></>)}
        {step(t("checkout.where"), <>
          {saved.length > 0 && <div><p className="mb-1.5 font-semibold">{t("checkout.saved")}</p><div className="flex flex-wrap gap-2">{saved.map((a) => <button key={a.id} type="button" className="min-h-11 rounded-tag border-2 border-silver bg-white px-3.5 font-semibold hover:border-ink" onClick={() => { setV((o) => ({ ...o, neighborhood: a.neighborhood, street: a.street, landmark: a.landmark, house: a.house })); if (a.districtId && districts.some((d) => d.id === a.districtId && d.active)) cart.setDistrict(a.districtId); setErrors({}); }}>{a.label || a.neighborhood}</button>)}</div></div>}
          <div className="grid gap-5 sm:grid-cols-2">
            <div><label htmlFor="f-district" className="mb-1.5 block font-semibold">{t("checkout.district")}</label>
              <select id="f-district" className="field" value={cart.districtId ?? ""} aria-invalid={!!errors.districtId} aria-describedby={errors.districtId ? "district-e" : undefined} onChange={(e) => { cart.setDistrict(e.target.value || null); setErrors(({ districtId: _, ...r }) => r); }}><option value="">{t("cart.deliveryPick")}</option>{districts.filter((d) => d.active).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
              {errors.districtId && <p id="district-e" className="mt-1.5 text-[0.95rem] font-semibold text-alert">{errors.districtId}</p>}
              <Link href={href("/delivery")} className="link inline-block py-2 text-[0.95rem]">{t("cart.areas")}</Link></div>
            {field("neighborhood", { autoComplete: "address-level3" })}{field("street", { autoComplete: "street-address" })}{field("house")}
          </div>
          {field("landmark")}
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" className="btn btn-line" disabled={pinState === "busy"} aria-pressed={!!pin} onClick={() => { if (pin) { setPin(null); return; } setPinState("busy"); if (!navigator.geolocation) return setPinState("fail"); navigator.geolocation.getCurrentPosition((g) => { const { latitude: lat, longitude: lng } = g.coords; if (lat > 28 && lat < 38 && lng > 38 && lng < 49) { setPin({ lat, lng }); setPinState(""); } else setPinState("fail"); }, () => setPinState("fail"), { timeout: 10000, enableHighAccuracy: true }); }}>{t(pin ? "checkout.pinDone" : "checkout.pin")}</button>
            {pinState === "fail" && <p role="status">{t("checkout.pinFail")}</p>}
          </div>
        </>)}
        {step(t("checkout.when"), !cart.districtId ? <p>{t("checkout.pickDistrict")}</p> : opts === null ? <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{Array.from({ length: 5 }, (_, i) => <div key={i} className="skeleton h-14" />)}</div> : opts === "none" ? <p className="font-semibold">{t("checkout.noDates")}</p> : <>
          <div role="radiogroup" aria-label={t("checkout.date")}><p className="mb-1.5 font-semibold">{t("checkout.date")}</p><div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{days.slice(0, 10).map((d) => <label key={d.date} className={`${pill(date === d.date)} ${d.full ? "pointer-events-none opacity-45" : ""}`}><input type="radio" className="sr-only" name="date" disabled={d.full} checked={date === d.date} onChange={() => { setDate(d.date); setErrors(({ deliveryDate: _, ...r }) => r); }} /><span>{formatDate(d.date, locale, { weekday: "short" })}</span><span className="text-[0.95rem] font-normal">{d.full ? t("checkout.full") : formatDate(d.date, locale, { day: "numeric", month: "short" })}</span></label>)}</div>{errors.deliveryDate && <p className="mt-1.5 font-semibold text-alert">{errors.deliveryDate}</p>}</div>
          {opts.slots.length > 0 && <div role="radiogroup" aria-label={t("checkout.slot")}><p className="mb-1.5 font-semibold">{t("checkout.slot")}</p><div className="grid gap-2 sm:grid-cols-3">{opts.slots.map((s) => <label key={s.id} className={pill(slot === s.id)}><input type="radio" className="sr-only" name="slot" checked={slot === s.id} onChange={() => setSlot(s.id)} /><span className="num ltr-iso tracking-normal">{s.label}</span></label>)}</div></div>}
          {canSplit && <label className="flex cursor-pointer items-start gap-3 rounded-tag border-2 border-silver bg-white p-4"><input type="checkbox" className="mt-1 size-5 shrink-0 accent-ink" checked={split} onChange={(e) => setSplit(e.target.checked)} /><span><b className="block">{t("checkout.split")}</b>{t("checkout.splitBody")}</span></label>}
          {field("notes", { optional: true, area: true, maxLength: 500 })}
        </>)}
        {step(t("checkout.pay"), <>
          <div className="flex items-start gap-3 rounded-tag border-2 border-ink bg-white p-4"><span aria-hidden className="mt-1 grid size-5 shrink-0 place-items-center rounded-full border-2 border-ink"><i className="size-2.5 rounded-full bg-ink" /></span><span><b className="block">{t("checkout.cod")}</b>{t("checkout.codBody")}</span></div>
          <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" className="size-5 shrink-0 accent-ink" checked={consent} onChange={(e) => setConsent(e.target.checked)} />{t("checkout.consent")}</label>
        </>)}
        <div className="grid gap-3 border-t-2 pt-6">
          {fail && <p role="alert" className="font-semibold text-alert">{fail}</p>}
          <button className="btn btn-dark !min-h-16 text-lg" disabled={busy || !ready} data-testid="place-order">{t(busy ? "checkout.placing" : "checkout.place")}</button>
          <p>{t("checkout.next")}</p>
        </div>
      </form>
      <aside aria-label={t("checkout.summary")} className="max-lg:order-first">
        <details open className="frame group bg-white p-5 lg:sticky lg:top-24">
          <summary className="flex min-h-11 list-none items-center justify-between gap-4"><h2 className="display d-sm">{t("checkout.summary")}</h2><span aria-hidden className="relative size-4 shrink-0"><i className="absolute inset-x-0 top-1/2 -mt-px h-[2px] bg-current" /><i className="absolute inset-y-0 start-1/2 -ms-px w-[2px] bg-current transition-transform duration-300 group-open:scale-y-0" /></span></summary>
          <ul className="my-5 grid gap-4">
            {[...cart.items.map((i) => ({ ...i, box: false })), ...cart.boxes.flatMap((b) => b.items.map((i) => ({ ...i, box: true })))].map((i, k) => { const l = q?.lines[i.variantId]; return <li key={k} className="grid grid-cols-[2.4rem_1fr_auto] items-center gap-3">{l?.image ? <Image src={l.image} alt="" width={38} height={58} className="h-auto w-[38px]" /> : <span className="skeleton h-14 w-[38px]" />}<span>{l?.name} × <span className="num">{i.qty}</span>{i.box && <span className="soft block text-[0.95rem]">{t("cart.box")}</span>}</span></li>; })}
          </ul>
          <Link href={href("/cart")} className="link mb-3 inline-block py-2">{t("cart.edit")}</Link>
          <Totals />
          <div className="mt-3 grid gap-1">{q?.issues.map((i, k) => <IssueText key={k} issue={i} />)}{q?.code && !q.code.ok && <p className="text-[0.95rem] font-semibold text-alert">{t(`cart.code.${q.code.reason ?? "not_found"}`)}</p>}</div>
        </details>
      </aside>
    </div>
  );
}
