"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { assignOrders, driverUpdate } from "@/app/admin/actions/orders";
import { markHandled } from "@/app/admin/actions/crud";
import { addDays, baghdadDate } from "@/lib/dates";
import { F, Sure, useAct, useAdmin } from "./kit";
import { Status } from "./ui";

export type Stop = { id: string; number: string; name: string; phone: string; wa: string; status: string; label: string; district: string; area: string; address: string; notes: string; slot: string; cans: number; items: string; due: number; dueText: string; nav: string; assigned: string | null; driver: string; part: string };
export function DayPicker({ date }: { date: string }) {
  const { L } = useAdmin(), router = useRouter(), q = useSearchParams(), today = baghdadDate();
  const go = (d: string) => { const p = new URLSearchParams(q); p.set("date", d); router.push(`/admin/delivery?${p}`, { scroll: false }); };
  return <div className="flex flex-wrap items-center gap-2"><button type="button" className="b" onClick={() => go(addDays(date, -1))} aria-label={L("Day before", "اليوم السابق")}><span className="rtl:hidden">←</span><span className="ltr:hidden">→</span></button><input type="date" className="in !w-auto" aria-label={L("Date", "التاريخ")} value={date} onChange={(e) => e.target.value && go(e.target.value)} /><button type="button" className="b" onClick={() => go(addDays(date, 1))} aria-label={L("Day after", "اليوم التالي")}><span className="rtl:hidden">→</span><span className="ltr:hidden">←</span></button>{date !== today && <button type="button" className="b" onClick={() => go(today)}>{L("Today", "اليوم")}</button>}</div>;
}
export function AssignGroup({ ids, staff }: { ids: string[]; staff: { id: string; name: string }[] }) {
  const { L } = useAdmin(), { act, busy, note } = useAct();
  return <span className="flex flex-wrap items-center gap-3">{note}<select className="in !w-auto" disabled={busy} value="" aria-label={L("Assign the whole area to", "إسناد المنطقة كلها إلى")} onChange={(e) => act(() => assignOrders(ids, e.target.value))}><option value="">{L("Assign all to", "إسناد الكل إلى")}</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></span>;
}
export function StopCard({ s, manager }: { s: Stop; manager: boolean }) {
  const { L, iqd } = useAdmin(), { act, busy, note } = useAct(), [open, set] = useState(false), [cash, setCash] = useState(String(s.due)), got = Number(cash.replace(/[^\d]/g, "")) || 0;
  return (
    <li className="grid gap-3 border-t border-(--line) p-4 sm:grid-cols-[1fr_auto] sm:p-5" data-testid="stop">
      <div className="min-w-0"><p className="flex flex-wrap items-baseline gap-x-3"><b className="text-lg">{s.name}</b><span className="ltr-iso soft">{manager ? <a className="link" href={`/admin/orders/${s.id}`}>{s.number}</a> : s.number}</span>{s.part && <span className="font-semibold">{s.part}</span>}</p>
        <p>{s.area}{s.address && <span className="soft">, {s.address}</span>}</p>{s.notes && <p className="mt-1 border-s-2 border-(--text) ps-3">{s.notes}</p>}<p className="soft mt-1">{s.items}</p>
        <div className="mt-3 flex flex-wrap gap-2"><a className="b" target="_blank" rel="noopener" href={s.nav}>{L("Directions", "الاتجاهات")}</a><a className="b" href={`tel:${s.phone}`}>{L("Call", "اتصال")}</a><a className="b" target="_blank" rel="noopener" href={s.wa}>WhatsApp</a></div>
      </div>
      <div className="flex flex-col gap-2 sm:items-end"><Status s={s.status}>{s.label}</Status><p className="soft ltr-iso">{s.slot}</p><p className="font-bold tabular-nums">{s.due ? L(`Collect ${s.dueText}`, `استلم ${s.dueText}`) : L("Already paid", "مدفوع مسبقاً")}</p>{manager && <p className="soft">{s.driver || L("No driver yet", "بدون سائق")}</p>}
        {["confirmed", "preparing"].includes(s.status) && <button type="button" className="b b-main" disabled={busy} onClick={() => act(() => driverUpdate(s.id, "out_for_delivery", null))}>{L("I'm on my way", "أنا في الطريق")}</button>}
        {s.status === "out_for_delivery" && !open && <button type="button" className="b b-main" data-testid="deliver" onClick={() => set(true)}>{L("Delivered", "تم التسليم")}</button>}</div>
      {open && s.status === "out_for_delivery" && <div className="grid gap-3 rounded border border-(--line) p-3 sm:col-span-2 sm:max-w-md">{s.due > 0 && <F label={L("Cash you received (IQD)", "المبلغ المستلم (دينار)")} dir="ltr" inputMode="numeric" value={cash} onChange={setCash} />}{s.due > 0 && got < s.due && <p className="font-semibold text-(--warn)">{L(`${iqd(s.due - got)} will stay unpaid.`, `سيبقى ${iqd(s.due - got)} غير مدفوع.`)}</p>}<div className="flex flex-wrap gap-2"><button type="button" className="b b-main" disabled={busy || got > s.due} data-testid="deliver-yes" onClick={() => act(() => driverUpdate(s.id, "delivered", got || null))}>{L("Confirm delivery", "تأكيد التسليم")}</button><Sure disabled={busy} onYes={() => act(() => driverUpdate(s.id, "returned", null))}>{L("Not accepted", "لم يُستلم")}</Sure><button type="button" className="b" onClick={() => set(false)}>{L("Back", "رجوع")}</button></div></div>}
      {note && <div className="sm:col-span-2">{note}</div>}
    </li>
  );
}
export function Handled({ kind, id }: { kind: "message" | "interest"; id: string }) {
  const { L } = useAdmin(), { act, busy, note } = useAct();
  return note ?? <button type="button" className="b !min-h-9" disabled={busy} onClick={() => act(() => markHandled(kind, id, true))}>{L("Done", "تم")}</button>;
}
