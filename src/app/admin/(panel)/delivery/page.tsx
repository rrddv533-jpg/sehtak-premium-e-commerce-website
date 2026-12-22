import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { Crud, type Row } from "@/components/admin/crud";
import { AssignGroup, DayPicker, Handled, StopCard, type Stop } from "@/components/admin/delivery";
import { Empty, Panel, Tabs, Title } from "@/components/admin/ui";
import { getT } from "@/content";
import type { Key } from "@/content/dictionary";
import { db, deliveryDistricts, deliveryInterest, deliverySlots, users } from "@/db";
import { one } from "@/lib/admin/range";
import { staffPage } from "@/lib/admin/run";
import { can } from "@/lib/auth/rbac";
import { baghdadDate, formatDate } from "@/lib/dates";
import { formatIQD } from "@/lib/money";
import { intlPhone, waLink } from "@/lib/phone";

export const metadata = { title: "Delivery" };
type R = { id: string; number: string; name: string; phone: string; locale: "en" | "ar"; status: string; did: string | null; den: string; dar: string; cap: number | null; neighborhood: string; street: string; house: string; landmark: string; notes: string; slot: string; lat: number | null; lng: number | null; split: { date: string; cans: number }[]; cans: number; en: string; ar: string; due: number; assigned: string | null; driver: string | null };
export default async function Delivery({ searchParams }: PageProps<"/admin/delivery">) {
  const { u, l, L } = await staffPage("delivery"), q = await searchParams, setup = can(u.role, "delivery_setup"), driver = u.role === "delivery_staff", tab = setup ? one(q.tab) || "runs" : "runs", date = /^\d{4}-\d\d-\d\d$/.test(one(q.date)) ? one(q.date) : baghdadDate();
  const [{ interest }] = await db.execute<{ interest: number }>(sql`select count(*)::int interest from delivery_interest where handled_at is null`);
  const tabs = setup && <Tabs base="/admin/delivery" now={tab} tabs={[{ id: "runs", label: L("Deliveries", "التوصيلات") }, { id: "areas", label: L("Areas and fees", "المناطق والأجور") }, { id: "times", label: L("Times", "الأوقات") }, { id: "interest", label: L("Requested areas", "مناطق مطلوبة"), n: interest }]} />;
  const head = (side?: React.ReactNode) => <><Title side={side}>{L("Delivery", "التوصيل")}</Title>{tabs}</>;
  if (tab === "areas") return <>{head()}<Crud res="districts" search rows={(await db.select().from(deliveryDistricts).orderBy(asc(deliveryDistricts.sort))) as Row[]} /><p className="soft mt-3 max-w-3xl">{L("Customers can only order to areas that are open. An area opens once it has a fee and at least one delivery day.", "يمكن الطلب فقط للمناطق المفتوحة. تُفتح المنطقة عند تحديد الأجرة ويوم توصيل واحد على الأقل.")}</p></>;
  if (tab === "times") return <>{head()}<Crud res="slots" rows={(await db.select().from(deliverySlots).where(isNull(deliverySlots.districtId)).orderBy(asc(deliverySlots.startTime))) as Row[]} /><p className="soft mt-3">{L("Customers choose one of these at checkout. With none, only the day is asked.", "يختار الزبون أحد هذه الأوقات عند الطلب. إن لم توجد أوقات يُطلب اليوم فقط.")}</p></>;
  if (tab === "interest") { const rows = await db.select().from(deliveryInterest).orderBy(sql`${deliveryInterest.handledAt} is not null`, desc(deliveryInterest.createdAt)).limit(200); return <>{head()}<Panel flush>{rows.length ? <table className="tbl"><tbody>{rows.map((r) => <tr key={r.id} className={r.handledAt ? "soft" : ""}><td className="font-semibold">{r.area}</td><td>{r.name}</td><td><a className="link ltr-iso" target="_blank" rel="noopener" href={waLink(r.phone)}>{intlPhone(r.phone)}</a></td><td>{formatDate(baghdadDate(r.createdAt), l)}</td><td className="n">{!r.handledAt && <Handled kind="interest" id={r.id} />}</td></tr>)}</tbody></table> : <Empty>{L("Nobody has asked for a new area yet.", "لم يطلب أحد منطقة جديدة بعد.")}</Empty>}</Panel></>; }
  const [rows, staff, t] = await Promise.all([db.execute<R>(sql`
    select o.id, o.number, o.name, o.phone, o.locale, o.status, o.district_id did, o.district_name_en den, o.district_name_ar dar, d.max_daily_orders cap, o.neighborhood, o.street, o.house, o.landmark, o.notes, o.slot_label slot, o.lat, o.lng, o.split_dates split,
      (select sum(qty)::int from order_items i where i.order_id = o.id) cans, (select string_agg(i.qty || ' × ' || i.name_en, ', ') from order_items i where i.order_id = o.id) en, (select string_agg(i.qty || ' × ' || i.name_ar, '، ') from order_items i where i.order_id = o.id) ar,
      greatest(0, o.total_iqd - coalesce((select sum(case when p.direction = 'in' then p.amount_iqd else -p.amount_iqd end) from payments p where p.order_id = o.id), 0))::float8 due, o.assigned_to assigned, w.name driver
    from orders o left join delivery_districts d on d.id = o.district_id left join users w on w.id = o.assigned_to
    where (o.delivery_date = ${date}::date or o.split_dates @> jsonb_build_array(jsonb_build_object('date', ${date}::text))) and o.status in ('confirmed', 'preparing', 'out_for_delivery', 'delivered') ${driver ? sql`and o.assigned_to = ${u.id}` : sql``}
    order by d.sort nulls last, o.neighborhood, o.slot_label`), db.select({ id: users.id, name: users.name }).from(users).where(and(eq(users.isActive, true), inArray(users.role, ["delivery_staff", "order_manager", "administrator", "owner"]))), getT(l)]);
  const groups = new Map<string, R[]>(); for (const r of rows) groups.set(r.den, [...(groups.get(r.den) ?? []), r]);
  const place = (r: R) => (r.lat != null && r.lng != null ? `${r.lat},${r.lng}` : [r.landmark, r.neighborhood, r.den, "Baghdad"].filter(Boolean).join(", ")), dir = "https://www.google.com/maps/dir/?api=1&destination=";
  const open = rows.filter((r) => r.status !== "delivered"), cash = open.reduce((n, r) => n + r.due, 0);
  return (
    <>{head(<DayPicker date={date} />)}
      <p className="mb-5 text-lg"><b>{formatDate(date, l, { weekday: "long", day: "numeric", month: "long" })}</b>{rows.length > 0 && <span className="soft"> {L(`${open.length} of ${rows.length} still to deliver, ${formatIQD(cash, l)} to collect`, `باقي ${open.length} من ${rows.length}، والمطلوب استلامه ${formatIQD(cash, l)}`)}</span>}</p>
      {rows.length === 0 ? <div className="panel"><Empty>{driver ? L("Nothing is assigned to you on this day.", "لا يوجد ما هو مسند إليك في هذا اليوم.") : L("No confirmed deliveries on this day.", "لا توجد توصيلات مؤكدة في هذا اليوم.")}</Empty></div>
        : <div className="grid gap-5">{[...groups].map(([k, list]) => { const live = list.filter((r) => r.status !== "delivered"), route = live.slice(0, 10).map(place); return (
          <section key={k} className="panel"><header className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5"><h2>{l === "ar" ? list[0].dar : k} <span className="soft font-normal">{list.length}{list[0].cap ? `/${list[0].cap}` : ""}</span></h2><div className="flex flex-wrap gap-2">{route.length > 1 && <a className="b" target="_blank" rel="noopener" href={`${dir}${encodeURIComponent(route.at(-1)!)}&waypoints=${encodeURIComponent(route.slice(0, -1).join("|"))}`}>{L("Route for this area", "مسار هذه المنطقة")}</a>}{!driver && live.length > 0 && <AssignGroup ids={live.map((r) => r.id)} staff={staff} />}</div></header>
            <ul>{list.map((r) => { const at = r.split.findIndex((x) => x.date === date), s: Stop = { id: r.id, number: r.number, name: r.name, phone: r.phone, wa: waLink(r.phone, r.locale === "ar" ? `مرحباً ${r.name}، معك مندوب صحتك بخصوص الطلب ${r.number}.` : `Hello ${r.name}, this is your SEHTAK delivery for order ${r.number}.`), status: r.status, label: t(`status.${r.status}` as Key), district: k, area: r.neighborhood, address: [r.street, r.house, r.landmark].filter(Boolean).join(", "), notes: r.notes, slot: r.slot, cans: r.cans, items: l === "ar" ? r.ar : r.en, due: r.due, dueText: formatIQD(r.due, l), nav: dir + encodeURIComponent(place(r)), assigned: r.assigned, driver: r.driver ?? "", part: at >= 0 && r.split.length > 1 ? L(`Part ${at + 1} of ${r.split.length}, ${r.split[at].cans} cans`, `الدفعة ${at + 1} من ${r.split.length}، ${r.split[at].cans} علب`) : "" }; return <StopCard key={`${r.id}${r.status}`} s={s} manager={!driver && can(u.role, "orders")} />; })}</ul></section>); })}</div>}
    </>
  );
}
