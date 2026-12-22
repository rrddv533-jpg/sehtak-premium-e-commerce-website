"use client";
import Image from "next/image";
import { useState } from "react";
import type { Product } from "@/lib/catalog";
import { useI18n } from "../site/i18n";

/** The four words from the front of the label, set large. Pointing at one brings its image forward. */
export function Ingredients({ items }: { items: Product["ingredients"] }) {
  const { t } = useI18n();
  const [on, set] = useState(0);
  const list = items.filter((i) => i.image);
  return (
    <div className="grid gap-10 lg:grid-cols-[1.25fr_1fr] lg:items-stretch lg:gap-16">
      <ul className="hidden content-between lg:grid">
        {list.map((x, i) => (
          <li key={x.slug} className="border-b-2 first:border-t-2">
            <button type="button" aria-pressed={i === on} onPointerEnter={() => set(i)} onFocus={() => set(i)} onClick={() => set(i)} className="flex w-full items-baseline justify-between gap-8 py-4 text-start">
              <span className={`display d-lg transition-[transform,opacity] duration-500 ease-out-soft ${i === on ? "translate-x-0" : "opacity-50"}`}>{x.name}</span>
              <span className={`max-w-[15rem] text-end transition-opacity duration-500 ${i === on ? "" : "opacity-0"}`}>{x.note}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="relative hidden min-h-[36rem] overflow-clip rounded-frame lg:block">
        {list.map((x, i) => <div key={x.slug} className="absolute inset-0 transition-[clip-path] duration-[900ms] ease-out-soft" style={{ clipPath: i === on ? "inset(0)" : i < on ? "inset(0 0 100% 0)" : "inset(100% 0 0 0)", zIndex: i === on ? 2 : 1 }}><Image src={x.image!} alt={i === on ? x.name : ""} fill sizes="40vw" className="object-cover" /></div>)}
        {list[on]?.isPlaceholder && <p className="absolute start-3 bottom-3 z-10 rounded-tag bg-paper px-2 py-1 text-[0.9rem] text-ink">{t("common.placeholderImage")}</p>}
      </div>
      <ul className="grid gap-9 sm:grid-cols-2 sm:gap-x-4 lg:hidden">
        {list.map((x) => <li key={x.slug}><div suppressHydrationWarning className="unmask"><div className="relative aspect-[5/4] overflow-clip rounded-frame"><Image src={x.image!} alt={x.name} fill sizes="(min-width: 640px) 46vw, 92vw" className="object-cover" /></div></div><h3 className="display mt-4 text-[clamp(2.6rem,12vw,3.2rem)] rtl:text-[clamp(2rem,9vw,2.5rem)]">{x.name}</h3><p className="mt-1.5 text-lg">{x.note}</p></li>)}
        {list.some((x) => x.isPlaceholder) && <li className="soft text-[0.95rem] sm:col-span-2">{t("common.placeholderImage")}</li>}
      </ul>
    </div>
  );
}
