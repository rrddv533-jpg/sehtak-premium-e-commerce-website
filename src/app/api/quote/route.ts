import { z } from "zod";
import { cartSchema, quoteCart } from "@/lib/quote";
import { rateLimit } from "@/lib/rate-limit";

const body = z.object({ locale: z.enum(["en", "ar"]), cart: cartSchema, code: z.string().max(40).optional(), districtId: z.uuid().nullish(), deliverOn: z.iso.date().optional() });
export async function POST(req: Request) {
  const p = body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "invalid" }, { status: 400 });
  if (!(await rateLimit("quote", 240, 60))) return Response.json({ error: "rate" }, { status: 429 });
  return Response.json(await quoteCart(p.data), { headers: { "cache-control": "no-store" } });
}
