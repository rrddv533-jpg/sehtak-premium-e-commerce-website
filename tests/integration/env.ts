import "dotenv/config";
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL?.replace(/\/[^/?]+(\?|$)/, "/sehtak_test$1");
process.env.AUTH_SECRET ??= "test-only-secret-test-only-secret-test";
if (!/test/.test(new URL(process.env.DATABASE_URL!).pathname)) throw new Error("Integration tests only run against a database with \"test\" in its name.");
