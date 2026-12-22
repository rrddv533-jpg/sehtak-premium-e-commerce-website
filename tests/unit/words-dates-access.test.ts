import { describe, expect, it } from "vitest";
import { DICTIONARY } from "@/content/dictionary";
import { csv } from "@/lib/admin/csv";
import { canKey } from "@/lib/plural";
import { can, canManageRole, isStaff, PERMISSIONS } from "@/lib/auth/rbac";
import { passwordProblem } from "@/lib/auth/password";
import { newSecret, seal, totp, unseal, verifyTotp } from "@/lib/auth/totp";
import { addDays, baghdadDate, startOfDay, weekday } from "@/lib/dates";
import { PROVIDERS, usable } from "@/lib/payments";
import { normalizeIraqiPhone, waLink } from "@/lib/phone";
import { buildSchedule, earliestDate, minDeliveriesPerWeek, splitItems } from "@/lib/schedule";
import { ownUrl } from "@/lib/storage";
import { orderMessage } from "@/lib/whatsapp";

process.env.AUTH_SECRET ??= "unit-test-secret-unit-test-secret-unit";
describe("translations", () => {
  const all = Object.entries(DICTIONARY), holes = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join();
  it("has both languages for every line, with the same placeholders", () => { for (const [k, [en, ar]] of all) { expect(en.trim(), k).not.toBe(""); expect(ar.trim(), k).not.toBe(""); expect(holes(ar), k).toBe(holes(en)); } });
  it("actually translates: Arabic lines contain Arabic", () => { const latin = all.filter(([, [, ar]]) => !/[\u0600-\u06ff]/.test(ar)).map(([k]) => k); expect(latin.length, latin.join()).toBeLessThan(12); });
  it("uses the Arabic plural only for 3 to 10", () => { for (const [n, k] of [[1, "common.can"], [3, "common.cans"], [10, "common.cans"], [11, "common.can"], [24, "common.can"], [103, "common.cans"]] as const) expect(canKey(n, "ar"), String(n)).toBe(k); expect(canKey(1, "en")).toBe("common.can"); expect(canKey(2, "en")).toBe("common.cans"); });
});
describe("phones", () => {
  it.each(["07701234567", "0770 123 4567", "+9647701234567", "9647701234567", "00964 770 123 4567", "٠٧٧٠١٢٣٤٥٦٧"])("understands %s", (p) => expect(normalizeIraqiPhone(p)).toBe("+9647701234567"));
  it.each(["", "123", "0770123456", "+12025550123", "abc"])("rejects %s", (p) => expect(normalizeIraqiPhone(p)).toBeNull());
  it("builds a WhatsApp link that survives Arabic text", () => { const u = new URL(waLink("+9647701234567", "مرحباً & أهلاً")); expect(u.searchParams.get("text")).toBe("مرحباً & أهلاً"); });
});
describe("Baghdad time", () => {
  it("rolls the day at 21:00 UTC", () => { expect(baghdadDate(new Date("2026-03-01T20:59:00Z"))).toBe("2026-03-01"); expect(baghdadDate(new Date("2026-03-01T21:00:00Z"))).toBe("2026-03-02"); expect(startOfDay("2026-03-02").toISOString()).toBe("2026-03-01T21:00:00.000Z"); });
  it("crosses months and leap days", () => { expect(addDays("2028-02-28", 1)).toBe("2028-02-29"); expect(addDays("2026-12-31", 1)).toBe("2027-01-01"); expect(weekday("2026-12-22")).toBe(2); });
  it("moves the first delivery after the cut-off", () => { const c = { leadDays: 1, cutoffHour: 20 }; expect(earliestDate(c, new Date("2026-03-01T16:59:00Z"))).toBe("2026-03-02"); expect(earliestDate(c, new Date("2026-03-01T17:00:00Z"))).toBe("2026-03-03"); });
});
describe("subscription schedule", () => {
  it("splits so no drop outlives the product", () => { expect(minDeliveriesPerWeek(14, 7)).toBe(1); expect(minDeliveriesPerWeek(3, 7)).toBe(3); expect(minDeliveriesPerWeek(null, 7)).toBe(1); });
  it("shares cans out evenly and loses none", () => { const parts = splitItems([{ variantId: "a", qty: 5 }, { variantId: "b", qty: 2 }], 3), n = parts.map((p) => p.reduce((s, i) => s + i.qty, 0)); expect(n.reduce((a, b) => a + b)).toBe(7); expect(Math.max(...n) - Math.min(...n)).toBeLessThanOrEqual(1); });
  it("plans only on the chosen days", () => { const s = buildSchedule({ startDate: "2026-03-01", weeks: 4, everyWeeks: 1, deliveryDays: [0, 3], items: [{ variantId: "a", qty: 10 }] } as Parameters<typeof buildSchedule>[0]); expect(s.length).toBe(8); expect(s.every((d) => [0, 3].includes(weekday(d.deliverOn)))).toBe(true); expect(s.reduce((n, d) => n + d.cans, 0)).toBe(40); });
});
describe("WhatsApp order", () => {
  const o = { number: "STK-0042", locale: "ar", name: "سارة", phone: "+9647701234567", districtNameEn: "Al-Mansour", districtNameAr: "المنصور", neighborhood: "601", street: "14", landmark: "قرب الجسر", house: "3", lat: 33.31, lng: 44.36, deliveryDate: "2026-12-24", slotLabel: "15:00 – 18:00", notes: "اتصل أولاً", splitDates: [], subtotalIqd: 30000, boxDiscountIqd: 1500, codeDiscountIqd: 0, discountCode: null, deliveryFeeIqd: 3000, totalIqd: 31500, paymentMethod: "cod", items: [{ nameEn: "Chocolate Malt", nameAr: "شوكولاتة مالت", qty: 6, unitPriceIqd: 5000, boxLabel: null, boxKey: null }] } as unknown as Parameters<typeof orderMessage>[0];
  it("carries everything the team needs, in either language", () => { for (const l of ["ar", "en"] as const) { const m = orderMessage({ ...o, locale: l }); for (const x of ["STK-0042", "سارة", "6", "31,500", "3,000", "601", "قرب الجسر", "15:00", "اتصل أولاً", l === "ar" ? "شوكولاتة مالت" : "Chocolate Malt", l === "ar" ? "المنصور" : "Al-Mansour"]) expect(m).toContain(x); } });
});
describe("access", () => {
  it("gives drivers deliveries and nothing else", () => expect(PERMISSIONS.filter((p) => can("delivery_staff", p))).toEqual(["delivery"]));
  it("keeps profit and formulas away from operational roles", () => { for (const r of ["order_manager", "inventory_manager", "delivery_staff", "marketing_manager", "customer"] as const) { expect(can(r, "finance"), r).toBe(false); expect(can(r, "confidential"), r).toBe(false); expect(can(r, "users"), r).toBe(false); } });
  it("gives customers no staff permission at all", () => { expect(isStaff("customer")).toBe(false); expect(PERMISSIONS.some((p) => can("customer", p))).toBe(false); });
  it("lets only owners manage owners", () => { expect(canManageRole("administrator", "owner")).toBe(false); expect(canManageRole("administrator", "order_manager")).toBe(true); expect(canManageRole("owner", "owner")).toBe(true); expect(canManageRole("order_manager", "delivery_staff")).toBe(false); });
  it("checks two-step codes, with one step of clock drift", () => { const s = newSecret(), t = Date.UTC(2026, 0, 1); expect(verifyTotp(s, totp(s, t), t)).toBe(true); expect(verifyTotp(s, totp(s, t), t + 30_000)).toBe(true); expect(verifyTotp(s, totp(s, t), t + 120_000)).toBe(false); expect(verifyTotp(s, "000", t)).toBe(false); });
  it("matches the published TOTP test vector", () => expect(totp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59_000)).toBe("287082"));
  it("stores two-step secrets encrypted", () => { const x = seal("SECRET"); expect(x).not.toContain("SECRET"); expect(unseal(x)).toBe("SECRET"); expect(() => unseal(`${x.slice(0, -4)}AAAA`)).toThrow(); });
  it("refuses weak passwords", () => { expect(passwordProblem("short")).toBe("short"); expect(passwordProblem("password123")).toBe("weak"); expect(passwordProblem("Tigris-River-99")).toBeNull(); });
});
describe("safety", () => {
  it("neutralises spreadsheet formulas typed by the public", () => { const c = csv(["a"], [["=HYPERLINK(1)"], ["+1"], ["@x"], ["-2"], ['say "hi", ok'], [-5]]); expect(c).toContain("'=HYPERLINK"); expect(c).toContain("'+1"); expect(c).toContain("'@x"); expect(c).toContain("'-2"); expect(c).toContain('"say ""hi"", ok"'); expect(c).toContain("\n-5\r"); });
  it("accepts only our own pictures", () => { for (const u of ["/media/a.jpg", "/uploads/x.webp", ""]) expect(ownUrl(u)).toBe(true); for (const u of ["https://evil.test/a.jpg", "javascript:alert(1)", "//evil.test/a", "/admin"]) expect(ownUrl(u)).toBe(false); });
  it("offers only cash until a provider is really connected", () => expect(PROVIDERS.filter(usable).map((p) => p.id)).toEqual(["cod"]));
});
