"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { Product } from "@/lib/catalog";
import { AddButton, Price, StockLine } from "../site/buy";
import { useI18n } from "../site/i18n";
import { Pack } from "../site/pack";
import { Tag } from "../site/tag";

/** Three shelves. The one you point at opens into its own environment. */
export function Collection({ products }: { products: Product[] }) {
  const { t, href } = useI18n();
  const [on, set] = useState(0);
  return (
    <ul className="no-bar flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-(--gutter) lg:h-[min(47rem,84vh)] lg:gap-0 lg:overflow-visible lg:border-y-2 lg:px-0">
      {products.map((p, i) => {
        const open = i === on, dark = p.scene !== "cream", n = p.nutrition;
        return (
          <li key={p.id} onPointerEnter={(e) => e.pointerType === "mouse" && set(i)} onFocus={() => set(i)}
            className={`group relative isolate flex w-[80vw] max-w-[24rem] shrink-0 snap-center flex-col overflow-clip rounded-frame border-2 border-ink transition-[flex-grow,color] duration-700 ease-out-soft lg:w-auto lg:max-w-none lg:shrink lg:basis-0 lg:rounded-none lg:border-0 lg:not-last:border-e-2 ${open ? "lg:grow-[1.75]" : "lg:grow"} ${dark ? "max-lg:text-paper" : ""} ${open && dark ? "lg:text-paper" : "lg:text-ink"}`}>
            <div aria-hidden className={`absolute inset-0 -z-10 transition-opacity duration-700 ${open ? "" : "lg:opacity-0"}`} style={{ background: dark ? "#191919" : "#f3ead2" }}>
              {p.sceneImage && <Image src={p.sceneImage} alt="" fill sizes="(min-width: 1024px) 46vw, 80vw" className={`object-cover ${dark ? "opacity-75" : ""}`} />}
              {dark && <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(8_8_8/.82),rgb(8_8_8/.12)_55%)]" />}
            </div>
            <div className="flex items-start justify-between gap-3 p-5 lg:p-7">
              <Tag color={p.tagColor} className="text-[1.05rem]">{p.name}</Tag>
              <span className="text-[0.95rem] font-semibold"><StockLine product={p} /></span>
            </div>
            <Link href={href(`/shop/${p.slug}`)} tabIndex={-1} aria-hidden className="relative mx-auto flex min-h-0 w-full flex-1 items-center justify-center px-6">
              <div className={`w-[62%] transition-transform duration-700 ease-out-soft lg:h-full lg:w-auto lg:[aspect-ratio:1043/1600] ${open ? "lg:-translate-y-1 lg:scale-[1.03]" : "lg:scale-90"}`}><Pack media={p.hero} morph={p.slug} sizes="(min-width: 1024px) 26rem, 50vw" decorative /></div>
            </Link>
            <div className="grid gap-4 p-5 lg:p-7">
              <div className="flex items-end justify-between gap-4">
                <p className="flex gap-6">
                  {n?.proteinG != null && <span><b className="num block text-4xl leading-none font-extrabold">{Math.floor(n.proteinG)}<small className="text-[0.45em]">{t("common.g")}</small></b><span className="text-[0.95rem]">{t("product.protein")}</span></span>}
                  {n?.calories != null && <span><b className="num block text-4xl leading-none font-extrabold">{Math.round(n.calories)}</b><span className="text-[0.95rem]">{t("common.kcal")}</span></span>}
                </p>
                <Price product={p} className="text-lg font-bold" />
              </div>
              <div className="flex flex-wrap gap-2.5">
                <AddButton product={p} className={`flex-1 max-lg:btn-light ${dark ? (open ? "btn-light" : "lg:btn-dark") : "btn-dark max-lg:!bg-ink max-lg:!text-paper"}`} />
                <Link href={href(`/shop/${p.slug}`)} className="btn btn-line flex-1" aria-label={`${t("product.view")}: ${p.name}`}>{t("product.view")}</Link>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
