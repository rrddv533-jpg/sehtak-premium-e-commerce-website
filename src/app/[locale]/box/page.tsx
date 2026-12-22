import type { Metadata } from "next";
import { Suspense } from "react";
import { BoxBuilder } from "@/components/shop/box-builder";
import { I18nProvider } from "@/components/site/i18n";
import { PageHead } from "@/components/site/page-head";
import { getDict, pick } from "@/content";
import { getBoxSizes, getCatalog } from "@/lib/catalog";
import type { Locale } from "@/lib/money";
import { pageMeta } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export async function generateMetadata({ params }: PageProps<"/[locale]/box">): Promise<Metadata> {
  const l = (await params).locale as Locale, d = await getDict(l);
  return pageMeta(l, "/box", d["seo.box.t"], d["seo.box.d"]);
}
export default async function BoxPage({ params }: PageProps<"/[locale]/box">) {
  const l = (await params).locale as Locale;
  const [d, products, sizes, s] = await Promise.all([getDict(l), getCatalog(l), getBoxSizes(), getSettings()]);
  return (
    <I18nProvider dict={pick(d, ["box", "home.box.cta"])}>
      <PageHead title={d["box.title"]} body={d["home.box.body"]} className="!pb-8" />
      <div data-tone="light" className="wrap border-t-2 bg-paper py-10 lg:py-14"><Suspense><BoxBuilder products={products} sizes={sizes} rounding={s.commerce.roundingIqd} /></Suspense></div>
    </I18nProvider>
  );
}
