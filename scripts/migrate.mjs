// Applique les migrations SQL du dossier ./drizzle. Utilisable en production (JavaScript pur).
// Charge .env s'il existe (node ne le fait pas seul) ; sans effet si les variables sont déjà définies (production).
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import path from "node:path";
import { fileURLToPath } from "node:url";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL est obligatoire pour appliquer les migrations.");
  process.exit(1);
}
const here = path.dirname(fileURLToPath(import.meta.url));
const sql = postgres(url, { max: 1 });
try {
  await migrate(drizzle(sql), { migrationsFolder: path.join(here, "..", "drizzle") });
  console.log("Migrations appliquées.");
} catch (err) {
  console.error("Échec des migrations :", err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
