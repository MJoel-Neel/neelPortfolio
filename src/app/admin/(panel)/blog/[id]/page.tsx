/**
 * Création / modification d'un article de blog (Markdown, image, étiquettes, statut).
 */
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { media, posts } from "@/lib/db/schema";
import AdminForm, { type FieldDef } from "@/components/admin/AdminForm";
import { DeleteForm, Notice, PageHeader, statusOptions } from "@/components/admin/ui";
import { savePostAction } from "../../../actions";

export const metadata = { title: "Article" };

export default async function PostEdit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cree?: string }> }) {
  const session = await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const isNew = id === "nouveau";
  if (!isNew && !z.uuid().safeParse(id).success) notFound();
  const db = getDb();
  const [p] = isNew ? [] : await db.select().from(posts).where(eq(posts.id, id)).limit(1);
  if (!isNew && !p) notFound();
  const [cover] = p?.coverMediaId ? await db.select().from(media).where(eq(media.id, p.coverMediaId)).limit(1) : [];
  const fields: FieldDef[] = [
    { type: "text", name: "title", label: "Titre", required: true, value: p?.title ?? "" },
    { type: "text", name: "slug", label: "Slug", value: p?.slug ?? "", hint: "Vide = généré depuis le titre." },
    { type: "textarea", name: "excerpt", label: "Extrait", rows: 3, value: p?.excerpt ?? "", maxLength: 300 },
    { type: "markdown", name: "content", label: "Contenu (Markdown)", value: p?.content ?? "", rows: 20 },
    { type: "text", name: "tags", label: "Étiquettes", value: (p?.tags ?? []).join(", ") },
    { type: "file", name: "cover", label: "Image d'illustration", accept: "image/jpeg,image/png,image/webp,image/avif", current: cover ? { src: cover.url, alt: cover.alt } : undefined },
    { type: "text", name: "coverAlt", label: "Texte alternatif de l'image", value: cover?.alt ?? "" },
    { type: "checkbox", name: "removeCover", label: "Retirer l'image" },
    { type: "select", name: "status", label: "Statut", options: statusOptions, value: p?.status ?? "draft" },
    { type: "date", name: "publishedOn", label: "Date de publication (optionnel)", value: p?.publishedAt ? p.publishedAt.toISOString().slice(0, 10) : "" },
  ];
  return (
    <>
      <PageHeader title={isNew ? "Nouvel article" : p!.title} />
      {sp.cree && <Notice>Article créé.</Notice>}
      <AdminForm action={savePostAction} fields={fields} csrf={session.csrfToken} hidden={isNew ? undefined : { _id: id }} />
      {p && (
        <div className="mt-10 pt-6 border-t" style={{ borderColor: "var(--border)" }}>
          <DeleteForm kind="article" id={p.id} csrf={session.csrfToken} message="Supprimer cet article ?" />
        </div>
      )}
    </>
  );
}
