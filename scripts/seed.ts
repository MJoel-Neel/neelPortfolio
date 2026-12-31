// Importe dans PostgreSQL le contenu de l'ancien site. Idempotent : peut être relancé sans risque.
import "./load-env"; // charge .env avant tout autre import
import path from "node:path";
import { closeDb } from "../src/lib/db";
import { runSeed } from "../src/lib/seed";

async function main() {
  try {
    const report = await runSeed({ cvPath: path.resolve("legacy/assets/cv/neelCV.pdf") });
    console.log("Seed terminé :", report);
  } catch (err) {
    console.error("Échec du seed :", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    await closeDb();
  }
}

void main();
