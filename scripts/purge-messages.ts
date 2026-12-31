// Supprime les messages de contact au-delà de la durée de conservation (paramètres du site, 12 mois par défaut).
// À planifier (cron, tâche planifiée de l'hébergeur) : npm run maintenance:purge
import "./load-env"; // charge .env avant tout autre import
import { closeDb } from "../src/lib/db";
import { getSettings } from "../src/lib/content/queries";
import { purgeOldMessages } from "../src/lib/maintenance";

async function main() {
  try {
    const settings = await getSettings();
    const n = await purgeOldMessages(settings?.privacyRetentionMonths ?? 12);
    console.log(`${n} message(s) supprimé(s).`);
  } catch (err) {
    console.error("Échec de la purge :", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    await closeDb();
  }
}

void main();
