"use server";
import { randomBytes } from "node:crypto";
import { and, eq, gt, isNull, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { addresses, asCustomer, customers, db, favorites, orders, passwordResets, products, subscriptions, users } from "@/db";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { createSession, currentCustomer, destroyAllSessions, destroySession } from "@/lib/auth/session";
import { sha256 } from "@/lib/auth/totp";
import { sendMail } from "@/lib/notify";
import { normalizeIraqiPhone } from "@/lib/phone";
import { loginAllowed, loginSucceeded, rateLimit } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/seo";
import { cancelSubscription, changeAddress, changeMix, pauseSubscription, requestCancel, requestRenewal, requestSubscription, resumeSubscription, skipDelivery, SubscriptionError } from "@/lib/subscriptions";

export type AccState = { ok?: boolean; code?: string; fields?: string[]; at?: number };
const loc = (f: FormData) => (f.get("locale") === "en" ? "en" : "ar");
/** Only same-site paths are followed after signing in. */
const nextPath = (f: FormData, l: string) => { const n = String(f.get("next") ?? ""); return /^\/(en|ar)\/[\w\-/?=&]*$/.test(n) ? n : `/${l}/account`; };
const fail = (code: string, fields?: string[]): AccState => ({ ok: false, code, fields, at: Date.now() });
const must = async () => { const c = await currentCustomer(); if (!c) throw new Error("Sign in first."); return c; };

export async function register(_: AccState, f: FormData): Promise<AccState> {
  if (String(f.get("website") ?? "")) return { ok: true };
  if (!(await rateLimit("register", 30, 3600))) return fail("rate");
  const p = z.object({ name: z.string().trim().min(2).max(80), email: z.email().max(160).transform((e) => e.toLowerCase()), phone: z.string().max(30), password: z.string().max(200) }).safeParse(Object.fromEntries(f));
  const phone = normalizeIraqiPhone(String(f.get("phone") ?? ""));
  const pw = passwordProblem(String(f.get("password") ?? ""));
  if (!p.success || !phone) return fail("fields", [...(p.success ? [] : p.error.issues.map((i) => String(i.path[0]))), ...(phone ? [] : ["phone"])]);
  if (pw) return fail(pw, ["password"]);
  const invite = String(f.get("ref") ?? "").trim().toUpperCase(), consent = f.get("consent") === "on", l = loc(f), passwordHash = await hashPassword(p.data.password);
  const id = await db.transaction(async (tx) => {
    const [u] = await tx.insert(users).values({ email: p.data.email, passwordHash, name: p.data.name, phone, locale: l, role: "customer" }).onConflictDoNothing().returning({ id: users.id });
    if (!u) return null;
    const [friend] = /^[0-9A-F]{8}$/.test(invite) ? await tx.select({ id: customers.id, phone: customers.phone }).from(customers).where(eq(customers.referralCode, invite)) : [];
    await tx.insert(customers).values({ referredBy: friend && friend.phone !== phone ? friend.id : null, userId: u.id, name: p.data.name, phone, email: p.data.email, marketingConsent: consent, marketingConsentAt: consent ? new Date() : null, referralCode: randomBytes(4).toString("hex").toUpperCase() });
    return u.id;
  });
  if (!id) return fail("exists");
  await createSession({ id, role: "customer" });
  redirect(nextPath(f, l));
}

export async function login(_: AccState, f: FormData): Promise<AccState> {
  const email = String(f.get("email") ?? "").trim().toLowerCase().slice(0, 160), l = loc(f);
  if (!(await loginAllowed("login", email))) return fail("rate");
  const [u] = await db.select().from(users).where(and(sql`lower(${users.email}) = ${email}`, eq(users.role, "customer")));
  const ok = await verifyPassword(u?.passwordHash, String(f.get("password") ?? "").slice(0, 200));
  if (!u || !ok || !u.isActive) return fail("bad");
  await loginSucceeded("login", email);
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, u.id));
  await createSession(u);
  redirect(nextPath(f, l));
}

export async function logout(l: string) { await destroySession(); redirect(`/${l === "en" ? "en" : "ar"}/account`); }

export async function forgot(_: AccState, f: FormData): Promise<AccState> {
  const email = String(f.get("email") ?? "").trim().toLowerCase().slice(0, 160), l = loc(f);
  if (!(await rateLimit("forgot-ip", 10, 3600)) || !(await rateLimit("forgot", 3, 3600, email))) return fail("rate");
  const [u] = await db.select({ id: users.id, email: users.email, role: users.role }).from(users).where(and(sql`lower(${users.email}) = ${email}`, eq(users.isActive, true)));
  if (u) {
    const token = randomBytes(32).toString("base64url");
    await db.insert(passwordResets).values({ tokenHash: sha256(token), userId: u.id, expiresAt: new Date(Date.now() + 3_600_000) });
    const link = `${siteUrl()}/${l}/reset?token=${token}`;
    await sendMail({ kind: "password_reset", to: u.email, subject: l === "ar" ? "إعادة تعيين كلمة مرور صحتك" : "Reset your SEHTAK password", text: l === "ar" ? `لتعيين كلمة مرور جديدة افتح الرابط خلال ساعة:\n${link}\n\nإذا لم تطلب ذلك، تجاهل الرسالة.` : `Open this link within an hour to choose a new password:\n${link}\n\nIf you didn't ask for this, ignore this email.` });
  }
  return { ok: true }; // the same answer either way, so nobody can test which emails have accounts
}

export async function resetPassword(_: AccState, f: FormData): Promise<AccState> {
  if (!(await rateLimit("reset", 10, 3600))) return fail("rate");
  const password = String(f.get("password") ?? "").slice(0, 200), pw = passwordProblem(password);
  if (pw) return fail(pw, ["password"]);
  const hash = await hashPassword(password);
  const user = await db.transaction(async (tx) => {
    const [r] = await tx.update(passwordResets).set({ usedAt: new Date() }).where(and(eq(passwordResets.tokenHash, sha256(String(f.get("token") ?? ""))), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, new Date()))).returning();
    if (!r) return null;
    await tx.update(users).set({ passwordHash: hash }).where(eq(users.id, r.userId));
    return r.userId;
  });
  if (!user) return fail("expired");
  await destroyAllSessions(user);
  return { ok: true };
}

export async function setFavourite(productId: string, on: boolean): Promise<void> {
  const c = await currentCustomer();
  if (!c || !z.uuid().safeParse(productId).success) return;
  const [p] = await db.select({ id: products.id }).from(products).where(eq(products.id, productId));
  if (!p) return;
  if (on) await db.insert(favorites).values({ customerId: c.id, productId }).onConflictDoNothing();
  else await db.delete(favorites).where(and(eq(favorites.customerId, c.id), eq(favorites.productId, productId)));
}

const line = (n: number) => z.string().trim().min(1).max(n);
const address = z.object({ label: z.string().trim().max(40).default(""), districtId: z.uuid(), neighborhood: line(120), street: line(120), landmark: line(160), house: line(60) });
export async function saveAddress(_: AccState, f: FormData): Promise<AccState> {
  const c = await must();
  const p = address.safeParse(Object.fromEntries(f));
  if (!p.success) return fail("fields", p.error.issues.map((i) => String(i.path[0])));
  const id = z.uuid().safeParse(f.get("id"));
  if (id.success) await db.update(addresses).set(p.data).where(and(eq(addresses.id, id.data), eq(addresses.customerId, c.id)));
  else {
    const n = await db.$count(addresses, eq(addresses.customerId, c.id));
    if (n >= 10) return fail("rate");
    await db.insert(addresses).values({ ...p.data, customerId: c.id, isDefault: n === 0 });
  }
  revalidatePath("/[locale]/account", "page");
  return { ok: true, at: Date.now() };
}
export async function removeAddress(id: string) {
  const c = await must();
  await db.delete(addresses).where(and(eq(addresses.id, id), eq(addresses.customerId, c.id)));
  revalidatePath("/[locale]/account", "page");
}
export async function defaultAddress(id: string) {
  const c = await must();
  await db.transaction(async (tx) => {
    await tx.update(addresses).set({ isDefault: false }).where(eq(addresses.customerId, c.id));
    await tx.update(addresses).set({ isDefault: true }).where(and(eq(addresses.id, id), eq(addresses.customerId, c.id)));
  });
  revalidatePath("/[locale]/account", "page");
}
export async function saveProfile(_: AccState, f: FormData): Promise<AccState> {
  const c = await must();
  const name = z.string().trim().min(2).max(80).safeParse(f.get("name")), phone = normalizeIraqiPhone(String(f.get("phone") ?? ""));
  if (!name.success || !phone) return fail("fields", [name.success ? "" : "name", phone ? "" : "phone"].filter(Boolean));
  const consent = f.get("consent") === "on";
  await db.transaction(async (tx) => {
    await tx.update(customers).set({ name: name.data, phone, marketingConsent: consent, marketingConsentAt: consent ? (c.marketingConsentAt ?? new Date()) : null }).where(eq(customers.id, c.id));
    await tx.update(users).set({ name: name.data, phone }).where(eq(users.id, c.user.id));
  });
  revalidatePath("/[locale]/account", "page");
  return { ok: true, at: Date.now() };
}

/** Removes everything that identifies the person. Order totals stay for the accounts, without a name or address. */
export async function deleteAccount(_: AccState, f: FormData): Promise<AccState> {
  const c = await must();
  if (!(await rateLimit("delete", 5, 900, c.user.id))) return fail("rate");
  const [u] = await db.select().from(users).where(eq(users.id, c.user.id));
  if (!(await verifyPassword(u?.passwordHash, String(f.get("password") ?? "")))) return fail("bad", ["password"]);
  for (const s of await db.select({ id: subscriptions.id }).from(subscriptions).where(and(eq(subscriptions.customerId, c.id), ne(subscriptions.status, "completed")))) await cancelSubscription(s.id);
  await db.transaction(async (tx) => {
    const gone = { name: "—", phone: "—", neighborhood: "", street: "", landmark: "", house: "" };
    await tx.delete(addresses).where(eq(addresses.customerId, c.id));
    await tx.delete(favorites).where(eq(favorites.customerId, c.id));
    // Orders still on their way keep their address until they are finished.
    await tx.update(orders).set({ ...gone, lat: null, lng: null, notes: "" }).where(and(eq(orders.customerId, c.id), sql`${orders.status} in ('delivered','cancelled','returned')`));
    await tx.update(subscriptions).set({ ...gone, notes: "" }).where(eq(subscriptions.customerId, c.id));
    await tx.update(customers).set({ name: "Deleted customer", phone: "—", email: null, notes: null, birthday: null, marketingConsent: false, marketingConsentAt: null, referralCode: null, userId: null, deletedAt: new Date() }).where(eq(customers.id, c.id));
    await tx.delete(users).where(eq(users.id, c.user.id));
  });
  await destroySession();
  redirect(`/${loc(f)}`);
}

export async function subscribe(input: unknown): Promise<{ ok: true; number: string } | { ok: false; code: string }> {
  const c = await currentCustomer();
  if (!c) return { ok: false, code: "signin" };
  if (!(await rateLimit("subscribe", 6, 3600, c.id))) return { ok: false, code: "rate" };
  try { return { ok: true, number: await requestSubscription(input, c) }; } catch (e) {
    if (e instanceof SubscriptionError) return { ok: false, code: e.code };
    console.error("subscription failed", e); return { ok: false, code: "other" };
  }
}

type SubOp = { op: "pause" | "resume" | "cancel" | "renew" } | { op: "skip"; deliveryId: string } | { op: "mix"; items: { variantId: string; qty: number }[] } | { op: "address"; neighborhood: string; street: string; landmark: string; house: string };
export async function subscriptionAction(id: string, a: SubOp): Promise<{ ok: boolean; code?: string }> {
  const c = await must();
  // Read through row-level security: another customer's subscription is simply not there.
  const [mine] = await asCustomer(c.id, (tx) => tx.select({ id: subscriptions.id }).from(subscriptions).where(eq(subscriptions.id, id)));
  if (!mine) return { ok: false, code: "not_found" };
  try {
    if (a.op === "pause") await pauseSubscription(id);
    else if (a.op === "resume") await resumeSubscription(id);
    else if (a.op === "cancel") await requestCancel(id);
    else if (a.op === "renew") await requestRenewal(id);
    else if (a.op === "skip") await skipDelivery(id, z.uuid().parse(a.deliveryId));
    else if (a.op === "mix") await changeMix(id, z.array(z.object({ variantId: z.uuid(), qty: z.number().int().min(1).max(60) })).min(1).max(12).parse(a.items));
    else await changeAddress(id, z.object({ neighborhood: line(120), street: line(120), landmark: line(160), house: line(60) }).parse(a));
  } catch (e) { return { ok: false, code: e instanceof SubscriptionError ? e.code : "other" }; }
  revalidatePath("/[locale]/account", "page");
  return { ok: true };
}
