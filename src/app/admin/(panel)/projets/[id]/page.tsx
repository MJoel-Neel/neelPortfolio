/**
 * Création / modification d'un projet (id = « nouveau » pour créer). Décrit les champs et
 * délègue l'enregistrement à saveProjectAction.
 */
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { adminProjectDetail, adminSkills } from "@/lib/admin/queries";
import AdminForm, { type FieldDef } from "@/components/admin/AdminForm";
import { DeleteForm, Notice, PageHeader, statusOptions } from "@/components/admin/ui";
import { saveProjectAction } from "../../../actions";
import { z } from "zod";

export const metadata = { title: "Projet" };

export default async function ProjectEdit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cree?: string; importe?: string }> }) {
  const session = await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const isNew = id === "nouveau";
  if (!isNew && !z.uuid().safeParse(id).success) notFound();
  const detail = isNew ? null : await adminProjectDetail(id);
  if (!isNew && !detail) notFound();
  const p = detail?.p;
  const allSkills = await adminSkills();

  const fields: FieldDef[] = [
    { type: "heading", label: "Contenu" },
    { type: "text", name: "title", label: "Titre", required: true, value: p?.title ?? "", maxLength: 120 },
    { type: "text", name: "slug", label: "Slug (adresse)", value: p?.slug ?? "", hint: "Laissez vide pour le générer depuis le titre. Il apparaît dans l'URL /projets/…" },
    { type: "textarea", name: "summary", label: "Résumé (obligatoire pour publier)", value: p?.summary ?? "", rows: 3, maxLength: 220 },
    { type: "markdown", name: "description", label: "Description détaillée (Markdown)", value: p?.description ?? "" },
    { type: "text", name: "category", label: "Catégorie", value: p?.category ?? "", hint: "Ex. Web, Mobile, Backend…" },
    { type: "text", name: "role", label: "Rôle", value: p?.role ?? "" },
    { type: "text", name: "period", label: "Période", value: p?.period ?? "" },
    { type: "text", name: "technologies", label: "Technologies", value: (p?.technologies ?? []).join(", "), hint: "Séparées par des virgules." },
    { type: "url", name: "demoUrl", label: "Lien de démonstration", value: p?.demoUrl ?? "" },
    { type: "url", name: "repoUrl", label: "Lien du dépôt Git", value: p?.repoUrl ?? "" },
    { type: "heading", label: "Visuels" },
    { type: "file", name: "cover", label: "Image de couverture", accept: "image/jpeg,image/png,image/webp,image/avif", current: detail?.cover ? { src: detail.cover.url, alt: detail.cover.alt } : undefined, hint: "JPEG, PNG, WebP ou AVIF, 8 Mo max. Convertie en WebP." },
    { type: "text", name: "coverAlt", label: "Texte alternatif de la couverture", value: detail?.cover?.alt ?? "", hint: "Décrit l'image pour les lecteurs d'écran." },
    { type: "checkbox", name: "removeCover", label: "Retirer l'image de couverture" },
    { type: "files", name: "gallery", label: "Ajouter des captures à la galerie", accept: "image/jpeg,image/png,image/webp,image/avif" },
    ...(detail?.gallery.length
      ? ([{ type: "checks", name: "removeGallery", label: "Captures de la galerie à retirer", options: detail.gallery.map((g, i) => ({ value: g.id, label: `Capture ${i + 1}${g.alt ? ` — ${g.alt}` : ""}` })) }] as FieldDef[])
      : []),
    { type: "heading", label: "Compétences prouvées par ce projet" },
    { type: "checks", name: "skillIds", label: "Compétences", options: allSkills.map((s) => ({ value: s.id, label: `${s.name} (${s.category})` })), value: detail?.skillIds ?? [] },
    { type: "heading", label: "Publication" },
    { type: "select", name: "status", label: "Statut", options: statusOptions, value: p?.status ?? "draft" },
    { type: "checkbox", name: "featured", label: "Mettre à la une sur l'accueil", value: p?.featured ? "on" : "" },
    { type: "number", name: "sortOrder", label: "Ordre d'affichage (petit = en premier)", value: String(p?.sortOrder ?? 100) },
    { type: "textarea", name: "reviewNotes", label: "Notes de relecture (privées)", value: p?.reviewNotes ?? "", rows: 3, hint: "Jamais affichées publiquement. Videz ce champ une fois les points vérifiés." },
  ];

  return (
    <>
      <PageHeader title={isNew ? "Nouveau projet" : p!.title} />
      {sp.cree && <Notice>Projet créé.</Notice>}
      {sp.importe && <Notice>Brouillon importé : relisez chaque champ et les notes de relecture avant de publier.</Notice>}
      <AdminForm action={saveProjectAction} fields={fields} csrf={session.csrfToken} hidden={isNew ? undefined : { _id: id }} submitLabel={isNew ? "Créer le projet" : "Enregistrer"} />
      {p && (
        <div className="mt-10 pt-6 border-t flex items-center gap-4" style={{ borderColor: "var(--border)" }}>
          <DeleteForm kind="projet" id={p.id} csrf={session.csrfToken} message="Supprimer définitivement ce projet ?" />
          {p.status === "published" && <a className="link text-sm" href={`/projets/${p.slug}`} target="_blank" rel="noopener noreferrer">Voir la page publique<span className="sr-only"> (nouvel onglet)</span></a>}
        </div>
      )}
    </>
  );
}
