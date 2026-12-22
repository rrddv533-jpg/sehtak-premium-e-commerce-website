"use client";
import { useState } from "react";
import { runDue, subscriptionStep } from "@/app/admin/actions/ops";
import { F, Sure, useAct, useAdmin } from "./kit";

export function RunDue() {
  const { L } = useAdmin(), { act, busy, note, res } = useAct(), r = res?.ok && res.data ? JSON.parse(res.data) as { created: number; failed: { number: string; reason: string }[] } : null;
  return <span className="flex flex-wrap items-center gap-3">{r ? <span role="status" className="font-semibold">{L(`${r.created} ${r.created === 1 ? "order" : "orders"} created`, `أُنشئ ${r.created} طلب`)}{r.failed.length > 0 && <span className="text-(--bad)"> {L(`${r.failed.length} need attention: `, `${r.failed.length} تحتاج متابعة: `)}{r.failed.map((f) => f.number).join(", ")}</span>}</span> : note}<button type="button" className="b" disabled={busy} data-testid="run-due" onClick={() => act(runDue)}>{L("Create orders for the next 2 days", "إنشاء طلبات اليومين القادمين")}</button></span>;
}
export function SubActions({ id, status, notes }: { id: string; status: string; notes: string }) {
  const { L } = useAdmin(), { act, busy, note } = useAct(), [w, setW] = useState("4"), [n, setN] = useState(notes);
  const go = (s: Parameters<typeof subscriptionStep>[1], arg?: string) => act(() => subscriptionStep(id, s, arg));
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">{status === "requested" && <button type="button" className="b b-main" disabled={busy} data-testid="sub-confirm" onClick={() => go("confirm")}>{L("Customer agreed, start it", "وافق الزبون، ابدأ الاشتراك")}</button>}{status === "active" && <button type="button" className="b" disabled={busy} onClick={() => go("pause")}>{L("Pause", "إيقاف مؤقت")}</button>}{["paused", "cancel_requested"].includes(status) && <button type="button" className="b" disabled={busy} onClick={() => go("resume")}>{L("Resume", "استئناف")}</button>}{!["cancelled", "completed"].includes(status) && <Sure disabled={busy} onYes={() => go("cancel")}>{L("Cancel subscription", "إلغاء الاشتراك")}</Sure>}</div>
      {["active", "paused", "completed"].includes(status) && <div className="flex flex-wrap items-end gap-2"><F className="w-36" label={L("Extend by weeks", "تمديد بالأسابيع")} inputMode="numeric" dir="ltr" value={w} onChange={setW} /><button type="button" className="b" disabled={busy || !Number(w)} onClick={() => go("extend", w)}>{L("Extend", "تمديد")}</button></div>}
      <F area label={L("Team notes", "ملاحظات الفريق")} value={n} onChange={setN} /><div className="flex items-center gap-3"><button type="button" className="b" disabled={busy || n === notes} onClick={() => go("notes", n)}>{L("Save notes", "حفظ الملاحظات")}</button>{note}</div>
    </div>
  );
}
export function SkipDrop({ id, drop }: { id: string; drop: string }) { const { L } = useAdmin(), { act, busy, note } = useAct(); return note ?? <Sure className="b !min-h-9" disabled={busy} onYes={() => act(() => subscriptionStep(id, "skip", drop))}>{L("Skip", "تخطي")}</Sure>; }
