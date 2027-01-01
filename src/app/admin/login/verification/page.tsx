import Link from "next/link";
import { redirect } from "next/navigation";
import AdminForm from "@/components/admin/AdminForm";
import { getMfaCookie, getSession } from "@/lib/auth/session";
import { verifyMfaAction } from "../../actions";
import { cardVariants } from "@/components/ui/card";

export const metadata = { title: "Vérification en deux étapes", referrer: "no-referrer" };

/** Étape 2 : saisie du code à 6 chiffres reçu par e-mail. Sans défi en cours, retour à la connexion. */
export default async function VerificationPage() {
  if (await getSession()) redirect("/admin");
  if (!(await getMfaCookie())) redirect("/admin/login");
  return (
    <main id="contenu" className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-16">
      <h1 className="mb-2 text-3xl">Vérification en deux étapes</h1>
      <p className="mb-6 text-sm">Saisissez le code à 6 chiffres envoyé à votre adresse e-mail (valable 10 minutes).</p>
      <div className={cardVariants("p-6")}>
        <AdminForm
          action={verifyMfaAction}
          submitLabel="Valider"
          fields={[{ type: "text", name: "code", label: "Code de vérification", required: true, autoComplete: "one-time-code", maxLength: 12 }]}
        />
      </div>
      <p className="mt-4 text-sm">
        <Link href="/admin/login" className="link">
          Recommencer la connexion
        </Link>
      </p>
    </main>
  );
}
