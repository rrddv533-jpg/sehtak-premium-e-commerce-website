"use server";
import { and, eq, ne } from "drizzle-orm";
import { updateTag } from "next/cache";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { contentTranslations, db, pages, ROLES, settings, users } from "@/db";
import { DICTIONARY, type Key } from "@/content/dictionary";
import { audit, run, type Res } from "@/lib/admin/run";
import { hashPassword } from "@/lib/auth/password";
import { canManageRole, type Permission } from "@/lib/auth/rbac";
import { destroyAllSessions } from "@/lib/auth/session";
import { UserError } from "@/lib/errors";
import { PROVIDERS, usable } from "@/lib/payments";
import { normalizeIraqiPhone } from "@/lib/phone";
import { DEFAULT_SETTINGS, type SettingKey } from "@/lib/settings";
import { ownUrl } from "@/lib/storage";

/* ---- words */
const holes = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join();
export async function saveWords(rows: { key: string; en: string; ar: string }[]): Promise<Res> {
  return run("content", async (u) => {
    const list = z.array(z.object({ key: z.string(), en: z.string().trim().min(1).max(4000), ar: z.string().trim().min(1).max(4000) })).min(1).max(400).parse(rows);
    for (const r of list) {
      const def = DICTIONARY[r.key as Key]; if (!def) throw new UserError("Unknown text.", "نص غير معروف.");
      for (const [i, v] of [[0, r.en], [1, r.ar]] as const) if (holes(v) !== holes(def[i])) throw new UserError(`Keep the parts in curly brackets: ${def[i]}`, `أبقِ الأجزاء بين الأقواس المعقوفة: ${def[i]}`);
    }
    await db.transaction(async (tx) => {
      for (const r of list) for (const [i, l] of [[0, "en"], [1, "ar"]] as const) {
        const def = DICTIONARY[r.key as Key][i], v = r[l];
        // Text that matches the original is not stored, so later improvements to the original still arrive.
        if (v === def) await tx.delete(contentTranslations).where(and(eq(contentTranslations.key, r.key), eq(contentTranslations.locale, l)));
        else await tx.insert(contentTranslations).values({ key: r.key, locale: l, value: v }).onConflictDoUpdate({ target: [contentTranslations.key, contentTranslations.locale], set: { value: v, updatedAt: new Date() } });
      }
      await audit(tx, u, "update", "content", list.length === 1 ? list[0].key : null, { keys: list.map((r) => r.key).slice(0, 30) });
    });
    updateTag("content");
  });
}
export async function savePolicy(slug: string, b: Record<"en" | "ar", { title: string; body: string }>, reviewed: boolean): Promise<Res> {
  return run("content", async (u) => {
    const s = z.enum(["privacy", "terms", "refunds"]).parse(slug), one = z.object({ title: z.string().trim().min(2).max(200), body: z.string().trim().min(20).max(60000) }), p = z.object({ en: one, ar: one }).parse(b);
    for (const l of ["en", "ar"] as const) await db.insert(pages).values({ slug: s, locale: l, ...p[l], needsReview: !reviewed }).onConflictDoUpdate({ target: [pages.slug, pages.locale], set: { ...p[l], needsReview: !reviewed, updatedAt: new Date() } });
    await audit(db, u, "update", "policy", s, { reviewed }); updateTag("content");
  });
}

/* ---- settings */
const pic = z.string().max(500).refine(ownUrl), int = (a: number, b: number) => z.number().int().min(a).max(b);
const phone = z.string().transform((v, c) => { const p = normalizeIraqiPhone(v); if (!p) { c.addIssue({ code: "custom", message: "phone" }); return z.NEVER; } return p; });
const GROUPS = {
  brand: z.object({ instagram: z.string().trim().regex(/^[\w.]{0,40}$/), whatsapp: phone, phone, email: z.union([z.literal(""), z.email()]), addressEn: z.string().trim().max(200), addressAr: z.string().trim().max(200), logoLatin: pic, logoArabic: pic, logoIsTraced: z.boolean() }),
  images: z.object(Object.fromEntries(Object.keys(DEFAULT_SETTINGS.images).map((k) => [k, k === "everydayVideo" ? pic : pic.refine((v) => !!v)])) as Record<string, typeof pic>),
  commerce: z.object({ orderingEnabled: z.boolean(), roundingIqd: z.union([z.literal(1), z.literal(250), z.literal(500), z.literal(1000)]), maxQtyPerLine: int(1, 500), leadDays: int(0, 14), cutoffHour: int(0, 24), horizonDays: int(1, 60), minDaysBeforeExpiry: int(0, 60), splitDeliveryFromCans: int(0, 500), chargeEachSplitDelivery: z.boolean(), subscriptionMaxDaysPerDelivery: int(1, 60), subscriptionMinWeeks: int(1, 26), subscriptionMaxWeeks: int(1, 26) }).refine((v) => v.subscriptionMinWeeks <= v.subscriptionMaxWeeks, { path: ["subscriptionMaxWeeks"] }),
  payments: z.object({ cod: z.boolean(), zaincash: z.boolean(), asiapay: z.boolean(), card: z.boolean() }),
  loyalty: z.object({ enabled: z.boolean(), pointsPer1000Iqd: int(0, 1000), referralPoints: int(0, 100000), birthdayPoints: int(0, 100000) }),
  tracking: z.object({ ga4Id: z.union([z.literal(""), z.string().regex(/^G-[A-Z0-9]{4,20}$/)]), metaPixelId: z.union([z.literal(""), z.string().regex(/^\d{6,20}$/)]), googleSiteVerification: z.string().trim().regex(/^[\w-]{0,100}$/) }),
};
export type SettingGroup = keyof typeof GROUPS;
const NEED: Record<SettingGroup, Permission> = { brand: "content", images: "content", commerce: "settings", payments: "settings", loyalty: "settings", tracking: "settings" };
export async function saveSettings(group: SettingGroup, raw: unknown): Promise<Res> {
  if (!Object.hasOwn(GROUPS, group)) return { ok: false, en: "Unknown settings.", ar: "إعدادات غير معروفة." };
  return run(NEED[group], async (u) => {
    const v = GROUPS[group].parse(raw) as Record<string, unknown>;
    if (group === "payments") {
      for (const p of PROVIDERS) if (v[p.id] && !usable(p)) throw new UserError(`${p.nameEn} isn't connected yet, so it can't be offered to customers.`, `${p.nameAr} غير مربوط بعد، ولا يمكن عرضه للزبائن.`);
      if (!PROVIDERS.some((p) => v[p.id])) throw new UserError("Keep at least one way to pay. To stop orders, switch ordering off instead.", "أبقِ طريقة دفع واحدة على الأقل. لإيقاف الطلبات أوقف استقبال الطلبات.");
    }
    await db.insert(settings).values({ key: group satisfies SettingKey, value: v }).onConflictDoUpdate({ target: settings.key, set: { value: v, updatedAt: new Date() } });
    await audit(db, u, "update", "settings", group, v); updateTag("settings");
  });
}

/* ---- team */
/** Shown once to the person creating the account. Only its hash is stored. */
const newPassword = () => { const a = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789"; return Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => a[randomInt(a.length)]).join("")).join("-"); };
const member = z.object({ name: z.string().trim().min(2).max(80), email: z.email().transform((e) => e.toLowerCase()), role: z.enum(ROLES).exclude(["customer"]), phone: z.string().transform((v, c) => { if (!v.trim()) return null; const p = normalizeIraqiPhone(v); if (!p) { c.addIssue({ code: "custom", message: "phone" }); return z.NEVER; } return p; }) });
const lastOwner = async (id: string) => !(await db.$count(users, and(eq(users.role, "owner"), eq(users.isActive, true), ne(users.id, id))));
export async function saveMember(id: string | null, raw: z.input<typeof member>): Promise<Res> {
  return run("users", async (u) => {
    const p = member.parse(raw); if (!canManageRole(u.role, p.role)) throw new UserError("Only an owner can do this.", "المالك فقط يمكنه ذلك.");
    if (!id) { const pw = newPassword(), [r] = await db.insert(users).values({ ...p, passwordHash: await hashPassword(pw) }).returning({ id: users.id }); await audit(db, u, "create", "user", r.id, { role: p.role }); return { id: r.id, data: pw }; }
    const [t] = await db.select().from(users).where(eq(users.id, z.uuid().parse(id)));
    if (!t || t.role === "customer" || !canManageRole(u.role, t.role)) throw new UserError("Only an owner can do this.", "المالك فقط يمكنه ذلك.");
    if (t.role === "owner" && p.role !== "owner" && (await lastOwner(id))) throw new UserError("There must always be at least one owner.", "يجب أن يبقى مالك واحد على الأقل.");
    await db.update(users).set(p).where(eq(users.id, id)); if (t.role !== p.role) await destroyAllSessions(id);
    await audit(db, u, "update", "user", id, { from: t.role, to: p.role });
  });
}
export async function memberStep(id: string, step: "disable" | "enable" | "password" | "mfa"): Promise<Res> {
  return run("users", async (u) => {
    const [t] = await db.select().from(users).where(eq(users.id, z.uuid().parse(id)));
    if (!t || t.role === "customer" || !canManageRole(u.role, t.role)) throw new UserError("Only an owner can do this.", "المالك فقط يمكنه ذلك.");
    if (id === u.id) throw new UserError("Change your own sign-in under My account.", "غيّر بيانات دخولك من صفحة حسابي.");
    if (step === "disable" && t.role === "owner" && (await lastOwner(id))) throw new UserError("There must always be at least one owner.", "يجب أن يبقى مالك واحد على الأقل.");
    const pw = step === "password" ? newPassword() : null;
    await db.update(users).set(step === "disable" ? { isActive: false } : step === "enable" ? { isActive: true } : step === "mfa" ? { mfaEnabled: false, mfaSecret: null, recoveryCodes: [] } : { passwordHash: await hashPassword(pw!) }).where(eq(users.id, id));
    if (step !== "enable") await destroyAllSessions(id);
    await audit(db, u, step === "password" ? "password_reset" : step === "mfa" ? "mfa_reset" : step, "user", id);
    return pw ? { data: pw } : undefined;
  });
}
