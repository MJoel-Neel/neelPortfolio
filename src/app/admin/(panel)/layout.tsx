/**
 * Gabarit des pages protégées du dashboard : exige une session valide (requireAdmin, vérifiée
 * en base) puis affiche le menu.
 */
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { logoutAction } from "../actions";
import { buttonVariants } from "@/components/ui/button";
import AdminNav from "@/components/admin/AdminNav";

const NAV = [
  { href: "/admin", label: "Tableau de bord" },
  { href: "/admin/projets", label: "Projets" },
  { href: "/admin/competences", label: "Compétences" },
  { href: "/admin/parcours", label: "Parcours" },
  { href: "/admin/veille", label: "Veille" },
  { href: "/admin/blog", label: "Blog" },
  { href: "/admin/cv", label: "CV" },
  { href: "/admin/messages", label: "Messages" },
  { href: "/admin/parametres", label: "Paramètres" },
  { href: "/admin/compte", label: "Mon compte" },
] as const;

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_1fr]">
      {/* Barre latérale : fixe sur grand écran, empilée au-dessus du contenu sur mobile. */}
      <aside className="border-b border-border bg-card px-4 py-5 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <p className="font-display text-2xl">Administration</p>
        <p className="mb-5 break-all text-xs text-muted-foreground">{session.email}</p>
        <AdminNav items={NAV} />
        <div className="mt-6 flex flex-col items-start gap-3 border-t border-border pt-4">
          <Link href="/" className="link text-sm" target="_blank" rel="noopener noreferrer">
            Voir le site<span className="sr-only"> (nouvel onglet)</span>
          </Link>
          <form action={logoutAction}>
            <input type="hidden" name="_csrf" value={session.csrfToken} />
            <button type="submit" className={buttonVariants({ variant: "outline", size: "sm" })}>
              Se déconnecter
            </button>
          </form>
        </div>
      </aside>
      <main id="contenu" tabIndex={-1} className="min-w-0 px-4 py-10 sm:px-8 lg:px-14">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
