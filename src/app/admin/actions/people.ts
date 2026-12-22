"use server";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { customers, db, loyaltyLedger, passwordResets, users } from "@/db";
import { audit, run, type Res } from "@/lib/admin/run";
import { sha256 } from "@/lib/auth/totp";
import { UserError } from "@/lib/errors";
import { siteUrl } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export async function saveCustomer(id: string, b: { notes: string; consent: boolean }): Promise<Res> {
  return run("customers", async (u) => {
    const p = z.object({ notes: z.string().max(4000), consent: z.boolean() }).parse(b), [c] = await db.select().from(customers).where(eq(customers.id, z.uuid().parse(id)));
    if (!c) throw new UserError("Customer not found.", "الزبون غير موجود.");
    await db.update(customers).set({ notes: p.notes || null, ...(p.consent !== c.marketingConsent ? { marketingConsent: p.consent, marketingConsentAt: p.consent ? new Date() : null } : {}) }).where(eq(customers.id, id));
    await audit(db, u, "update", "customer", id, { consent: p.consent });
  });
}
export async function givePoints(id: string, points: number, reason: string): Promise<Res> {
  return run("customers", async (u) => {
    if (!(await getSettings()).loyalty.enabled) throw new UserError("SEHTAK CLUB is switched off.", "نادي صحتك متوقف.");
    const n = z.number().int().min(-100000).max(100000).refine((x) => x !== 0).parse(points), r = z.string().trim().min(2).max(200).parse(reason);
    await db.insert(loyaltyLedger).values({ customerId: z.uuid().parse(id), points: n, reason: r }); await audit(db, u, "points", "customer", id, { points: n, reason: r });
  });
}
/** A one-hour link the team sends over WhatsApp to the number already on the account. Works once, and only for customer accounts. */
export async function customerResetLink(id: string, l: "en" | "ar"): Promise<Res> {
  return run("customers", async (u) => {
    const [t] = await db.select({ id: users.id, role: users.role }).from(customers).innerJoin(users, eq(users.id, customers.userId)).where(eq(customers.id, z.uuid().parse(id)));
    if (!t || t.role !== "customer") throw new UserError("This customer has no website account.", "هذا الزبون ليس لديه حساب في الموقع.");
    const token = randomBytes(32).toString("base64url");
    await db.insert(passwordResets).values({ tokenHash: sha256(token), userId: t.id, expiresAt: new Date(Date.now() + 3_600_000) });
    await audit(db, u, "reset_link", "customer", id);
    return { data: `${siteUrl()}/${l === "en" ? "en" : "ar"}/reset?token=${token}` };
  });
}
