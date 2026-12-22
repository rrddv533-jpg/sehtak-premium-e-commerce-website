"use client";
import { useMemo, useState } from "react";
import type { Key } from "@/content/dictionary";
import { waLink } from "@/lib/phone";
import { Disclosure } from "../site/disclosure";
import { useI18n } from "../site/i18n";
import { useShopData } from "../site/shop-data";

const CATS = ["product", "delivery", "orders", "subscriptions", "general"];
export function FaqList({ items }: { items: { id: string; category: string; q: string; a: string }[] }) {
  const { t } = useI18n();
  const { brand } = useShopData();
  const [q, set] = useState("");
  const hits = useMemo(() => { const k = q.trim().toLowerCase(); return k ? items.filter((f) => `${f.q} ${f.a}`.toLowerCase().includes(k)) : items; }, [q, items]);
  return (
    <div data-tone="light" className="wrap min-h-[60vh] bg-paper pb-28">
      <label className="block max-w-[34rem]"><span className="sr-only">{t("faq.search")}</span><input type="search" className="field !min-h-14 !text-lg" placeholder={t("faq.search")} value={q} onChange={(e) => set(e.target.value)} /></label>
      {hits.length ? CATS.map((c) => { const list = hits.filter((f) => (CATS.includes(f.category) ? f.category : "general") === c); return list.length > 0 && (
        <section key={c} className="mt-12 grid gap-5 lg:mt-16 lg:grid-cols-[1fr_2fr] lg:gap-16"><h2 className="display d-md">{t(`faq.cat.${c}` as Key)}</h2><div className="border-t-2">{list.map((f) => <Disclosure key={f.id} title={f.q}><p className="max-w-[40rem] text-lg">{f.a}</p></Disclosure>)}</div></section>); })
        : <div className="py-16" role="status"><p className="display d-md">{t("faq.none")}</p><a href={waLink(brand.whatsapp)} target="_blank" rel="noopener" className="btn btn-dark mt-6">{t("product.whatsapp")}</a></div>}
    </div>
  );
}
