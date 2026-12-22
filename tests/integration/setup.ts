/* Rebuilds the test database from the migrations and sample data before every run. */
import { execFileSync } from "node:child_process";
import postgres from "postgres";
export default async function setup() {
  await import("./env");
  const url = process.env.DATABASE_URL!, sql = postgres(url, { max: 1, onnotice: () => {} });
  await sql.unsafe("drop schema public cascade; create schema public; drop schema if exists drizzle cascade;"); await sql.end();
  for (const f of ["scripts/migrate.ts", "scripts/seed-demo.ts"]) execFileSync("npx", ["tsx", f], { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" });
}
