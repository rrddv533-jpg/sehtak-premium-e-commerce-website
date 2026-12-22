"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/catalog";
import { useI18n } from "../site/i18n";
import { Tag } from "../site/tag";

/** Counts up the first time it is seen, and re-counts when the value changes. The real number is always in the markup. */
export function Counter({ value, digits = 1 }: { value: number; digits?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const show = (v: number) => { el.textContent = v.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: Number.isInteger(value) ? 0 : 1 }); };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { show(value); return; }
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const a = from.current, t0 = performance.now();
      const step = (now: number) => { const k = Math.min(1, (now - t0) / 1100), v = a + (value - a) * (1 - (1 - k) ** 4); show(k < 1 && digits ? Math.round(v * 10) / 10 : k < 1 ? Math.round(v) : value); from.current = v; if (k < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value, digits]);
  return <span ref={ref}>{value.toLocaleString("en-US", { maximumFractionDigits: digits })}</span>;
}

export function Numbers({ products, link = true }: { products: Product[]; link?: boolean }) {
  const { t, href } = useI18n();
  const [i, set] = useState(0);
  const p = products[i], n = p?.nutrition;
  if (!p) return null;
  const rows = [["product.protein", n?.proteinG, "common.g"], ["product.calories", n?.calories, "common.kcal"], ["product.carbs", n?.carbsG, "common.g"], ["product.fat", n?.fatG, "common.g"]] as const;
  const missing = rows.some((r) => r[1] == null);
  return (
    <div>
      <div role="group" aria-label={t("shop.flavour")} className="mb-8 flex flex-wrap gap-2.5 lg:mb-12">
        {products.map((x, k) => <button key={x.id} type="button" aria-pressed={k === i} onClick={() => set(k)} className={`min-h-11 rounded-tag ${k === i ? "" : "opacity-65 hover:opacity-100"}`}>{k === i ? <Tag color={x.tagColor} className="text-lg">{x.name}</Tag> : <span className="px-[0.6em] py-[0.32em] text-lg font-semibold underline decoration-1 underline-offset-4">{x.name}</span>}</button>)}
      </div>
      <dl className="border-t-2" aria-live="polite">
        {rows.map(([k, v, u]) => (
          <div key={k} className="flex items-baseline justify-between gap-6 border-b-2 py-2 lg:py-1">
            <dt className="text-[clamp(1.15rem,2.2vw,2rem)] font-semibold tracking-[-0.03em] rtl:tracking-normal">{t(k)}</dt>
            <dd className="num text-end text-[clamp(4rem,14.5vw,13.5rem)] leading-[0.92] font-extrabold">{v != null ? <><Counter value={v} digits={Number.isInteger(v) ? 0 : 1} /><small className="ms-[0.12em] text-[0.22em] font-bold tracking-normal">{t(u)}</small></> : <span className="soft" aria-label={t("product.pending")}>—</span>}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-8 flex flex-wrap items-start justify-between gap-6">
        <p className="soft max-w-[34rem]">{missing ? t("product.pending") : t("nut.disclaimer")}</p>
        {link && <Link href={href("/nutrition")} className="btn btn-line">{t("home.nutrition.cta")}</Link>}
      </div>
    </div>
  );
}
