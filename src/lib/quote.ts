import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { boxSizes, db, deliveryDistricts, discountCodes, orders, productMedia, products, productTranslations, productVariants, type Executor } from "@/db";
import { inArray } from "drizzle-orm";
import { pricedVariants } from "./catalog";
import type { Locale } from "./money";
import { priceCart, type BoxRule, type CodeRule, type PriceResult } from "./pricing";
import { loadSettings, type Settings } from "./settings";

const line = z.object({ variantId: z.uuid(), qty: z.number().int().min(1).max(200) });
export const cartSchema = z.object({
  items: z.array(line).max(40).default([]),
  boxes: z.array(z.object({ key: z.string().min(1).max(40), sizeId: z.uuid(), items: z.array(line).min(1).max(20) })).max(10).default([]),
});
export type CartPayload = z.infer<typeof cartSchema>;

export type CodeState = { code: string; ok: boolean; reason?: "not_found" | "expired" | "used_up" | "per_customer" } | null;
export type Quote = PriceResult & {
  lines: Record<string, { name: string; slug: string; image: string | null; price: number | null; available: number; tagColor: string }>;
  code: CodeState; districtId: string | null;
};

export async function findCode(ex: Executor, raw: string, opts: { phone?: string; lock?: boolean } = {}): Promise<{ rule: CodeRule | null; state: CodeState; id: string | null }> {
  const code = raw.trim().toUpperCase();
  if (!code) return { rule: null, state: null, id: null };
  const q = ex.select().from(discountCodes).where(sql`upper(${discountCodes.code}) = ${code}`);
  const [c] = opts.lock ? await q.for("update") : await q;
  const fail = (reason: NonNullable<CodeState>["reason"]) => ({ rule: null, state: { code, ok: false, reason }, id: null });
  const now = new Date();
  if (!c || !c.isActive || (c.startsAt && c.startsAt > now)) return fail("not_found");
  if (c.endsAt && c.endsAt <= now) return fail("expired");
  if (c.maxUses != null && c.uses >= c.maxUses) return fail("used_up");
  if (c.perCustomer != null && opts.phone) {
    const [{ n }] = await ex.select({ n: sql<number>`count(*)::int` }).from(orders).where(and(sql`upper(${orders.discountCode}) = ${code}`, eq(orders.phone, opts.phone), sql`${orders.status} <> 'cancelled'`));
    if (n >= c.perCustomer) return fail("per_customer");
  }
  return { rule: { code, kind: c.kind, value: c.value, minSubtotalIqd: c.minSubtotalIqd }, state: { code, ok: true }, id: c.id };
}

export async function buildQuote(ex: Executor, a: { cart: CartPayload; locale: Locale; districtId?: string | null; code?: string; phone?: string; deliverOn?: string; drops?: number; lockCode?: boolean; settings?: Settings }): Promise<{ quote: Quote; codeId: string | null }> {
  const s = a.settings ?? (await loadSettings());
  const ids = [...new Set([...a.cart.items, ...a.cart.boxes.flatMap((b) => b.items)].map((i) => i.variantId))];
  const variants = await pricedVariants(ex, ids, a.deliverOn, s.commerce.minDaysBeforeExpiry);
  const boxes = new Map<string, BoxRule>((a.cart.boxes.length ? await ex.select().from(boxSizes) : []).map((b) => [b.id, b]));
  const [d] = a.districtId ? await ex.select().from(deliveryDistricts).where(and(eq(deliveryDistricts.id, a.districtId), eq(deliveryDistricts.isActive, true))) : [];
  const { rule, state, id } = await findCode(ex, a.code ?? "", { phone: a.phone, lock: a.lockCode });
  const priced = priceCart(a.cart, {
    variants, boxes, code: rule, roundingIqd: s.commerce.roundingIqd, maxQtyPerLine: s.commerce.maxQtyPerLine,
    district: d ? { id: d.id, feeIqd: d.feeIqd ?? 0, minOrderIqd: d.minOrderIqd, freeThresholdIqd: d.freeThresholdIqd } : null,
    drops: s.commerce.chargeEachSplitDelivery ? a.drops : 1,
  });
  const meta = ids.length ? await ex.select({ v: productVariants.id, slug: products.slug, tagColor: products.tagColor, name: productTranslations.name, image: sql<string | null>`(select ${productMedia.url} from ${productMedia} where ${productMedia.productId} = ${products.id} and ${productMedia.kind} = 'image' order by ${productMedia.isCutout} desc, ${productMedia.sort} limit 1)` })
    .from(productVariants).innerJoin(products, eq(products.id, productVariants.productId))
    .innerJoin(productTranslations, and(eq(productTranslations.productId, products.id), eq(productTranslations.locale, a.locale)))
    .where(inArray(productVariants.id, ids)).orderBy(asc(products.sort)) : [];
  const lines: Quote["lines"] = {};
  for (const m of meta) lines[m.v] = { name: m.name, slug: m.slug, image: m.image, tagColor: m.tagColor, price: variants.get(m.v)?.price ?? null, available: variants.get(m.v)?.available ?? 0 };
  return { quote: { ...priced, lines, code: state, districtId: d?.id ?? null }, codeId: id };
}
export const quoteCart = (a: Omit<Parameters<typeof buildQuote>[1], "lockCode">) => buildQuote(db, a).then((r) => r.quote);
