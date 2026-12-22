"use client";
import { useState } from "react";
import type { Product } from "@/lib/catalog";
import { useI18n } from "../site/i18n";
import { Pack } from "../site/pack";
import { Tag } from "../site/tag";
import { Facts } from "./facts";

export function FactsPicker({ products }: { products: Product[] }) {
  const { t } = useI18n();
  const [i, set] = useState(0), p = products[i];
  if (!p) return null;
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
      <div>
        <div role="group" aria-label={t("shop.flavour")} className="mb-8 flex flex-wrap gap-2.5">{products.map((x, k) => <button key={x.id} type="button" aria-pressed={k === i} onClick={() => set(k)} className="min-h-11 rounded-tag">{k === i ? <Tag color={x.tagColor} className="text-lg">{x.name}</Tag> : <span className="px-[0.6em] text-lg font-semibold underline decoration-1 underline-offset-4">{x.name}</span>}</button>)}</div>
        <div key={p.id} className="mx-auto w-[min(58vw,22rem)]" style={{ animation: "fade .5s" }}><Pack media={p.hero} sizes="22rem" /></div>
      </div>
      <div key={p.id}><Facts n={p.nutrition} /></div>
    </div>
  );
}
