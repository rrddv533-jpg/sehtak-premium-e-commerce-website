import type { Metadata } from "next";
import { TrackForm } from "@/components/shop/forms";
import { I18nProvider } from "@/components/site/i18n";
import { PageHead } from "@/components/site/page-head";
import { getDict, pick } from "@/content";
import type { Locale } from "@/lib/money";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/track">): Promise<Metadata> {
  const l = (await params).locale as Locale, d = await getDict(l);
  return pageMeta(l, "/track", d["nav.track"], d["track.body"]);
}
export default async function Track({ params }: PageProps<"/[locale]/track">) {
  const d = await getDict((await params).locale as Locale);
  return <I18nProvider dict={pick(d, ["track", "order.number", "checkout.phone", "checkout.phoneHint", "checkout.err.phone", "checkout.fail"])}><PageHead title={d["track.title"]} body={d["track.body"]} /><div data-tone="light" className="wrap min-h-[40vh] border-t-2 bg-paper py-10 pb-28 lg:py-14"><TrackForm /></div></I18nProvider>;
}
