"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Product } from "@/lib/catalog";
import { useI18n } from "../site/i18n";
import { Pack } from "../site/pack";
import { Tag } from "../site/tag";

const KEY = "sehtak-seen";
const read = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };
export function remember(slug: string) { try { localStorage.setItem(KEY, JSON.stringify([slug, ...read().filter((x) => x !== slug)].slice(0, 8))); } catch { /* storage unavailable */ } }

export function Recent({ products, except }: { products: Pick<Product, "id" | "slug" | "name" | "tagColor" | "hero">[]; except?: string }) {
  const { t, href } = useI18n();
  const [slugs, set] = useState<string[]>([]);
  useEffect(() => set(read()), []);
  const list = slugs.filter((s) => s !== except).map((s) => products.find((p) => p.slug === s)).filter((p) => !!p).slice(0, 4);
  if (!list.length) return null;
  return (
    <section className="wrap border-t-2 py-10 lg:py-14" aria-labelledby="recent">
      <h2 id="recent" className="d-sm display mb-6">{t("shop.recent")}</h2>
      <ul className="flex flex-wrap gap-x-10 gap-y-6">{list.map((p) => <li key={p.id}><Link href={href(`/shop/${p.slug}`)} className="group flex items-center gap-4"><span className="w-14 transition-transform duration-500 ease-out-soft group-hover:-translate-y-1"><Pack media={p.hero} sizes="56px" decorative /></span><Tag color={p.tagColor}>{p.name}</Tag></Link></li>)}</ul>
    </section>
  );
}
