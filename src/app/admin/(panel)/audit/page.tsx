import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { Filters } from "@/components/admin/range";
import { Empty, Pager, Panel, Title, withQ } from "@/components/admin/ui";
import { auditLogs, db } from "@/db";
import { one } from "@/lib/admin/range";
import { staffPage } from "@/lib/admin/run";
import { formatInstant } from "@/lib/dates";

export const metadata = { title: "Activity log" };
const SIZE = 80;
export default async function Audit({ searchParams }: PageProps<"/admin/audit">) {
  const { l, L } = await staffPage("audit"), q = await searchParams, page = Math.max(1, Number(one(q.page)) || 1), w: SQL[] = [];
  if (one(q.entity)) w.push(eq(auditLogs.entity, one(q.entity))); if (one(q.who)) w.push(eq(auditLogs.userEmail, one(q.who)));
  const [rows, es, who] = await Promise.all([db.select().from(auditLogs).where(and(...w)).orderBy(desc(auditLogs.createdAt)).limit(SIZE + 1).offset((page - 1) * SIZE), db.execute<{ entity: string }>(sql`select distinct entity from audit_logs order by 1`), db.execute<{ e: string }>(sql`select distinct user_email e from audit_logs where user_email is not null order by 1`)]);
  const brief = (d: Record<string, unknown>) => Object.entries(d).filter(([, v]) => v != null && v !== "" && v !== false).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join(", ").slice(0, 220);
  return <><Title>{L("Activity log", "سجل النشاط")}</Title><div className="mb-4"><Filters selects={[{ k: "who", label: L("Everyone", "الجميع"), opts: who.map((x) => [x.e, x.e]) }, { k: "entity", label: L("Everything", "كل شيء"), opts: es.map((x) => [x.entity, x.entity]) }]} /></div><Panel flush>{rows.length ? <table className="tbl"><tbody>{rows.slice(0, SIZE).map((r) => <tr key={r.id}><td className="soft whitespace-nowrap">{formatInstant(r.createdAt, l)}</td><td className="ltr-iso">{r.userEmail ?? "–"}</td><td className="ltr-iso"><b>{r.action.replaceAll("_", " ")}</b> {r.entity}</td><td className="soft max-w-md break-words ltr-iso">{brief(r.detail)}</td><td className="n soft ltr-iso">{r.ip}</td></tr>)}</tbody></table> : <Empty>{L("Nothing recorded yet.", "لا يوجد نشاط بعد.")}</Empty>}</Panel><Pager page={page} more={rows.length > SIZE} L={L} href={(p) => withQ("/admin/audit", q, { page: String(p) })} /></>;
}
