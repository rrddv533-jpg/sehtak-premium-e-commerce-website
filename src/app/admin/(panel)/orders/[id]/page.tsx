import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderNotes, OrderPlan, OrderStatusBox, PayBox } from "@/components/admin/orders";
import { Panel, Rows, Status, Title } from "@/components/admin/ui";
import { getT } from "@/content";
import { db, orderAllocations, orderEvents, orderItems, orders, payments, productionBatches, users } from "@/db";
import { staffPage } from "@/lib/admin/run";
import { can } from "@/lib/auth/rbac";
import { formatDate, formatInstant } from "@/lib/dates";
import { formatIQD } from "@/lib/money";
import { intlPhone, waLink } from "@/lib/phone";
import { payLabel } from "@/lib/admin/labels";

export const metadata = { title: "Order" };
export default async function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const { u, l, L } = await staffPage("orders"), { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [o] = await db.select().from(orders).where(eq(orders.id, id));
  if (!o) notFound();
  const [t, items, allocs, events, pays, staff, [hist]] = await Promise.all([getT(l), db.select().from(orderItems).where(eq(orderItems.orderId, id)),
    db.select({ item: orderAllocations.orderItemId, qty: orderAllocations.qty, code: productionBatches.code, exp: productionBatches.expiresOn }).from(orderAllocations).innerJoin(orderItems, eq(orderItems.id, orderAllocations.orderItemId)).innerJoin(productionBatches, eq(productionBatches.id, orderAllocations.batchId)).where(eq(orderItems.orderId, id)),
    db.select({ to: orderEvents.toStatus, note: orderEvents.note, at: orderEvents.createdAt, by: users.name }).from(orderEvents).leftJoin(users, eq(users.id, orderEvents.userId)).where(eq(orderEvents.orderId, id)).orderBy(asc(orderEvents.createdAt)),
    db.select({ id: payments.id, dir: payments.direction, amount: payments.amountIqd, note: payments.note, at: payments.receivedAt, by: users.name }).from(payments).leftJoin(users, eq(users.id, payments.recordedBy)).where(eq(payments.orderId, id)).orderBy(desc(payments.receivedAt)),
    db.select({ id: users.id, name: users.name }).from(users).where(and(eq(users.isActive, true), inArray(users.role, ["delivery_staff", "order_manager", "administrator", "owner"]))),
    db.execute<{ n: number }>(sql`select count(*)::int n from orders where customer_id = ${o.customerId} and status <> 'cancelled'`)]);
  const iqd = (n: number) => formatIQD(n, l), net = pays.reduce((n, p) => n + (p.dir === "in" ? p.amount : -p.amount), 0), due = o.status === "cancelled" ? 0 : Math.max(0, o.totalIqd - net), locked = !["awaiting_confirmation", "confirmed", "preparing"].includes(o.status);
  const hello = o.locale === "ar" ? `مرحباً ${o.name}، معك صحتك بخصوص طلبك ${o.number}.` : `Hello ${o.name}, this is SEHTAK about your order ${o.number}.`;
  const nav = o.lat != null && o.lng != null ? `${o.lat},${o.lng}` : `${o.landmark}, ${o.neighborhood}, ${o.districtNameEn}, Baghdad`;
  return (
    <>
      <Title back={{ href: "/admin/orders", label: L("Orders", "الطلبات") }} side={<><a className="b" target="_blank" href={`/admin/print?type=slip&ids=${id}`}>{L("Print slip", "طباعة ملصق")}</a><a className="b" target="_blank" href={`/admin/print?type=invoice&ids=${id}`}>{L("Print invoice", "طباعة فاتورة")}</a><a className="b" target="_blank" rel="noopener" href={waLink(o.phone, hello)}>WhatsApp</a></>}><span className="ltr-iso" data-testid="admin-order-number">{o.number}</span></Title>
      <div className="grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="grid gap-5">
          <Panel title={<Status s={o.status}>{t(`status.${o.status}`)}</Status>} side={<span className="soft">{formatInstant(o.createdAt, l)}</span>}><OrderStatusBox id={id} status={o.status} />{o.cancelReason && <p className="mt-3">{o.cancelReason}</p>}</Panel>
          <Panel title={L("Items", "المنتجات")} flush><table className="tbl"><tbody>{items.map((i) => <tr key={i.id}><td><b>{l === "ar" ? i.nameAr : i.nameEn}</b>{i.boxLabel && <span className="soft"> ({i.boxLabel})</span>}<span className="soft block text-[0.88rem] !whitespace-normal">{allocs.filter((a) => a.item === i.id).map((a) => <span key={a.code} className="me-3 inline-block"><span className="ltr-iso">{a.code}</span> × {a.qty}, {L("expires", "تنتهي")} {formatDate(a.exp, l, { day: "numeric", month: "short" })}</span>)}</span></td><td className="n">{i.qty} × {iqd(i.unitPriceIqd)}</td><td className="n font-semibold">{iqd(i.qty * i.unitPriceIqd)}</td></tr>)}</tbody></table>
            <div className="ms-auto max-w-sm p-5"><Rows rows={[[t("cart.subtotal"), iqd(o.subtotalIqd)], ...(o.boxDiscountIqd ? [[t("cart.boxDiscount"), `\u200e−${iqd(o.boxDiscountIqd)}`] as [string, string]] : []), ...(o.codeDiscountIqd ? [[`${t("cart.codeDiscount")} ${o.discountCode ?? ""}`, `\u200e−${iqd(o.codeDiscountIqd)}`] as [string, string]] : []), [t("cart.delivery"), iqd(o.deliveryFeeIqd)], [t("cart.total"), iqd(o.totalIqd), true]]} /></div></Panel>
          <Panel title={L("History", "السجل")}><ol className="grid gap-2.5">{events.map((e, i) => <li key={i} className="flex flex-wrap justify-between gap-x-4"><span><b>{t(`status.${e.to}`)}</b>{e.note && `: ${e.note}`}{e.by && <span className="soft"> ({e.by})</span>}</span><span className="soft">{formatInstant(e.at, l)}</span></li>)}</ol></Panel>
        </div>
        <div className="grid gap-5">
          <Panel title={L("Customer", "الزبون")}><p className="text-lg font-bold">{o.name}</p><p><a className="link ltr-iso" href={`tel:${o.phone}`}>{intlPhone(o.phone)}</a></p>{can(u.role, "customers") && <p className="mt-2"><Link className="link" href={`/admin/customers/${o.customerId}`}>{L(`Customer profile, ${hist.n} ${Number(hist.n) === 1 ? "order" : "orders"}`, `ملف الزبون، ${hist.n} طلب`)}</Link></p>}</Panel>
          <Panel title={L("Deliver to", "التوصيل إلى")} side={<a className="link" target="_blank" rel="noopener" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(nav)}`}>{L("Directions", "الاتجاهات")}</a>}>
            <p>{l === "ar" ? o.districtNameAr : o.districtNameEn}, {o.neighborhood}<br />{[o.street, o.house].filter(Boolean).join(", ")}<br />{o.landmark}</p>
            <p className="my-3 font-semibold">{o.splitDates.length ? o.splitDates.map((d) => `${formatDate(d.date, l)} (${d.cans})`).join(L(" and ", " و")) : formatDate(o.deliveryDate, l, { weekday: "long", day: "numeric", month: "long" })} <span className="ltr-iso">{o.slotLabel}</span></p>
            {o.notes && <p className="mb-3 border-s-2 border-(--text) ps-3">{o.notes}</p>}
            <OrderPlan key={o.deliveryDate} id={id} date={o.deliveryDate} assigned={o.assignedTo} staff={staff} locked={locked} />
          </Panel>
          <Panel title={L("Payment", "الدفع")} side={<Status s={o.paymentStatus}>{L(...payLabel[o.paymentStatus])}</Status>}>
            <div className="mb-4"><Rows rows={[[L("Received", "المستلم"), iqd(net)], [L("Still due", "المتبقي"), iqd(due), true]]} /></div>
            {pays.length > 0 && <ul className="mb-4 grid gap-1 text-[0.92rem]">{pays.map((p) => <li key={p.id} className="flex justify-between gap-3"><span>{p.dir === "in" ? L("Payment", "دفعة") : L("Refund", "إرجاع")}{p.note && `, ${p.note}`}<span className="soft"> {formatInstant(p.at, l)} {p.by}</span></span><b className="tabular-nums">{p.dir === "in" ? "" : "−"}{iqd(p.amount)}</b></li>)}</ul>}
            {can(u.role, "payments") && <PayBox key={`${due}-${net}`} id={id} due={due} net={net} />}
          </Panel>
          <Panel title={L("Team notes", "ملاحظات الفريق")}><OrderNotes id={id} text={o.adminNotes} /></Panel>
        </div>
      </div>
    </>
  );
}
