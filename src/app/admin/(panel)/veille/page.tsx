/**
 * Liste des entrées de veille du dashboard.
 */
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { pagedVeille } from "@/lib/admin/lists";
import AdminList from "@/components/admin/AdminList";
import { PageHeader, StatusBadge } from "@/components/admin/ui";

export const metadata = { title: "Veille" };

type SP = { q?: string; status?: string; page?: string; fait?: string; ignores?: string };

export default async function VeilleAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  const session = await requireAdmin();
  const sp = await searchParams;
  const list = await pagedVeille({ q: sp.q, status: sp.status, page: Number(sp.page) });
  return (
    <>
      <PageHeader title="Veille technologique" action={[{ href: "/admin/veille/nouveau", label: "Nouvelle entrée" }]} />
      <AdminList
        kind="veille"
        basePath="/admin/veille"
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
        empty="Aucune entrée. Chaque entrée exige une source datée (URL) et votre synthèse personnelle."
        rows={list.rows.map((v) => ({
          id: v.id,
          content: (
            <>
              <Link href={`/admin/veille/${v.id}`} className="link">
                {v.title} <span style={{ color: "var(--muted-foreground)" }}>· {v.publishedOn}</span>
              </Link>
              <StatusBadge status={v.status} />
            </>
          ),
        }))}
      />
    </>
  );
}
