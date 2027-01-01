import Link from "next/link";
import AdminForm from "@/components/admin/AdminForm";
import { isResetTokenValid } from "@/lib/auth/challenges";
import { resetPasswordAction } from "../../actions";
import { cardVariants } from "@/components/ui/card";

// Le jeton est dans l'URL : on empêche qu'il soit transmis en en-tête Referer.
export const metadata = { title: "Nouveau mot de passe", referrer: "no-referrer" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const valid = await isResetTokenValid(token);
  return (
    <main id="contenu" className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-16">
      <h1 className="mb-6 text-3xl">Nouveau mot de passe</h1>
      {valid ? (
        <div className={cardVariants("p-6")}>
          <AdminForm
            action={resetPasswordAction}
            submitLabel="Enregistrer le mot de passe"
            hidden={{ token }}
            fields={[
              { type: "password", name: "newPassword", label: "Nouveau mot de passe", required: true, autoComplete: "new-password", hint: "12 caractères minimum, avec au moins 3 types de caractères (minuscules, majuscules, chiffres, symboles)." },
              { type: "password", name: "confirmPassword", label: "Confirmation", required: true, autoComplete: "new-password" },
            ]}
          />
        </div>
      ) : (
        <p role="alert">
          Ce lien est invalide ou a expiré.{" "}
          <Link href="/admin/login/oublie" className="link">
            Faire une nouvelle demande
          </Link>
        </p>
      )}
    </main>
  );
}
