"use client";
import { useState } from "react";
import { formatDate } from "@/lib/dates";
import { useAdmin } from "./kit";

const nice = (m: number) => { if (m <= 0) return 1; const p = 10 ** Math.floor(Math.log10(m)); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((x) => x >= m)!; };
const compact = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 10_000 ? `${+(n / 1e3).toFixed(0)}K` : n.toLocaleString("en-US"));

/** Columns over time, one series, one axis. Hover or focus a column for its value; the table view lists them all. */
export function Columns({ points, title, step = "day", money = true }: { points: { date: string; value: number }[]; title: string; step?: "day" | "week"; money?: boolean }) {
  const { l, L, iqd } = useAdmin(), [on, set] = useState<number | null>(null), [table, setTable] = useState(false);
  const max = nice(Math.max(...points.map((p) => p.value), 0)), fmt = (n: number) => (money ? iqd(n) : n.toLocaleString("en-US"));
  const name = (d: string) => (step === "week" ? L(`Week of ${formatDate(d, l, { day: "numeric", month: "short" })}`, `أسبوع ${formatDate(d, l, { day: "numeric", month: "short" })}`) : formatDate(d, l));
  const every = Math.max(1, Math.ceil(points.length / 6)), active = on != null ? points[on] : null, empty = points.every((p) => !p.value);
  return (
    <figure className="overflow-x-clip">
      <div className="mb-3 flex items-baseline justify-between gap-3"><figcaption className="font-semibold">{title}</figcaption><button type="button" className="link soft no-print" aria-pressed={table} onClick={() => setTable(!table)}>{table ? L("Chart", "رسم") : L("Table", "جدول")}</button></div>
      {table ? <div className="scroll max-h-72 overflow-y-auto" tabIndex={0}><table className="tbl"><tbody>{points.map((p) => <tr key={p.date}><td>{name(p.date)}</td><td className="n">{fmt(p.value)}</td></tr>)}</tbody></table></div> : (
        <div className="relative" dir="ltr" onPointerLeave={() => set(null)}>
          <div className="grid h-52 grid-cols-[2.8rem_1fr]">
            <div className="soft relative text-[0.8rem]" aria-hidden>{[0, 0.5, 1].map((k) => <span key={k} className="absolute end-2 translate-y-1/2 leading-none tabular-nums" style={{ bottom: `${k * 100}%` }}>{compact(max * k)}</span>)}</div>
            <div className="relative">
              {[0, 0.5, 1].map((k) => <i key={k} aria-hidden className="absolute inset-x-0 h-px bg-(--line)" style={{ bottom: `${k * 100}%` }} />)}
              <div className="relative flex h-full items-end gap-[2px]" role="list">
                {points.map((p, i) => <button key={p.date} type="button" role="listitem" aria-label={`${name(p.date)}: ${fmt(p.value)}`} onPointerEnter={() => set(i)} onFocus={() => set(i)} onBlur={() => set(null)} className="group flex h-full min-w-0 flex-1 items-end justify-center !outline-offset-0"><i className={`block w-full max-w-6 rounded-t bg-(--mark) transition-opacity ${on != null && on !== i ? "opacity-45" : ""}`} style={{ height: p.value > 0 ? `max(2px, ${(p.value / max) * 100}%)` : 0 }} /></button>)}
              </div>
              {active && <div className="panel pointer-events-none absolute -top-2 z-10 -translate-x-1/2 px-3 py-1.5 whitespace-nowrap shadow-sm" style={{ left: `clamp(4.5rem, ${((on! + 0.5) / points.length) * 100}%, calc(100% - 4.5rem))` }} dir={l === "ar" ? "rtl" : "ltr"}><b className="block tabular-nums">{fmt(active.value)}</b><span className="soft text-[0.85rem]">{name(active.date)}</span></div>}
              {empty && <p className="soft absolute inset-0 grid place-items-center">{L("Nothing in this period.", "لا يوجد شيء في هذه الفترة.")}</p>}
            </div>
          </div>
          <div className="soft mt-2 ms-[2.8rem] flex text-[0.8rem]" aria-hidden>{points.map((p, i) => <span key={p.date} className="min-w-0 flex-1"><span className={`block w-0 whitespace-nowrap ${i > points.length * 0.88 ? "ms-auto [direction:rtl]" : ""}`}>{i % every === 0 && i <= points.length - every / 2 ? <span dir="ltr" className={`inline-block ${(i / every) % 2 ? "max-sm:hidden" : ""}`}>{l === "ar" ? `${+p.date.slice(8)}/${+p.date.slice(5, 7)}` : formatDate(p.date, l, { day: "numeric", month: "short" })}</span> : ""}</span></span>)}</div>
        </div>
      )}
    </figure>
  );
}
/** Ranked horizontal bars with the value at the tip. */
export function Bars({ rows, unit, max: cap }: { rows: { name: string; value: number; note?: string; alert?: boolean }[]; unit?: string; max?: number }) {
  const { L } = useAdmin(), max = Math.max(cap ?? 0, ...rows.map((r) => r.value), 1);
  if (!rows.length) return <p className="soft">{L("Nothing in this period.", "لا يوجد شيء في هذه الفترة.")}</p>;
  return <ul className="grid gap-3.5">{rows.map((r) => <li key={r.name} title={r.note}><div className="mb-1 flex justify-between gap-4"><span>{r.name}{r.alert && <b className="text-(--bad)"> {r.note}</b>}</span><b className="tabular-nums">{r.value.toLocaleString("en-US")}{unit && <span className="soft font-normal"> {unit}</span>}</b></div><div className="h-2.5"><i className="block h-full rounded-e bg-(--mark)" style={{ width: `${Math.max(r.value > 0 ? 1 : 0, (r.value / max) * 100)}%` }} /></div></li>)}</ul>;
}
