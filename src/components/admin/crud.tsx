"use client";
import { useMemo, useState } from "react";
import { deleteRecord, saveRecord } from "@/app/admin/actions/crud";
import { RESOURCES, type Field, type ResourceKey } from "@/lib/admin/resources";
import { formatDate, formatInstant, weekdayName } from "@/lib/dates";
import { Check, F, ImageField, Sheet, Sure, useAct, useAdmin } from "./kit";

export type Row = { id: string } & Record<string, unknown>;
const local = (d: unknown) => (d ? new Date(new Date(d as string).getTime() + 3 * 3_600_000).toISOString().slice(0, 16) : "");
const initial = (f: Field, r?: Row | null): unknown => { const v = r?.[f.k]; if (f.type === "bool") return r ? !!v : !!f.def; if (f.type === "days") return (v as number[]) ?? []; if (f.type === "datetime") return local(v); if (f.type === "select") return v ?? f.options![0][0]; if (v == null) return ""; return String(v); };

export function RecordForm({ res, row, onDone, only }: { res: ResourceKey; row?: Row | null; onDone?: (id?: string) => void; only?: string[] }) {
  const { l, L } = useAdmin(), r = RESOURCES[res], fields = (r.fields as Field[]).filter((f) => !only || only.includes(f.k));
  const [v, setV] = useState<Record<string, unknown>>(() => Object.fromEntries(fields.map((f) => [f.k, initial(f, row)])));
  const { act, busy, note, bad } = useAct((x) => onDone?.(x.id));
  const set = (k: string) => (x: unknown) => setV((o) => ({ ...o, [k]: x }));
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); act(() => saveRecord(res, row?.id ?? null, v)); }}>
      {fields.map((f) => {
        const label = L(f.en, f.ar) + (f.opt ? ` (${L("optional", "اختياري")})` : ""), hint = f.hint && L(...f.hint), span = f.wide || f.type === "area" ? "sm:col-span-2" : "";
        if (f.type === "bool") return <div key={f.k} className={span}><Check label={L(f.en, f.ar)} hint={hint} checked={!!v[f.k]} onChange={set(f.k)} /></div>;
        if (f.type === "image") return <div key={f.k} className={span}><ImageField label={label} value={String(v[f.k] ?? "")} onChange={set(f.k)} />{bad(f.k) && <p className="mt-1 font-semibold text-(--bad)">{L("Upload a picture.", "ارفع صورة.")}</p>}</div>;
        if (f.type === "days") return <fieldset key={f.k} className={span}><legend className="mb-1 font-semibold">{label}</legend><div className="flex flex-wrap gap-1.5">{[6, 0, 1, 2, 3, 4, 5].map((d) => { const on = (v[f.k] as number[]).includes(d); return <button key={d} type="button" aria-pressed={on} className={`b !px-3 ${on ? "b-main" : ""}`} onClick={() => set(f.k)(on ? (v[f.k] as number[]).filter((x) => x !== d) : [...(v[f.k] as number[]), d].sort())}>{weekdayName(d, l)}</button>; })}</div></fieldset>;
        const type = f.type === "date" ? "date" : f.type === "datetime" ? "datetime-local" : f.type === "time" ? "time" : f.type === "phone" ? "tel" : "text";
        return <F key={f.k} className={span} label={label} hint={hint ?? (f.type === "money" ? "IQD" : undefined)} bad={bad(f.k)} type={type} inputMode={["int", "money", "pct"].includes(f.type) ? "numeric" : f.type === "number" ? "decimal" : undefined} dir={f.ltr || ["phone", "number", "money", "int"].includes(f.type) ? "ltr" : /Ar$/.test(f.k) ? "rtl" : undefined} area={f.type === "area"} opts={f.options?.map(([a, en, ar]) => [a, L(en, ar)])} maxLength={f.max} value={String(v[f.k] ?? "")} onChange={set(f.k)} />;
      })}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><button className="b b-main" disabled={busy}>{L("Save", "حفظ")}</button>{note}</div>
    </form>
  );
}

export function Crud({ res, rows, empty, extra, search }: { res: ResourceKey; rows: Row[]; empty?: string; extra?: Record<string, React.ReactNode>; search?: boolean }) {
  const { l, L, iqd } = useAdmin(), r = RESOURCES[res], cols = (r.fields as Field[]).filter((f) => f.list);
  const [open, setOpen] = useState<Row | "new" | null>(null), [q, setQ] = useState("");
  const del = useAct(() => setOpen(null));
  const list = useMemo(() => { const k = q.trim().toLowerCase(); return k ? rows.filter((x) => cols.some((c) => String(x[c.k] ?? "").toLowerCase().includes(k))) : rows; }, [q, rows, cols]);
  const show = (f: Field, v: unknown) => {
    if (f.type === "bool") return <span className="tag" style={{ "--dot": v ? "var(--good)" : "var(--line)" } as React.CSSProperties}>{v ? L("Yes", "نعم") : L("No", "لا")}</span>;
    if (f.type === "image") return v ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={String(v)} alt="" className="h-11 w-11 rounded border border-(--line) object-cover" /> : null;
    if (f.type === "days") return <span className="whitespace-nowrap">{(v as number[]).length === 7 ? L("Every day", "كل يوم") : (v as number[]).map((d) => weekdayName(d, l)).join(L(", ", "، "))}</span>;
    if (v == null || v === "") return <span className="soft">{L("Not set", "غير محدد")}</span>;
    if (f.type === "money") return iqd(Number(v)); if (f.type === "pct") return `${v}%`; if (f.type === "date") return formatDate(String(v), l, { day: "numeric", month: "short", year: "numeric" }); if (f.type === "datetime") return formatInstant(v as string, l);
    if (f.type === "select") { const o = f.options!.find(([a]) => a === v); return o ? L(o[1], o[2]) : String(v); }
    return <span className={f.ltr ? "ltr-iso" : ""}>{String(v)}</span>;
  };
  const row = open === "new" ? null : open, num = (f: Field) => ["money", "int", "pct"].includes(f.type);
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2>{L(r.en, r.ar)} <span className="soft font-normal">{rows.length}</span></h2>
        <div className="flex flex-wrap gap-2">{search && <input type="search" className="in !w-56" placeholder={L("Search", "بحث")} aria-label={L("Search", "بحث")} value={q} onChange={(e) => setQ(e.target.value)} />}{r.add && <button type="button" className="b b-main" onClick={() => setOpen("new")} data-testid={`add-${res}`}>{L(`Add ${r.oneEn}`, `إضافة ${r.oneAr}`)}</button>}</div></div>
      <div className="panel scroll" tabIndex={0}>
        {list.length ? <table className="tbl"><thead><tr>{cols.map((f) => <th key={f.k} className={num(f) ? "n" : ""}>{L(f.en, f.ar)}</th>)}{extra && <th />}<th><span className="sr-only">{L("Edit", "تعديل")}</span></th></tr></thead>
          <tbody>{list.map((x) => <tr key={x.id}>{cols.map((f) => <td key={f.k} className={num(f) ? "n" : ""}>{show(f, x[f.k])}</td>)}{extra && <td>{extra[x.id]}</td>}<td className="n"><button type="button" className="b !min-h-9 !px-3" onClick={() => setOpen(x)}>{L("Edit", "تعديل")}</button></td></tr>)}</tbody></table>
          : <p className="soft p-6">{empty ?? L("Nothing here yet.", "لا يوجد شيء بعد.")}</p>}
      </div>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={row ? L(`Edit ${r.oneEn}`, `تعديل ${r.oneAr}`) : L(`Add ${r.oneEn}`, `إضافة ${r.oneAr}`)} wide>
        <RecordForm key={row?.id ?? "new"} res={res} row={row} onDone={() => setOpen(null)} />
        {row && r.remove && <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-(--line) pt-4"><Sure disabled={del.busy} onYes={() => del.act(() => deleteRecord(res, row.id))}>{L("Delete", "حذف")}</Sure>{del.note}</div>}
      </Sheet>
    </section>
  );
}
