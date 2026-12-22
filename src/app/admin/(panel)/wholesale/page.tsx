import { desc, sql } from "drizzle-orm";
import Link from "next/link";
import { LeadBox } from "@/components/admin/people";
import { Empty, Panel, Rows, Status, Tabs, Title } from "@/components/admin/ui";
import { getT } from "@/content";
import type { Key } from "@/content/dictionary";
import { db, PIPELINE, wholesaleApplications } from "@/db";
import { pipelineLabel } from "@/lib/admin/labels";
import { one } from "@/lib/admin/range";
import { staffPage } from "@/lib/admin/run";
import { formatInstant } from "@/lib/dates";
import { intlPhone, waLink } from "@/lib/phone";

export const metadata = { title: "Wholesale" };
export default async function Wholesale({ searchParams }: PageProps<"/admin/wholesale">) {
  const { l, L } = await staffPage("wholesale"), q = await searchParams, tab = one(q.tab) || "all", open = one(q.open);
  const [all, t] = await Promise.all([db.select().from(wholesaleApplications).orderBy(sql`${wholesaleApplications.status} = 'new' desc`, desc(wholesaleApplications.createdAt)), getT(l)]);
  const rows = tab === "all" ? all : all.filter((x) => x.status === tab), w = all.find((x) => x.id === open), word = (k: string, d: string) => { const s = t(k as Key); return s ?? d; };
  return (
    <>
      <Title side={<a className="b" href="/admin/export/wholesale">{L("Export CSV", "تصدير CSV")}</a>}>{L("Wholesale", "الجملة")}</Title>
      <Tabs base="/admin/wholesale" now={tab} tabs={[{ id: "all", label: L("All", "الكل"), n: all.length }, ...PIPELINE.map((p) => ({ id: p, label: L(...pipelineLabel[p]), n: all.filter((x) => x.status === p).length }))]} />
      <div className={`grid items-start gap-5 ${w ? "xl:grid-cols-[1fr_1.1fr]" : ""}`}>
        <Panel flush className={w ? "max-xl:hidden" : ""}>{rows.length ? <table className="tbl"><tbody>{rows.map((x) => <tr key={x.id} aria-current={x.id === open || undefined} className="aria-current:bg-(--wash)"><td><Link scroll={false} className="link font-semibold" href={`/admin/wholesale?tab=${tab}&open=${x.id}`}>{x.company}</Link><span className="soft block">{x.fullName}</span></td><td>{word(`ws.type.${x.businessType}`, x.businessType)}<span className="soft block">{x.city}</span></td><td><Status s={x.status}>{L(...pipelineLabel[x.status])}</Status></td><td className="n soft">{formatInstant(x.createdAt, l)}</td></tr>)}</tbody></table> : <Empty>{L("No inquiries here.", "لا توجد طلبات هنا.")}</Empty>}</Panel>
        {w && <Panel title={w.company} side={<Link scroll={false} className="link" href={`/admin/wholesale?tab=${tab}`}>{L("Close", "إغلاق")}</Link>}>
          <div className="mb-5 flex flex-wrap gap-2"><a className="b ltr-iso" href={`tel:${w.phone}`}>{intlPhone(w.phone)}</a><a className="b" target="_blank" rel="noopener" href={waLink(w.phone, w.locale === "ar" ? `مرحباً ${w.fullName}، معك صحتك بخصوص طلب الشراكة من ${w.company}.` : `Hello ${w.fullName}, this is SEHTAK about your partnership request for ${w.company}.`)}>WhatsApp</a>{w.email && <a className="b ltr-iso" href={`mailto:${w.email}`}>{w.email}</a>}</div>
          <Rows rows={[[L("Contact", "الشخص المسؤول"), w.fullName], [L("Business", "نوع النشاط"), word(`ws.type.${w.businessType}`, w.businessType)], [L("Partnership", "نوع الشراكة"), word(`ws.${w.partnershipType}`, w.partnershipType)], [L("Location", "الموقع"), [w.city, w.district].filter(Boolean).join(", ")], [L("Branches", "الفروع"), w.branches ?? "–"], [L("Monthly demand", "الطلب الشهري"), w.monthlyDemand || "–"], [L("Has refrigeration", "يتوفر تبريد"), w.hasRefrigeration ? L("Yes", "نعم") : L("No", "لا")], ...(w.instagram ? [["Instagram", <span key="i" className="ltr-iso">{w.instagram}</span>] as [string, React.ReactNode]] : [])]} />
          {w.message && <p className="my-5 border-s-2 border-(--text) ps-3 whitespace-pre-wrap">{w.message}</p>}
          <div className="mt-5 border-t border-(--line) pt-5"><LeadBox key={w.id} id={w.id} status={w.status} notes={w.internalNotes} /></div>
        </Panel>}
      </div>
    </>
  );
}
