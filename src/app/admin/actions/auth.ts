"use server";
import { randomBytes } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import QR from "qrcode";
import { db, sessions, users } from "@/db";
import { LANG, THEME, audit, type Res } from "@/lib/admin/run";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { isStaff } from "@/lib/auth/rbac";
import { createSession, destroySession, readSession, requireStaff } from "@/lib/auth/session";
import { newSecret, otpauthUrl, seal, sha256, unseal, verifyTotp } from "@/lib/auth/totp";
import { markAllRead } from "@/lib/notify";
import { loginAllowed, loginSucceeded, rateLimit } from "@/lib/rate-limit";

const no = (en: string, ar: string): Res => ({ ok: false, en, ar });
const SLOW = no("Too many attempts. Wait 15 minutes and try again.", "محاولات كثيرة. انتظر 15 دقيقة ثم حاول مجدداً.");

export async function staffLogin(_: Res | null, f: FormData): Promise<Res> {
  const email = String(f.get("email") ?? "").trim().toLowerCase(), password = String(f.get("password") ?? "");
  if (!(await loginAllowed("staff-login", email.slice(0, 120)))) return SLOW;
  const [u] = await db.select().from(users).where(sql`lower(${users.email}) = ${email}`);
  const good = await verifyPassword(u?.passwordHash, password);
  if (!good || !u.isActive || !isStaff(u.role)) { await audit(db, null, "login_failed", "session", null, { email: email.slice(0, 120) }); return no("Email or password is wrong.", "البريد أو كلمة المرور غير صحيحة."); }
  await loginSucceeded("staff-login", email.slice(0, 120));
  await createSession(u, u.mfaEnabled);
  if (u.mfaEnabled) redirect("/admin/login/verify");
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, u.id));
  await audit(db, u, "login", "session");
  redirect(u.role === "delivery_staff" ? "/admin/delivery" : "/admin");
}

export async function verifyMfa(_: Res | null, f: FormData): Promise<Res> {
  const s = await readSession();
  if (!s || !s.mfaPending || !isStaff(s.role)) redirect("/admin/login");
  if (!(await rateLimit("mfa", 6, 900, s.id))) return SLOW;
  const code = String(f.get("code") ?? "").replace(/\s/g, ""), [u] = await db.select().from(users).where(eq(users.id, s.id));
  let ok = !!u.mfaSecret && verifyTotp(unseal(u.mfaSecret), code), recovery = false;
  if (!ok) { const h = sha256(code.toUpperCase()); ok = recovery = (await db.update(users).set({ recoveryCodes: sql`${users.recoveryCodes} - ${h}::text` }).where(and(eq(users.id, u.id), sql`${users.recoveryCodes} ? ${h}`)).returning({ id: users.id })).length > 0; }
  if (!ok) return no("That code isn't right. Check the time on your phone and try the next one.", "الرمز غير صحيح. تأكد من ساعة هاتفك وجرّب الرمز التالي.");
  // A fresh token after the second factor, so the half-signed-in one can never be reused.
  await destroySession(); await createSession(u);
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, u.id));
  await audit(db, u, recovery ? "login_recovery_code" : "login", "session");
  redirect(u.role === "delivery_staff" ? "/admin/delivery" : "/admin");
}
export async function staffLogout() { await destroySession(); redirect("/admin/login"); }

export async function setPref(kind: "lang" | "theme", v: string) {
  const o = { path: "/admin", maxAge: 31_536_000, sameSite: "lax" as const, httpOnly: true };
  if (kind === "lang" && (v === "en" || v === "ar")) { (await cookies()).set(LANG, v, o); const u = await readSession(); if (u && isStaff(u.role)) await db.update(users).set({ locale: v }).where(eq(users.id, u.id)); }
  if (kind === "theme" && (v === "dark" || v === "light")) (await cookies()).set(THEME, v, o);
}
export async function readAll() { await requireStaff("dashboard"); await markAllRead(); }

export async function changePassword(_: Res | null, f: FormData): Promise<Res> {
  const s = await requireStaff(), now = String(f.get("current") ?? ""), next = String(f.get("next") ?? "");
  if (!(await rateLimit("password", 6, 900, s.id))) return SLOW;
  const [u] = await db.select().from(users).where(eq(users.id, s.id));
  if (!(await verifyPassword(u.passwordHash, now))) return no("Your current password is wrong.", "كلمة المرور الحالية غير صحيحة.");
  if (passwordProblem(next)) return no("Use at least 10 characters that are hard to guess.", "استخدم 10 أحرف على الأقل يصعب تخمينها.");
  await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, u.id));
  await db.delete(sessions).where(eq(sessions.userId, u.id)); await createSession(u);
  await audit(db, u, "password_changed", "user", u.id);
  return { ok: true };
}
/** Step one: a secret is stored sealed but not active until a code proves the phone has it. */
export async function beginMfa(): Promise<Res> {
  const s = await requireStaff(), secret = newSecret();
  const r = await db.update(users).set({ mfaSecret: seal(secret) }).where(and(eq(users.id, s.id), eq(users.mfaEnabled, false))).returning({ id: users.id });
  if (!r.length) return no("Two-step sign-in is already on.", "التحقق بخطوتين مفعّل مسبقاً.");
  return { ok: true, data: JSON.stringify({ secret, qr: await QR.toDataURL(otpauthUrl(secret, s.email), { margin: 1, width: 360 }) }) };
}
export async function finishMfa(code: string): Promise<Res> {
  const s = await requireStaff();
  if (!(await rateLimit("mfa", 6, 900, s.id))) return SLOW;
  const [u] = await db.select().from(users).where(eq(users.id, s.id));
  if (!u.mfaSecret || u.mfaEnabled || !verifyTotp(unseal(u.mfaSecret), code.replace(/\s/g, ""))) return no("That code isn't right. Try the next one.", "الرمز غير صحيح. جرّب الرمز التالي.");
  const codes = Array.from({ length: 8 }, () => randomBytes(5).toString("hex").toUpperCase());
  await db.update(users).set({ mfaEnabled: true, recoveryCodes: codes.map(sha256) }).where(eq(users.id, u.id));
  await audit(db, u, "mfa_enabled", "user", u.id);
  return { ok: true, data: JSON.stringify(codes) };
}
export async function disableMfa(password: string): Promise<Res> {
  const s = await requireStaff();
  if (!(await rateLimit("password", 6, 900, s.id))) return SLOW;
  const [u] = await db.select().from(users).where(eq(users.id, s.id));
  if (!(await verifyPassword(u.passwordHash, password))) return no("The password is wrong.", "كلمة المرور غير صحيحة.");
  await db.update(users).set({ mfaEnabled: false, mfaSecret: null, recoveryCodes: [] }).where(eq(users.id, u.id));
  await audit(db, u, "mfa_disabled", "user", u.id);
  return { ok: true };
}
