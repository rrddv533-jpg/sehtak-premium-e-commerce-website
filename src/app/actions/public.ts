"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { contactMessages, db, deliveryInterest, orders, products, stockAlerts, wholesaleApplications } from "@/db";
import { currentCustomer } from "@/lib/auth/session";
import { notifyStaff } from "@/lib/notify";
import { OrderError, placeOrder, type OrderFailure } from "@/lib/orders";
import { normalizeIraqiPhone, toLatinDigits } from "@/lib/phone";
import { rateLimit } from "@/lib/rate-limit";

export type FormState = { ok?: boolean; code?: "fields" | "rate"; fields?: string[]; at?: number };

const txt = (min: number, max: number) => z.string().trim().min(min).max(max);
const phone = z.string().max(30).transform((v, c) => { const p = normalizeIraqiPhone(v); if (!p) { c.addIssue({ code: "custom", message: "phone" }); return z.NEVER; } return p; });
/** Bots fill the hidden field; people never see it. Bots are told it worked. */
const trapped = (f: FormData) => !!String(f.get("website") ?? "");
const bad = (e: z.ZodError): FormState => ({ ok: false, code: "fields", fields: [...new Set(e.issues.map((i) => String(i.path[0])))], at: Date.now() });

export async function subscribeStockAlert(productId: string, raw: string, locale: "en" | "ar"): Promise<FormState> {
  const p = z.object({ productId: z.uuid(), phone, locale: z.enum(["en", "ar"]) }).safeParse({ productId, phone: raw, locale });
  if (!p.success) return bad(p.error);
  if (!(await rateLimit("alert", 40, 600))) return { ok: false, code: "rate" };
  const [exists] = await db.select({ id: products.id }).from(products).where(eq(products.id, p.data.productId));
  if (exists) await db.insert(stockAlerts).values(p.data).onConflictDoNothing();
  return { ok: true };
}

export async function requestArea(_: FormState, f: FormData): Promise<FormState> {
  if (trapped(f)) return { ok: true };
  const p = z.object({ area: txt(2, 120), phone, name: z.string().trim().max(80).optional() }).safeParse(Object.fromEntries(f));
  if (!p.success) return bad(p.error);
  if (!(await rateLimit("area", 30, 600))) return { ok: false, code: "rate" };
  await db.insert(deliveryInterest).values({ area: p.data.area, phone: p.data.phone, name: p.data.name || null });
  await notifyStaff(db, { kind: "area", title: `Delivery requested: ${p.data.area}`, href: "/admin/delivery?tab=interest" });
  return { ok: true };
}

export async function sendContact(_: FormState, f: FormData): Promise<FormState> {
  if (trapped(f)) return { ok: true };
  const p = z.object({ name: txt(2, 80), phone, topic: z.string().trim().max(120).default(""), message: txt(5, 2000) }).safeParse(Object.fromEntries(f));
  if (!p.success) return bad(p.error);
  if (!(await rateLimit("contact", 20, 600))) return { ok: false, code: "rate" };
  await db.insert(contactMessages).values(p.data);
  await notifyStaff(db, { kind: "message", title: `Message from ${p.data.name}`, body: p.data.topic || p.data.message.slice(0, 80), href: "/admin/customers?tab=messages" });
  return { ok: true };
}

const BUSINESS = ["gym", "cafe", "restaurant", "supermarket", "university", "hotel", "office", "sports", "distributor", "other"] as const;
const WAYS = ["retail", "bulk", "cafe", "ingredient", "private", "corporate", "event"] as const;
export async function applyWholesale(_: FormState, f: FormData): Promise<FormState> {
  if (trapped(f)) return { ok: true };
  const opt = (max: number) => z.string().trim().max(max).default("");
  const p = z.object({
    fullName: txt(2, 80), company: txt(2, 120), businessType: z.enum(BUSINESS), phone, email: z.union([z.literal(""), z.email().max(160)]).default(""), instagram: opt(60), city: txt(2, 80), district: opt(120),
    branches: z.string().default("").transform((v, c) => { const x = toLatinDigits(v.trim()); if (!x) return null; const n = Number(x); if (!Number.isInteger(n) || n < 1 || n > 5000) { c.addIssue({ code: "custom", message: "branches" }); return z.NEVER; } return n; }), monthlyDemand: opt(120), partnershipType: z.enum(WAYS), message: opt(2000), locale: z.enum(["en", "ar"]).catch("ar"),
  }).safeParse(Object.fromEntries(f));
  if (!p.success) return bad(p.error);
  if (!(await rateLimit("wholesale", 20, 3600))) return { ok: false, code: "rate" };
  const { email, instagram, ...v } = p.data;
  const [row] = await db.insert(wholesaleApplications).values({ ...v, email: email || null, instagram: instagram.replace(/^@/, "") || null, hasRefrigeration: f.get("hasRefrigeration") === "on" }).returning({ id: wholesaleApplications.id });
  await notifyStaff(db, { kind: "wholesale", title: `Wholesale inquiry: ${v.company}`, body: `${v.businessType} · ${v.city}`, href: `/admin/wholesale?open=${row.id}` });
  return { ok: true };
}

export type PlaceResult = { ok: true; number: string; token: string } | { ok: false; failure: OrderFailure | { code: "rate" } | { code: "server" } };
export async function submitOrder(input: unknown): Promise<PlaceResult> {
  // Mobile networks here share addresses between many customers, so the tight limit is per phone number.
  const ph = normalizeIraqiPhone(String((input as { phone?: unknown } | null)?.phone ?? ""));
  if (!(await rateLimit("order", 60, 600)) || (ph && !(await rateLimit("order-phone", 8, 600, ph)))) return { ok: false, failure: { code: "rate" } };
  const c = await currentCustomer();
  try {
    const o = await placeOrder(input, { userId: c?.user.id ?? null, customerId: c?.id ?? null });
    return { ok: true, number: o.number, token: o.token };
  } catch (e) {
    if (e instanceof OrderError) return { ok: false, failure: e.failure };
    console.error("order failed", e);
    return { ok: false, failure: { code: "server" } };
  }
}

/** Needs both the number and the phone, so an order can't be found by guessing numbers. */
export async function findOrder(_: FormState & { token?: string }, f: FormData): Promise<FormState & { token?: string }> {
  if (!(await rateLimit("track-order", 40, 600))) return { ok: false, code: "rate" };
  const digits = toLatinDigits(String(f.get("number") ?? "")).replace(/\D/g, "");
  const ph = normalizeIraqiPhone(String(f.get("phone") ?? ""));
  if (!digits || !ph) return { ok: false, code: "fields", fields: [!digits ? "number" : "", !ph ? "phone" : ""].filter(Boolean), at: Date.now() };
  if (!(await rateLimit("track-phone", 10, 600, ph))) return { ok: false, code: "rate" };
  const [o] = await db.select({ token: orders.publicToken }).from(orders).where(and(eq(orders.number, `STK-${digits.padStart(4, "0")}`), eq(orders.phone, ph)));
  return o ? { ok: true, token: o.token } : { ok: false, at: Date.now() };
}
