"use server";
import { eq } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { updateTag } from "next/cache";
import { z } from "zod";
import { allergens, banners, boxSizes, contactMessages, db, deliveryDistricts, deliveryInterest, deliverySlots, discountCodes, expenses, faqs, galleryItems, ingredients, retailers, subscriptionPlans } from "@/db";
import { RESOURCES, type Field, type ResourceKey } from "@/lib/admin/resources";
import { audit, run, type Res } from "@/lib/admin/run";
import { UserError } from "@/lib/errors";
import { normalizeIraqiPhone, toLatinDigits } from "@/lib/phone";
import { ownUrl } from "@/lib/storage";

const TABLES: Record<ResourceKey, PgTable & { id: PgColumn }> = { districts: deliveryDistricts, slots: deliverySlots, boxes: boxSizes, plans: subscriptionPlans, codes: discountCodes, expenses, faqs, banners, gallery: galleryItems, ingredients, allergens, retailers };
const NULLABLE = new Set(["feeIqd", "freeThresholdIqd", "maxDailyOrders", "maxCans", "cansPerWeek", "maxUses", "perCustomer", "startsAt", "endsAt", "lat", "lng", "phone", "photo", "logo", "contactPerson", "contactPhone", "nextDeliveryOn", "notes", "image"]);

function read(f: Field, raw: unknown): unknown {
  const fail = () => { throw new z.ZodError([{ code: "custom", path: [f.k], message: "invalid", input: raw }]); };
  if (f.type === "bool") return raw === true;
  if (f.type === "days") return z.array(z.number().int().min(0).max(6)).max(7).parse(raw ?? []);
  const s = toLatinDigits(String(raw ?? "")).trim();
  if (!s) { if (!f.opt) fail(); return NULLABLE.has(f.k) ? null : ["int", "money", "pct", "number"].includes(f.type) ? 0 : ""; }
  if (["int", "money", "pct"].includes(f.type)) { const n = Number(s.replace(/,/g, "")); if (!Number.isInteger(n) || n < 0 || n > 1e9 || (f.type === "pct" && n > 90)) fail(); return n; }
  if (f.type === "number") { const n = Number(s); if (!Number.isFinite(n)) fail(); return n; }
  if (f.type === "date") { if (!z.iso.date().safeParse(s).success) fail(); return s; }
  // Dates and times typed in the dashboard always mean Baghdad time.
  if (f.type === "datetime") { if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s)) fail(); return new Date(`${s}:00+03:00`); }
  if (f.type === "time") { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) fail(); return s; }
  if (f.type === "select") { if (!f.options!.some(([v]) => v === s)) fail(); return s; }
  if (f.type === "phone") { const p = normalizeIraqiPhone(s); if (!p) fail(); return p; }
  if (f.type === "image") { if (!ownUrl(s)) fail(); return s; }
  if (s.length > (f.max ?? (f.type === "area" ? 4000 : 300))) fail();
  if (f.k === "href" && !/^(\/[^/\\]|https:\/\/)/.test(s)) fail();
  if (f.k === "slug" && !/^[a-z0-9-]+$/.test(s)) fail();
  return f.k === "code" ? s.toUpperCase().replace(/\s+/g, "") : s;
}

export async function saveRecord(key: ResourceKey, id: string | null, input: Record<string, unknown>): Promise<Res> {
  const r = RESOURCES[key];
  if (!r) return { ok: false, en: "Unknown record.", ar: "سجل غير معروف." };
  return run(r.perm, async (u) => {
    const bad: string[] = [], data: Record<string, unknown> = {};
    for (const f of r.fields as Field[]) { if (id && !(f.k in input)) continue; try { data[f.k] = read(f, input[f.k]); } catch { bad.push(f.k); } }
    if (bad.length) throw new z.ZodError(bad.map((k) => ({ code: "custom" as const, path: [k], message: "invalid", input: undefined })));
    const t = TABLES[key];
    if (key === "districts" && !id) data.slug = String(data.nameEn).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || crypto.randomUUID().slice(0, 8);
    if (key === "expenses" && !id) data.recordedBy = u.id;
    if (id) z.uuid().parse(id);
    const out = await db.transaction(async (tx) => {
      const [row] = id ? await tx.update(t).set(data).where(eq(t.id, id)).returning({ id: t.id }) : await tx.insert(t).values(data as never).returning({ id: t.id });
      if (!row) throw new UserError("That record no longer exists.", "هذا السجل لم يعد موجوداً.");
      await audit(tx, u, id ? "update" : "create", key, row.id as string, data);
      return row.id as string;
    });
    r.tags.forEach((x) => updateTag(x));
    return { id: out };
  });
}
export async function deleteRecord(key: ResourceKey, id: string): Promise<Res> {
  const r = RESOURCES[key];
  if (!r?.remove) return { ok: false, en: "This can't be deleted.", ar: "لا يمكن حذف هذا السجل." };
  return run(r.perm, async (u) => {
    const t = TABLES[key];
    await db.transaction(async (tx) => { const [row] = await tx.delete(t).where(eq(t.id, z.uuid().parse(id))).returning(); if (row) await audit(tx, u, "delete", key, id, row); });
    r.tags.forEach((x) => updateTag(x));
  });
}
/** Marks an area request or a contact message as dealt with. */
export async function markHandled(kind: "interest" | "message", id: string, done: boolean): Promise<Res> {
  return run(kind === "interest" ? "delivery" : "customers", async (u) => {
    const t = kind === "interest" ? deliveryInterest : contactMessages;
    await db.update(t).set({ handledAt: done ? new Date() : null }).where(eq(t.id, z.uuid().parse(id)));
    await audit(db, u, done ? "handled" : "reopened", kind, id);
  });
}
