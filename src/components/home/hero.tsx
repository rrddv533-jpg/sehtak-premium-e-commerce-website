"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/catalog";
import { Magnetic } from "../site/controls";
import { useI18n } from "../site/i18n";
import { Tag } from "../site/tag";

export type HeroProduct = Pick<Product, "id" | "slug" | "name" | "tagColor" | "hero"> & { protein: number | null };

/** The viewport becomes the label: keyline frame, one big number, one coloured tag, the can at the centre. */
export function Hero({ products }: { products: HeroProduct[] }) {
  const { t, href, ar } = useI18n();
  const [i, set] = useState(0);
  const root = useRef<HTMLElement>(null);
  const [l1, l2] = t("home.hero.title").split("\n");
  const p = products[i];

  useEffect(() => {
    let revert = () => {};
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (!root.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const mm = gsap.matchMedia(root.current);
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const d = ar ? -1 : 1;
        gsap.timeline({ scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: 0.4 }, defaults: { ease: "none" } })
          .to("[data-h=pack]", { yPercent: -7, scale: 1.07 }, 0).to("[data-h=l1]", { xPercent: -7 * d }, 0).to("[data-h=l2]", { xPercent: 7 * d }, 0).to("[data-h=ui]", { autoAlpha: 0, y: -40 }, 0);
      });
      revert = () => mm.revert();
    })();
    return () => revert();
  }, [ar]);

  return (
    <section ref={root} data-tone="dark" className="relative flex h-[calc(100svh-var(--bar))] min-h-[36rem] flex-col overflow-clip bg-ink text-paper lg:block lg:min-h-[42rem]">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_38%_44%_at_50%_54%,#2c2c2c,transparent)]" />
      <div aria-hidden className="frame pointer-events-none absolute inset-2.5 z-20 lg:inset-4" />
      <h1 aria-label={`${l1} ${l2 ?? ""}`} className="display d-hero contents">
        <span aria-hidden data-h="l1" className="d-hero relative z-0 mx-(--gutter) mt-[calc(var(--head)+0.6rem)] block lg:absolute lg:start-0 lg:top-[calc(var(--head)+0.5vh)] lg:mt-0"><span className="hero-rise block">{l1}</span></span>
        <span aria-hidden data-h="l2" className="d-hero relative z-20 mx-(--gutter) mt-[0.04em] block text-end lg:absolute lg:end-0 lg:bottom-[3.2vh] lg:mt-0"><span className="hero-rise block" style={{ "--i": 1 } as React.CSSProperties}>{l2}</span></span>
      </h1>

      <div data-h="pack" className="relative z-10 mx-auto min-h-0 w-full flex-1 will-change-transform lg:absolute lg:inset-x-0 lg:top-[21.5svh] lg:h-[61svh] lg:flex-none">
        <div className="hero-pack relative mx-auto h-full" style={{ aspectRatio: "1043 / 1600" }}>
          <div aria-hidden className="absolute inset-x-[2%] -bottom-[2.5%] h-[7%] rounded-[50%] bg-black blur-lg" />
          {products.map((x, k) => x.hero && (
            <Image key={x.id} src={x.hero.url} alt={k === i ? x.hero.alt : ""} aria-hidden={k !== i} width={1043} height={1600} quality={85} priority={k === 0} loading={k ? "lazy" : undefined} fetchPriority={k ? "low" : "high"} sizes="(min-width: 1024px) 38svh, 62vw"
              className={`absolute inset-0 size-full object-contain transition-[opacity,transform] duration-700 ease-out-soft ${k === i ? "" : "pointer-events-none translate-y-[5%] scale-[0.965] opacity-0"}`} />
          ))}
        </div>
      </div>

      <div data-h="ui" className="relative z-20 mx-(--gutter) mb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:static lg:m-0">
        {products.length > 1 && (
          <div className="mt-4 mb-4 flex flex-wrap items-center justify-center gap-2 lg:absolute lg:end-(--gutter) lg:top-[41svh] lg:m-0 lg:grid lg:justify-items-start lg:gap-2.5">
            {p?.protein != null && <p className="num mb-3 hidden text-[clamp(4rem,7.4vw,7rem)] leading-[0.8] font-extrabold lg:block">{Math.floor(p.protein)}<span className="ms-1 text-[0.32em] tracking-normal">{t("common.g")}</span><span className="mt-3 block font-sans text-[1.15rem] leading-tight font-semibold tracking-[-0.02em] rtl:tracking-normal">{t("product.protein")}</span></p>}
            <div role="group" aria-label={t("shop.flavour")} className="contents">
              {products.map((x, k) => <button key={x.id} type="button" aria-pressed={k === i} onClick={() => set(k)} className={`min-h-11 rounded-tag text-start transition-opacity ${k === i ? "" : "opacity-60 hover:opacity-100"}`}>{k === i ? <Tag color={x.tagColor} className="text-[0.95rem] lg:text-[1.05rem]">{x.name}</Tag> : <span className="inline-block px-[0.6em] py-[0.32em] text-[0.95rem] font-semibold tracking-[-0.02em] underline decoration-1 underline-offset-4 lg:text-[1.05rem] rtl:tracking-normal">{x.name}</span>}</button>)}
            </div>
          </div>
        )}
        <div className="lg:absolute lg:start-(--gutter) lg:top-[44svh] lg:max-w-[18rem]">
          <p className="lede mb-5 text-center max-lg:text-[1.05rem] max-lg:leading-snug lg:mb-7 lg:text-start">{t("home.hero.body")}</p>
          <div className="grid grid-cols-2 gap-2.5 lg:flex lg:flex-wrap lg:gap-3">
            <Magnetic className="max-lg:*:w-full"><Link href={href("/shop")} className="btn btn-light">{t("home.hero.primary")}</Link></Magnetic>
            <Magnetic className="max-lg:*:w-full"><Link href={href("/about")} className="btn btn-line max-lg:!px-3">{t("home.hero.secondary")}</Link></Magnetic>
          </div>
        </div>
      </div>
    </section>
  );
}
