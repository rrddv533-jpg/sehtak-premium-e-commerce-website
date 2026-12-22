import { z } from "zod";
import { analyticsEvents, db } from "@/db";
import { rateLimit } from "@/lib/rate-limit";

const body = z.object({
  name: z.enum(["product_view", "add_to_cart", "checkout_start", "whatsapp_click", "order_placed", "subscription_request", "wholesale_application", "store_locator"]),
  locale: z.enum(["en", "ar"]).catch("en"),
  props: z.record(z.string().max(30), z.union([z.string().max(80), z.number()])).refine((o) => Object.keys(o).length <= 6).default({}),
});
export async function POST(req: Request) {
  const p = body.safeParse(await req.json().catch(() => null));
  if (p.success && (await rateLimit("track", 120, 60))) await db.insert(analyticsEvents).values(p.data);
  return new Response(null, { status: 204 });
}
