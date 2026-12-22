"use client";
import { useState } from "react";
import type { Nutrition } from "@/lib/catalog";
import { NUTRIENTS, per100g } from "@/lib/nutrition";
import { useI18n } from "../site/i18n";

const SUB = new Set(["fiberG", "sugarsG", "addedSugarsG", "saturatedFatG", "transFatG"]);
/** Shows only values recorded as verified. Anything missing is left out rather than guessed. */
export function Facts({ n, className = "" }: { n: Nutrition | null; className?: string }) {
  const { t } = useI18n();
  const [hundred, set] = useState(false);
  if (!n) return <p className="max-w-[36rem]">{t("product.pending")}</p>;
  const by100 = !!n.servingSizeG;
  const show = (v: number) => { const x = hundred ? per100g(v, n.servingSizeG) : v; return x == null ? "—" : (Math.round(x * 10) / 10).toLocaleString("en-US"); };
  const rows = NUTRIENTS.filter(([k]) => n[k] != null);
  return (
    <div className={`frame bg-white p-4 text-ink sm:p-5 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="display d-sm">{t("facts.title")}</h2>
        {by100 && <div role="group" aria-label={t("facts.title")} className="inline-grid grid-cols-2 rounded-tag border-2">{[false, true].map((h) => <button key={String(h)} type="button" aria-pressed={hundred === h} onClick={() => set(h)} className={`min-h-11 px-3.5 text-[0.95rem] font-semibold transition-colors ${hundred === h ? "bg-ink text-paper" : ""}`}>{t(h ? "facts.per100" : "facts.perServing")}</button>)}</div>}
      </div>
      <table className="mt-4 w-full border-t-[6px] text-start">
        <caption className="sr-only">{t("facts.title")}, {t(hundred ? "facts.per100" : "facts.perServing")}</caption>
        <tbody>
          {n.servingSizeG != null && !hundred && <tr className="border-b-2"><th scope="row" className="py-2 text-start font-normal">{t("facts.serving")}</th><td className="num py-2 text-end">{n.servingSizeG} {t("common.g")}</td></tr>}
          {rows.map(([k, u]) => (
            <tr key={k} className={`border-b ${k === "calories" ? "border-b-4" : ""} border-ink`}>
              <th scope="row" className={`py-2 text-start ${k === "calories" ? "text-xl font-extrabold" : SUB.has(k) ? "ps-5 font-normal" : "font-bold"}`}>{t(`facts.${k}`)}</th>
              <td className={`num py-2 text-end ${k === "calories" ? "text-3xl font-extrabold" : SUB.has(k) ? "" : "font-bold"}`}>{show(n[k]!)} <span className="font-sans text-[0.95rem] tracking-normal">{t(`common.${u}`)}</span></td>
            </tr>
          ))}
          {n.other.map((o) => <tr key={o.name} className="border-b border-ink"><th scope="row" className="py-2 text-start font-normal">{o.name}</th><td className="num py-2 text-end">{show(o.amount)} {o.unit}</td></tr>)}
        </tbody>
      </table>
      {(n.calories == null || n.carbsG == null) && <p className="mt-3 text-[0.95rem]">{t("product.pending")}</p>}
    </div>
  );
}
