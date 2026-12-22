import { hash, verify } from "@node-rs/argon2";

// OWASP-recommended argon2id parameters (19 MiB, 2 iterations).
const OPTS = { memoryCost: 19456, timeCost: 2, parallelism: 1 };
export const hashPassword = (p: string) => hash(p, OPTS);
const DUMMY = hash("sehtak-timing-equaliser", OPTS);
/** Always performs one verification so response time does not reveal whether an account exists. */
export async function verifyPassword(stored: string | null | undefined, p: string): Promise<boolean> {
  const ok = await verify(stored ?? (await DUMMY), p, OPTS).catch(() => false);
  return !!stored && ok;
}
export const passwordProblem = (p: string): "short" | "weak" | null =>
  p.length < 10 ? "short" : /^(.)\1+$/.test(p) || /^(password|sehtak|12345|qwerty)/i.test(p) ? "weak" : null;
