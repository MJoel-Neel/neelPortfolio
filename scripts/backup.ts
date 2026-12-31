/**
 * Sauvegarde automatisable du contenu : `npm run backup`.
 *
 * Crée un dossier daté dans BACKUP_DIR (défaut ./backups) contenant :
 *  - content.json     : export de tout le contenu (voir src/lib/admin/export.ts) ;
 *  - uploads.tar.gz   : copie des fichiers téléversés (STORAGE_DRIVER=local uniquement).
 * Les sauvegardes les plus anciennes sont supprimées (BACKUP_KEEP, défaut 14).
 *
 * Planifier avec cron, par exemple chaque nuit à 3 h :
 *   0 3 * * * cd /chemin/du/projet && npm run backup >> backups/backup.log 2>&1
 * Ce script ne remplace PAS une sauvegarde complète de la base (pg_dump) : voir docs/CONFIGURATION.md.
 */
import "./load-env"; // charge .env avant tout autre import
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildExport } from "../src/lib/admin/export";
import { closeDb } from "../src/lib/db";
import { getEnv } from "../src/lib/env";

async function main() {
  const env = getEnv();
  const root = path.resolve(process.env.BACKUP_DIR ?? "./backups");
  const keep = Math.max(1, Number(process.env.BACKUP_KEEP ?? 14) || 14);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dir = path.join(root, stamp);
  await mkdir(dir, { recursive: true });

  await writeFile(path.join(dir, "content.json"), JSON.stringify(await buildExport(), null, 2));
  console.log(`Contenu exporté : ${path.join(dir, "content.json")}`);

  if (env.STORAGE_DRIVER === "local") {
    const uploads = path.resolve(env.UPLOAD_DIR);
    if (existsSync(uploads)) {
      // Arguments passés en tableau (pas de shell) : aucun risque d'injection via les chemins.
      execFileSync("tar", ["-czf", path.join(dir, "uploads.tar.gz"), "-C", path.dirname(uploads), path.basename(uploads)]);
      console.log("Fichiers téléversés archivés : uploads.tar.gz");
    }
  } else {
    console.log("Stockage S3/R2 : activez le versionnage / la réplication du bucket (fichiers non copiés ici).");
  }

  // Rotation : on ne garde que les BACKUP_KEEP dossiers datés les plus récents.
  const all = (await readdir(root, { withFileTypes: true })).filter((d) => d.isDirectory() && /^\d{4}-\d{2}-\d{2}T/.test(d.name)).map((d) => d.name).sort();
  for (const old of all.slice(0, Math.max(0, all.length - keep))) {
    await rm(path.join(root, old), { recursive: true, force: true });
    console.log(`Ancienne sauvegarde supprimée : ${old}`);
  }
}

main()
  .catch((e) => {
    console.error("Sauvegarde échouée :", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
