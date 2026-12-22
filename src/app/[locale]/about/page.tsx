import { getSettings } from "@/lib/settings";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Headline } from "@/components/site/headline";
import { getDict } from "@/content";
import { getCatalog } from "@/lib/catalog";
import type { Locale } from "@/lib/money";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/about">): Promise<Metadata> {
  const l = (await params).locale as Locale, d = await getDict(l);
  return pageMeta(l, "/about", d["seo.about.t"], d["seo.about.d"]);
}
export default async function About({ params }: PageProps<"/[locale]/about">) {
  const l = (await params).locale as Locale;
  const [d, all, { images }] = await Promise.all([getDict(l), getCatalog(l), getSettings()]);
  const ing = [...new Map(all.flatMap((p) => p.ingredients).map((i) => [i.slug, i])).values()].filter((i) => i.image).slice(0, 4);
  const text = (k: "story" | "vision" | "ingredients" | "quality" | "making" | "future", cls = "") => <div className={cls}><h2 className="display d-md">{d[`about.${k}.t`]}</h2><p suppressHydrationWarning className="lede fade-up mt-5 max-w-[34rem]">{d[`about.${k}.b`]}</p></div>;
  return (
    <>
      <section data-tone="dark" className="relative flex min-h-[calc(100svh-var(--bar))] flex-col overflow-clip bg-ink pt-[calc(var(--head)+clamp(2rem,5vw,4.5rem))] text-paper">
        <Image src={images.baghdad} alt="" fill priority sizes="(max-width: 767px) 240vw, 100vw" quality={85} className="object-cover object-[27%_50%] md:object-[40%_50%]" />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(8_8_8/.82),rgb(8_8_8/.5)_48%,transparent_72%)]" />
        <div className="wrap relative"><Headline as="h1" text={d["about.title"]} className="text-[clamp(2.7rem,10.6vw,10.5rem)] rtl:text-[clamp(2.5rem,8vw,8rem)]" /></div>
      </section>
      <div data-tone="light" className="bg-paper">
        <p className="wrap max-w-[78rem] py-[clamp(4rem,9vw,9rem)] text-[clamp(1.7rem,4.2vw,4rem)] leading-[1.08] font-bold tracking-[-0.045em] text-balance rtl:leading-[1.5] rtl:tracking-normal">{d["about.intro"]}</p>
        <section className="grid border-t-2 lg:grid-cols-2"><div className="relative aspect-[4/5] lg:aspect-auto lg:min-h-[46rem]"><Image src={images.aboutStory} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" /></div>{text("story", "wrap self-end py-14 lg:p-16")}</section>
        <section className="grid border-t-2 lg:grid-cols-2">{text("vision", "wrap self-end py-14 lg:p-16")}<div className="relative aspect-[4/5] max-lg:order-first lg:aspect-auto lg:min-h-[46rem]"><Image src={images.aboutVision} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" /></div></section>
        {ing.length > 0 && <section className="border-t-2"><ul className="grid grid-cols-2 lg:grid-cols-4">{ing.map((i) => <li key={i.slug} className="relative aspect-square lg:aspect-[4/5]"><Image src={i.image!} alt={i.name} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" /></li>)}</ul>{text("ingredients", "wrap py-14 lg:py-20")}</section>}
      </div>
      <section data-tone="dark" className="wrap grid gap-14 bg-ink py-[clamp(4rem,9vw,9rem)] text-paper lg:grid-cols-2 lg:gap-20">{text("quality")}{text("making")}</section>
      <section data-tone="light" className="wrap sect bg-paper">{text("future")}<div className="mt-9 flex flex-wrap gap-3"><Link href={`/${l}/shop`} className="btn btn-dark">{d["home.hero.primary"]}</Link><Link href={`/${l}/wholesale`} className="btn btn-line">{d["home.wholesale.cta"]}</Link></div></section>
    </>
  );
}
