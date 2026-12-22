import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { z } from "zod";
import { auditLogs, db, type Executor } from "@/db";
import { assertStaff, clientIp, requireStaff, type SessionUser } from "@/lib/auth/session";
import type { Permission } from "@/lib/auth/rbac";
import { explain } from "@/lib/errors";
import type { Locale } from "@/lib/money";

export type Res = { ok: true; id?: string; data?: string } | { ok: false; en: string; ar: string; fields?: string[] };
export type Say = (en: string, ar: string) => string;

/** Every dashboard change goes through here: permission first, then the work, then a readable result. */
export async function run(perm: Permission, fn: (u: SessionUser) => Promise<{ id?: string; data?: string } | void>): Promise<Res> {
  try { return { ok: true, ...((await fn(await assertStaff(perm))) ?? {}) }; }
  catch (e) {
    if (e instanceof z.ZodError) return { ok: false, en: "Check the highlighted fields.", ar: "راجع الحقول المحددة.", fields: [...new Set(e.issues.map((i) => String(i.path[0])))] };
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return { ok: false, ...explain(e) };
  }
}
const HIDE = /password|secret|formulation|suppliers|token/i;
export async function audit(ex: Executor, u: { id: string; email: string } | null, action: string, entity: string, entityId?: string | null, detail: Record<string, unknown> = {}) {
  const safe = Object.fromEntries(Object.entries(detail).map(([k, v]) => [k, HIDE.test(k) ? "[changed]" : v]));
  await ex.insert(auditLogs).values({ userId: u?.id ?? null, userEmail: u?.email ?? null, action, entity, entityId: entityId ?? null, detail: safe, ip: await clientIp() });
}
export const LANG = "stk_admin_lang", THEME = "stk_theme";
export const adminPrefs = cache(async () => { const c = await cookies(); return { l: c.get(LANG)?.value as Locale | undefined, theme: c.get(THEME)?.value === "dark" ? "dark" : "light" } as const; });
export async function adminLocale(u?: { locale: Locale } | null): Promise<Locale> { const p = await adminPrefs(); return p.l === "ar" || p.l === "en" ? p.l : (u?.locale ?? "en"); }
export const sayIn = (l: Locale): Say => (en, ar) => (l === "ar" ? ar : en);
/** Page guard: the signed-in staff member, their language and a translate function. */
export async function staffPage(perm?: Permission) { const u = await requireStaff(perm), l = await adminLocale(u); return { u, l, L: sayIn(l) }; }
export const nonce = async () => (await headers()).get("x-nonce") ?? undefined;
