"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Product } from "@/lib/catalog";
import { AddButton, Price } from "../site/buy";
import { useI18n } from "../site/i18n";
import { Pack } from "../site/pack";
import { Tag } from "../site/tag";

/**
 * The page scrolls normally throughout: the stage is sticky and the timeline only follows it.
 * Markup is the finished composition, so with reduced motion or no script it simply reads as a section.
 */
export function Experience({ product: p }: { product: Product }) {
  const { t, href, ar } = useI18n();
  const root = useRef<HTMLElement>(null);
  const n = p.nutrition;
  useEffect(() => {
    let revert = () => {};
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      const el = root.current; if (!el) return;
      gsap.registerPlugin(ScrollTrigger);
      const mm = gsap.matchMedia(el);
      mm.add({ ok: "(prefers-reduced-motion: no-preference)", wide: "(min-width: 1024px)" }, (c) => {
        const { ok, wide } = c.conditions as { ok: boolean; wide: boolean };
        if (!ok) return;
        const d = ar ? -1 : 1, q = gsap.utils.selector(el);
        gsap.timeline({
          defaults: { ease: "power2.out", duration: 1 },
          scrollTrigger: { trigger: el, start: "top top", end: "bottom bottom", scrub: 0.5, onUpdate: (s) => { el.dataset.tone = s.progress > 0.36 ? "dark" : "light"; } },
        })
          .fromTo(q("[data-x=pack]"), wide ? { xPercent: 0, x: () => d * innerWidth * 0.25, yPercent: 74, scale: 0.92 } : { yPercent: 70, scale: 1.12 }, wide ? { yPercent: 0, scale: 1.04 } : { yPercent: 22, scale: 1.12 }, 0)
          .fromTo(q("[data-x=title]"), { autoAlpha: 1 }, { autoAlpha: 0, y: -70, duration: 0.7, ease: "power1.in" }, 0.95)
          .fromTo(q("[data-x=dark]"), { autoAlpha: 0 }, { autoAlpha: 1, ease: "none" }, 1.05)
          .fromTo(q("[data-x=info]"), { color: "#080808" }, { color: "#f7f7f5", ease: "none", duration: 0.5 }, 1.1)
          .to(q("[data-x=pack]"), wide ? { x: 0, scale: 1 } : { yPercent: 0, scale: 1 }, 1.25)
          .fromTo(q("[data-x=name]"), { autoAlpha: 0, x: 90 * d }, { autoAlpha: 1, x: 0 }, 1.8)
          .fromTo(q("[data-x=fact]"), { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, stagger: 0.16, duration: 0.7 }, 2.2)
          .fromTo(q("[data-x=ing]"), { clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0% 0 0 0)", stagger: 0.14, duration: 0.8 }, 2.9)
          .fromTo(q("[data-x=buy]"), { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.6 }, 3.7)
          .to({}, { duration: 0.5 });
      });
      revert = () => mm.revert();
    })();
    return () => revert();
  }, [ar]);

  const facts = [[n?.proteinG, t("common.g"), t("product.protein")], [n?.calories, "", t("common.kcal")], [p.netWeightG, t("common.g"), t("product.weight")]].filter((f) => f[0] != null) as [number, string, string][];
  return (
    <section ref={root} data-tone="light" aria-label={t("home.experience.title").replaceAll("\n", " ")} className="relative motion-safe:h-[360vh]">
      <div className="relative overflow-clip bg-paper motion-safe:sticky motion-safe:top-0 motion-safe:h-svh motion-safe:min-h-[38rem]">
        <div data-x="dark" aria-hidden className="absolute inset-0 bg-graphite">
          {p.sceneImage && <Image src={p.sceneImage} alt="" fill sizes="100vw" className="object-cover opacity-35" />}
          <div className="absolute inset-0 bg-[linear-gradient(to_top,#080808,transparent_70%)]" />
        </div>
        <div data-x="title" className="z-10 flex flex-col justify-start gap-6 px-(--gutter) pt-[calc(var(--head)+3vh)] motion-safe:absolute motion-safe:inset-0 motion-reduce:relative motion-reduce:text-paper lg:justify-center lg:pt-0">
          <h2 aria-label={t("home.experience.title").replaceAll("\n", " ")} className="display d-xl">{t("home.experience.title")}</h2>
          <p className="lede max-w-[24rem]">{t("home.experience.body")}</p>
        </div>
        <div data-x="info" className="relative z-20 grid h-full grid-rows-[minmax(0,1fr)_auto] gap-5 px-(--gutter) pt-[calc(var(--head)+0.5rem)] pb-7 text-paper lg:grid-cols-2 lg:grid-rows-1 lg:items-center lg:gap-12 lg:py-20">
          <div className="grid h-full min-h-0 place-items-center max-lg:motion-reduce:h-96"><div data-x="pack" className="h-full max-h-[70svh] will-change-transform [aspect-ratio:1043/1600]"><Pack media={p.hero} sizes="(min-width: 1024px) 30rem, 55vw" /></div></div>
          <div className="grid content-center gap-5 lg:gap-9">
            <div data-x="name"><h3 className="display !text-[clamp(2.2rem,10.5vw,4rem)] lg:!text-[clamp(3rem,6.6vw,7rem)] rtl:!text-[clamp(1.9rem,8.6vw,3.4rem)] rtl:lg:!text-[clamp(2.6rem,5.4vw,5.6rem)]">{p.name}</h3></div>
            <dl className="flex gap-7 lg:gap-12">
              {facts.map(([v, u, l]) => <div key={l} data-x="fact" className="flex flex-col-reverse"><dt className="text-[0.95rem] lg:text-lg">{l}</dt><dd className="num text-[clamp(2.1rem,5vw,4.8rem)] leading-[0.95] font-extrabold">{v}{u && <small className="ms-0.5 text-[0.4em]">{u}</small>}</dd></div>)}
            </dl>
            <ul className="grid grid-cols-4 gap-2 lg:gap-3">
              {p.ingredients.filter((i) => i.image).slice(0, 4).map((i) => <li key={i.slug} data-x="ing"><div className="relative aspect-square overflow-clip rounded-tag lg:aspect-[4/5]"><Image src={i.image!} alt={i.name} fill sizes="(min-width: 1024px) 12vw, 22vw" className="object-cover" /></div><p className="mt-1.5 text-[0.95rem] leading-tight font-semibold">{i.name}</p></li>)}
            </ul>
            <div data-x="buy" className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <AddButton product={p} className="btn-light max-lg:flex-1" />
              <Price product={p} className="text-xl font-bold" />
              <Link href={href(`/shop/${p.slug}`)} className="link py-2 max-lg:sr-only">{t("product.view")}</Link>
            </div>
          </div>
        </div>
        <span className="sr-only"><Tag color={p.tagColor}>{p.name}</Tag></span>
      </div>
    </section>
  );
}
