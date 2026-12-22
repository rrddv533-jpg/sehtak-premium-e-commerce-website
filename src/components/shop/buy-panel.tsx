"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/catalog";
import { waLink } from "@/lib/phone";
import { AddButton, Price, StockAlert, StockLine, useMaxQty } from "../site/buy";
import { Qty } from "../site/controls";
import { useI18n } from "../site/i18n";
import { useShopData } from "../site/shop-data";
import { track } from "../site/track";
import { remember } from "./recent";

export function BuyPanel({ p }: { p: Product }) {
  const { t, href } = useI18n();
  const { brand } = useShopData();
  const [qty, setQty] = useState(1), [stuck, setStuck] = useState(false);
  const max = useMaxQty(p), ref = useRef<HTMLDivElement>(null);
  useEffect(() => { remember(p.slug); track("product_view", { item: p.slug, ...(p.price ? { value: p.price, currency: "IQD" } : {}) }); }, [p.slug, p.price]);
  useEffect(() => { const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 }); io.observe(ref.current!); return () => io.disconnect(); }, []);
  return (
    <>
      <div className="flex items-baseline justify-between gap-4 border-y-2 py-4"><Price product={p} className="text-3xl font-extrabold" /><span className="font-semibold" data-testid="stock-line"><StockLine product={p} /></span></div>
      <div ref={ref} className="grid gap-2.5">
        {p.price != null && p.available < 1 && !p.launchAt ? <StockAlert productId={p.id} /> : (
          <div className="flex gap-2.5"><Qty value={qty} onChange={setQty} max={max} /><AddButton product={p} qty={qty} className="btn-dark flex-1" /></div>
        )}
        <a href={waLink(brand.whatsapp, t("product.waText", { name: `\u200e${p.name}\u200e`, qty }))} target="_blank" rel="noopener" className="btn btn-line" onClick={() => track("whatsapp_click", { from: "product", item: p.slug })}>{t("product.whatsapp")}</a>
        <Link href={href(`/subscriptions?flavour=${p.slug}`)} className="link justify-self-start py-2 font-semibold">{t("product.subscribe")}</Link>
      </div>
      {p.purchasable && (
        <div className={`buybar fixed inset-x-0 bottom-0 z-35 border-t-2 border-paper bg-ink px-4 pt-2.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] text-paper transition-transform duration-500 ease-out-soft lg:hidden ${stuck ? "" : "invisible translate-y-full"}`}>
          <div className="flex items-center gap-4"><p className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name}</span><Price product={p} /></p><AddButton product={p} qty={qty} className="btn-light" /></div>
        </div>
      )}
    </>
  );
}
