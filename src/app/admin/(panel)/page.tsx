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
  const cards: [string, string, string][] = [
    ["Projets", `${s.projects.published} publié(s) · ${s.projects.drafts} brouillon(s)`, "/admin/projets"],
    ["Compétences", `${s.skills} publiée(s)`, "/admin/competences"],
    ["Parcours", `${s.experiences} publié(s)`, "/admin/parcours"],
    ["Veille", `${s.veille.published} publiée(s) · ${s.veille.drafts} brouillon(s)`, "/admin/veille"],
    ["Blog", `${s.posts.published} publié(s) · ${s.posts.drafts} brouillon(s)`, "/admin/blog"],
    ["Messages", `${s.unread} non lu(s)`, "/admin/messages"],
  ];
  return (
    <>
      <PageHeader title="Tableau de bord" />
      {s.warnings.length > 0 && (
        <section aria-labelledby="warn" className={cardVariants("p-4 mb-6")} style={{ borderColor: "var(--link)" }}>
          <h2 id="warn" className="font-bold mb-2">
            À compléter
          </h2>
          <ul className="list-disc pl-5 text-sm space-y-1">
            {s.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </section>
      )}
      <p className="mb-6 text-sm">
        <a className="link" href="/admin/export" download>
          Exporter toutes mes données (JSON)
        </a>{" "}
        — fichier de sauvegarde sans mot de passe ni donnée technique sensible.
      </p>
      <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {cards.map(([t, d, href]) => (
          <li key={href}>
            <Link href={href} className={cardVariants("p-5 block hover:border-link")}>
              <span className="font-bold block">{t}</span>
              <span className="text-sm" style={{ color: "var(--muted-foreground)" }}>
                {d}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
