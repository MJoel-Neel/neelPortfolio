/**
 * Création / modification d'une étape du parcours (formation ou expérience).
 */
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { experiences } from "@/lib/db/schema";
import AdminForm, { type FieldDef } from "@/components/admin/AdminForm";
import { DeleteForm, PageHeader, statusOptions } from "@/components/admin/ui";
import { saveExperienceAction } from "../../../actions";

export const metadata = { title: "Étape du parcours" };

export default async function ExperienceEdit({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  const { id } = await params;
  const isNew = id === "nouveau";
  if (!isNew && !z.uuid().safeParse(id).success) notFound();
  const [e] = isNew ? [] : await getDb().select().from(experiences).where(eq(experiences.id, id)).limit(1);
  if (!isNew && !e) notFound();
  const fields: FieldDef[] = [
    { type: "select", name: "kind", label: "Type", value: e?.kind ?? "formation", options: [{ value: "formation", label: "Formation" }, { value: "experience", label: "Expérience professionnelle / stage" }] },
    { type: "text", name: "title", label: "Intitulé", required: true, value: e?.title ?? "" },
    { type: "text", name: "organization", label: "Organisme", value: e?.organization ?? "" },
    { type: "text", name: "location", label: "Lieu", value: e?.location ?? "" },
    { type: "text", name: "periodLabel", label: "Période (texte affiché)", required: true, value: e?.periodLabel ?? "", hint: "Ex. 2024 – 2026. Vérifiez les dates : aucune n'est inventée." },
    { type: "checkbox", name: "isCurrent", label: "En cours", value: e?.isCurrent ? "on" : "" },
    { type: "textarea", name: "missions", label: "Missions / points clés", rows: 5, value: (e?.missions ?? []).join("\n"), hint: "Une ligne par point." },
    { type: "select", name: "status", label: "Statut", options: statusOptions, value: e?.status ?? "draft" },
    { type: "number", name: "sortOrder", label: "Ordre", value: String(e?.sortOrder ?? 100) },
  ];
  return (
    <>
      <PageHeader title={isNew ? "Nouvelle étape" : e!.title} />
      <AdminForm action={saveExperienceAction} fields={fields} csrf={session.csrfToken} hidden={isNew ? undefined : { _id: id }} />
      {e && (
        <div className="mt-10 pt-6 border-t" style={{ borderColor: "var(--border)" }}>
          <DeleteForm kind="parcours" id={e.id} csrf={session.csrfToken} message="Supprimer cette étape ?" />
        </div>
      )}
    </>
  );
}
