/**
 * Création / modification d'une compétence, avec les projets qui la prouvent.
 */
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminProjects, adminSkillDetail } from "@/lib/admin/queries";
import AdminForm, { type FieldDef } from "@/components/admin/AdminForm";
import { DeleteForm, PageHeader, statusOptions } from "@/components/admin/ui";
import { saveSkillAction } from "../../../actions";

export const metadata = { title: "Compétence" };

export default async function SkillEdit({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  const { id } = await params;
  const isNew = id === "nouveau";
  if (!isNew && !z.uuid().safeParse(id).success) notFound();
  const d = isNew ? null : await adminSkillDetail(id);
  if (!isNew && !d) notFound();
  const projects = await adminProjects();
  const s = d?.s;
  const fields: FieldDef[] = [
    { type: "text", name: "name", label: "Nom", required: true, value: s?.name ?? "" },
    { type: "text", name: "category", label: "Catégorie", required: true, value: s?.category ?? "", hint: "Ex. Front-end, Back-end, Outils…" },
    {
      type: "select",
      name: "level",
      label: "Niveau",
      value: s?.level ?? "",
      options: [
        { value: "", label: "Non précisé" },
        { value: "debutant", label: "Débutant" },
        { value: "intermediaire", label: "Intermédiaire" },
        { value: "avance", label: "Avancé" },
      ],
    },
    { type: "text", name: "icon", label: "Icône", value: s?.icon ?? "", hint: "Nom d'un fichier de public/icons sans extension (ex. react). Optionnel." },
    { type: "select", name: "status", label: "Statut", options: statusOptions, value: s?.status ?? "draft" },
    { type: "number", name: "sortOrder", label: "Ordre", value: String(s?.sortOrder ?? 100) },
    { type: "checks", name: "projectIds", label: "Projets qui le prouvent", options: projects.map((p) => ({ value: p.id, label: p.title })), value: d?.projectIds ?? [] },
  ];
  return (
    <>
      <PageHeader title={isNew ? "Nouvelle compétence" : s!.name} />
      <AdminForm action={saveSkillAction} fields={fields} csrf={session.csrfToken} hidden={isNew ? undefined : { _id: id }} />
      {s && (
        <div className="mt-10 pt-6 border-t" style={{ borderColor: "var(--border)" }}>
          <DeleteForm kind="competence" id={s.id} csrf={session.csrfToken} message="Supprimer cette compétence ?" />
        </div>
      )}
    </>
  );
}
