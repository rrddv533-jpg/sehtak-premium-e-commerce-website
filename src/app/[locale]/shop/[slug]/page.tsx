import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BuyPanel } from "@/components/shop/buy-panel";
import { Facts } from "@/components/shop/facts";
import { Fav } from "@/components/shop/fav";
import { Gallery } from "@/components/shop/gallery";
import { Recent } from "@/components/shop/recent";
import { Disclosure } from "@/components/site/disclosure";
import { I18nProvider } from "@/components/site/i18n";
import { Pack } from "@/components/site/pack";
import { Tag } from "@/components/site/tag";
import { getDict, pick } from "@/content";
import { getCatalog } from "@/lib/catalog";
import type { Locale } from "@/lib/money";
import { jsonLd, pageMeta, siteUrl } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/shop/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params, l = locale as Locale;
  const p = (await getCatalog(l)).find((x) => x.slug === slug);
  if (!p) return {};
  const img = p.media.find((m) => m.kind === "image" && !m.isCutout);
  return pageMeta(l, `/shop/${slug}`, p.seoTitle || p.name, p.seoDescription || p.description, img ? { image: img.url } : {});
}

export default async function ProductPage({ params }: PageProps<"/[locale]/shop/[slug]">) {
  const { locale, slug } = await params, l = locale as Locale;
  const [d, all] = await Promise.all([getDict(l), getCatalog(l)]);
  const p = all.find((x) => x.slug === slug);
  if (!p) notFound();
  const n = p.nutrition, url = `${siteUrl()}/${l}/shop/${slug}`;
  const ld = {
    "@context": "https://schema.org", "@type": "Product", name: `SEHTAK ${p.name}`, description: p.description, sku: p.sku, url, brand: { "@type": "Brand", name: "SEHTAK" }, category: "Protein snack",
    image: p.media.filter((m) => m.kind === "image" && !m.isPlaceholder).map((m) => (m.url.startsWith("http") ? m.url : siteUrl() + m.url)), ...(p.netWeightG ? { weight: { "@type": "QuantitativeValue", value: p.netWeightG, unitCode: "GRM" } } : {}),
    ...(p.price != null ? { offers: { "@type": "Offer", url, price: p.price, priceCurrency: "IQD", availability: `https://schema.org/${p.available > 0 ? "InStock" : "OutOfStock"}`, itemCondition: "https://schema.org/NewCondition" } } : {}),
  };
  const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [[d["common.home"], ""], [d["nav.shop"], "/shop"], [p.name, `/shop/${slug}`]].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${siteUrl()}/${l}${path}` })) };
  const stats = [[n?.proteinG != null ? Math.round(n.proteinG * 10) / 10 : null, d["common.g"], d["product.protein"]], [n?.calories ?? null, "", d["common.kcal"]], [p.netWeightG, d["common.g"], d["product.weight"]]].filter((x) => x[0] != null);
  return (
    <I18nProvider dict={pick(d, ["checkout.err.phone", "checkout.fail.rate", "shop.recent"])}>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd([ld, crumbs])} />
      <div data-tone="light" className="bg-paper">
        <div className="wrap grid gap-8 pt-[calc(var(--head)+0.5rem)] pb-14 lg:grid-cols-[1.3fr_1fr] lg:gap-14 lg:pb-24">
          <Gallery key={p.id} p={p} />
          <div className="grid content-start gap-6 lg:pt-6">
            <nav aria-label="Breadcrumb"><Link href={`/${l}/shop`} className="link inline-block py-1.5">{d["nav.shop"]}</Link></nav>
            <div>
              <div className="flex items-start justify-between gap-4"><Tag color={p.tagColor} className="text-lg">{p.name}</Tag><Fav id={p.id} name={p.name} className="-mt-1.5 -me-3" /></div>
              <h1 className="display mt-4 text-[clamp(2.8rem,6vw,5.8rem)] rtl:text-[clamp(2.2rem,4.6vw,4.4rem)]">{p.name}</h1>
              {p.subtitle && <p className="mt-3 text-xl font-semibold tracking-[-0.02em] rtl:tracking-normal">{p.subtitle}</p>}
            </div>
            <p className="lede max-w-[34rem]">{p.description}</p>
            {stats.length > 0 && <dl className="flex flex-wrap gap-x-9 gap-y-4">{stats.map(([v, u, label]) => <div key={label} className="flex flex-col-reverse"><dt>{label}</dt><dd className="num text-5xl leading-none font-extrabold">{v}<small className="ms-0.5 text-[0.42em]">{u}</small></dd></div>)}</dl>}
            <BuyPanel p={p} />
            {p.labelLine && <p className="text-[0.95rem] font-semibold">{p.labelLine}</p>}
            <div className="border-t-2">
              <Disclosure title={d["product.nutrition"]} open><Facts n={n} /></Disclosure>
              <Disclosure title={d["product.ingredients"]}>{p.ingredients.length ? <p className="text-lg">{p.ingredients.map((i) => i.name).join(l === "ar" ? "، " : ", ")}</p> : <p>{d["product.pending"]}</p>}</Disclosure>
              <Disclosure title={d["product.allergens"]}>
                {p.allergens.length ? <ul className="grid gap-2 text-lg">{p.allergens.map((a) => <li key={a.code}><b>{a.mayContain ? d["product.mayContain"] : d["product.contains"]}</b> {a.name}{a.note ? ` (${a.note})` : ""}</li>)}</ul> : <p>{d["product.allergenPending"]}</p>}
              </Disclosure>
              <Disclosure title={d["product.storage"]}><p className="text-lg">{p.storage}</p></Disclosure>
              <Disclosure title={d["product.shelf"]}><p className="text-lg">{p.shelfLife || d["product.shelfPending"]}</p></Disclosure>
              <Disclosure title={d["product.delivery"]}><p className="text-lg">{d["product.deliveryBody"]}</p><Link href={`/${l}/delivery`} className="link mt-2 inline-block py-2 font-semibold">{d["del.check"]}</Link></Disclosure>
              <Disclosure title={d["product.questions"]}><dl className="grid gap-4">{p.faqs.map((f) => <div key={f.q}><dt className="font-bold">{f.q}</dt><dd>{f.a}</dd></div>)}</dl><Link href={`/${l}/faq`} className="link inline-block py-2 font-semibold">{d["nav.faq"]}</Link></Disclosure>
            </div>
          </div>
        </div>
        {all.length > 1 && (
          <section className="border-t-2" aria-labelledby="others">
            <h2 id="others" className="display d-md wrap py-8 lg:py-10">{d["product.others"]}</h2>
            <ul className="grid grid-cols-2 border-t-2">{all.filter((x) => x.id !== p.id).slice(0, 2).map((x) => (
              <li key={x.id} className="not-last:border-e-2"><Link href={`/${l}/shop/${x.slug}`} className="group grid items-center gap-5 p-5 lg:grid-cols-[auto_1fr] lg:gap-10 lg:px-(--gutter) lg:py-10"><span className="mx-auto w-[min(72%,9rem)] transition-transform duration-700 ease-out-soft group-hover:-translate-y-2 lg:w-36"><Pack media={x.hero} morph={x.slug} sizes="9rem" decorative /></span><span className="text-center lg:text-start"><Tag color={x.tagColor} className="text-[1.05rem] lg:text-2xl">{x.name}</Tag></span></Link></li>
            ))}</ul>
          </section>
        )}
        <Recent products={all} except={p.slug} />
      </div>
    </I18nProvider>
  );
}
