import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { ReadAll } from "@/components/admin/read-all";
import { Empty, Title } from "@/components/admin/ui";
import { db, notifications } from "@/db";
import { staffPage } from "@/lib/admin/run";
import { formatInstant } from "@/lib/dates";

export const metadata = { title: "Alerts" };
export default async function Notifications() {
  const { l, L } = await staffPage("dashboard"), rows = await db.select().from(notifications).where(eq(notifications.channel, "admin")).orderBy(desc(notifications.createdAt)).limit(150);
  return <><Title side={rows.some((r) => !r.readAt) && <ReadAll label={L("Mark all as read", "تعليم الكل كمقروء")} />}>{L("Alerts", "التنبيهات")}</Title><div className="panel">{rows.length ? <ul>{rows.map((r) => <li key={r.id} className="border-b border-(--line) last:border-0"><Link href={r.href || "/admin"} className="grid grid-cols-[0.5rem_1fr_auto] items-baseline gap-4 px-5 py-3 hover:bg-(--wash)"><span className={`h-2 w-2 rounded-full ${r.readAt ? "" : "bg-(--text)"}`}>{!r.readAt && <span className="sr-only">{L("New", "جديد")}</span>}</span><span><b className={r.readAt ? "font-normal" : ""}>{r.title}</b>{r.body && <span className="soft block">{r.body}</span>}</span><span className="soft">{formatInstant(r.createdAt, l)}</span></Link></li>)}</ul> : <Empty>{L("No alerts yet.", "لا توجد تنبيهات بعد.")}</Empty>}</div></>;
}
