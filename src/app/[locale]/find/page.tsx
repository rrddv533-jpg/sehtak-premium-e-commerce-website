import type { Metadata } from "next";
import { StoreFinder } from "@/components/shop/store-finder";
import { I18nProvider } from "@/components/site/i18n";
import { PageHead } from "@/components/site/page-head";
import { getDict, pick } from "@/content";
import { getStores } from "@/lib/catalog";
import type { Locale } from "@/lib/money";
import { jsonLd, pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/find">): Promise<Metadata> {
  const l = (await params).locale as Locale, d = await getDict(l);
  return pageMeta(l, "/find", d["seo.find.t"], d["seo.find.d"]);
}
export default async function Find({ params }: PageProps<"/[locale]/find">) {
  const l = (await params).locale as Locale;
  const [d, stores] = await Promise.all([getDict(l), getStores(l)]);
  const ld = stores.map((s) => ({ "@context": "https://schema.org", "@type": "Store", name: s.name, address: { "@type": "PostalAddress", streetAddress: s.address || s.area, addressLocality: "Baghdad", addressCountry: "IQ" }, geo: { "@type": "GeoCoordinates", latitude: s.lat, longitude: s.lng }, ...(s.phone ? { telephone: s.phone } : {}) }));
  return <I18nProvider dict={pick(d, ["find"])}>{ld.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />}<PageHead title={d["find.title"]} body={d["home.stores.body"]} className="!pb-8" /><StoreFinder stores={stores} /></I18nProvider>;
}
