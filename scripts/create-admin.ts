/* Creates the first owner, or resets one that is locked out.
     npm run admin:create -- owner@example.com "Full Name"
   A strong password is generated and printed once. To choose your own, set ADMIN_PASSWORD for that one command.
   Nothing is ever read from or written to the code. */
import "dotenv/config";
import { randomInt } from "node:crypto";
import { sql } from "drizzle-orm";
import { sessions, users } from "../src/db/schema";
import { hashPassword, passwordProblem } from "../src/lib/auth/password";
import { open } from "./seed-core";

const [email, name = "Owner"] = process.argv.slice(2);
if (!email || !/^\S+@\S+\.\S+$/.test(email)) { console.error('Usage: npm run admin:create -- you@example.com "Your Name"'); process.exit(1); }
const A = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789", own = process.env.ADMIN_PASSWORD;
const password = own || Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => A[randomInt(A.length)]).join("")).join("-");
if (own && passwordProblem(own)) { console.error("ADMIN_PASSWORD needs at least 10 characters that are hard to guess."); process.exit(1); }

const { db, client } = open();
const [cur] = await db.select().from(users).where(sql`lower(${users.email}) = ${email.toLowerCase()}`), passwordHash = await hashPassword(password);
if (cur && cur.role === "customer") { console.error("That email belongs to a customer account. Use a different email for the dashboard."); process.exit(1); }
if (cur) { await db.update(users).set({ passwordHash, role: "owner", isActive: true, mfaEnabled: false, mfaSecret: null, recoveryCodes: [] }).where(sql`${users.id} = ${cur.id}`); await db.delete(sessions).where(sql`${sessions.userId} = ${cur.id}`); }
else await db.insert(users).values({ email: email.toLowerCase(), name, role: "owner", passwordHash });
console.log(`\n${cur ? "Reset" : "Created"} owner ${email.toLowerCase()}`);
if (!own) console.log(`Password (shown once): ${password}`);
console.log("Sign in at /admin/login, then turn on two-step sign-in under My account.\n");
await client.end();
