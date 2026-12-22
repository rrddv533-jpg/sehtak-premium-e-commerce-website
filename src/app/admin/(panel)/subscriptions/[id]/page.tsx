import { and, asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SkipDrop, SubActions } from "@/components/admin/subs";
import { Panel, Rows, Status, Title } from "@/components/admin/ui";
import { getT } from "@/content";
import type { Key } from "@/content/dictionary";
import { db, deliveryDistricts, products, productTranslations, productVariants, subscriptionDeliveries, subscriptionItems, subscriptions } from "@/db";
import { staffPage } from "@/lib/admin/run";
import { formatDate, weekdayName } from "@/lib/dates";
import { formatIQD } from "@/lib/money";
import { intlPhone, waLink } from "@/lib/phone";

export const metadata = { title: "Subscription" };
export default async function Subscription({ params }: PageProps<"/admin/subscriptions/[id]">) {
  const { l, L } = await staffPage("subscriptions"), { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [[r], items, drops, t] = await Promise.all([db.select({ s: subscriptions, d: deliveryDistricts }).from(subscriptions).leftJoin(deliveryDistricts, eq(deliveryDistricts.id, subscriptions.districtId)).where(eq(subscriptions.id, id)), db.select({ v: subscriptionItems.variantId, n: subscriptionItems.qtyPerWeek, name: productTranslations.name }).from(subscriptionItems).innerJoin(productVariants, eq(productVariants.id, subscriptionItems.variantId)).innerJoin(products, eq(products.id, productVariants.productId)).innerJoin(productTranslations, and(eq(productTranslations.productId, products.id), eq(productTranslations.locale, l))).where(eq(subscriptionItems.subscriptionId, id)), db.select().from(subscriptionDeliveries).where(eq(subscriptionDeliveries.subscriptionId, id)).orderBy(asc(subscriptionDeliveries.deliverOn)), getT(l)]);
  if (!r) notFound();
  const { s, d } = r, iqd = (n: number) => formatIQD(n, l), name = (v: string) => items.find((i) => i.v === v)?.name ?? L("Flavour no longer in the mix", "نكهة لم تعد ضمن التشكيلة");
  const drop: Record<string, string> = { scheduled: L("Planned", "مجدولة"), skipped: L("Skipped", "تم تخطيها"), ordered: L("Order created", "أُنشئ الطلب"), delivered: L("Delivered", "تم التوصيل"), cancelled: L("Cancelled", "ملغاة") };
  return (
    <>
      <Title back={{ href: "/admin/subscriptions", label: L("Subscriptions", "الاشتراكات") }} side={<a className="b" target="_blank" rel="noopener" href={waLink(s.phone, l === "ar" ? `مرحباً ${s.name}، معك صحتك بخصوص اشتراكك ${s.number}.` : `Hello ${s.name}, this is SEHTAK about your subscription ${s.number}.`)}>WhatsApp</a>}><span className="ltr-iso">{s.number}</span></Title>
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_1.3fr]">
        <div className="grid gap-5"><Panel title={<Status s={s.status}>{t(`sub.status.${s.status}` as Key)}</Status>} side={s.renewalRequestedAt && <b>{L("Wants to renew", "يريد التجديد")}</b>}><SubActions id={id} status={s.status} notes={s.adminNotes} /></Panel>
          <Panel title={L("Agreement", "الاتفاق")}><Rows rows={[[L("Plan", "الباقة"), s.planName], [L("Mix each week", "التشكيلة الأسبوعية"), items.map((i) => `${i.n} × ${i.name}`).join(L(", ", "، "))], [L("Days", "الأيام"), s.deliveryDays.map((x) => weekdayName(x, l)).join(L(", ", "، ")) + (s.everyWeeks > 1 ? L(`, every ${s.everyWeeks} weeks`, `، كل ${s.everyWeeks} أسابيع`) : "")], [L("Runs", "المدة"), `${formatDate(s.startDate, l)} – ${formatDate(s.endDate, l)}`], [L("Cans per week", "سعر العلب أسبوعياً"), iqd(s.weeklyIqd)], [L("Delivery each time", "أجرة كل توصيلة"), iqd(s.deliveryFeeIqd)]]} /></Panel>
          <Panel title={L("Customer", "الزبون")}><p className="font-bold"><Link className="link" href={`/admin/customers/${s.customerId}`}>{s.name}</Link></p><p><a className="link ltr-iso" href={`tel:${s.phone}`}>{intlPhone(s.phone)}</a></p><p className="mt-2">{d && (l === "ar" ? d.nameAr : d.nameEn)}, {s.neighborhood}<br />{[s.street, s.house].filter(Boolean).join(", ")}<br />{s.landmark}</p>{s.notes && <p className="mt-2 border-s-2 border-(--text) ps-3">{s.notes}</p>}</Panel></div>
        <Panel flush title={L("Planned drops", "التوصيلات المجدولة")}><table className="tbl"><tbody>{drops.map((x) => <tr key={x.id}><td className="font-semibold whitespace-nowrap">{formatDate(x.deliverOn, l, { weekday: "short", day: "numeric", month: "short" })}</td><td>{x.items.map((i) => `${i.qty} × ${name(i.variantId)}`).join(L(", ", "، "))}</td><td><Status s={x.status}>{drop[x.status]}</Status></td><td className="n">{iqd(x.amountIqd)}</td><td className="n">{x.orderId ? <Link className="link" href={`/admin/orders/${x.orderId}`}>{L("Order", "الطلب")}</Link> : x.status === "scheduled" && s.status !== "requested" && <SkipDrop id={id} drop={x.id} />}</td></tr>)}</tbody></table></Panel>
      </div>
    </>
  );
}
