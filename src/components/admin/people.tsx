"use client";
import { useState } from "react";
import { updateLead } from "@/app/admin/actions/ops";
import { customerResetLink, givePoints, saveCustomer } from "@/app/admin/actions/people";
import { closeAlert } from "@/app/admin/actions/products";
import { pipelineLabel } from "@/lib/admin/labels";
import { waLink } from "@/lib/phone";
import { Check, F, useAct, useAdmin } from "./kit";

export function CustomerBox({ id, notes, consent }: { id: string; notes: string; consent: boolean }) {
  const { L } = useAdmin(), { act, busy, note } = useAct(), [n, setN] = useState(notes), [c, setC] = useState(consent);
  return <div className="grid gap-3"><F area label={L("Team notes", "ملاحظات الفريق")} value={n} onChange={setN} maxLength={4000} /><Check label={L("Agreed to receive offers", "وافق على استلام العروض")} hint={L("Only tick this if the customer told you so.", "علّمها فقط إذا أخبرك الزبون بذلك.")} checked={c} onChange={setC} /><div className="flex items-center gap-3"><button type="button" className="b" disabled={busy || (n === notes && c === consent)} onClick={() => act(() => saveCustomer(id, { notes: n, consent: c }))}>{L("Save", "حفظ")}</button>{note}</div></div>;
}
export function Points({ id }: { id: string }) {
  const { L } = useAdmin(), [n, setN] = useState(""), [r, setR] = useState(""), { act, busy, note } = useAct(() => { setN(""); setR(""); });
  return <div className="grid gap-3 sm:grid-cols-2"><F label={L("Points (use − to remove)", "النقاط (استخدم − للخصم)")} dir="ltr" value={n} onChange={setN} /><F label={L("Reason", "السبب")} value={r} onChange={setR} /><div className="flex items-center gap-3"><button type="button" className="b" disabled={busy || !Number(n) || r.trim().length < 2} onClick={() => act(() => givePoints(id, Number(n), r))}>{L("Record", "تسجيل")}</button>{note}</div></div>;
}
export function AlertDone({ id }: { id: string }) { const { L } = useAdmin(), { act, busy, note } = useAct(); return note ?? <button type="button" className="b !min-h-9" disabled={busy} onClick={() => act(() => closeAlert(id))}>{L("Told them", "تم إبلاغه")}</button>; }
export function LeadBox({ id, status, notes }: { id: string; status: string; notes: string }) {
  const { L } = useAdmin(), { act, busy, note } = useAct(), [n, setN] = useState(notes);
  return <div className="grid gap-4"><F label={L("Stage", "المرحلة")} value={status} disabled={busy} onChange={(v) => act(() => updateLead(id, { status: v }))} opts={Object.entries(pipelineLabel).map(([k, v]) => [k, L(...v)])} /><F area label={L("Team notes", "ملاحظات الفريق")} value={n} onChange={setN} maxLength={4000} /><div className="flex items-center gap-3"><button type="button" className="b b-main" disabled={busy || n === notes} onClick={() => act(() => updateLead(id, { internalNotes: n }))}>{L("Save notes", "حفظ الملاحظات")}</button>{note}</div></div>;
}
export function ResetLink({ id, phone }: { id: string; phone: string }) {
  const { L } = useAdmin(), [link, set] = useState(""), { act, busy, note } = useAct((r) => set(r.data ?? ""));
  return <div className="mt-4 grid justify-items-start gap-2 border-t border-(--line) pt-4"><p className="soft">{L("Forgot their password? Send a link that works once, for an hour. It goes only to the number on the account.", "نسي كلمة المرور؟ أرسل رابطاً يعمل مرة واحدة ولمدة ساعة. يُرسل فقط إلى الرقم المسجل في الحساب.")}</p>
    {link ? <a className="b b-main" target="_blank" rel="noopener" data-testid="send-reset" href={waLink(phone, `رابط تعيين كلمة مرور جديدة لحسابك في صحتك (صالح لمدة ساعة):\nYour SEHTAK password reset link (works for one hour):\n${link}`)} onClick={() => setTimeout(() => set(""), 500)}>{L("Send on WhatsApp", "إرسال عبر واتساب")}</a>
      : <><button type="button" className="b" disabled={busy} data-testid="make-reset" onClick={() => act(() => customerResetLink(id, "ar"))}>{L("Password reset link", "رابط تعيين كلمة المرور")}</button>{note}</>}</div>;
}
