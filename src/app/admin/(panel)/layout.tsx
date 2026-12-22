import { and, eq, isNull, sql } from "drizzle-orm";
import type { ReactNode } from "react";
import { Shell } from "@/components/admin/shell";
import { db, notifications } from "@/db";
import { adminPrefs } from "@/lib/admin/run";
import { can } from "@/lib/auth/rbac";
import { requireStaff } from "@/lib/auth/session";
import { getSettings } from "@/lib/settings";

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const u = await requireStaff(), [{ theme }, s, unread, [n]] = await Promise.all([adminPrefs(), getSettings(), db.$count(notifications, and(eq(notifications.channel, "admin"), isNull(notifications.readAt))),
    db.execute<{ o: number; s: number; w: number; m: number; d: number }>(sql`select (select count(*)::int from orders where status = 'awaiting_confirmation') o, (select count(*)::int from subscriptions where status in ('requested', 'cancel_requested')) s, (select count(*)::int from wholesale_applications where status = 'new') w, (select count(*)::int from contact_messages where handled_at is null) m, (select count(*)::int from delivery_interest where handled_at is null) d`)]);
  return <Shell role={u.role} name={u.name} theme={theme} unread={can(u.role, "dashboard") ? unread : 0} demo={s.meta.demo} nudge={!u.mfaEnabled && can(u.role, "finance")} counts={{ "/admin/orders": n.o, "/admin/subscriptions": n.s, "/admin/wholesale": n.w, "/admin/customers": n.m, "/admin/delivery": n.d }}>{children}</Shell>;
}
