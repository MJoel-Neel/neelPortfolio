/**
 * Gabarit des pages protégées du dashboard : exige une session valide (requireAdmin, vérifiée
 * en base) puis affiche le menu.
 */
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { logoutAction } from "../actions";
import { buttonVariants } from "@/components/ui/button";

const NAV = [
  ["/admin", "Tableau de bord"],
  ["/admin/projets", "Projets"],
  ["/admin/competences", "Compétences"],
  ["/admin/parcours", "Parcours"],
  ["/admin/veille", "Veille"],
  ["/admin/blog", "Blog"],
  ["/admin/cv", "CV"],
  ["/admin/messages", "Messages"],
  ["/admin/parametres", "Paramètres"],
  ["/admin/compte", "Mon compte"],
] as const;

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 lg:grid lg:grid-cols-[14rem_1fr] lg:gap-8">
      <aside className="mb-6 lg:mb-0">
        <p className="font-bold mb-1">Administration</p>
        <p className="text-sm break-all mb-4" style={{ color: "var(--muted-foreground)" }}>
          {session.email}
        </p>
        <nav aria-label="Administration">
          <ul className="flex flex-wrap lg:flex-col gap-1">
            {NAV.map(([href, label]) => (
              <li key={href}>
                <Link href={href} className={buttonVariants({ variant: "outline", size: "sm", className: "w-full justify-start" })}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex lg:flex-col gap-2 mt-4">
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
      <main id="contenu" tabIndex={-1} className="min-w-0">
        {children}
      </main>
    </div>
  );
}
