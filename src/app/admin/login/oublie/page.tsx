/**
 * Page « mot de passe oublié » : demande d'un lien de réinitialisation par e-mail.
 */
import Link from "next/link";
import AdminForm from "@/components/admin/AdminForm";
import { forgotPasswordAction } from "../../actions";
import { cardVariants } from "@/components/ui/card";

export const metadata = { title: "Mot de passe oublié" };

export default function ForgotPage() {
  return (
    <main id="contenu" className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-16">
      <h1 className="mb-2 text-3xl">Mot de passe oublié</h1>
      <p className="mb-6 text-sm">Indiquez l&apos;e-mail du compte administrateur : un lien de réinitialisation à usage unique vous sera envoyé.</p>
      <div className={cardVariants("p-6")}>
        <AdminForm action={forgotPasswordAction} submitLabel="Envoyer le lien" fields={[{ type: "email", name: "email", label: "E-mail", required: true, autoComplete: "username" }]} />
      </div>
      <p className="mt-4 text-sm">
        <Link href="/admin/login" className="link">
          Retour à la connexion
        </Link>
      </p>
    </main>
  );
}
