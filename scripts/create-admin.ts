// Crée ou met à jour le compte administrateur.
// Usage : ADMIN_EMAIL=moi@exemple.fr ADMIN_PASSWORD='...' npm run admin:create
// Sans variables, l'e-mail et le mot de passe sont demandés dans le terminal.
import "./load-env"; // charge .env avant tout autre import
import { createInterface } from "node:readline/promises";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/lib/db";
import { adminUsers } from "../src/lib/db/schema";
import { hashPassword, validatePasswordStrength } from "../src/lib/auth/password";
import { deleteUserSessions } from "../src/lib/auth/session-core";
import { z } from "zod";
import { isSmtpConfigured } from "../src/lib/mail";

async function ask(question: string, silent = false): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  if (silent) {
    // Masque la saisie du mot de passe.
    (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => {
      if (s.includes(question)) process.stdout.write(s);
    };
  }
  const answer = await rl.question(question);
  rl.close();
  if (silent) process.stdout.write("\n");
  return answer;
}

async function main() {
  try {
    const email = (process.env.ADMIN_EMAIL ?? (await ask("E-mail administrateur : "))).trim().toLowerCase();
    if (!z.email().safeParse(email).success) throw new Error("Adresse e-mail invalide.");
    const password = process.env.ADMIN_PASSWORD ?? (await ask("Mot de passe (12 caractères minimum) : ", true));
    const weak = validatePasswordStrength(password);
    if (weak) throw new Error(weak);

    const db = getDb();
    const passwordHash = await hashPassword(password);
    const [existing] = await db.select({ id: adminUsers.id }).from(adminUsers).where(eq(adminUsers.email, email)).limit(1);
    if (existing) {
      await db.update(adminUsers).set({ passwordHash }).where(eq(adminUsers.id, existing.id));
      await deleteUserSessions(existing.id); // toutes les sessions ouvertes sont révoquées
      console.log(`Mot de passe mis à jour pour ${email} (sessions précédentes révoquées).`);
    } else {
      // Double authentification par e-mail activée d'office si le SMTP est configuré (désactivable avec ADMIN_MFA=0).
      const mfaEnabled = isSmtpConfigured() && process.env.ADMIN_MFA !== "0";
      await db.insert(adminUsers).values({ email, passwordHash, mfaEnabled });
      console.log(`Compte administrateur créé : ${email}`);
      console.log(mfaEnabled ? "Double authentification par e-mail : activée." : "Double authentification par e-mail : désactivée (SMTP non configuré). Activez-la ensuite dans Admin → Mon compte.");
    }
  } catch (err) {
    console.error("Erreur :", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    await closeDb();
  }
}

void main();
