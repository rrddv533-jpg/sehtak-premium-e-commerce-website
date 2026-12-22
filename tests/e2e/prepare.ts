/* Fresh test database, one account per staff role, and a production build in its own folder. */
import { execFileSync, spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import postgres from "postgres";
import { hashPassword } from "../../src/lib/auth/password";
import { E2E_DB, PASSWORD, serverEnv, STAFF } from "./env";

/* --build-only keeps the database. A new database always needs a new build, because built pages remember its records. */
if (!process.argv.includes("--build-only")) {
  const url = new URL(E2E_DB), name = url.pathname.slice(1), run = (f: string) => execFileSync("npx", ["tsx", f], { env: serverEnv, stdio: "pipe" });
  { const u = new URL(E2E_DB); u.pathname = "/postgres"; const s = postgres(u.href, { max: 1 }); if (!(await s`select 1 from pg_database where datname = ${name}`).length) await s.unsafe(`create database "${name}"`); await s.end(); }
  const sql = postgres(E2E_DB, { max: 1, onnotice: () => {} });
  await sql.unsafe("drop schema public cascade; create schema public; drop schema if exists drizzle cascade;");
  run("scripts/migrate.ts"); run("scripts/seed-demo.ts");
  const hash = await hashPassword(PASSWORD);
  for (const [role, email] of Object.entries(STAFF)) await sql`insert into users (email, name, role, password_hash, locale) values (${email}, ${role}, ${role}, ${hash}, 'en')`;
  await sql.end();
}
rmSync(".next-e2e", { recursive: true, force: true }); const r = spawnSync("npx", ["next", "build"], { env: serverEnv, stdio: ["ignore", "ignore", "inherit"] }); if (r.status) process.exit(r.status);
console.log("Browser tests are ready.");
