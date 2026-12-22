import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { customers, db, sessions, users } from "@/db";
import { can, isStaff, type Permission, type Role } from "./rbac";
import { sha256 } from "./totp";

const COOKIE = "stk_session";
const HOURS = { staff: 12, customer: 24 * 30 };

export type SessionUser = { id: string; email: string; name: string; role: Role; locale: "en" | "ar"; phone: string | null; mfaEnabled: boolean; mfaPending: boolean };

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

export async function createSession(user: { id: string; role: Role }, mfaPending = false) {
  const token = randomBytes(32).toString("base64url");
  const hours = mfaPending ? 0.25 : isStaff(user.role) ? HOURS.staff : HOURS.customer;
  const expiresAt = new Date(Date.now() + hours * 3_600_000);
  const h = await headers();
  await db.insert(sessions).values({ tokenHash: sha256(token), userId: user.id, mfaPending, expiresAt, ip: await clientIp(), userAgent: h.get("user-agent")?.slice(0, 300) });
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production" && !process.env.ALLOW_INSECURE_COOKIES, sameSite: "lax", path: "/", expires: expiresAt });
}

export const readSession = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db.select({ id: users.id, email: users.email, name: users.name, role: users.role, locale: users.locale, phone: users.phone, mfaEnabled: users.mfaEnabled, mfaPending: sessions.mfaPending })
    .from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date()), eq(users.isActive, true)));
  return row ?? null;
});

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  jar.delete(COOKIE);
}
export const destroyAllSessions = (userId: string) => db.delete(sessions).where(eq(sessions.userId, userId));

/** The signed-in customer, or null. Staff accounts are not customers. */
export const currentCustomer = cache(async () => {
  const u = await readSession();
  if (!u || u.mfaPending || u.role !== "customer") return null;
  const [c] = await db.select().from(customers).where(eq(customers.userId, u.id));
  return c && !c.deletedAt ? { ...c, user: u } : null;
});

export async function requireStaff(permission?: Permission): Promise<SessionUser> {
  const u = await readSession();
  if (!u || !isStaff(u.role)) redirect("/admin/login");
  if (u.mfaPending) redirect("/admin/login/verify");
  if (permission && !can(u.role, permission)) redirect("/admin/denied");
  return u;
}

export class Forbidden extends Error { constructor() { super("You do not have permission to do this."); } }
/** For server actions: throws instead of redirecting so a forged call changes nothing. */
export async function assertStaff(permission: Permission): Promise<SessionUser> {
  const u = await readSession();
  if (!u || u.mfaPending || !isStaff(u.role) || !can(u.role, permission)) throw new Forbidden();
  return u;
}
