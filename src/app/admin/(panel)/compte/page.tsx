/**
 * Compte administrateur : activation de la double authentification par e-mail et changement de
 * mot de passe.
 */
import { eq } from "drizzle-orm";
import AdminForm from "@/components/admin/AdminForm";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { adminUsers } from "@/lib/db/schema";
import { isSmtpConfigured } from "@/lib/mail";
import { changePasswordAction, setMfaAction } from "../../actions";

export const metadata = { title: "Mon compte" };

export default async function AccountPage() {
  const session = await requireAdmin();
  const [user] = await getDb().select().from(adminUsers).where(eq(adminUsers.id, session.userId)).limit(1);
  const smtp = isSmtpConfigured();
  return (
    <>
      <PageHeader title="Mon compte" />
      <p className="mb-8">
        Connecté en tant que <strong>{session.email}</strong>.
      </p>

      <section aria-labelledby="mfa" className="mb-10 max-w-xl">
        <h2 id="mfa" className="text-lg font-bold mb-2">
          Double authentification par e-mail
        </h2>
        <p className="text-sm mb-4">
          À chaque connexion, un code à 6 chiffres est envoyé à votre adresse. {smtp ? "" : "L'envoi d'e-mails n'est pas configuré (variables SMTP_*) : l'activation est impossible pour l'instant."}
        </p>
        <AdminForm
          action={setMfaAction}
          csrf={session.csrfToken}
          fields={[
            { type: "checkbox", name: "mfa", label: "Exiger un code par e-mail à la connexion", value: user?.mfaEnabled ? "on" : "" },
            { type: "password", name: "password", label: "Mot de passe actuel (confirmation)", required: true, autoComplete: "current-password" },
          ]}
        />
      </section>

      <section aria-labelledby="pwd" className="max-w-xl">
        <h2 id="pwd" className="text-lg font-bold mb-2">
          Changer le mot de passe
        </h2>
        <p className="text-sm mb-4">Toutes vos sessions seront fermées : vous devrez vous reconnecter.</p>
        <AdminForm
          action={changePasswordAction}
          csrf={session.csrfToken}
          submitLabel="Changer le mot de passe"
          fields={[
            { type: "password", name: "currentPassword", label: "Mot de passe actuel", required: true, autoComplete: "current-password" },
            { type: "password", name: "newPassword", label: "Nouveau mot de passe", required: true, autoComplete: "new-password", hint: "12 caractères minimum, 3 types de caractères." },
            { type: "password", name: "confirmPassword", label: "Confirmation", required: true, autoComplete: "new-password" },
          ]}
        />
      </section>
    </>
  );
}
