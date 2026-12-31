/**
 * Liste des compétences du dashboard.
 */
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { pagedSkills } from "@/lib/admin/lists";
import AdminList from "@/components/admin/AdminList";
import { PageHeader, StatusBadge } from "@/components/admin/ui";

export const metadata = { title: "Compétences" };

type SP = { q?: string; status?: string; page?: string; fait?: string; ignores?: string };

export default async function SkillsAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  const session = await requireAdmin();
  const sp = await searchParams;
  const list = await pagedSkills({ q: sp.q, status: sp.status, page: Number(sp.page) });
  return (
    <>
      <PageHeader title="Compétences" action={[{ href: "/admin/competences/nouveau", label: "Nouvelle compétence" }]} />
      <AdminList
        kind="competence"
        basePath="/admin/competences"
        csrf={session.csrfToken}
        total={list.total}
        page={list.page}
        pages={list.pages}
        q={sp.q}
        status={sp.status}
        flash={sp}
        filters={[
          { value: "published", label: "Publiées" },
          { value: "draft", label: "Brouillons" },
        ]}
        rows={list.rows.map((s) => ({
          id: s.id,
          content: (
            <>
              <Link href={`/admin/competences/${s.id}`} className="link">
                {s.name} <span style={{ color: "var(--muted-foreground)" }}>· {s.category}</span>
              </Link>
              <StatusBadge status={s.status} />
            </>
          ),
        }))}
      />
    </>
  );
}
