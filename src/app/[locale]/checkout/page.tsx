import type { Metadata } from "next";
import { Checkout } from "@/components/shop/checkout";
import { I18nProvider } from "@/components/site/i18n";
import { PageHead } from "@/components/site/page-head";
import { getDict, pick } from "@/content";
import type { Locale } from "@/lib/money";
import { pageMeta } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export async function generateMetadata({ params }: PageProps<"/[locale]/checkout">): Promise<Metadata> {
  const l = (await params).locale as Locale, d = await getDict(l);
  return pageMeta(l, "/checkout", d["cart.checkout"], d["checkout.next"], { index: false });
}
export default async function CheckoutPage({ params }: PageProps<"/[locale]/checkout">) {
  const l = (await params).locale as Locale;
  const [d, s] = await Promise.all([getDict(l), getSettings()]);
  return (
    <I18nProvider dict={pick(d, ["checkout"])}>
      <PageHead title={d["checkout.title"]} size="d-lg" className="!pb-8" />
      <div data-tone="light" className="wrap min-h-[60vh] bg-paper pb-24"><Checkout splitFrom={s.commerce.splitDeliveryFromCans} /></div>
    </I18nProvider>
  );
}
