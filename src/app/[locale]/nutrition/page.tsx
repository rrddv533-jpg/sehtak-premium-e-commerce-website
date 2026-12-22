import type { Metadata } from "next";
import Link from "next/link";
import { Ingredients } from "@/components/home/ingredients";
import { Numbers } from "@/components/home/numbers";
import { FactsPicker } from "@/components/shop/facts-picker";
import { I18nProvider } from "@/components/site/i18n";
import { PageHead } from "@/components/site/page-head";
import { getDict, pick } from "@/content";
import { allergenLine } from "@/lib/allergens";
import { getCatalog } from "@/lib/catalog";
import type { Locale } from "@/lib/money";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/nutrition">): Promise<Metadata> {
  const l = (await params).locale as Locale, d = await getDict(l);
  return pageMeta(l, "/nutrition", d["seo.nut.t"], d["seo.nut.d"]);
}
export default async function Nutrition({ params }: PageProps<"/[locale]/nutrition">) {
  const l = (await params).locale as Locale;
  const [d, all] = await Promise.all([getDict(l), getCatalog(l)]);
  const ing = [...new Map(all.flatMap((p) => p.ingredients).map((i) => [i.slug, i])).values()];
  return (
    <I18nProvider dict={pick(d, ["nut", "shop.flavour", "home.nutrition.cta"])}>
      <PageHead title={d["nut.title"]} body={d["nut.body"]} tone="dark" />
      <div data-tone="dark" className="wrap bg-ink pb-[clamp(4rem,9vw,8rem)] text-paper"><Numbers products={all} link={false} /></div>
      <section data-tone="light" className="sect wrap bg-paper"><FactsPicker products={all} /></section>
      {ing.length > 0 && <section data-tone="light" className="wrap border-t-2 bg-paper py-[clamp(4rem,9vw,8rem)]"><h2 className="display d-lg mb-10 lg:mb-14">{d["nut.ingredients"]}</h2><Ingredients items={ing} /></section>}
      <section data-tone="light" className="grid border-t-2 bg-paper lg:grid-cols-2">
        <div className="wrap border-ink py-14 max-lg:border-b-2 lg:border-e-2 lg:py-20"><h2 className="display d-md">{d["nut.allergens"]}</h2><ul className="mt-6 grid gap-5">{all.map((p) => <li key={p.id}><b className="block text-lg">{p.name}</b>{p.allergens.length ? allergenLine(p.allergens, d, l) : d["product.allergenPending"]}</li>)}</ul><p className="mt-6 max-w-[34rem] font-semibold">{d["nut.allergensBody"]}</p></div>
        <div className="wrap py-14 lg:py-20"><h2 className="display d-md">{d["nut.storage"]}</h2><p className="num mt-6 text-[clamp(4.5rem,12vw,10rem)] leading-none font-extrabold ltr-iso" aria-hidden>4–8°</p><p className="lede mt-4 max-w-[26rem]">{d["nut.storageBody"]}</p></div>
      </section>
      <section data-tone="light" className="wrap flex flex-wrap items-center justify-between gap-6 border-t-2 bg-paper py-10"><p className="max-w-[40rem]">{d["nut.disclaimer"]}</p><Link href={`/${l}/shop`} className="btn btn-dark">{d["home.hero.primary"]}</Link></section>
    </I18nProvider>
  );
}
