"use client";
import Image from "next/image";
import Link from "next/link";
import { canKey } from "@/lib/plural";
import { useState } from "react";
import type { Issue } from "@/lib/pricing";
import { waLink } from "@/lib/phone";
import { useCart } from "./cart-store";
import { Dialog, Qty } from "./controls";
import { useI18n } from "./i18n";
import { useShopData } from "./shop-data";
import { track } from "./track";

export function Totals({ showDistrict = true }: { showDistrict?: boolean }) {
  const { t, iqd } = useI18n();
  const { quote: q, quoteState } = useCart();
  if (!q) return null;
  const row = (l: string, v: string, strong = false) => <div className={`flex items-baseline justify-between gap-4 ${strong ? "text-xl font-bold tracking-[-0.03em] rtl:tracking-normal" : ""}`}><dt>{l}</dt><dd className="num whitespace-nowrap">{v}</dd></div>;
  return (
    <dl className={`grid gap-2 transition-opacity ${quoteState === "loading" ? "opacity-55" : ""}`} aria-live="polite">
      {row(t("cart.subtotal"), iqd(q.subtotal))}
      {q.boxDiscount > 0 && row(t("cart.boxDiscount"), `\u200e−${iqd(q.boxDiscount)}`)}
      {q.codeDiscount > 0 && row(t("cart.codeDiscount"), `\u200e−${iqd(q.codeDiscount)}`)}
      {showDistrict && row(t("cart.delivery"), q.deliveryFee == null ? t("cart.deliveryPick") : q.deliveryFee ? iqd(q.deliveryFee) : t("common.free"))}
      <div className="mt-1 border-t-2 pt-3">{row(t("cart.total"), iqd(q.total), true)}</div>
    </dl>
  );
}

export function DistrictSelect({ id, value, onChange, invalid, describedBy }: { id: string; value: string | null; onChange: (v: string | null) => void; invalid?: boolean; describedBy?: string }) {
  const { t } = useI18n();
  const { districts } = useShopData();
  return (
    <select id={id} className="field" value={value ?? ""} aria-invalid={invalid} aria-describedby={describedBy} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">{t("cart.deliveryPick")}</option>
      {districts.filter((d) => d.active).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
    </select>
  );
}

export function IssueText({ issue }: { issue: Issue }) {
  const { t, iqd } = useI18n();
  const m = issue.code === "min_order" ? t("cart.minOrder", { min: iqd(issue.min), missing: iqd(issue.missing) })
    : issue.code === "code_min_subtotal" ? t("cart.code.min", { min: iqd(issue.min) })
    : issue.code === "insufficient_stock" ? (issue.available ? t("cart.stock", { n: issue.available }) : t("product.out"))
    : issue.code === "unavailable" ? t("cart.gone") : issue.code === "qty_limit" ? t("cart.qtyLimit", { n: issue.max }) : issue.code === "box_invalid" ? t("cart.boxInvalid") : "";
  return m ? <p className="text-[0.95rem] font-semibold text-alert">{m}</p> : null;
}

/** Shared by the drawer and the cart page. */
export function CartView({ page }: { page?: boolean }) {
  const { t, iqd, href, locale } = useI18n();
  const { brand, maxQty } = useShopData();
  const cart = useCart();
  const { items, boxes, quote: q, quoteState, ready } = cart;
  const [code, setCode] = useState(cart.code);
  const setOpen = cart.setOpen;
  const issue = (v: string) => q?.issues.find((i) => "variantId" in i && i.variantId === v);

  if (!ready) return <div className="grid gap-3 p-6">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-28" />)}</div>;
  if (!items.length && !boxes.length) return (
    <div className="grid flex-1 content-center justify-items-start gap-4 p-6">
      <p className="display d-md">{t("cart.empty")}</p>
      <p className="lede soft">{t("cart.emptyBody")}</p>
      <div className="mt-3 flex flex-wrap gap-3"><Link href={href("/shop")} className="btn btn-dark" onClick={() => setOpen(false)}>{t("nav.shop")}</Link><Link href={href("/box")} className="btn btn-line" onClick={() => setOpen(false)}>{t("nav.box")}</Link></div>
    </div>
  );

  const waText = () => q ? [t("nav.cart") + ":", ...[...items, ...boxes.flatMap((b) => b.items)].map((i) => `- \u200e${q.lines[i.variantId]?.name ?? ""}\u200e × ${i.qty}`), `${t("cart.total")}: ${iqd(q.total)}`].join("\n") : "";
  const blocking = !!q?.issues.length;
  const thumb = (src: string | null | undefined, w = 56) => src ? <Image src={src} alt="" width={w} height={Math.round(w * 1.534)} sizes={`${w}px`} className="h-auto" style={{ width: w }} /> : <div className="skeleton" style={{ width: w, height: w * 1.5 }} />;

  return (
    <div className={page ? "grid gap-12 lg:grid-cols-[1fr_26rem] lg:gap-20" : "flex min-h-0 flex-1 flex-col"}>
      <ul className={page ? "border-t-2" : "min-h-0 flex-1 overflow-y-auto overscroll-contain px-6"}>
        {items.map((i) => { const l = q?.lines[i.variantId]; const bad = issue(i.variantId); return (
          <li key={i.variantId} className="grid grid-cols-[auto_1fr] gap-5 border-b-2 border-mist py-5" data-testid="cart-line">
            <Link href={href(`/shop/${l?.slug ?? ""}`)} onClick={() => setOpen(false)} tabIndex={-1} aria-hidden>{thumb(l?.image)}</Link>
            <div className="grid content-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <p className="text-lg leading-tight font-bold tracking-[-0.03em] rtl:tracking-normal">{l?.name ?? <span className="skeleton inline-block h-5 w-36" />}</p>
                <p className="num whitespace-nowrap">{l?.price != null ? iqd(l.price * i.qty) : ""}</p>
              </div>
              {bad && <IssueText issue={bad} />}
              <div className="flex items-center justify-between gap-3">
                <Qty value={i.qty} min={1} max={Math.max(i.qty, Math.min(maxQty, l?.available ?? maxQty))} onChange={(n) => cart.setQty(i.variantId, n)} label={`${t("product.qty")}, ${l?.name ?? ""}`} />
                <button type="button" className="link py-3 text-[0.95rem]" onClick={() => cart.setQty(i.variantId, 0)} aria-label={`${t("cart.remove")} ${l?.name ?? ""}`}>{t("cart.remove")}</button>
              </div>
            </div>
          </li>); })}
        {boxes.map((b) => { const p = q?.boxes.find((x) => x.key === b.key); const cans = b.items.reduce((n, i) => n + i.qty, 0); return (
          <li key={b.key} className="border-b-2 border-mist py-5" data-testid="cart-box">
            <div className="flex items-start justify-between gap-3">
              <p className="text-lg leading-tight font-bold tracking-[-0.03em] rtl:tracking-normal">{t("cart.box")}, {cans} {t(canKey(cans, locale))}</p>
              <p className="num whitespace-nowrap">{p ? iqd(p.subtotal - p.discount) : ""}</p>
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-3">{b.items.map((i) => <li key={i.variantId} className="flex items-center gap-2.5 text-[0.95rem]">{thumb(q?.lines[i.variantId]?.image, 26)}<span>{q?.lines[i.variantId]?.name} × <span className="num">{i.qty}</span></span></li>)}</ul>
            {q?.issues.filter((x) => (x.code === "box_invalid" && x.key === b.key) || ("variantId" in x && b.items.some((i) => i.variantId === x.variantId) && !items.some((i) => i.variantId === x.variantId))).map((x, k) => <div key={k} className="mt-2"><IssueText issue={x} /></div>)}
            <div className="mt-2 flex gap-5"><Link className="link py-2 text-[0.95rem]" href={href(`/box?edit=${b.key}`)} onClick={() => setOpen(false)}>{t("cart.edit")}</Link><button type="button" className="link py-2 text-[0.95rem]" onClick={() => cart.removeBox(b.key)}>{t("cart.remove")}</button></div>
          </li>); })}
      </ul>

      <div className={page ? "grid content-start gap-5" : "grid max-h-[58dvh] gap-4 overflow-y-auto border-t-2 bg-white px-6 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <div><label htmlFor={`d-${page}`} className="mb-1.5 block text-[0.95rem] font-semibold">{t("cart.district")}</label><DistrictSelect id={`d-${page}`} value={cart.districtId} onChange={cart.setDistrict} /></div>
          <form onSubmit={(e) => { e.preventDefault(); cart.setCode(code.trim().toUpperCase()); }}>
            <label htmlFor={`c-${page}`} className="mb-1.5 block text-[0.95rem] font-semibold">{t("cart.code")}</label>
            <div className="flex"><input id={`c-${page}`} dir="ltr" autoComplete="off" autoCapitalize="characters" className="field !rounded-e-none rtl:text-end" value={code} onChange={(e) => { setCode(e.target.value); if (!e.target.value) cart.setCode(""); }} /><button className="btn btn-dark !rounded-s-none !px-4">{t("cart.apply")}</button></div>
          </form>
        </div>
        {q?.code && !q.code.ok && <p className="text-[0.95rem] font-semibold text-alert">{t(`cart.code.${q.code.reason ?? "not_found"}`)}</p>}
        {q?.issues.filter((i) => i.code === "min_order" || i.code === "code_min_subtotal").map((i) => <IssueText key={i.code} issue={i} />)}
        {q?.freeDeliveryGap != null && q.freeDeliveryGap > 0 && (
          <div><p className="text-[0.95rem]">{t("cart.freeGap", { amount: iqd(q.freeDeliveryGap) })}</p><div className="mt-1.5 h-1.5 bg-mist"><div className="h-full bg-ink transition-[width] duration-700 ease-out-soft" style={{ width: `${Math.max(4, 100 - (q.freeDeliveryGap / (q.freeDeliveryGap + q.subtotal - q.boxDiscount - q.codeDiscount)) * 100)}%` }} /></div></div>
        )}
        {q?.freeDelivery && <p className="text-[0.95rem] font-semibold text-ok">{t("cart.freeReached")}</p>}
        <Totals />
        <Eta />
        {quoteState === "error" && <p role="alert" className="text-[0.95rem] font-semibold text-alert">{t("cart.offline")}</p>}
        <div className="grid gap-2.5">
          <Link href={href("/checkout")} aria-disabled={blocking} className={`btn btn-dark ${blocking ? "pointer-events-none opacity-45" : ""}`} onClick={() => setOpen(false)} data-testid="go-checkout">{t("cart.checkout")}</Link>
          <a href={waLink(brand.whatsapp, waText())} target="_blank" rel="noopener" className="btn btn-line" onClick={() => track("whatsapp_click", { from: "cart" })}>{t("product.whatsapp")}</a>
          {page ? <Link href={href("/shop")} className="link justify-self-center py-2">{t("cart.continue")}</Link> : <button type="button" className="link justify-self-center py-1.5" onClick={() => setOpen(false)}>{t("cart.continue")}</button>}
        </div>
      </div>
    </div>
  );
}

function Eta() {
  const { t } = useI18n();
  const { districts } = useShopData();
  const d = districts.find((x) => x.id === useCart.getState().districtId);
  return d?.eta ? <p className="soft text-[0.95rem]">{t("cart.eta")}: {d.eta}</p> : null;
}

export function CartDrawer() {
  const { t } = useI18n();
  const { open, setOpen } = useCart();
  return (
    <Dialog side open={open} onClose={() => setOpen(false)} label={t("cart.title")}>
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b-2 px-6 py-3"><h2 className="d-sm display">{t("cart.title")}</h2><button type="button" className="py-3 font-semibold" onClick={() => setOpen(false)}>{t("common.close")}</button></div>
        <CartView />
      </div>
    </Dialog>
  );
}
