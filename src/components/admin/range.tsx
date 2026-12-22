"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { RangeKey } from "@/lib/admin/range";
import { useAdmin } from "./kit";

export function RangePicker({ now, from, to }: { now: RangeKey; from: string; to: string }) {
  const { L } = useAdmin(), router = useRouter(), path = usePathname(), params = useSearchParams();
  const [open, set] = useState(now === "custom"), [a, setA] = useState(from), [b, setB] = useState(to);
  const go = (s: Record<string, string>) => { const p = new URLSearchParams(params); for (const k of ["range", "from", "to"]) p.delete(k); for (const [k, v] of Object.entries(s)) p.set(k, v); router.push(`${path}?${p}`, { scroll: false }); };
  const keys: [RangeKey, string][] = [["today", L("Today", "اليوم")], ["7", L("7 days", "7 أيام")], ["30", L("30 days", "30 يوماً")], ["month", L("This month", "هذا الشهر")]];
  return (
    <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2">
      <div role="group" aria-label={L("Period", "الفترة")} className="no-bar flex max-w-full overflow-x-auto rounded border border-(--line) bg-(--panel)">{keys.map(([k, t]) => <button key={k} type="button" aria-pressed={now === k} onClick={() => { set(false); go({ range: k }); }} className={`min-h-10 px-3 font-semibold whitespace-nowrap ${now === k ? "bg-(--text) text-(--bg)" : ""}`}>{t}</button>)}<button type="button" aria-pressed={now === "custom"} aria-expanded={open} onClick={() => set(!open)} className={`min-h-10 px-3 font-semibold ${now === "custom" ? "bg-(--text) text-(--bg)" : ""}`}>{L("Dates", "تواريخ")}</button></div>
      {open && <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (a && b && a <= b) go({ from: a, to: b }); }}><input type="date" className="in !w-auto" aria-label={L("From", "من")} value={a} max={b} onChange={(e) => setA(e.target.value)} /><input type="date" className="in !w-auto" aria-label={L("To", "إلى")} value={b} min={a} onChange={(e) => setB(e.target.value)} /><button className="b">{L("Show", "عرض")}</button></form>}
    </div>
  );
}
/** Filter controls that live in the address, so a filtered view can be bookmarked or shared. */
export function Filters({ search, selects }: { search?: string; selects?: { k: string; label: string; opts: [string, string][] }[] }) {
  const { L } = useAdmin(), router = useRouter(), path = usePathname(), params = useSearchParams(), [q, setQ] = useState(params.get("q") ?? "");
  const go = (k: string, v: string) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); p.delete("page"); router.push(`${path}?${p}`, { scroll: false }); };
  return (
    <div className="no-print flex flex-wrap gap-2">
      {search && <form className="flex flex-1 basis-56 gap-2" role="search" onSubmit={(e) => { e.preventDefault(); go("q", q.trim()); }}><input type="search" className="in" placeholder={search} aria-label={search} value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) go("q", ""); }} data-testid="admin-search" /><button className="b">{L("Search", "بحث")}</button></form>}
      {selects?.map((s) => <select key={s.k} className="in !w-auto" aria-label={s.label} value={params.get(s.k) ?? ""} onChange={(e) => go(s.k, e.target.value)}><option value="">{s.label}</option>{s.opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>)}
    </div>
  );
}
