import { sql } from "drizzle-orm";
import { getDb } from "./db";

/** Supprime les messages de contact plus vieux que la durée de conservation annoncée dans la politique de confidentialité. */
export async function purgeOldMessages(retentionMonths: number): Promise<number> {
  const months = Math.max(1, Math.min(retentionMonths, 120));
  const rows = await getDb().execute(sql`DELETE FROM contact_messages WHERE created_at < now() - make_interval(months => ${months}) RETURNING id`);
  return rows.length;
}
