import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { lowStock } from "@/lib/admin/metrics";
import { db } from "@/db";
import { addDays, baghdadDate } from "@/lib/dates";
import { sweepExpired } from "@/lib/inventory";
import { notifyStaff } from "@/lib/notify";
import { awardBirthdays } from "@/lib/orders";
import { createDueOrders } from "@/lib/subscriptions";

export const maxDuration = 60;
/** Runs once a day: writes off expired batches, turns due subscription drops into orders and flags low stock. Safe to run twice. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET, given = req.headers.get("authorization") ?? "", want = `Bearer ${secret}`;
  if (!secret || given.length !== want.length || !timingSafeEqual(Buffer.from(given), Buffer.from(want))) return new Response("Unauthorized", { status: 401 });
  const expired = await sweepExpired();
  const due = await createDueOrders(addDays(baghdadDate(), 2), null);
  await awardBirthdays();
  const low = await lowStock(db);
  if (expired) await notifyStaff(db, { kind: "stock", title: `${expired} expired ${expired === 1 ? "batch" : "batches"} removed from sale`, href: "/admin/inventory" });
  if (due.created) await notifyStaff(db, { kind: "subscription", title: `${due.created} subscription ${due.created === 1 ? "order" : "orders"} created`, href: "/admin/orders" });
  if (due.failed.length) await notifyStaff(db, { kind: "subscription", title: `${due.failed.length} subscription drops need attention`, body: due.failed.map((f) => `${f.number}: ${f.reason}`).join("; ").slice(0, 400), href: "/admin/subscriptions" });
  for (const p of low) await notifyStaff(db, { kind: "stock", title: `Low stock: ${p.nameEn} (${p.available})`, href: "/admin/inventory" });
  revalidateTag("catalog", { expire: 0 });
  return Response.json({ expired, due, low: low.length });
}
