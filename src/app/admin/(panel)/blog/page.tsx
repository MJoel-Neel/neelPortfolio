/**
 * Liste des articles du dashboard.
 */
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { pagedPosts } from "@/lib/admin/lists";
import AdminList from "@/components/admin/AdminList";
import { PageHeader, StatusBadge } from "@/components/admin/ui";

export const metadata = { title: "Blog" };

type SP = { q?: string; status?: string; page?: string; fait?: string; ignores?: string };

export default async function PostsAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  const session = await requireAdmin();
  const sp = await searchParams;
  const list = await pagedPosts({ q: sp.q, status: sp.status, page: Number(sp.page) });
  return (
    <>
      <PageHeader title="Blog" action={[{ href: "/admin/blog/nouveau", label: "Nouvel article" }]} />
      <AdminList
        kind="article"
        basePath="/admin/blog"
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
        ]}
        empty="Aucun article."
        rows={list.rows.map((p) => ({
          id: p.id,
          content: (
            <>
              <Link href={`/admin/blog/${p.id}`} className="link">
                {p.title}
              </Link>
              <StatusBadge status={p.status} />
            </>
          ),
        }))}
      />
    </>
  );
}
