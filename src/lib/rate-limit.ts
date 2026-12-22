import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { clientIp } from "./auth/session";
import { sha256 } from "./auth/totp";

const keyOf = (scope: string, subject: string) => `${scope}:${sha256(subject).slice(0, 32)}`;

/** Fixed-window limiter stored in Postgres, so it holds across serverless instances. Returns true when allowed. */
export async function rateLimit(scope: string, limit: number, windowSeconds: number, subject?: string): Promise<boolean> {
  const key = keyOf(scope, subject ?? (await clientIp()));
  const rows = await db.execute<{ count: number }>(sql`
    insert into rate_limits (key, count, reset_at) values (${key}, 1, now() + make_interval(secs => ${windowSeconds}))
    on conflict (key) do update set
      count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
      reset_at = case when rate_limits.reset_at < now() then now() + make_interval(secs => ${windowSeconds}) else rate_limits.reset_at end
    returning count`);
  return Number(rows[0].count) <= limit;
}

/**
 * Password attempts. Counted per address and email together, so nobody can lock another person out by typing
 * their email from somewhere else, with a wider cap per email against attacks spread over many addresses.
 */
export async function loginAllowed(scope: string, email: string): Promise<boolean> {
  const ip = await clientIp();
  return (await rateLimit(`${scope}-ip`, 60, 900, ip)) && (await rateLimit(scope, 8, 900, `${ip}|${email}`)) && (await rateLimit(`${scope}-email`, 100, 900, email));
}
/** A correct password clears that person's failed attempts. */
export async function loginSucceeded(scope: string, email: string) {
  await db.execute(sql`delete from rate_limits where key in (${keyOf(scope, `${await clientIp()}|${email}`)}, ${keyOf(`${scope}-email`, email)})`);
}
