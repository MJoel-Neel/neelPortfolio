/**
 * Création / modification d'une entrée de veille (source et date obligatoires).
 */
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { veilleEntries } from "@/lib/db/schema";
import AdminForm, { type FieldDef } from "@/components/admin/AdminForm";
import { DeleteForm, PageHeader, statusOptions } from "@/components/admin/ui";
import { saveVeilleAction } from "../../../actions";

export const metadata = { title: "Entrée de veille" };

export default async function VeilleEdit({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  const { id } = await params;
  const isNew = id === "nouveau";
  if (!isNew && !z.uuid().safeParse(id).success) notFound();
  const [v] = isNew ? [] : await getDb().select().from(veilleEntries).where(eq(veilleEntries.id, id)).limit(1);
  if (!isNew && !v) notFound();
  const fields: FieldDef[] = [
    { type: "text", name: "title", label: "Titre", required: true, value: v?.title ?? "" },
    { type: "text", name: "sourceName", label: "Nom de la source", required: true, value: v?.sourceName ?? "" },
    { type: "url", name: "sourceUrl", label: "URL de la source", required: true, value: v?.sourceUrl ?? "" },
    { type: "date", name: "publishedOn", label: "Date de la source", required: true, value: v?.publishedOn ?? "" },
    { type: "text", name: "category", label: "Catégorie", value: v?.category ?? "" },
    { type: "textarea", name: "summary", label: "Votre synthèse (20 caractères min. pour publier)", rows: 6, value: v?.summary ?? "" },
    { type: "select", name: "status", label: "Statut", options: statusOptions, value: v?.status ?? "draft" },
  ];
  return (
    <>
      <PageHeader title={isNew ? "Nouvelle entrée de veille" : v!.title} />
      <AdminForm action={saveVeilleAction} fields={fields} csrf={session.csrfToken} hidden={isNew ? undefined : { _id: id }} />
      {v && (
        <div className="mt-10 pt-6 border-t" style={{ borderColor: "var(--border)" }}>
          <DeleteForm kind="veille" id={v.id} csrf={session.csrfToken} message="Supprimer cette entrée ?" />
        </div>
      )}
    </>
  );
}
