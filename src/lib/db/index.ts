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
      // Serveur classique : 10 connexions. Hébergement « serverless » (Vercel) : DB_POOL_MAX=1 ou 2, car chaque
      // instance ouvre son propre pool et la base gratuite accepte peu de connexions.
      max: Number(process.env.DB_POOL_MAX) || 10,
      // Les pooleurs en mode « transaction » (Neon -pooler, Supabase port 6543) n'acceptent pas les requêtes préparées.
      prepare: process.env.DB_PREPARE !== "0",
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
