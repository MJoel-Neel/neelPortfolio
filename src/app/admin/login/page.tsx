/**
 * Page de connexion à l'administration (étape 1).
 */
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import LoginForm from "@/components/admin/LoginForm";
import { Notice } from "@/components/admin/ui";
import { cardVariants } from "@/components/ui/card";

export const metadata = { title: "Connexion" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reinitialise?: string; modifie?: string }> }) {
  if (await getSession()) redirect("/admin");
  const sp = await searchParams;
  return (
    <main id="contenu" className="mx-auto max-w-sm px-4 py-20">
      <h1 className="text-2xl font-bold mb-6">Connexion à l&apos;administration</h1>
      {sp.reinitialise && <Notice>Mot de passe réinitialisé. Vous pouvez vous connecter.</Notice>}
      {sp.modifie && <Notice>Mot de passe modifié : reconnectez-vous.</Notice>}
      <div className={cardVariants("p-6")}>
        <LoginForm />
      </div>
      <p className="mt-4 text-sm">
        <Link href="/admin/login/oublie" className="link">
          Mot de passe oublié ?
        </Link>
      </p>
    </main>
  );
}
