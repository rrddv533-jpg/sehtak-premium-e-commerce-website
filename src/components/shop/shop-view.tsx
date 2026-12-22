"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Product } from "@/lib/catalog";
import { AddButton, Price, StockAlert, StockLine, useMaxQty } from "../site/buy";
import { Dialog, Qty } from "../site/controls";
import { useI18n } from "../site/i18n";
import { Pack } from "../site/pack";
import { Tag } from "../site/tag";
import { Facts } from "./facts";
import { Fav } from "./fav";

type F = { q: string; flavours: string[]; stock: boolean; protein: boolean; kcal: boolean; sort: string };
const NONE: F = { q: "", flavours: [], stock: false, protein: false, kcal: false, sort: "featured" };
const fold = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u064b-\u065f\u0300-\u036f]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه");

export function ShopView({ products }: { products: Product[] }) {
  const { t, href } = useI18n();
  const [f, setF] = useState<F>(NONE);
  const [filterOpen, setFilterOpen] = useState(false);
  const [quick, setQuick] = useState<Product | null>(null), [quickOpen, setQuickOpen] = useState(false);
  const [cmp, setCmp] = useState<string[]>([]), [cmpOpen, setCmpOpen] = useState(false);
  const set = (x: Partial<F>) => setF((o) => ({ ...o, ...x }));

  // Filters live in the address bar, so a filtered view can be shared and survives going back.
  useEffect(() => { const p = new URLSearchParams(location.search); setF({ q: p.get("q") ?? "", flavours: p.get("f")?.split(",").filter(Boolean) ?? [], stock: p.has("stock"), protein: p.has("protein"), kcal: p.has("kcal"), sort: p.get("sort") ?? "featured" }); }, []);
  const [touched, touch] = useState(false);
  useEffect(() => {
    if (!touched) return;
    const p = new URLSearchParams(); if (f.q) p.set("q", f.q); if (f.flavours.length) p.set("f", f.flavours.join(",")); if (f.stock) p.set("stock", "1"); if (f.protein) p.set("protein", "1"); if (f.kcal) p.set("kcal", "1"); if (f.sort !== "featured") p.set("sort", f.sort);
    history.replaceState(history.state, "", `${location.pathname}${p.size ? `?${p}` : ""}`);
  }, [f, touched]);
  const change = (x: Partial<F>) => { touch(true); set(x); };

  const list = useMemo(() => {
    const q = fold(f.q.trim());
    const out = products.filter((p) => (!q || fold(`${p.name} ${p.nameEn} ${p.subtitle} ${p.description} ${p.ingredients.map((i) => i.name).join(" ")}`).includes(q)) && (!f.flavours.length || f.flavours.includes(p.slug)) && (!f.stock || p.available > 0) && (!f.protein || (p.nutrition?.proteinG ?? 0) >= 25) && (!f.kcal || (p.nutrition?.calories != null && p.nutrition.calories <= 350)));
    const inf = Number.MAX_SAFE_INTEGER;
    if (f.sort === "priceAsc") out.sort((a, b) => (a.price ?? inf) - (b.price ?? inf));
    if (f.sort === "priceDesc") out.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    if (f.sort === "protein") out.sort((a, b) => (b.nutrition?.proteinG ?? -1) - (a.nutrition?.proteinG ?? -1));
    return out;
  }, [products, f]);
  const active = f.flavours.length + Number(f.stock) + Number(f.protein) + Number(f.kcal);
  const chip = (on: boolean) => `min-h-11 rounded-tag border-2 px-3.5 text-[0.95rem] font-semibold transition-colors ${on ? "border-ink bg-ink text-paper" : "border-silver hover:border-ink"}`;
  const chips = (
    <div className="flex flex-wrap gap-2">
      {products.map((p) => <button key={p.id} type="button" aria-pressed={f.flavours.includes(p.slug)} className={chip(f.flavours.includes(p.slug))} onClick={() => change({ flavours: f.flavours.includes(p.slug) ? f.flavours.filter((x) => x !== p.slug) : [...f.flavours, p.slug] })}><i aria-hidden className="me-2 inline-block size-3 rounded-[2px] border border-current" style={{ background: p.tagColor }} />{p.name}</button>)}
      <button type="button" aria-pressed={f.stock} className={chip(f.stock)} onClick={() => change({ stock: !f.stock })}>{t("shop.inStock")}</button>
      <button type="button" aria-pressed={f.protein} className={chip(f.protein)} onClick={() => change({ protein: !f.protein })}>{t("shop.protein25")}</button>
      <button type="button" aria-pressed={f.kcal} className={chip(f.kcal)} onClick={() => change({ kcal: !f.kcal })}>{t("shop.kcal350")}</button>
    </div>
  );
  const picked = cmp.map((id) => products.find((p) => p.id === id)!).filter(Boolean);

  return (
    <>
      <div className="wrap grid gap-3 border-t-2 py-4 md:grid-cols-[minmax(12rem,20rem)_1fr_auto] md:items-center md:gap-5">
        <label className="block"><span className="sr-only">{t("shop.search")}</span><input type="search" className="field" placeholder={t("shop.search")} value={f.q} onChange={(e) => change({ q: e.target.value })} data-testid="shop-search" /></label>
        <div className="hidden md:block">{chips}</div>
        <div className="flex gap-3">
          <button type="button" className="btn btn-line flex-1 md:hidden" aria-haspopup="dialog" onClick={() => setFilterOpen(true)}>{t("shop.filter")}{active > 0 && <span className="num">({active})</span>}</button>
          <label className="flex-1 md:w-52"><span className="sr-only">{t("shop.sort")}</span><select className="field" value={f.sort} onChange={(e) => change({ sort: e.target.value })} data-testid="shop-sort">{(["featured", "priceAsc", "priceDesc", "protein"] as const).map((k) => <option key={k} value={k}>{t(`shop.sort.${k}`)}</option>)}</select></label>
        </div>
      </div>
      <p className="sr-only" role="status">{list.length} {t("shop.count")}</p>

      {list.length ? (
        <ul className="grid overflow-x-clip border-t-2 sm:grid-cols-2 lg:grid-cols-3" data-testid="shop-grid">
          {list.map((p) => (
            <li key={p.id} className="group relative -mt-[2px] flex flex-col border-y-2 sm:-me-[2px] sm:border-e-2" data-testid={`card-${p.slug}`}>
              <div className="flex items-start justify-between p-4 ps-(--gutter) sm:ps-5 lg:p-6"><Tag color={p.tagColor} className="mt-2 text-[1.05rem]">{p.name}</Tag><Fav id={p.id} name={p.name} /></div>
              <Link href={href(`/shop/${p.slug}`)} className="grid place-items-center px-8" aria-label={`${t("product.view")}: ${p.name}`}><div className={`w-[min(58%,17rem)] transition-transform duration-700 ease-out-soft group-hover:-translate-y-2 group-hover:scale-[1.03] ${p.purchasable ? "" : "opacity-60"}`}><Pack media={p.hero} morph={p.slug} sizes="(min-width: 1024px) 17rem, 55vw" decorative /></div></Link>
              <div className="mt-auto grid gap-4 p-5 pt-8 max-sm:px-(--gutter) lg:p-6">
                <div className="flex items-end justify-between gap-3">
                  <p className="flex gap-6">
                    {p.nutrition?.proteinG != null && <span><b className="num block text-3xl leading-none font-extrabold">{Math.floor(p.nutrition.proteinG)}<small className="text-[0.5em]">{t("common.g")}</small></b><span className="text-[0.95rem]">{t("product.protein")}</span></span>}
                    {p.nutrition?.calories != null && <span><b className="num block text-3xl leading-none font-extrabold">{Math.round(p.nutrition.calories)}</b><span className="text-[0.95rem]">{t("common.kcal")}</span></span>}
                  </p>
                  <p className="text-end"><Price product={p} className="block text-lg font-bold" /><span className="soft text-[0.95rem]"><StockLine product={p} /></span></p>
                </div>
                {p.price != null && p.available < 1 && !p.launchAt ? <StockAlert productId={p.id} /> : <AddButton product={p} className="btn-dark w-full" />}
                <div className="flex items-center justify-between">
                  <button type="button" className="link min-h-11 text-[0.95rem]" onClick={() => { setQuick(p); setQuickOpen(true); }}>{t("shop.quick")}</button>
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[0.95rem]"><input type="checkbox" className="size-5 accent-ink" checked={cmp.includes(p.id)} onChange={(e) => setCmp((c) => (e.target.checked ? [...c, p.id].slice(-4) : c.filter((x) => x !== p.id)))} />{t("shop.compare")}</label>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : <div className="wrap border-t-2 py-20"><p className="display d-md">{t("shop.none")}</p><button type="button" className="btn btn-dark mt-6" onClick={() => change(NONE)}>{t("shop.clear")}</button></div>}

      <div className={`fixed inset-x-0 bottom-0 z-35 border-t-2 border-paper bg-ink text-paper transition-transform duration-500 ease-out-soft ${cmp.length ? "" : "invisible translate-y-full"}`}>
        <div className="wrap flex items-center justify-between gap-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <p className="truncate font-semibold">{cmp.length < 2 ? t("shop.compareHint") : picked.map((p) => p.name).join(" / ")}</p>
          <div className="flex shrink-0 items-center gap-4"><button type="button" className="link min-h-11" onClick={() => setCmp([])}>{t("shop.clear")}</button><button type="button" className="btn btn-light" disabled={cmp.length < 2} onClick={() => setCmpOpen(true)}>{t("shop.compare")}</button></div>
        </div>
      </div>

      <Dialog open={filterOpen} onClose={() => setFilterOpen(false)} label={t("shop.filter")} side>
        <div className="flex h-full flex-col p-6"><div className="mb-6 flex items-center justify-between"><h2 className="display d-sm">{t("shop.filter")}</h2><button type="button" className="min-h-11 font-semibold" onClick={() => setFilterOpen(false)}>{t("common.close")}</button></div>{chips}<div className="mt-auto grid gap-2.5 pt-6"><button type="button" className="btn btn-dark" onClick={() => setFilterOpen(false)}>{list.length} {t("shop.count")}</button>{active > 0 && <button type="button" className="btn btn-line" onClick={() => change({ ...NONE, q: f.q, sort: f.sort })}>{t("shop.clear")}</button>}</div></div>
      </Dialog>
      <Dialog open={quickOpen} onClose={() => setQuickOpen(false)} label={quick?.name ?? t("shop.quick")}>{quick && <Quick p={quick} close={() => setQuickOpen(false)} />}</Dialog>
      <Dialog open={cmpOpen} onClose={() => setCmpOpen(false)} label={t("shop.compareTitle")}><Compare list={picked} close={() => setCmpOpen(false)} /></Dialog>
    </>
  );
}

function Quick({ p, close }: { p: Product; close: () => void }) {
  const { t, href } = useI18n();
  const [qty, setQty] = useState(1);
  const max = useMaxQty(p);
  return (
    <div className="grid md:grid-cols-[1fr_1.2fr]">
      <div className="grid place-items-center bg-mist p-8"><div className="w-[min(46vw,15rem)]"><Pack media={p.hero} sizes="15rem" /></div></div>
      <div className="grid content-start gap-5 p-6 md:p-8">
        <div className="flex items-start justify-between gap-4"><Tag color={p.tagColor}>{p.name}</Tag><button type="button" className="min-h-11 font-semibold" onClick={close}>{t("common.close")}</button></div>
        <p className="text-lg">{p.description}</p>
        <p className="flex items-baseline justify-between text-xl font-bold"><Price product={p} /><span className="soft text-base font-normal"><StockLine product={p} /></span></p>
        <div className="flex gap-2.5"><Qty value={qty} onChange={setQty} max={max} /><AddButton product={p} qty={qty} className="btn-dark flex-1" /></div>
        <Facts n={p.nutrition} />
        <Link href={href(`/shop/${p.slug}`)} className="link py-2 font-semibold">{t("product.view")}</Link>
      </div>
    </div>
  );
}

function Compare({ list, close }: { list: Product[]; close: () => void }) {
  const { t, iqd } = useI18n();
  const v = (x: number | null | undefined, u: string) => (x == null ? "—" : `${x} ${u}`);
  const rows: [string, (p: Product) => string][] = [
    [t("product.protein"), (p) => v(p.nutrition?.proteinG, t("common.g"))], [t("product.calories"), (p) => v(p.nutrition?.calories, t("common.kcal"))], [t("product.carbs"), (p) => v(p.nutrition?.carbsG, t("common.g"))], [t("product.fat"), (p) => v(p.nutrition?.fatG, t("common.g"))],
    [t("product.weight"), (p) => v(p.netWeightG, t("common.g"))], [t("common.price"), (p) => (p.price == null ? t("common.tba") : iqd(p.price))],
  ];
  return (
    <div className="p-6 md:p-8">
      <div className="mb-6 flex items-center justify-between"><h2 className="display d-md">{t("shop.compareTitle")}</h2><button type="button" className="min-h-11 font-semibold" onClick={close}>{t("common.close")}</button></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[30rem] text-start">
        <thead><tr><td />{list.map((p) => <th key={p.id} scope="col" className="px-2 pb-4 align-bottom"><div className="mx-auto mb-3 w-20"><Pack media={p.hero} sizes="80px" decorative /></div><Tag color={p.tagColor}>{p.name}</Tag></th>)}</tr></thead>
        <tbody>{rows.map(([l, g]) => <tr key={l} className="border-t-2"><th scope="row" className="py-3 pe-3 text-start font-semibold">{l}</th>{list.map((p) => <td key={p.id} className="num px-2 py-3 text-center text-lg">{g(p)}</td>)}</tr>)}
          <tr className="border-t-2"><td />{list.map((p) => <td key={p.id} className="px-2 pt-4 text-center"><AddButton product={p} className="btn-dark !px-4" /></td>)}</tr></tbody>
      </table></div>
    </div>
  );
}
