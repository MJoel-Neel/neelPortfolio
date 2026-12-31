/**
 * Active ou désactive la double authentification d'un compte depuis le serveur.
 * Utile si le SMTP est cassé et que l'administrateur ne peut plus se connecter :
 *   npm run admin:mfa -- off votre@email.fr
 */
import "./load-env"; // charge .env avant tout autre import
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/lib/db";
import { adminUsers } from "../src/lib/db/schema";

async function main() {
  const [mode, emailRaw] = process.argv.slice(2);
  if ((mode !== "on" && mode !== "off") || !emailRaw) {
    console.error("Usage : npm run admin:mfa -- <on|off> <email>");
    process.exitCode = 1;
    return;
  }
  const rows = await getDb()
    .update(adminUsers)
    .set({ mfaEnabled: mode === "on" })
    .where(eq(adminUsers.email, emailRaw.trim().toLowerCase()))
    .returning({ email: adminUsers.email });
  console.log(rows.length ? `Double authentification ${mode === "on" ? "activée" : "désactivée"} pour ${rows[0].email}.` : "Aucun compte avec cet e-mail.");
}

main()
  .catch((e) => {
    console.error("Erreur :", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
