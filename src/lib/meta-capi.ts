import "server-only";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { siteUrl } from "./seo";
import { getSettings } from "./settings";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
/** Reports a purchase to Meta only after staff confirm the order, only with the visitor's consent, and only when configured. Opening WhatsApp is never a purchase. */
export async function reportPurchase(orderId: string): Promise<boolean> {
  const token = process.env.META_CAPI_TOKEN, s = await getSettings(), pixel = s.tracking.metaPixelId;
  if (!token || !pixel || s.meta.demo) return false;
  const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!o?.adConsent || ["awaiting_confirmation", "cancelled", "returned"].includes(o.status)) return false;
  const r = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pixel)}/events`, {
    method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(6000),
    body: JSON.stringify({ data: [{ event_name: "Purchase", event_time: Math.floor(Date.now() / 1000), event_id: o.number, action_source: "website", event_source_url: siteUrl(), user_data: { ph: [sha(o.phone.replace("+", ""))], country: [sha("iq")] }, custom_data: { currency: "IQD", value: o.totalIqd, order_id: o.number } }] }),
  }).catch(() => null);
  return !!r?.ok;
}
