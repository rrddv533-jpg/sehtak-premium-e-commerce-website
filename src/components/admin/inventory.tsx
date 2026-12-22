"use client";
import { useState } from "react";
import { addBatch, adjustStock, editBatch, sweepNow } from "@/app/admin/actions/ops";
import { addDays, baghdadDate, daysBetween, formatDate } from "@/lib/dates";
import { Check, F, Sheet, useAct, useAdmin } from "./kit";
import { Status } from "./ui";

type Opt = { variantId: string; name: string; shelf: number | null };
const int = (s: string) => Number(s.replace(/[^\d]/g, ""));
export function NewBatch({ products }: { products: Opt[] }) {
  const { L } = useAdmin(), today = baghdadDate(), [open, set] = useState(false), { act, busy, note, bad } = useAct(() => set(false));
  const blank = { code: "", variantId: products[0]?.variantId ?? "", manufacturedOn: today, expiresOn: products[0]?.shelf ? addDays(today, products[0].shelf) : "", qty: "", unitCost: "", notes: "" };
  const [v, setV] = useState(blank), up = (k: keyof typeof blank) => (x: string) => setV((o) => { const n = { ...o, [k]: x }, s = products.find((p) => p.variantId === n.variantId)?.shelf; if ((k === "manufacturedOn" || k === "variantId") && s && n.manufacturedOn) n.expiresOn = addDays(n.manufacturedOn, s); return n; });
  return (
    <><button type="button" className="b b-main" onClick={() => { setV(blank); set(true); }} data-testid="new-batch">{L("Add batch", "إضافة وجبة")}</button>
      <Sheet open={open} onClose={() => set(false)} title={L("New production batch", "وجبة إنتاج جديدة")}><form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); act(() => addBatch({ code: v.code, variantId: v.variantId, manufacturedOn: v.manufacturedOn, expiresOn: v.expiresOn, qty: int(v.qty), unitCost: v.unitCost ? int(v.unitCost) : null, notes: v.notes })); }}>
        <F className="sm:col-span-2" label={L("Product", "المنتج")} value={v.variantId} onChange={up("variantId")} opts={products.map((p) => [p.variantId, p.name])} />
        <F label={L("Batch number", "رقم الوجبة")} dir="ltr" value={v.code} onChange={up("code")} bad={bad("code")} /><F label={L("Cans produced", "عدد العلب")} inputMode="numeric" dir="ltr" value={v.qty} onChange={up("qty")} bad={bad("qty")} />
        <F label={L("Made on", "تاريخ الإنتاج")} type="date" max={today} value={v.manufacturedOn} onChange={up("manufacturedOn")} bad={bad("manufacturedOn")} /><F label={L("Expires on", "تاريخ الانتهاء")} type="date" value={v.expiresOn} onChange={up("expiresOn")} bad={bad("expiresOn")} hint={L("Read this from the printed date.", "اقرأه من التاريخ المطبوع.")} />
        <F className="sm:col-span-2" label={L("Cost per can (IQD)", "كلفة العلبة (دينار)")} hint={L("Ingredients, packaging and production together. Profit can't be calculated without it.", "المكونات والتغليف والإنتاج معاً. لا يمكن حساب الربح بدونها.")} inputMode="numeric" dir="ltr" value={v.unitCost} onChange={up("unitCost")} />
        <F className="sm:col-span-2" label={L("Note", "ملاحظة")} value={v.notes} onChange={up("notes")} /><div className="flex items-center gap-3 sm:col-span-2"><button className="b b-main" disabled={busy}>{L("Save batch", "حفظ الوجبة")}</button>{note}</div>
      </form></Sheet></>
  );
}
export function SweepButton({ n }: { n: number }) {
  const { L } = useAdmin(), { act, busy, note } = useAct();
  return n > 0 ? <span className="flex flex-wrap items-center gap-3">{note}<button type="button" className="b b-bad" disabled={busy} onClick={() => act(sweepNow)}>{L(`Write off ${n} expired`, `شطب ${n} منتهية`)}</button></span> : null;
}
export type BatchRow = { id: string; code: string; name: string; made: string; exp: string; status: string; label: string; produced: number; hand: number; reserved: number; cost: number | null; notes: string };
export function Batches({ rows }: { rows: BatchRow[] }) {
  const { l, L, iqd } = useAdmin(), today = baghdadDate(), [open, set] = useState<BatchRow | null>(null);
  return (
    <><div className="panel scroll" tabIndex={0}><table className="tbl" data-testid="batches"><thead><tr><th>{L("Batch", "الوجبة")}</th><th>{L("Product", "المنتج")}</th><th>{L("Expires", "تنتهي")}</th><th>{L("Status", "الحالة")}</th><th className="n">{L("Free", "متاح")}</th><th className="n">{L("Reserved", "محجوز")}</th><th className="n">{L("Made", "أُنتج")}</th><th className="n">{L("Cost", "الكلفة")}</th><th /></tr></thead>
      <tbody>{rows.map((b) => { const d = daysBetween(today, b.exp); return <tr key={b.id}><td className="font-semibold ltr-iso">{b.code}</td><td>{b.name}</td><td className="whitespace-nowrap">{formatDate(b.exp, l, { day: "numeric", month: "short", year: "numeric" })}{b.hand > 0 && <span className={`block text-[0.88rem] ${d <= 7 ? "font-semibold text-(--bad)" : "soft"}`}>{d <= 0 ? L("Expired", "منتهية") : L(`${d} days left`, `باقي ${d} يوم`)}</span>}</td><td><Status s={b.status}>{b.label}</Status></td><td className="n font-semibold">{b.hand - b.reserved}</td><td className="n">{b.reserved}</td><td className="n">{b.produced}</td><td className="n">{b.cost == null ? <b className="text-(--warn)">{L("Missing", "ناقصة")}</b> : iqd(b.cost)}</td><td className="n"><button type="button" className="b !min-h-9" onClick={() => set(b)}>{L("Adjust", "تعديل")}</button></td></tr>; })}</tbody></table></div>
      <Sheet open={!!open} onClose={() => set(null)} title={open ? `${open.code}` : ""}>{open && <Adjust key={open.id} b={open} done={() => set(null)} />}</Sheet></>
  );
}
function Adjust({ b, done }: { b: BatchRow; done: () => void }) {
  const { L } = useAdmin(), a = useAct(done), e = useAct(done), free = b.hand - b.reserved;
  const [type, setType] = useState("damaged"), [n, setN] = useState(""), [why, setWhy] = useState(""), [cost, setCost] = useState(b.cost == null ? "" : String(b.cost)), [hold, setHold] = useState(b.status === "quarantined"), [notes, setNotes] = useState(b.notes);
  return (
    <div className="grid gap-8">
      <form className="grid gap-4" onSubmit={(x) => { x.preventDefault(); a.act(() => adjustStock(b.id, type as "damaged", int(n), why)); }}><h2>{L("Change the count", "تعديل العدد")}</h2><p className="soft">{L(`${free} free, ${b.reserved} reserved for orders.`, `${free} متاحة، ${b.reserved} محجوزة للطلبات.`)}</p>
        <F label={L("What happened", "ما الذي حدث")} value={type} onChange={setType} opts={[["damaged", L("Damaged", "تلف")], ["waste", L("Wasted or used internally", "هدر أو استخدام داخلي")], ["remove", L("Counted fewer than recorded", "الجرد أقل من المسجل")], ["add", L("Counted more than recorded", "الجرد أكثر من المسجل")]]} />
        <F label={L("Cans", "العدد")} inputMode="numeric" dir="ltr" value={n} onChange={setN} /><F label={L("Reason", "السبب")} value={why} onChange={setWhy} bad={a.bad("0") || a.bad("undefined")} /><div className="flex items-center gap-3"><button className="b b-main" disabled={a.busy || !int(n) || why.trim().length < 2}>{L("Record", "تسجيل")}</button>{a.note}</div></form>
      <form className="grid gap-4 border-t border-(--line) pt-5" onSubmit={(x) => { x.preventDefault(); e.act(() => editBatch(b.id, { unitCost: cost ? int(cost) : null, hold, notes })); }}><h2>{L("Batch details", "تفاصيل الوجبة")}</h2><F label={L("Cost per can (IQD)", "كلفة العلبة (دينار)")} inputMode="numeric" dir="ltr" value={cost} onChange={setCost} />{["available", "quarantined"].includes(b.status) && <Check label={L("Hold this batch", "إيقاف هذه الوجبة")} hint={L("New orders won't use it until you release it.", "لن تُستخدم في طلبات جديدة حتى تعيدها.")} checked={hold} onChange={setHold} />}<F area label={L("Note", "ملاحظة")} value={notes} onChange={setNotes} /><div className="flex items-center gap-3"><button className="b" disabled={e.busy}>{L("Save", "حفظ")}</button>{e.note}</div></form>
    </div>
  );
}
