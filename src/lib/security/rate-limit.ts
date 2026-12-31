import { sql } from "drizzle-orm";
import { getDb } from "../db";

export type RateLimitResult = { allowed: boolean; count: number; retryAfterSeconds: number };

/**
 * Fenêtre fixe atomique en une seule requête SQL (INSERT ... ON CONFLICT).
 * Fonctionne avec plusieurs instances de l'application car l'état est dans PostgreSQL.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const db = getDb();
  const rows = await db.execute<{ count: number; window_start: Date }>(sql`
    INSERT INTO rate_limits (key, count, window_start)
    VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   THEN 1 ELSE rate_limits.count + 1 END,
      window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                          THEN now() ELSE rate_limits.window_start END
    RETURNING count, window_start
  `);
  const row = rows[0];
  const count = Number(row.count);
  const elapsed = (Date.now() - new Date(row.window_start).getTime()) / 1000;
  return {
    allowed: count <= limit,
    count,
    retryAfterSeconds: Math.max(1, Math.ceil(windowSeconds - elapsed)),
  };
}

/** Efface un compteur (ex. après une connexion réussie). */
export async function resetRateLimit(key: string) {
  await getDb().execute(sql`DELETE FROM rate_limits WHERE key = ${key}`);
}

/** Nettoyage des compteurs périmés (appelé de temps en temps). */
export async function purgeRateLimits(olderThanSeconds = 24 * 3600) {
  await getDb().execute(sql`DELETE FROM rate_limits WHERE window_start < now() - make_interval(secs => ${olderThanSeconds})`);
}
