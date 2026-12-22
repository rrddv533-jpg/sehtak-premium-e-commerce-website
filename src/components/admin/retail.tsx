"use client";
import { useState } from "react";
import { retailMove, retailPay } from "@/app/admin/actions/ops";
import { baghdadDate } from "@/lib/dates";
import { F, useAct, useAdmin } from "./kit";

const int = (s: string) => Number(s.replace(/[^\d]/g, ""));
export function MoveForm({ retailerId, products, batches }: { retailerId: string; products: { id: string; name: string; held: number; price: number | null }[]; batches: { id: string; variantId: string; code: string }[] }) {
  const { L } = useAdmin(), [kind, setKind] = useState("delivered"), [v, setV] = useState(products[0]?.id ?? ""), [qty, setQty] = useState(""), [price, setPrice] = useState(String(products[0]?.price ?? "")), [on, setOn] = useState(baghdadDate()), [note, setNote] = useState(""), [batch, setBatch] = useState("");
  const a = useAct(() => { setQty(""); setNote(""); }), p = products.find((x) => x.id === v);
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); a.act(() => retailMove({ retailerId, kind: kind as "sold", variantId: v, qty: int(qty), price: int(price), on, note, restockBatchId: kind === "returned" && batch ? batch : null })); }}>
      <F label={L("What happened", "نوع الحركة")} value={kind} onChange={setKind} opts={[["delivered", L("We delivered cans", "سلّمنا علباً")], ["sold", L("The shop sold cans", "نقطة البيع باعت علباً")], ["returned", L("Cans came back", "رجعت علب")]]} />
      <F label={L("Flavour", "النكهة")} value={v} onChange={(x) => { setV(x); const n = products.find((y) => y.id === x)?.price; if (n) setPrice(String(n)); }} opts={products.map((x) => [x.id, L(`${x.name}, ${x.held} there now`, `${x.name}، الموجود ${x.held}`)])} />
      <F label={L("Cans", "العدد")} inputMode="numeric" dir="ltr" value={qty} onChange={setQty} hint={kind !== "delivered" && p ? L(`Up to ${p.held}`, `حتى ${p.held}`) : undefined} /><F label={L("Wholesale price per can (IQD)", "سعر الجملة للعلبة (دينار)")} inputMode="numeric" dir="ltr" value={price} onChange={setPrice} />
      <F label={L("Date", "التاريخ")} type="date" max={baghdadDate()} value={on} onChange={setOn} /><F label={L("Note", "ملاحظة")} value={note} onChange={setNote} />
      {kind === "returned" && <F className="sm:col-span-2" label={L("Where do they go", "أين تذهب")} value={batch} onChange={setBatch} opts={[["", L("Write them off as waste", "تُشطب كهدر")], ...batches.filter((b) => b.variantId === v).map((b): [string, string] => [b.id, L(`Back on sale in batch ${b.code}`, `تعود للبيع في الوجبة ${b.code}`)])]} />}
      <div className="flex items-center gap-3 sm:col-span-2"><button className="b b-main" disabled={a.busy || !int(qty) || !price}>{L("Record", "تسجيل")}</button>{a.note}</div>
    </form>
  );
}
export function RetailPayForm({ retailerId, due }: { retailerId: string; due: number }) {
  const { L } = useAdmin(), [n, setN] = useState(due > 0 ? String(due) : ""), [on, setOn] = useState(baghdadDate()), [note, setNote] = useState(""), a = useAct(() => { setN(""); setNote(""); });
  return <form className="grid gap-4 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); a.act(() => retailPay({ retailerId, amount: int(n), on, note })); }}><F label={L("Amount (IQD)", "المبلغ (دينار)")} inputMode="numeric" dir="ltr" value={n} onChange={setN} /><F label={L("Received on", "تاريخ الاستلام")} type="date" max={baghdadDate()} value={on} onChange={setOn} /><F label={L("Note", "ملاحظة")} value={note} onChange={setNote} /><div className="flex items-center gap-3 sm:col-span-3"><button className="b b-main" disabled={a.busy || !int(n)}>{L("Record payment", "تسجيل الدفعة")}</button>{a.note}</div></form>;
}
