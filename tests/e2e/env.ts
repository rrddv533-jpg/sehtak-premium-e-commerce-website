import "dotenv/config";
export const E2E_URL = "http://localhost:3100";
const base = process.env.DATABASE_URL ?? "postgres://localhost:5432/sehtak_demo";
export const E2E_DB = process.env.E2E_DATABASE_URL ?? base.replace(/\/[^/?]+(\?|$)/, "/sehtak_e2e_test$1");
if (!/test/.test(new URL(E2E_DB).pathname)) throw new Error("Browser tests only run against a database with \"test\" in its name.");
export const serverEnv = { ...(process.env as Record<string, string> & { NODE_ENV: "production" }), DATABASE_URL: E2E_DB, NEXT_DIST_DIR: ".next-e2e", NEXT_PUBLIC_SITE_URL: E2E_URL, AUTH_SECRET: "e2e-only-secret-e2e-only-secret-e2e-only", UPLOAD_DIR: "test-results/uploads", CRON_SECRET: "e2e-cron" };
/** Throwaway accounts that exist only in the test database. */
export const PASSWORD = "Test-River-4821", STAFF = { owner: "owner@example.test", administrator: "admin@example.test", order_manager: "orders@example.test", inventory_manager: "stock@example.test", delivery_staff: "driver@example.test", marketing_manager: "marketing@example.test" } as const;
