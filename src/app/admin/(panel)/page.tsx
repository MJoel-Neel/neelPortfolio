/**
 * Tableau de bord : compteurs et liste des points à compléter (mentions légales, CV actif…),
 * lien d'export.
 */
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { dashboardStats } from "@/lib/admin/queries";
import { PageHeader } from "@/components/admin/ui";
import { cardVariants } from "@/components/ui/card";

export const metadata = { title: "Tableau de bord" };

export default async function Dashboard() {
  await requireAdmin();
  const s = await dashboardStats();
  // [libellé, grand chiffre, détail, lien]
  const cards: [string, number, string, string][] = [
    ["Projets", s.projects.published, `${s.projects.drafts} brouillon(s)`, "/admin/projets"],
    ["Compétences", s.skills, "publiées", "/admin/competences"],
    ["Parcours", s.experiences, "publié(s)", "/admin/parcours"],
    ["Veille", s.veille.published, `${s.veille.drafts} brouillon(s)`, "/admin/veille"],
    ["Blog", s.posts.published, `${s.posts.drafts} brouillon(s)`, "/admin/blog"],
    ["Messages", s.unread, "non lu(s)", "/admin/messages"],
  ];
  return (
    <>
      <PageHeader title="Tableau de bord" subtitle="Vue d'ensemble de votre contenu." />
      {s.warnings.length > 0 && (
        <section aria-labelledby="warn" className="mb-8 rounded-2xl bg-primary/10 p-5">
          <h2 id="warn" className="mb-2 text-lg">
            À compléter
          </h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {s.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </section>
      )}
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(([t, n, d, href]) => (
          <li key={href}>
            <Link href={href} className={cardVariants("block p-6 transition-shadow hover:shadow-md")}>
              <span className="text-sm text-muted-foreground">{t}</span>
              <span className="mt-1 block font-display text-4xl">{n}</span>
              <span className="text-sm text-muted-foreground">{d}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-10 text-sm text-muted-foreground">
        <a className="link" href="/admin/export" download>
          Exporter toutes mes données (JSON)
        </a>{" "}
        — fichier de sauvegarde sans mot de passe ni donnée technique sensible.
      </p>
    </>
  );
}
