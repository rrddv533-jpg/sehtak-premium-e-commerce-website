import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import * as schema from "./schema";

type DB = PostgresJsDatabase<typeof schema>;
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
export type Executor = DB | Tx;

const store = globalThis as unknown as { __sehtakDb?: DB };

function connect(): DB {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env and configure a PostgreSQL database.");
  const client = postgres(url, {
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    // Supabase/Neon transaction poolers do not support prepared statements.
    prepare: process.env.DATABASE_PREPARE !== "false",
    idle_timeout: 20,
    onnotice: () => {},
  });
  return drizzle(client, { schema, casing: "snake_case" });
}

/** Lazily connected so `next build` never needs a database. */
export const db: DB = new Proxy({} as DB, {
  get(_t, prop) {
    store.__sehtakDb ??= connect();
    const v = Reflect.get(store.__sehtakDb, prop);
    return typeof v === "function" ? v.bind(store.__sehtakDb) : v;
  },
});

/**
 * Runs `fn` as the restricted `sehtak_customer` database role. Row-level security
 * then limits every read to this customer's own rows, even if a query forgets to.
 */
export async function asCustomer<T>(customerId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.customer_id', ${customerId}, true)`);
    await tx.execute(sql`set local role sehtak_customer`);
    return fn(tx);
  });
}

export * from "./schema";
