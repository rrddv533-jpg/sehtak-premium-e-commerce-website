import { asc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { Crud, type Row } from "@/components/admin/crud";
import { RunDue } from "@/components/admin/subs";
import { Empty, Panel, Status, Tabs, Title } from "@/components/admin/ui";
import { getT } from "@/content";
import type { Key } from "@/content/dictionary";
import { db, subscriptionPlans, subscriptions } from "@/db";
import { one } from "@/lib/admin/range";
import { staffPage } from "@/lib/admin/run";
import { formatDate, weekdayName } from "@/lib/dates";
import { formatIQD } from "@/lib/money";
import { localPhone } from "@/lib/phone";

export const metadata = { title: "Subscriptions" };
export default async function Subscriptions({ searchParams }: PageProps<"/admin/subscriptions">) {
  const { l, L } = await staffPage("subscriptions"), tab = one((await searchParams).tab) || "requested", t = await getT(l);
  const counts = await db.execute<{ status: string; n: number }>(sql`select status, count(*)::int n from subscriptions group by 1`), states = ["requested", "active", "paused", "cancel_requested", "completed", "cancelled"] as const;
  const head = <><Title side={<RunDue />}>{L("Subscriptions", "الاشتراكات")}</Title><Tabs base="/admin/subscriptions" now={tab} tabs={[...states.map((s) => ({ id: s, label: t(`sub.status.${s}` as Key), n: counts.find((c) => c.status === s)?.n })), { id: "plans", label: L("Plans and prices", "الباقات والأسعار") }]} /></>;
  if (tab === "plans") return <>{head}<Crud res="plans" rows={(await db.select().from(subscriptionPlans).orderBy(asc(subscriptionPlans.sort))) as Row[]} /></>;
  const rows = await db.select({ s: subscriptions, next: sql<string | null>`(select min(deliver_on)::text from subscription_deliveries d where d.subscription_id = "subscriptions"."id" and d.status = 'scheduled')` }).from(subscriptions).where(eq(subscriptions.status, states.find((x) => x === tab) ?? "requested")).orderBy(asc(subscriptions.startDate)).limit(300);
  return (
    <>{head}<Panel flush>{rows.length ? <table className="tbl" data-testid="subs"><thead><tr><th>{L("Number", "الرقم")}</th><th>{L("Customer", "الزبون")}</th><th>{L("Plan", "الباقة")}</th><th>{L("Days", "الأيام")}</th><th>{L("Next drop", "التوصيلة القادمة")}</th><th>{L("Ends", "ينتهي")}</th><th className="n">{L("Per week", "أسبوعياً")}</th></tr></thead><tbody>{rows.map(({ s, next }) => <tr key={s.id}><td><Link className="link font-semibold ltr-iso" href={`/admin/subscriptions/${s.id}`}>{s.number}</Link>{s.renewalRequestedAt && <span className="block"><Status s="new">{L("Wants to renew", "يريد التجديد")}</Status></span>}</td><td>{s.name}<span className="soft block ltr-iso rtl:text-end">{localPhone(s.phone)}</span></td><td>{s.planName}<span className="soft block">{L(`${s.cansPerWeek} cans a week`, `${s.cansPerWeek} علبة أسبوعياً`)}</span></td><td>{s.deliveryDays.map((d) => weekdayName(d, l)).join(L(", ", "، "))}</td><td>{next ? formatDate(next, l) : ""}</td><td>{formatDate(s.endDate, l)}</td><td className="n font-semibold">{formatIQD(s.weeklyIqd, l)}</td></tr>)}</tbody></table> : <Empty>{L("None in this state.", "لا يوجد في هذه الحالة.")}</Empty>}</Panel></>
  );
}
