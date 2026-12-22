import { describe, expect, it } from "vitest";
import { computeFinance } from "@/lib/finance";
import { formatIQD, roundCash } from "@/lib/money";
import { per100g } from "@/lib/nutrition";
import { priceCart, type BoxRule } from "@/lib/pricing";

const variants = new Map([["a", { variantId: "a", price: 5000, available: 10, sellable: true }], ["b", { variantId: "b", price: 5000, available: 3, sellable: true }], ["free", { variantId: "free", price: null, available: 9, sellable: true }], ["off", { variantId: "off", price: 5000, available: 9, sellable: false }]]);
const boxes = new Map<string, BoxRule>([["six", { id: "six", cans: 6, isCustom: false, maxCans: null, discountPct: 5, isActive: true }], ["any", { id: "any", cans: 4, isCustom: true, maxCans: 24, discountPct: 0, isActive: true }], ["old", { id: "old", cans: 4, isCustom: false, maxCans: null, discountPct: 50, isActive: false }]]);
const district = { id: "d", feeIqd: 3000, minOrderIqd: 10000, freeThresholdIqd: 40000 };
const base = { variants, boxes, code: null, district, roundingIqd: 250, maxQtyPerLine: 24 };
const codes = (r: ReturnType<typeof priceCart>) => r.issues.map((i) => i.code);

describe("money", () => {
  it("formats dinars the way each language expects", () => { expect(formatIQD(5000, "en")).toBe("5,000\u00a0IQD"); expect(formatIQD(5000, "ar")).toBe("5,000\u00a0د.ع"); });
  it("rounds to notes people actually carry", () => { expect(roundCash(1375, 250)).toBe(1500); expect(roundCash(1360, 250)).toBe(1250); expect(roundCash(1375, 1)).toBe(1375); });
});
describe("cart prices", () => {
  it("adds items and the district's fee", () => { const r = priceCart({ items: [{ variantId: "a", qty: 3 }], boxes: [] }, base); expect(r).toMatchObject({ subtotal: 15000, deliveryFee: 3000, total: 18000, cans: 3, freeDeliveryGap: 25000, issues: [] }); });
  it("gives free delivery at the threshold, not below it", () => { expect(priceCart({ items: [{ variantId: "a", qty: 8 }], boxes: [] }, base)).toMatchObject({ deliveryFee: 0, total: 40000, freeDelivery: true }); expect(priceCart({ items: [{ variantId: "a", qty: 7 }], boxes: [] }, base).deliveryFee).toBe(3000); });
  it("discounts a complete box and rounds the discount", () => { expect(priceCart({ items: [], boxes: [{ key: "k", sizeId: "six", items: [{ variantId: "a", qty: 6 }] }] }, base)).toMatchObject({ subtotal: 30000, boxDiscount: 1500, total: 31500 }); });
  it("rejects a box with the wrong number of cans, or one that is switched off", () => { expect(codes(priceCart({ items: [], boxes: [{ key: "k", sizeId: "six", items: [{ variantId: "a", qty: 5 }] }] }, base))).toContain("box_invalid"); const off = priceCart({ items: [], boxes: [{ key: "k", sizeId: "old", items: [{ variantId: "a", qty: 4 }] }] }, base); expect(codes(off)).toContain("box_invalid"); expect(off.boxDiscount).toBe(0); });
  it("counts stock across loose cans and boxes together", () => { const r = priceCart({ items: [{ variantId: "a", qty: 5 }], boxes: [{ key: "k", sizeId: "six", items: [{ variantId: "a", qty: 6 }] }] }, base); expect(r.issues).toContainEqual({ code: "insufficient_stock", variantId: "a", available: 10 }); });
  it("never sells something without a price, or something hidden", () => { expect(codes(priceCart({ items: [{ variantId: "free", qty: 1 }], boxes: [] }, base))).toContain("unavailable"); expect(codes(priceCart({ items: [{ variantId: "off", qty: 1 }], boxes: [] }, base))).toContain("unavailable"); expect(codes(priceCart({ items: [{ variantId: "ghost", qty: 1 }], boxes: [] }, base))).toContain("unavailable"); });
  it("applies each kind of code and its minimum", () => {
    const c = (kind: "percent" | "fixed" | "free_delivery", value: number, min = 0) => priceCart({ items: [{ variantId: "a", qty: 4 }], boxes: [] }, { ...base, code: { code: "X", kind, value, minSubtotalIqd: min } });
    expect(c("percent", 10)).toMatchObject({ codeDiscount: 2000, total: 21000 }); expect(c("fixed", 3000)).toMatchObject({ codeDiscount: 3000, total: 20000 }); expect(c("free_delivery", 0)).toMatchObject({ codeDiscount: 0, deliveryFee: 0, total: 20000 });
    expect(c("fixed", 999999)).toMatchObject({ codeDiscount: 20000, total: 3000 }); const low = c("percent", 10, 50000); expect(low.codeDiscount).toBe(0); expect(codes(low)).toContain("code_min_subtotal");
  });
  it("enforces the minimum order and the limit per flavour", () => { expect(codes(priceCart({ items: [{ variantId: "a", qty: 1 }], boxes: [] }, base))).toContain("min_order"); expect(codes(priceCart({ items: [{ variantId: "a", qty: 25 }], boxes: [] }, base))).toContain("qty_limit"); });
  it("charges two deliveries only when asked to", () => { expect(priceCart({ items: [{ variantId: "a", qty: 4 }], boxes: [] }, { ...base, drops: 2 }).deliveryFee).toBe(6000); });
});
describe("profit", () => {
  const zero = { received: 0, refunded: 0, cancelledCash: 0, retailReceived: 0, orderCogs: 0, retailCogs: 0, waste: 0, uncostedUnits: 0, expenses: {} };
  it("follows the published definitions", () => {
    const f = computeFinance({ ...zero, received: 100000, refunded: 10000, retailReceived: 30000, orderCogs: 40000, retailCogs: 15000, waste: 5000, expenses: { delivery: 8000, advertising: 7000, ingredients: 50000, packaging: 9000 } });
    expect(f).toMatchObject({ revenue: 120000, cogs: 55000, gross: 65000, operating: 15000, production: 59000, net: 45000, cashIn: 120000, cashOut: 74000, cashFlow: 46000 });
  });
  it("doesn't deduct ingredients twice", () => { const a = computeFinance({ ...zero, received: 1000 }), b = computeFinance({ ...zero, received: 1000, expenses: { ingredients: 900 } }); expect(b.net).toBe(a.net); expect(b.cashFlow).toBe(100); });
  it("keeps money held for cancelled orders out of revenue", () => { const f = computeFinance({ ...zero, received: 5000, cancelledCash: 2000 }); expect(f.revenue).toBe(5000); expect(f.cashIn).toBe(7000); });
  it("has no margin when nothing was sold", () => { expect(computeFinance(zero).grossMargin).toBeNull(); });
});
describe("nutrition", () => { it("converts to 100 g, and leaves missing values missing", () => { expect(per100g(25.1, 230)).toBe(10.9); expect(per100g(null, 230)).toBeNull(); expect(per100g(25, null)).toBeNull(); }); });
