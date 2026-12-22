import type { Metadata } from "next";
import { Suspense } from "react";
import { Subscribe } from "@/components/shop/subscribe";
import { I18nProvider } from "@/components/site/i18n";
import { PageHead } from "@/components/site/page-head";
import { getDict, pick } from "@/content";
import { getCatalog, getPlans } from "@/lib/catalog";
import type { Locale } from "@/lib/money";
import { pageMeta } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export async function generateMetadata({ params }: PageProps<"/[locale]/subscriptions">): Promise<Metadata> {
  const l = (await params).locale as Locale, d = await getDict(l);
  return pageMeta(l, "/subscriptions", d["seo.subs.t"], d["seo.subs.d"]);
}
export default async function Subscriptions({ params }: PageProps<"/[locale]/subscriptions">) {
  const l = (await params).locale as Locale, ar = l === "ar";
  const [d, products, plans, s] = await Promise.all([getDict(l), getCatalog(l), getPlans(), getSettings()]);
  const { roundingIqd, leadDays, cutoffHour, subscriptionMaxDaysPerDelivery, subscriptionMinWeeks, subscriptionMaxWeeks } = s.commerce;
  return (
    <I18nProvider dict={pick(d, ["subs", "box", "checkout"])}>
      <PageHead title={d["subs.title"]} body={d["subs.body"]} tone="dark" />
      <div data-tone="light" className="wrap bg-paper py-12 pb-28 lg:py-16"><Suspense><Subscribe products={products} rules={{ roundingIqd, leadDays, cutoffHour, subscriptionMaxDaysPerDelivery, subscriptionMinWeeks, subscriptionMaxWeeks }}
        plans={plans.map((p) => ({ id: p.id, slug: p.slug, name: ar ? p.nameAr : p.nameEn, blurb: ar ? p.blurbAr : p.blurbEn, cansPerWeek: p.cansPerWeek, minCans: p.minCans, maxCans: p.maxCans, discountPct: p.discountPct, featured: p.isFeatured }))} /></Suspense></div>
    </I18nProvider>
  );
}
