import type { Metadata } from "next";
import { Recent } from "@/components/shop/recent";
import { ShopView } from "@/components/shop/shop-view";
import { I18nProvider } from "@/components/site/i18n";
import { PageHead } from "@/components/site/page-head";
import { getDict, pick } from "@/content";
import { getCatalog } from "@/lib/catalog";
import type { Locale } from "@/lib/money";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/shop">): Promise<Metadata> {
  const l = (await params).locale as Locale, d = await getDict(l);
  return pageMeta(l, "/shop", d["seo.shop.t"], d["seo.shop.d"]);
}
export default async function Shop({ params }: PageProps<"/[locale]/shop">) {
  const l = (await params).locale as Locale;
  const [d, products] = await Promise.all([getDict(l), getCatalog(l)]);
  return (
    <I18nProvider dict={pick(d, ["shop", "checkout.err.phone", "checkout.fail.rate"])}>
      <div data-tone="light" className="bg-paper pb-px">
        <PageHead title={d["shop.title"]} body={d["home.collection.body"]} />
        <ShopView products={products} />
        <Recent products={products} />
      </div>
    </I18nProvider>
  );
}
