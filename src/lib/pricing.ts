import { percentOf, roundCash } from "./money";

/* Pure price calculation. The browser never supplies a price: the server loads
   the inputs from the database and runs this for the cart, checkout and order. */

export type CartInput = {
  items: { variantId: string; qty: number }[];
  boxes: { key: string; sizeId: string; items: { variantId: string; qty: number }[] }[];
};
export type PricedVariant = { variantId: string; price: number | null; available: number; sellable: boolean };
export type BoxRule = { id: string; cans: number; isCustom: boolean; maxCans: number | null; discountPct: number; isActive: boolean };
export type CodeRule = { code: string; kind: "percent" | "fixed" | "free_delivery"; value: number; minSubtotalIqd: number };
export type DistrictRule = { id: string; feeIqd: number; minOrderIqd: number; freeThresholdIqd: number | null };

export type Issue =
  | { code: "empty" }
  | { code: "unavailable"; variantId: string }
  | { code: "insufficient_stock"; variantId: string; available: number }
  | { code: "qty_limit"; variantId: string; max: number }
  | { code: "box_invalid"; key: string }
  | { code: "code_min_subtotal"; min: number }
  | { code: "min_order"; min: number; missing: number };

export type PriceResult = {
  subtotal: number; boxDiscount: number; codeDiscount: number; deliveryFee: number | null; total: number;
  cans: number; freeDeliveryGap: number | null; freeDelivery: boolean;
  boxes: { key: string; subtotal: number; discount: number; cans: number; pct: number }[];
  issues: Issue[];
};

export function priceCart(
  cart: CartInput,
  ctx: { variants: Map<string, PricedVariant>; boxes: Map<string, BoxRule>; code: CodeRule | null; district: DistrictRule | null; roundingIqd: number; maxQtyPerLine: number; drops?: number },
): PriceResult {
  const issues: Issue[] = [];
  const need = new Map<string, number>();
  const lineTotal = (v: string, qty: number) => {
    need.set(v, (need.get(v) ?? 0) + qty);
    return (ctx.variants.get(v)?.price ?? 0) * qty;
  };

  let subtotal = 0, cans = 0;
  for (const i of cart.items) {
    if (i.qty > ctx.maxQtyPerLine) issues.push({ code: "qty_limit", variantId: i.variantId, max: ctx.maxQtyPerLine });
    subtotal += lineTotal(i.variantId, i.qty);
    cans += i.qty;
  }

  const boxes = cart.boxes.map((b) => {
    const rule = ctx.boxes.get(b.sizeId);
    const count = b.items.reduce((n, i) => n + i.qty, 0);
    const sum = b.items.reduce((n, i) => n + lineTotal(i.variantId, i.qty), 0);
    const ok = !!rule?.isActive && (rule.isCustom ? count >= rule.cans && count <= (rule.maxCans ?? 48) : count === rule.cans);
    if (!ok) issues.push({ code: "box_invalid", key: b.key });
    const discount = ok ? Math.min(sum, roundCash(percentOf(sum, rule!.discountPct), ctx.roundingIqd)) : 0;
    subtotal += sum; cans += count;
    return { key: b.key, subtotal: sum, discount, cans: count, pct: ok ? rule!.discountPct : 0 };
  });
  const boxDiscount = boxes.reduce((n, b) => n + b.discount, 0);

  if (!cans) issues.push({ code: "empty" });
  for (const [variantId, qty] of need) {
    const v = ctx.variants.get(variantId);
    if (!v || !v.sellable || v.price == null) issues.push({ code: "unavailable", variantId });
    else if (v.available < qty) issues.push({ code: "insufficient_stock", variantId, available: v.available });
  }

  const afterBox = subtotal - boxDiscount;
  let codeDiscount = 0, codeFreeDelivery = false;
  if (ctx.code) {
    if (afterBox < ctx.code.minSubtotalIqd) issues.push({ code: "code_min_subtotal", min: ctx.code.minSubtotalIqd });
    else if (ctx.code.kind === "percent") codeDiscount = Math.min(afterBox, roundCash(percentOf(afterBox, ctx.code.value), ctx.roundingIqd));
    else if (ctx.code.kind === "fixed") codeDiscount = Math.min(afterBox, ctx.code.value);
    else codeFreeDelivery = true;
  }

  const goods = afterBox - codeDiscount;
  let deliveryFee: number | null = null, freeDeliveryGap: number | null = null, freeDelivery = false;
  if (ctx.district) {
    const t = ctx.district.freeThresholdIqd;
    freeDelivery = codeFreeDelivery || (t != null && goods >= t);
    deliveryFee = freeDelivery ? 0 : ctx.district.feeIqd * Math.max(1, ctx.drops ?? 1);
    if (!freeDelivery && t != null) freeDeliveryGap = t - goods;
    if (cans && afterBox < ctx.district.minOrderIqd) issues.push({ code: "min_order", min: ctx.district.minOrderIqd, missing: ctx.district.minOrderIqd - afterBox });
  }
  return { subtotal, boxDiscount, codeDiscount, deliveryFee, total: goods + (deliveryFee ?? 0), cans, freeDeliveryGap, freeDelivery, boxes, issues };
}
