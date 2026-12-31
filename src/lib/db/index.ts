import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { getEnv } from "../env";

type Db = PostgresJsDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { __neelSql?: ReturnType<typeof postgres>; __neelDb?: Db };

/** Client SQL partagé (une seule connexion poolée par processus, y compris en dev avec le rechargement à chaud). */
export function getSql() {
  if (!globalForDb.__neelSql) {
    globalForDb.__neelSql = postgres(getEnv().DATABASE_URL, {
      max: 10,
      idle_timeout: 20,
      connect_timeout: 10,
    });
  }
  return globalForDb.__neelSql;
}

export function getDb(): Db {
  if (!globalForDb.__neelDb) {
    globalForDb.__neelDb = drizzle(getSql(), { schema });
  }
  return globalForDb.__neelDb;
}

export async function closeDb() {
  if (globalForDb.__neelSql) {
    await globalForDb.__neelSql.end({ timeout: 5 });
    globalForDb.__neelSql = undefined;
    globalForDb.__neelDb = undefined;
  }
}

export { schema };
