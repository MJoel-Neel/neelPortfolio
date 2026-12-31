/**
 * Import d'un projet depuis le JSON produit par une IA : crée toujours un BROUILLON à relire
 * (voir docs/WORKFLOW_IA_PROJETS.md).
 */
import { requireAdmin } from "@/lib/auth/session";
import AdminForm from "@/components/admin/AdminForm";
import { PageHeader } from "@/components/admin/ui";
import { importProjectAction } from "../../../actions";

export const metadata = { title: "Importer un projet (JSON)" };

export default async function ImportProject() {
  const session = await requireAdmin();
  return (
    <>
      <PageHeader title="Importer un projet (brouillon JSON)" />
      <p className="mb-4 max-w-prose">
        Collez le JSON produit par votre assistant IA à partir du lien Git et des captures (format décrit dans <code>docs/WORKFLOW_IA_PROJETS.md</code>). Le projet est toujours créé en <strong>brouillon</strong> avec des notes de relecture : vous
        vérifiez, ajoutez les images, puis publiez.
      </p>
      <AdminForm action={importProjectAction} csrf={session.csrfToken} submitLabel="Créer le brouillon" fields={[{ type: "textarea", name: "json", label: "JSON du projet", rows: 18, required: true }]} />
    </>
  );
}
