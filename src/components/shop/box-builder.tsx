"use client";
import Image from "next/image";
import Link from "next/link";
import { canKey } from "@/lib/plural";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { Product } from "@/lib/catalog";
import { priceCart, type BoxRule } from "@/lib/pricing";
import { useCart } from "../site/cart-store";
import { DistrictSelect } from "../site/cart-view";
import { useI18n } from "../site/i18n";
import { useShopData } from "../site/shop-data";
import { Tag } from "../site/tag";

export type BoxSize = BoxRule;
const EMPTY = "";

/** A tray you fill can by can. Prices shown here use the same function the server uses to charge. */
export function BoxBuilder({ products, sizes, rounding, compact }: { products: Product[]; sizes: BoxSize[]; rounding: number; compact?: boolean }) {
  const { t, iqd, href, locale } = useI18n();
  const { districts, maxQty } = useShopData();
  const cart = useCart();
  const params = useSearchParams();
  const editKey = compact ? null : params.get("edit");
  const [size, setSize] = useState(sizes.find((s) => s.cans === 6 && !s.isCustom) ?? sizes[0]);
  const [slots, setSlots] = useState<string[]>(() => Array(size?.cans ?? 0).fill(EMPTY));
  const [added, setAdded] = useState(false);
  const open = products.filter((p) => p.purchasable);

  useEffect(() => {
    if (!editKey || !cart.ready) return;
    const b = useCart.getState().boxes.find((x) => x.key === editKey), s = b && sizes.find((x) => x.id === b.sizeId);
    if (b && s) { setSize(s); setSlots(b.items.flatMap((i) => Array(i.qty).fill(i.variantId))); }
  }, [editKey, cart.ready, sizes]);

  const count = (v: string) => slots.filter((x) => x === v).length;
  const left = slots.filter((x) => !x).length;
  const limit = (p: Product) => Math.min(p.available, maxQty * 4);
  const room = (p: Product) => left > 0 && count(p.variantId) < limit(p);
  const resize = (n: number) => setSlots((s) => { const f = s.filter(Boolean).slice(0, n); return [...f, ...Array(n - f.length).fill(EMPTY)]; });
  const choose = (s: BoxSize) => { setSize(s); resize(s.isCustom ? Math.max(s.cans, slots.length) : s.cans); };
  const put = (p: Product) => room(p) && setSlots((s) => { const n = [...s]; n[n.indexOf(EMPTY)] = p.variantId; return n; });
  const take = (v: string) => setSlots((s) => { const n = [...s]; const i = n.lastIndexOf(v); if (i >= 0) { n.splice(i, 1); n.push(EMPTY); } return n; });
  const even = () => setSlots((s) => {
    const out: string[] = []; const used = new Map<string, number>();
    for (let k = 0; out.length < s.length && k < s.length * open.length * 2; k++) { const p = open[k % open.length]; if ((used.get(p.variantId) ?? 0) < limit(p)) { out.push(p.variantId); used.set(p.variantId, (used.get(p.variantId) ?? 0) + 1); } }
    return [...out, ...Array(s.length - out.length).fill(EMPTY)];
  });

  const items = useMemo(() => { const m = new Map<string, number>(); slots.forEach((v) => v && m.set(v, (m.get(v) ?? 0) + 1)); return [...m].map(([variantId, qty]) => ({ variantId, qty })); }, [slots]);
  const by = (v: string) => products.find((p) => p.variantId === v);
  const price = useMemo(() => {
    if (!size) return null;
    const d = districts.find((x) => x.id === cart.districtId && x.active);
    const variants = new Map(products.map((p) => [p.variantId, { variantId: p.variantId, price: p.price, available: p.available, sellable: p.purchasable }]));
    // The saving is shown from the first can, so the box rule is relaxed for the preview only.
    const rule = { ...size, isCustom: true, cans: 1, maxCans: 999 };
    return priceCart({ items: [], boxes: items.length ? [{ key: "p", sizeId: size.id, items }] : [] }, { variants, boxes: new Map([[size.id, rule]]), code: null, district: d ? { id: d.id, feeIqd: d.fee ?? 0, minOrderIqd: 0, freeThresholdIqd: d.freeThreshold } : null, roundingIqd: rounding, maxQtyPerLine: 999 });
  }, [items, size, products, districts, cart.districtId, rounding]);
  const known = items.map((i) => ({ q: i.qty, n: by(i.variantId)?.nutrition }));
  const sum = (k: "proteinG" | "calories") => known.reduce((a, x) => a + (x.n?.[k] ?? 0) * x.q, 0);
  const partial = known.some((x) => x.n?.calories == null || x.n?.proteinG == null);

  if (!size || !open.length) return <p className="lede">{t("box.unavailable")}</p>;
  const cols = slots.length <= 4 ? "grid-cols-4" : slots.length <= 6 ? "grid-cols-3" : slots.length === 12 ? "grid-cols-4 lg:grid-cols-6" : "grid-cols-4";
  const add = () => { cart.putBox({ key: editKey ?? crypto.randomUUID().slice(0, 12), sizeId: size.id, items }); setAdded(true); setSlots(Array(slots.length).fill(EMPTY)); };
  const line = (l: string, v: string, strong = false) => <div className={`flex items-baseline justify-between gap-4 ${strong ? "border-t-2 pt-3 text-xl font-bold tracking-[-0.03em] rtl:tracking-normal" : ""}`}><dt>{l}</dt><dd className="num whitespace-nowrap">{v}</dd></div>;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-14">
      <div>
        <fieldset>
          <legend className="mb-3 font-semibold">{t("box.size")}</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {sizes.map((s) => (
              <label key={s.id} className={`relative grid min-h-[4.6rem] cursor-pointer content-center justify-items-center rounded-tag border-2 px-2 py-2 text-center transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-3 ${s.id === size.id ? "border-ink bg-ink text-paper" : "border-current hover:bg-ink/8"}`}>
                <input type="radio" name={compact ? "hsize" : "size"} className="sr-only" checked={s.id === size.id} onChange={() => choose(s)} />
                <span className={s.isCustom ? "text-[1.05rem] leading-tight font-bold" : "num text-3xl leading-none font-extrabold"}>{s.isCustom ? t("box.custom") : s.cans}</span>
                <span className="mt-1 text-[0.9rem] leading-tight">{s.discountPct > 0 ? t("box.save", { pct: s.discountPct }) : s.isCustom ? <span className="ltr-iso num">{s.cans}–{s.maxCans ?? 24}</span> : t(canKey(s.cans, locale))}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {size.isCustom && (
          <div className="mt-4 flex items-center gap-4">
            <input type="range" min={size.cans} max={size.maxCans ?? 24} value={slots.length} onChange={(e) => resize(Number(e.target.value))} className="h-11 flex-1 accent-ink" aria-label={t("box.customHint", { min: size.cans, max: size.maxCans ?? 24 })} />
            <output className="num text-2xl font-extrabold">{slots.length}</output>
          </div>
        )}
        <div className="frame mt-5 bg-white p-2 text-ink sm:p-3" data-testid="box-tray">
          <ul className={`grid gap-1.5 sm:gap-2 ${cols}`}>
            {slots.map((v, i) => { const p = v ? by(v) : null; return (
              <li key={i} className={`relative overflow-clip rounded-tag bg-mist ${slots.length <= 6 ? "aspect-[4/5] sm:aspect-square" : "aspect-[3/4]"}`}>
                {p?.hero ? (
                  <button type="button" onClick={() => take(v)} aria-label={`${t("cart.remove")} ${p.name}`} className="group grid size-full place-items-center" style={{ animation: "pop .45s var(--ease-out-soft)" }}>
                    <Image src={p.hero.url} alt="" width={208} height={320} sizes="(min-width: 1024px) 9rem, 22vw" className="h-[88%] w-auto max-w-[88%] object-contain transition-transform duration-300 group-hover:-translate-y-1" />
                  </button>
                ) : <span aria-label={t("box.empty")} role="img" className="num grid size-full place-items-center text-xl font-bold text-silver">{i + 1}</span>}
              </li>); })}
          </ul>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-lg font-bold" role="status">{left ? t("box.left", { n: left }) : t("box.full")}</p>
          <div className="flex gap-5"><button type="button" className="link py-2.5" onClick={even}>{t("box.surprise")}</button>{items.length > 0 && <button type="button" className="link py-2.5" onClick={() => setSlots(Array(slots.length).fill(EMPTY))}>{t("box.clear")}</button>}</div>
        </div>
      </div>

      <div className="grid content-start gap-7">
        <div>
          <h3 className="mb-3 font-semibold">{t("box.fill")}</h3>
          <ul className="border-t-2">
            {products.map((p) => { const c = count(p.variantId); return (
              <li key={p.id} className={`grid grid-cols-[2.6rem_1fr_auto] items-center gap-4 border-b-2 py-3 ${p.purchasable ? "" : "opacity-55"}`}>
                {p.hero && <Image src={p.hero.url} alt="" width={42} height={64} sizes="42px" className="h-auto w-[42px]" />}
                <div><Tag color={p.tagColor}>{p.name}</Tag><p className="num mt-1 text-[0.95rem]">{p.purchasable ? iqd(p.price!) : p.price == null ? t("product.notOnSale") : t("product.out")}</p></div>
                <div className="flex items-center" role="group" aria-label={p.name}>
                  <button type="button" className="grid size-12 place-items-center rounded-s-tag border-2 border-e-0 text-xl disabled:opacity-35" disabled={!c} onClick={() => take(p.variantId)} aria-label={`${t("product.less")}, ${p.name}`}>−</button>
                  <output className="num grid h-12 w-11 place-items-center border-y-2 text-lg font-semibold">{c}</output>
                  <button type="button" className="grid size-12 place-items-center rounded-e-tag border-2 border-ink bg-ink text-xl text-paper disabled:opacity-35" disabled={!p.purchasable || !room(p)} onClick={() => put(p)} aria-label={`${t("product.more")}, ${p.name}`} title={left && p.purchasable && !room(p) ? t("box.max") : undefined} data-testid={`box-add-${p.slug}`}>+</button>
                </div>
              </li>); })}
          </ul>
        </div>
        {!compact && items.length > 0 && (
          <div>
            <dl className="grid grid-cols-2 gap-4">
              <div className="flex flex-col-reverse"><dt>{t("box.protein")}</dt><dd className="num text-4xl leading-none font-extrabold">{Math.round(sum("proteinG") * 10) / 10}<small className="text-[0.45em]">{t("common.g")}</small></dd></div>
              <div className="flex flex-col-reverse"><dt>{t("box.calories")}</dt><dd className="num text-4xl leading-none font-extrabold">{sum("calories") ? Math.round(sum("calories")).toLocaleString("en-US") : "—"}</dd></div>
            </dl>
            {partial && <p className="soft mt-3 text-[0.95rem]">{t("box.partial")}</p>}
          </div>
        )}
        {!compact && <div><label htmlFor="box-d" className="mb-1.5 block font-semibold">{t("cart.district")}</label><DistrictSelect id="box-d" value={cart.districtId} onChange={cart.setDistrict} /></div>}
        <dl className="grid gap-2" aria-live="polite">
          {price && price.boxDiscount > 0 && <>{line(t("box.price"), iqd(price.subtotal))}{line(t("box.discount"), `\u200e−${iqd(price.boxDiscount)}`)}</>}
          {!compact && line(t("cart.delivery"), price?.deliveryFee == null || !items.length ? t("box.deliveryLater") : price.deliveryFee ? iqd(price.deliveryFee) : t("common.free"))}
          {line(t("box.final"), iqd(items.length ? price?.total ?? 0 : 0), true)}
        </dl>
        <div className="grid gap-2.5">
          <button type="button" className="btn btn-dark" disabled={left > 0} onClick={add} data-testid="box-submit">{left ? t("box.incomplete", { n: left }) : editKey ? t("box.update") : t("box.add")}</button>
          {compact && <Link href={href("/box")} className="btn btn-line">{t("home.box.cta")}</Link>}
          {added && <p role="status" className="sr-only">{t("product.added")}</p>}
        </div>
        {!compact && <p className="soft text-[0.95rem]">{t("box.fresh")}</p>}
      </div>
    </div>
  );
}
