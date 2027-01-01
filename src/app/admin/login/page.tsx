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
    <main id="contenu" className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-16">
      <h1 className="mb-6 text-3xl">Connexion à l&apos;administration</h1>
      {sp.reinitialise && <Notice>Mot de passe réinitialisé. Vous pouvez vous connecter.</Notice>}
      {sp.modifie && <Notice>Mot de passe modifié : reconnectez-vous.</Notice>}
      <div className={cardVariants("p-8 shadow-md")}>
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
