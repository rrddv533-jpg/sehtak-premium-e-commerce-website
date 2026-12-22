"use client";
import Link from "next/link";
import { useState } from "react";
import { percentOf, roundCash } from "@/lib/money";
import { canKey } from "@/lib/plural";
import { useI18n } from "../site/i18n";

export type PlanView = { id: string; slug: string; name: string; blurb: string; cansPerWeek: number | null; minCans: number; maxCans: number; discountPct: number; featured: boolean };

/** Four rhythms, drawn as tally marks: one stroke per can, per week. */
export function Plans({ plans, unit, rounding }: { plans: PlanView[]; unit: number | null; rounding: number }) {
  const { t, iqd, href, locale } = useI18n();
  const [month, set] = useState(false);
  const cost = (n: number, pct: number) => { const list = unit! * n, w = list - roundCash(percentOf(list, pct), rounding); return { now: month ? w * 4 : w, save: (list - w) * (month ? 4 : 1) }; };
  return (
    <div>
      <div role="group" aria-label={t("subs.compare")} className="mb-6 inline-grid grid-cols-2 rounded-tag border-2">
        {[false, true].map((m) => <button key={String(m)} type="button" aria-pressed={month === m} onClick={() => set(m)} className={`min-h-12 px-5 font-semibold transition-colors ${month === m ? "bg-paper text-ink" : ""}`}>{t(m ? "subs.monthly" : "subs.weekly")}</button>)}
      </div>
      <ul className="border-t-2">
        {plans.map((p) => {
          const c = p.cansPerWeek && unit ? cost(p.cansPerWeek, p.discountPct) : null;
          return (
            <li key={p.id}>
              <Link href={href(`/subscriptions?plan=${p.slug}`)} className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 border-b-2 py-6 transition-[padding,background-color,color] duration-500 ease-out-soft hover:bg-paper hover:px-5 hover:text-ink lg:grid-cols-[1.1fr_1.2fr_auto] lg:py-7">
                <span><span className="d-md display block">{p.name}</span><span className="soft mt-2 block text-lg">{p.blurb}</span></span>
                <span className={`order-3 col-span-2 h-14 ${p.cansPerWeek ? "flex" : "hidden lg:flex"} items-end gap-[7px] lg:order-none lg:col-span-1 lg:h-20`} aria-hidden>
                  {Array.from({ length: p.cansPerWeek ?? 0 }, (_, i) => <i key={i} className="tally block h-full w-[9px] rounded-[2px] bg-current" style={{ "--i": i } as React.CSSProperties} />)}
                </span>
                <span className="text-end">
                  {!p.cansPerWeek && <span className="block"><b dir="ltr" className="num inline-block text-3xl leading-none font-extrabold lg:text-4xl">{p.minCans * (month ? 4 : 1)}–{p.maxCans * (month ? 4 : 1)}</b> <span>{t("common.cans")}</span></span>}
                  {p.cansPerWeek && <span className="block"><b className="num text-3xl leading-none font-extrabold lg:text-4xl">{p.cansPerWeek * (month ? 4 : 1)}</b> <span>{t(canKey(p.cansPerWeek * (month ? 4 : 1), locale))}</span></span>}
                  {c && <span className="num mt-1.5 block font-semibold">{iqd(c.now)}</span>}
                  {c && c.save > 0 && <span className="block text-[0.95rem]">{t("subs.saving")} <span className="num">{iqd(c.save)}</span></span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {!unit && <p className="soft mt-4">{t("subs.priceTba")}</p>}
    </div>
  );
}
