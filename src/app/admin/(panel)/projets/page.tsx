/**
 * Liste des projets du dashboard (recherche, filtres, actions en lot).
 */
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { pagedProjects } from "@/lib/admin/lists";
import AdminList from "@/components/admin/AdminList";
import { PageHeader, StatusBadge } from "@/components/admin/ui";

export const metadata = { title: "Projets" };

type SP = { q?: string; status?: string; page?: string; fait?: string; ignores?: string };

export default async function ProjectsAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  const session = await requireAdmin();
  const sp = await searchParams;
  const list = await pagedProjects({ q: sp.q, status: sp.status, page: Number(sp.page) });
  return (
    <>
      <PageHeader title="Projets" action={[{ href: "/admin/projets/nouveau", label: "Nouveau projet" }, { href: "/admin/projets/import", label: "Importer (JSON IA)" }]} />
      <AdminList
        kind="projet"
        basePath="/admin/projets"
        csrf={session.csrfToken}
        total={list.total}
        page={list.page}
        pages={list.pages}
        q={sp.q}
        status={sp.status}
        flash={sp}
        filters={[
          { value: "published", label: "Publiés" },
          { value: "draft", label: "Brouillons" },
          { value: "featured", label: "À la une" },
        ]}
        empty="Aucun projet ne correspond."
        rows={list.rows.map((p) => ({
          id: p.id,
          content: (
            <>
              <div className="min-w-0">
                <Link href={`/admin/projets/${p.id}`} className="font-medium hover:text-link hover:underline underline-offset-4">
                  {p.title}
                </Link>
                <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>
                  /projets/{p.slug}
                  {p.reviewNotes ? " · à relire" : ""}
                </p>
              </div>
              <StatusBadge status={p.status} featured={p.featured} />
            </>
          ),
        }))}
      />
    </>
  );
}
