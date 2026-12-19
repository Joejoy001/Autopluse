import { drizzle } from "drizzle-orm/node-postgres";
import { Pool, type PoolClient, type QueryResult } from "pg";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

/**
 * Resilient, serverless-friendly pool:
 * - small `max` (Supabase pooler caps total clients; lambdas multiply pools)
 * - hard connection/query timeouts so requests fail fast instead of hanging
 * - one automatic retry on transient connection errors (blips self-heal)
 */
const TRANSIENT_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "EPIPE",
  "EAI_AGAIN",
  "08000", // connection_exception
  "08001", // sqlclient_unable_to_establish_sqlconnection
  "08003", // connection_does_not_exist
  "08006", // connection_failure
  "57P01", // admin_shutdown
  "57P02", // crash_shutdown
  "57P03", // cannot_connect_now
  "53300", // too_many_connections
]);

function isTransient(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | null;
  if (!e) return false;
  if (e.code && TRANSIENT_CODES.has(e.code)) return true;
  const msg = (e.message ?? "").toLowerCase();
  return (
    msg.includes("connection terminated") ||
    msg.includes("connection ended") ||
    msg.includes("timeout exceeded") ||
    msg.includes("max clients reached")
  );
}

type QueryFn = PoolClient["query"];

class ResilientPool extends Pool {
  async connect(): Promise<PoolClient> {
    const client = await super.connect();
    const originalQuery = client.query.bind(client) as QueryFn;
    let retried = false;
    client.query = ((...args: Parameters<QueryFn>) => {
      return (async () => {
        try {
          return (await (originalQuery as (...a: unknown[]) => Promise<QueryResult>)(...args)) as QueryResult;
        } catch (err) {
          if (retried || !isTransient(err)) throw err;
          retried = true;
          await new Promise((resolve) => setTimeout(resolve, 250));
          const fresh = await super.connect();
          try {
            const freshQuery = fresh.query.bind(fresh) as (...a: unknown[]) => Promise<QueryResult>;
            return (await freshQuery(...args)) as QueryResult;
          } finally {
            fresh.release();
          }
        }
      })();
    }) as unknown as QueryFn;
    return client;
  }
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new ResilientPool({
    connectionString: databaseUrl,
    max: 3,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 15000,
    query_timeout: 8000,
  });

// An idle client erroring must never take the process down.
pool.on("error", () => {});

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool, { schema });
