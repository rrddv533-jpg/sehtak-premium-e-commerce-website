"use client";
import Link from "next/link";
import { useState } from "react";
import { assignOrders, payOrder, rescheduleOrder, saveOrderNotes, setOrderStatus } from "@/app/admin/actions/orders";
import { useAct, useAdmin, F, Check } from "./kit";
import { Status } from "./ui";

export type ListOrder = { id: string; number: string; name: string; phone: string; district: string; area: string; date: string; when: string; total: string; status: string; statusLabel: string; pay: string; payLabel: string; cans: number };
export function OrderTable({ rows, staff }: { rows: ListOrder[]; staff: { id: string; name: string }[] }) {
  const { L } = useAdmin(), [sel, set] = useState<string[]>([]), { act, busy, note } = useAct(() => set([]));
  const all = rows.length > 0 && sel.length === rows.length;
  return (
    <>
      {sel.length > 0 && <div className="panel sticky top-16 z-20 mb-3 flex flex-wrap items-center gap-2 p-3 lg:top-3"><b className="me-auto">{L(`${sel.length} selected`, `${sel.length} محددة`)}</b>{note}<a className="b" target="_blank" href={`/admin/print?type=slip&ids=${sel.join(",")}`}>{L("Print slips", "طباعة ملصقات")}</a><a className="b" target="_blank" href={`/admin/print?type=invoice&ids=${sel.join(",")}`}>{L("Print invoices", "طباعة فواتير")}</a><select className="in !w-auto" aria-label={L("Assign to", "إسناد إلى")} value="" disabled={busy} onChange={(e) => act(() => assignOrders(sel, e.target.value === "none" ? null : e.target.value))}><option value="">{L("Assign to", "إسناد إلى")}</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}<option value="none">{L("Nobody", "لا أحد")}</option></select></div>}
      <ul className="panel md:hidden">{rows.map((r) => <li key={r.id} className="border-b border-(--line) last:border-0"><Link href={`/admin/orders/${r.id}`} className="grid gap-1.5 p-4"><span className="flex items-baseline justify-between gap-3"><b className="ltr-iso">{r.number}</b><b className="tabular-nums">{r.total}</b></span><span className="flex justify-between gap-3"><span>{r.name}</span><span className="soft">{r.district}</span></span><span className="flex flex-wrap justify-between gap-x-4 gap-y-1"><Status s={r.status}>{r.statusLabel}</Status><Status s={r.pay}>{r.payLabel}</Status><span className="soft">{r.date}</span></span></Link></li>)}</ul>
      <div className="panel scroll max-md:hidden" tabIndex={0}><table className="tbl" data-testid="orders-table">
        <thead><tr><th><input type="checkbox" aria-label={L("Select all", "تحديد الكل")} checked={all} onChange={() => set(all ? [] : rows.map((r) => r.id))} /></th><th>{L("Order", "الطلب")}</th><th>{L("Customer", "الزبون")}</th><th>{L("Area", "المنطقة")}</th><th>{L("Deliver", "التوصيل")}</th><th>{L("Status", "الحالة")}</th><th>{L("Payment", "الدفع")}</th><th className="n">{L("Cans", "العلب")}</th><th className="n">{L("Total", "المجموع")}</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td><input type="checkbox" aria-label={r.number} checked={sel.includes(r.id)} onChange={() => set(sel.includes(r.id) ? sel.filter((x) => x !== r.id) : [...sel, r.id])} /></td><td><Link href={`/admin/orders/${r.id}`} className="link font-semibold whitespace-nowrap ltr-iso">{r.number}</Link><span className="soft block text-[0.85rem] whitespace-nowrap">{r.when}</span></td><td>{r.name}<span className="soft block text-[0.88rem] ltr-iso rtl:text-end">{r.phone}</span></td><td>{r.district}<span className="soft block text-[0.88rem]">{r.area}</span></td><td className="whitespace-nowrap">{r.date}</td><td><Status s={r.status}>{r.statusLabel}</Status></td><td><Status s={r.pay}>{r.payLabel}</Status></td><td className="n">{r.cans}</td><td className="n font-semibold">{r.total}</td></tr>)}</tbody>
      </table></div>
    </>
  );
}

const NEXT: Record<string, [string, string, string][]> = {
  awaiting_confirmation: [["confirmed", "Confirm order", "تأكيد الطلب"]], confirmed: [["preparing", "Start preparing", "بدء التجهيز"], ["out_for_delivery", "Send out", "خرج للتوصيل"]],
  preparing: [["out_for_delivery", "Send out for delivery", "خرج للتوصيل"]], out_for_delivery: [["delivered", "Mark as delivered", "تم التوصيل"]], delivered: [], cancelled: [], returned: [],
};
export function OrderStatusBox({ id, status }: { id: string; status: string }) {
  const { L } = useAdmin(), { act, busy, note } = useAct(), [mode, setMode] = useState<"" | "cancelled" | "returned">(""), [why, setWhy] = useState(""), [restock, setRestock] = useState(false);
  const canCancel = ["awaiting_confirmation", "confirmed", "preparing"].includes(status), canReturn = ["out_for_delivery", "delivered"].includes(status);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">{NEXT[status].map(([to, en, ar], i) => <button key={to} type="button" className={`b ${i === 0 ? "b-main" : ""}`} disabled={busy} data-testid={`to-${to}`} onClick={() => act(() => setOrderStatus(id, to))}>{L(en, ar)}</button>)}{canCancel && <button type="button" className="b b-bad" aria-expanded={mode === "cancelled"} onClick={() => setMode(mode ? "" : "cancelled")}>{L("Cancel order", "إلغاء الطلب")}</button>}{canReturn && <button type="button" className="b b-bad" aria-expanded={mode === "returned"} onClick={() => setMode(mode ? "" : "returned")}>{L("Returned", "مرتجع")}</button>}</div>
      {mode && <div className="grid gap-3 rounded border border-(--line) p-3"><F label={L("Reason", "السبب")} value={why} onChange={setWhy} maxLength={400} />{mode === "returned" && <Check label={L("Put the cans back on sale", "إعادة العلب للبيع")} hint={L("Only if they stayed cold the whole time. Otherwise they count as waste.", "فقط إذا بقيت مبردة طوال الوقت، وإلا تُحسب هدراً.")} checked={restock} onChange={setRestock} />}<button type="button" className="b b-bad justify-self-start" disabled={busy || !why.trim()} data-testid="confirm-end" onClick={() => act(async () => { const r = await setOrderStatus(id, mode, why, restock); if (r.ok) setMode(""); return r; })}>{mode === "cancelled" ? L("Cancel this order", "إلغاء هذا الطلب") : L("Record the return", "تسجيل المرتجع")}</button></div>}
      {note}
    </div>
  );
}
export function PayBox({ id, due, net }: { id: string; due: number; net: number }) {
  const { L, iqd } = useAdmin(), { act, busy, note, bad } = useAct(), [amount, set] = useState(String(due || "")), [refund, setRefund] = useState(false), [n, setN] = useState("");
  return (
    <div className="grid gap-3">
      {due > 0 && !refund && <button type="button" className="b b-main justify-self-start" disabled={busy} data-testid="pay-full" onClick={() => act(() => payOrder(id, due, "in"))}>{L(`Received ${iqd(due)}`, `استلمت ${iqd(due)}`)}</button>}
      <details className="border-t border-(--line) pt-3"><summary className="link soft inline-block">{L("Part payment or refund", "دفعة جزئية أو إرجاع")}</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2"><F label={L("Type", "النوع")} value={refund ? "out" : "in"} onChange={(v) => { setRefund(v === "out"); set(v === "out" ? String(net) : String(due)); }} opts={[["in", L("Payment", "دفعة")], ["out", L("Refund", "إرجاع مبلغ")]]} /><F label={L("Amount (IQD)", "المبلغ (دينار)")} inputMode="numeric" dir="ltr" value={amount} onChange={set} bad={bad("amount")} /><F label={L("Note", "ملاحظة")} className="sm:col-span-2" value={n} onChange={setN} /><button type="button" className="b justify-self-start" disabled={busy || !Number(amount)} onClick={() => act(() => payOrder(id, Number(amount.replace(/,/g, "")), refund ? "out" : "in", n))}>{L("Record", "تسجيل")}</button></div>
      </details>{note}
    </div>
  );
}
export function OrderNotes({ id, text }: { id: string; text: string }) {
  const { L } = useAdmin(), { act, busy, note } = useAct(), [v, set] = useState(text);
  return <div className="grid gap-3"><F area label={L("Only the team sees this", "يراها الفريق فقط")} value={v} onChange={set} maxLength={2000} /><div className="flex items-center gap-3"><button type="button" className="b" disabled={busy || v === text} onClick={() => act(() => saveOrderNotes(id, v))}>{L("Save", "حفظ")}</button>{note}</div></div>;
}
export function OrderPlan({ id, date, assigned, staff, locked }: { id: string; date: string; assigned: string | null; staff: { id: string; name: string }[]; locked: boolean }) {
  const { L } = useAdmin(), { act, busy, note } = useAct(), [d, set] = useState(date);
  return <div className="grid gap-3"><F label={L("Driver", "السائق")} value={assigned ?? ""} disabled={busy} onChange={(v) => act(() => assignOrders([id], v || null))} opts={[["", L("Nobody yet", "لا أحد بعد")], ...staff.map((s): [string, string] => [s.id, s.name])]} />{!locked && <div className="flex items-end gap-2"><F className="flex-1" type="date" label={L("Delivery date", "تاريخ التوصيل")} value={d} onChange={set} /><button type="button" className="b" disabled={busy || d === date} onClick={() => act(() => rescheduleOrder(id, d))}>{L("Move", "نقل")}</button></div>}{note}</div>;
}
