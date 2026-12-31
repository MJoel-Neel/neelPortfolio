import { execFileSync } from "node:child_process";
import postgres from "postgres";

/** Prépare la base de test : migrations appliquées, tables vidées. */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgres://neel:neel@localhost:5432/neel_test";
  if (!/test/.test(new URL(url).pathname)) throw new Error("TEST_DATABASE_URL doit pointer vers une base dont le nom contient « test ».");
  execFileSync("node", ["scripts/migrate.mjs"], { env: { ...process.env, DATABASE_URL: url }, stdio: "inherit" });
  const sql = postgres(url, { max: 1 });
  try {
    const rows = await sql<{ tablename: string }[]>`select tablename from pg_tables where schemaname = 'public'`;
    if (rows.length) await sql.unsafe(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
  } finally {
    await sql.end();
  }
}
