/**
 * Messages reçus par le formulaire de contact (conservés même si l'e-mail n'a pas pu partir).
 */
import { requireAdmin } from "@/lib/auth/session";
import { pagedMessages } from "@/lib/admin/lists";
import AdminList from "@/components/admin/AdminList";
import { PageHeader } from "@/components/admin/ui";
import { formatDateFr } from "@/lib/utils/text";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Messages" };

const STATUS = { sent: "E-mail envoyé", failed: "Envoi e-mail échoué (message conservé)", pending: "En attente d'envoi" } as const;
type SP = { q?: string; status?: string; page?: string; fait?: string; ignores?: string };

export default async function MessagesAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  const session = await requireAdmin();
  const sp = await searchParams;
  const list = await pagedMessages({ q: sp.q, status: sp.status, page: Number(sp.page) });
  return (
    <>
      <PageHeader title="Messages reçus" />
      <AdminList
        kind="message"
        basePath="/admin/messages"
        csrf={session.csrfToken}
        total={list.total}
        page={list.page}
        pages={list.pages}
        q={sp.q}
        status={sp.status}
        flash={sp}
        filters={[{ value: "unread", label: "Non lus" }]}
        empty="Aucun message."
        rows={list.rows.map((m) => ({
          id: m.id,
          content: (
            <details className="w-full">
              <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  {m.subject} {!m.readAt && <Badge>Non lu</Badge>}
                </span>
                <span className="text-sm" style={{ color: "var(--muted-foreground)" }}>
                  {[m.firstName, m.name].filter(Boolean).join(" ")} · {formatDateFr(m.createdAt)}
                </span>
              </summary>
              <p className="text-sm mt-2">
                <a className="link" href={`mailto:${m.email}`}>
                  {m.email}
                </a>{" "}
                · {STATUS[m.status]}
              </p>
              <p className="mt-3 whitespace-pre-wrap break-words">{m.message}</p>
            </details>
          ),
        }))}
      />
    </>
  );
}
