import type { Metadata } from "next";
import { AreaCheck } from "@/components/shop/forms";
import { I18nProvider } from "@/components/site/i18n";
import { PageHead } from "@/components/site/page-head";
import { getDict, pick } from "@/content";
import { getDistricts } from "@/lib/catalog";
import type { Locale } from "@/lib/money";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/delivery">): Promise<Metadata> {
  const l = (await params).locale as Locale, d = await getDict(l);
  return pageMeta(l, "/delivery", d["seo.del.t"], d["seo.del.d"]);
}
export default async function Delivery({ params }: PageProps<"/[locale]/delivery">) {
  const l = (await params).locale as Locale;
  const [d, districts] = await Promise.all([getDict(l), getDistricts(l)]);
  return <I18nProvider dict={pick(d, ["del", "subs.choose", "subs.chosen", "contact.name", "checkout.phone", "checkout.err.phone", "checkout.fail", "track.none"])}><PageHead title={d["del.title"]} body={d["del.body"]} /><AreaCheck districts={districts} /></I18nProvider>;
}
