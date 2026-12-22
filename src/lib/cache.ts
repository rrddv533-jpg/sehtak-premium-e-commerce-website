import "server-only";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";

/** Which database the answers came from. Cached files survive a rebuild, so switching from a demo database to the real one must never reuse them. */
const source = () => { try { const u = new URL(process.env.DATABASE_URL ?? ""); return createHash("sha256").update(`${u.username}@${u.host}${u.pathname}`).digest("hex").slice(0, 12); } catch { return "none"; } };
export const cached: typeof unstable_cache = (fn, key, options) => unstable_cache(fn, [source(), ...(key ?? [])], options);
