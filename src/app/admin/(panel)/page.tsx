import Link from "next/link";
import { Bars, Columns } from "@/components/admin/charts";
import { RangePicker } from "@/components/admin/range";
import { Empty, Figure, Figures, Money, Panel, Status, Title } from "@/components/admin/ui";
import { getT } from "@/content";
import type { Key } from "@/content/dictionary";
import { overview } from "@/lib/admin/metrics";
import { readRange } from "@/lib/admin/range";
import { staffPage } from "@/lib/admin/run";
import { can } from "@/lib/auth/rbac";
import { addDays, baghdadDate, daysBetween, formatDate, formatInstant } from "@/lib/dates";
import { finance, outstanding, revenueSeries } from "@/lib/finance";
import { formatIQD } from "@/lib/money";

export const metadata = { title: "Overview" };
export default async function Overview({ searchParams }: PageProps<"/admin">) {
  const { u, l, L } = await staffPage("dashboard"), r = readRange(await searchParams), money = can(u.role, "finance"), ordersOk = can(u.role, "orders"), today = baghdadDate();
  const [o, t, f] = await Promise.all([overview(r.from, r.to), getT(l), money ? Promise.all([finance(r.from, r.to), revenueSeries(r.from, r.to), outstanding(), finance(today, today), finance(addDays(today, -6), today), finance(`${today.slice(0, 8)}01`, today)]) : null]);
  const iqd = (n: number) => formatIQD(n, l), name = (x: { nameEn: string; nameAr: string }) => (l === "ar" ? x.nameAr : x.nameEn);
  const todo = [
    ordersOk && o.pending > 0 && { href: "/admin/orders?status=awaiting_confirmation", n: o.pending, t: L("orders waiting for confirmation", "طلبات بانتظار التأكيد") },
    can(u.role, "delivery") && o.due > 0 && { href: "/admin/delivery", n: o.due, t: L("deliveries due today", "توصيلات اليوم") },
    can(u.role, "subscriptions") && o.subs_new > 0 && { href: "/admin/subscriptions", n: o.subs_new, t: L("subscription requests", "طلبات اشتراك") },
    can(u.role, "wholesale") && o.ws > 0 && { href: "/admin/wholesale", n: o.ws, t: L("new wholesale inquiries", "طلبات جملة جديدة") },
    can(u.role, "customers") && o.msgs > 0 && { href: "/admin/customers?tab=messages", n: o.msgs, t: L("unanswered messages", "رسائل بدون رد") },
    can(u.role, "delivery") && o.area > 0 && { href: "/admin/delivery?tab=interest", n: o.area, t: L("requests from new areas", "طلبات من مناطق جديدة") },
    can(u.role, "inventory") && o.low.length > 0 && { href: "/admin/inventory", n: o.low.length, t: L("flavours low on stock", "نكهات مخزونها منخفض") },
    can(u.role, "inventory") && o.expiring.length > 0 && { href: "/admin/inventory", n: o.expiring.length, t: L("batches expiring within 7 days", "وجبات تنتهي خلال 7 أيام") },
  ].filter((x) => !!x);
  return (
    <>
      <Title side={<RangePicker now={r.key} from={r.from} to={r.to} />}>{L("Overview", "نظرة عامة")}</Title>
      <div className="grid gap-5">
        {f && (
          <section className="panel grid gap-6 p-5 lg:grid-cols-[17rem_1fr] lg:gap-10">
            <div className="flex flex-col justify-between gap-6">
              <div><h2 className="soft !text-[0.95rem] !font-normal">{L("Revenue received", "الإيراد المستلم")}</h2><p className="mt-1 text-[clamp(2.1rem,3.1vw,2.9rem)] leading-none font-extrabold tracking-[-0.055em] tabular-nums rtl:tracking-normal" data-testid="kpi-revenue"><Money>{iqd(f[0].revenue)}</Money></p></div>
              <dl className="grid gap-2">{([[L("Today", "اليوم"), f[3]], [L("7 days", "7 أيام"), f[4]], [L("This month", "هذا الشهر"), f[5]]] as const).map(([k, v]) => <div key={k} className="flex justify-between border-t border-(--line) pt-2"><dt className="soft">{k}</dt><dd className="font-semibold tabular-nums">{iqd(v.revenue)}</dd></div>)}</dl>
            </div>
            <Columns title={L(f[1].step === "week" ? "Revenue by week" : "Revenue by day", f[1].step === "week" ? "الإيراد أسبوعياً" : "الإيراد يومياً")} points={f[1].points} step={f[1].step} />
          </section>
        )}
        <Figures>
          {f && <><Figure label={L("Gross profit", "الربح الإجمالي")} value={iqd(f[0].gross)} note={f[0].grossMargin == null ? undefined : L(`${Math.round(f[0].grossMargin * 100)}% margin`, `هامش ${Math.round(f[0].grossMargin * 100)}%`)} href="/admin/finance" /><Figure label={L("Net profit", "صافي الربح")} value={iqd(f[0].net)} note={L("after expenses and waste", "بعد المصروفات والهدر")} href="/admin/finance" /><Figure label={L("Still owed to you", "مستحقات لك")} value={iqd(f[2].orders + f[2].retail)} note={L(`${iqd(f[2].retail)} from shops`, `منها ${iqd(f[2].retail)} من نقاط البيع`)} /></>}
          <Figure label={L("Orders", "الطلبات")} value={o.orders} href={ordersOk ? "/admin/orders" : undefined} />
          {ordersOk && <Figure label={L("Average order", "متوسط الطلب")} value={iqd(o.aov)} />}
          <Figure label={L("Active subscriptions", "اشتراكات فعّالة")} value={o.subs} href={can(u.role, "subscriptions") ? "/admin/subscriptions" : undefined} />
          <Figure label={L("New customers", "زبائن جدد")} value={o.newCustomers} /><Figure label={L("Returning customers", "زبائن عائدون")} value={o.returning} />
        </Figures>
        <div className="grid items-start gap-5 xl:grid-cols-3">
          <Panel title={L("Needs you", "بانتظارك")}>{todo.length ? <ul className="-mx-5 -mb-5 border-t border-(--line)">{todo.map((x) => <li key={x.t} className="border-b border-(--line) last:border-0"><Link href={x.href} className="flex min-h-12 items-center gap-4 px-5 hover:bg-(--wash)"><b className="min-w-8 text-xl font-extrabold tabular-nums">{x.n}</b>{x.t}</Link></li>)}</ul> : <p className="soft">{L("All clear.", "كل شيء منجز.")}</p>}</Panel>
          <Panel title={L("Best sellers", "الأكثر مبيعاً")}><Bars unit={L("cans", "علبة")} rows={o.best.map((b) => ({ name: name(b), value: b.units }))} /></Panel>
          <Panel title={L("Ready to sell", "جاهز للبيع")} side={can(u.role, "inventory") && <Link className="link soft" href="/admin/inventory">{L("Inventory", "المخزون")}</Link>}><Bars unit={L("cans", "علبة")} rows={o.stock.map((s) => ({ name: name(s), value: s.available, alert: s.available <= s.threshold, note: s.available <= s.threshold ? L("Low", "منخفض") : undefined }))} /></Panel>
        </div>
        <div className="grid items-start gap-5 xl:grid-cols-[1.7fr_1fr]">
          {ordersOk && <Panel flush title={L("Latest orders", "آخر الطلبات")} side={<Link className="link soft" href="/admin/orders">{L("All orders", "كل الطلبات")}</Link>}>{o.latest.length ? <table className="tbl"><tbody>{o.latest.map((x) => <tr key={x.id}><td><Link className="link font-semibold whitespace-nowrap ltr-iso" href={`/admin/orders/${x.id}`}>{x.number}</Link></td><td>{x.name}<span className="soft block text-[0.88rem]">{l === "ar" ? x.districtAr : x.districtEn}</span></td><td><Status s={x.status}>{t(`status.${x.status}` as Key)}</Status></td><td className="n">{iqd(x.total)}</td><td className="n soft max-md:hidden">{formatInstant(x.createdAt, l)}</td></tr>)}</tbody></table> : <Empty>{L("No orders yet.", "لا توجد طلبات بعد.")}</Empty>}</Panel>}
          <Panel flush title={L("Expiring soon", "تنتهي قريباً")}>{o.expiring.length ? <table className="tbl"><tbody>{o.expiring.map((b) => { const d = daysBetween(today, b.expiresOn); return <tr key={b.code}><td>{name(b)}<span className="soft block text-[0.88rem] ltr-iso rtl:text-end">{b.code}</span></td><td className="n">{b.qty}</td><td className="n">{d < 0 ? <b className="text-(--bad)">{L("Expired", "منتهية")}</b> : formatDate(b.expiresOn, l)}</td></tr>; })}</tbody></table> : <Empty>{L("Nothing expires in the next 7 days.", "لا شيء ينتهي خلال 7 أيام.")}</Empty>}</Panel>
        </div>
      </div>
    </>
  );
}
