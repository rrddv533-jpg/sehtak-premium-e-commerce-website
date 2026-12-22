import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Collection } from "@/components/home/collection";
import { Experience } from "@/components/home/experience";
import { Hero } from "@/components/home/hero";
import { Ingredients } from "@/components/home/ingredients";
import { Numbers } from "@/components/home/numbers";
import { Occasions } from "@/components/home/occasions";
import { Plans } from "@/components/home/plans";
import { StoresTeaser } from "@/components/home/stores";
import { BoxBuilder } from "@/components/shop/box-builder";
import { Headline } from "@/components/site/headline";
import { I18nProvider } from "@/components/site/i18n";
import { Pack } from "@/components/site/pack";
import { getDict, pick } from "@/content";
import { getBoxSizes, getCatalog, getGallery, getPlans, getStores } from "@/lib/catalog";
import type { Locale } from "@/lib/money";
import { pageMeta } from "@/lib/seo";
import { LoopVideo } from "@/components/home/loop-video";
import { getSettings } from "@/lib/settings";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const l = (await params).locale as Locale, d = await getDict(l);
  return pageMeta(l, "", d["seo.home.t"], d["seo.home.d"], { absolute: true });
}

export default async function Home({ params }: PageProps<"/[locale]">) {
  const l = (await params).locale as Locale;
  const [d, all, sizes, plans, stores, gallery, s] = await Promise.all([getDict(l), getCatalog(l), getBoxSizes(), getPlans(), getStores(l), getGallery(l), getSettings()]);
  const featured = all.filter((p) => p.featured && p.hero).slice(0, 4);
  const shown = featured.length ? featured : all.slice(0, 4);
  const story = shown[0];
  const ingredients = [...new Map(all.flatMap((p) => p.ingredients).map((i) => [i.slug, i])).values()];
  const prices = all.filter((p) => p.price != null).map((p) => p.price!);
  const h = (p: string) => `/${l}${p}`;
  return (
    <I18nProvider dict={pick(d, ["home", "shop.flavour", "checkout.err.phone", "checkout.fail.rate", "box", "subs", "find", "nut.disclaimer"])}>
      <Hero products={shown.map((p) => ({ id: p.id, slug: p.slug, name: p.name, tagColor: p.tagColor, hero: p.hero, protein: p.nutrition?.proteinG ?? null }))} />

      <section data-tone="light" aria-labelledby="h-col" className="bg-paper pt-[clamp(5rem,11vw,10.5rem)] pb-[clamp(3rem,6vw,6rem)]">
        <div className="wrap mb-9 grid items-end gap-6 lg:mb-14 lg:grid-cols-[1fr_auto]">
          <Headline id="h-col" text={d["home.collection.title"]} className="d-xl" />
          <div className="lg:pb-3"><p className="lede max-w-[20rem]">{d["home.collection.body"]}</p><Link href={h("/shop")} className="link mt-3 inline-block py-2 text-lg font-semibold">{d["home.collection.all"]}</Link></div>
        </div>
        <Collection products={shown} />
      </section>

      {story && <Experience product={story} />}

      <section data-tone="dark" aria-labelledby="h-nut" className="sect wrap bg-ink text-paper">
        <div className="mb-10 grid items-end gap-6 lg:mb-14 lg:grid-cols-[1fr_auto]"><Headline id="h-nut" text={d["home.nutrition.title"]} className="d-lg" /><p className="lede max-w-[18rem] lg:pb-2">{d["home.nutrition.body"]}</p></div>
        <Numbers products={shown} />
      </section>

      {ingredients.length > 0 && (
        <section data-tone="light" aria-labelledby="h-ing" className="sect wrap bg-paper">
          <div className="mb-10 grid items-end gap-6 lg:mb-14 lg:grid-cols-[1fr_auto]"><Headline id="h-ing" text={d["home.ingredients.title"]} className="d-xl" /><p className="lede max-w-[20rem] lg:pb-3">{d["home.ingredients.body"]}</p></div>
          <Ingredients items={ingredients} />
        </section>
      )}

      <section aria-labelledby="h-life" className="bg-paper pb-[clamp(5rem,11vw,10.5rem)]">
        <div data-tone="dark" className="relative mb-2.5 bg-ink text-paper h-[118vw] max-h-[44rem] overflow-clip lg:mb-4 lg:h-[56vw] lg:max-h-[56rem]">
          <Image src={s.images.everyday} alt="" fill sizes="100vw" quality={85} className="object-cover object-[78%_50%] lg:object-center" />
          {s.images.everydayVideo && <LoopVideo src={s.images.everydayVideo} poster={s.images.everyday} />}
          <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(8_8_8/.78),rgb(8_8_8/.5)_38%,transparent_64%)]" />
          <Headline id="h-life" text={d["home.life.title"]} className="d-xl absolute inset-x-(--gutter) top-[8%] lg:top-[9%]" />
        </div>
        <Occasions items={[
          { src: s.images.morning, label: d["home.life.1"] }, { src: s.images.training, label: d["home.life.2"] }, { src: s.images.lectures, label: d["home.life.3"] },
          { src: s.images.driving, label: d["home.life.4"], pos: "50% 62%" }, { src: s.images.late, label: d["home.life.5"] },
        ]} />
      </section>

      <section data-tone="light" aria-labelledby="h-box" className="sect wrap bg-mist">
        <div className="mb-10 grid items-end gap-6 lg:mb-14 lg:grid-cols-[1fr_auto]"><Headline id="h-box" text={d["home.box.title"]} className="d-xl" /><p className="lede max-w-[20rem] lg:pb-3">{d["home.box.body"]}</p></div>
        <Suspense><BoxBuilder compact products={all} sizes={sizes} rounding={s.commerce.roundingIqd} /></Suspense>
      </section>

      <section data-tone="dark" aria-labelledby="h-sub" className="sect wrap bg-ink text-paper">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.5fr] lg:gap-20">
          <div className="lg:sticky lg:top-28 lg:self-start"><Headline id="h-sub" text={d["home.subs.title"]} className="d-lg lg:!text-[clamp(2.9rem,5.6vw,6rem)]" /><p className="lede mt-6 max-w-[24rem]">{d["home.subs.body"]}</p><Link href={h("/subscriptions")} className="btn btn-light mt-8">{d["home.subs.cta"]}</Link></div>
          <Plans unit={prices.length ? Math.min(...prices) : null} rounding={s.commerce.roundingIqd} plans={plans.map((p) => ({ id: p.id, slug: p.slug, name: l === "ar" ? p.nameAr : p.nameEn, blurb: l === "ar" ? p.blurbAr : p.blurbEn, cansPerWeek: p.cansPerWeek, minCans: p.minCans, maxCans: p.maxCans, discountPct: p.discountPct, featured: p.isFeatured }))} />
        </div>
      </section>

      {stores.length ? (
        <section data-tone="light" aria-labelledby="h-find" className="bg-paper pt-[clamp(5rem,11vw,10.5rem)]">
          <div className="wrap mb-10 grid items-end gap-6 lg:grid-cols-[1fr_auto]"><Headline id="h-find" text={d["home.stores.title"]} className="d-xl" /><p className="lede max-w-[18rem] lg:pb-3">{d["home.stores.body"]}</p></div>
          <StoresTeaser stores={stores} />
        </section>
      ) : (
        <section data-tone="light" aria-labelledby="h-find" className="relative grid min-h-[120vw] content-start overflow-clip bg-mist lg:min-h-[56vw]">
          <Image src={s.images.baghdad} alt="" fill sizes="100vw" quality={85} className="object-cover object-[42%_50%]" />
          <div className="wrap relative pt-20"><Headline id="h-find" text={d["home.stores.title"]} className="d-xl" /><p className="lede mt-6 max-w-[24rem] font-semibold">{d["find.none"]}</p><Link href={h("/find")} className="btn btn-dark mt-6">{d["home.stores.cta"]}</Link></div>
        </section>
      )}

      <section data-tone="dark" aria-labelledby="h-ws" className="relative overflow-clip bg-ink text-paper">
        <div className="wrap sect relative z-10 grid gap-8 lg:w-1/2 lg:pe-0">
          <Headline id="h-ws" text={d["home.wholesale.title"]} className="d-xl" />
          <p className="lede max-w-[24rem]">{d["home.wholesale.body"]}</p>
          <div><Link href={h("/wholesale")} className="btn btn-light">{d["home.wholesale.cta"]}</Link></div>
        </div>
        <ul aria-hidden className="grid grid-cols-6 border-t-2 border-charcoal lg:absolute lg:inset-y-0 lg:end-0 lg:w-[46%] lg:grid-cols-5 lg:content-center lg:border-t-0">
          {Array.from({ length: 20 }, (_, i) => shown[i % shown.length]).map((p, i) => p?.hero && <li key={i} className={`border-e-2 border-b-2 border-charcoal p-[12%] ${i >= 12 ? "max-lg:hidden" : ""}`}><Pack media={p.hero} sizes="(min-width: 1024px) 9vw, 16vw" decorative /></li>)}
        </ul>
      </section>

      {gallery.length > 0 && (
        <section data-tone="light" aria-labelledby="h-ig" className="sect bg-paper">
          <div className="wrap mb-8 flex flex-wrap items-end justify-between gap-5 lg:mb-10">
            <h2 id="h-ig" className="display d-lg !normal-case ltr-iso"><span dir="ltr">@{s.brand.instagram}</span></h2>
            <a href={`https://www.instagram.com/${s.brand.instagram}/`} target="_blank" rel="noopener" className="btn btn-dark">{d["home.insta.cta"]}</a>
          </div>
          <ul className="no-bar flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-(--gutter) lg:grid lg:grid-cols-6 lg:gap-4 lg:overflow-visible">
            {gallery.slice(0, 6).map((g) => (
              <li key={g.id} className="w-[62vw] max-w-[19rem] shrink-0 snap-start lg:w-auto lg:max-w-none">
                <a href={g.href || `https://www.instagram.com/${s.brand.instagram}/`} target="_blank" rel="noopener" className="group relative block aspect-[4/5] overflow-clip rounded-frame"><Image src={g.image} alt={g.alt} fill sizes="(min-width: 1024px) 16vw, 62vw" className="object-cover transition-transform duration-[900ms] ease-out-soft group-hover:scale-[1.05]" /></a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </I18nProvider>
  );
}
