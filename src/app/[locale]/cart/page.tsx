import type { Metadata } from "next";
import { CartView } from "@/components/site/cart-view";
import { PageHead } from "@/components/site/page-head";
import { getDict } from "@/content";
import type { Locale } from "@/lib/money";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/cart">): Promise<Metadata> {
  const l = (await params).locale as Locale, d = await getDict(l);
  return pageMeta(l, "/cart", d["cart.title"], d["cart.emptyBody"], { index: false });
}
export default async function CartPage({ params }: PageProps<"/[locale]/cart">) {
  const d = await getDict((await params).locale as Locale);
  return <><PageHead title={d["cart.title"]} className="!pb-8" /><div data-tone="light" className="wrap min-h-[50vh] bg-paper pb-24"><CartView page /></div></>;
}
