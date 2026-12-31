/**
 * Gestion du CV : téléversement de versions, activation, suppression. L'adresse publique /cv
 * ne change jamais.
 */
import { buttonVariants } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth/session";
import { adminCvs } from "@/lib/admin/queries";
import AdminForm from "@/components/admin/AdminForm";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { PageHeader } from "@/components/admin/ui";
import { cvAction, uploadCvAction } from "../../actions";
import { formatDateFr } from "@/lib/utils/text";
import { Badge } from "@/components/ui/badge";
import { cardVariants } from "@/components/ui/card";

export const metadata = { title: "CV" };

export default async function CvAdmin() {
  const session = await requireAdmin();
  const rows = await adminCvs();
  return (
    <>
      <PageHeader title="CV" />
      <p className="mb-4 max-w-prose">
        Le CV actif est servi à l&apos;adresse stable <code>/cv</code> (téléchargement : <code>/cv?download=1</code>). Remplacer le CV ne change jamais cette adresse.
      </p>
      <section className="mb-8" aria-labelledby="up">
        <h2 id="up" className="text-lg font-bold mb-3">
          Ajouter une version
        </h2>
        <AdminForm
          action={uploadCvAction}
          csrf={session.csrfToken}
          submitLabel="Téléverser"
          fields={[
            { type: "file", name: "cv", label: "Fichier PDF (10 Mo max)", accept: "application/pdf", required: true },
            { type: "text", name: "note", label: "Note (ex. version décembre 2026)", maxLength: 200 },
          ]}
        />
      </section>
      <h2 className="text-lg font-bold mb-3">Versions</h2>
      <ul className="space-y-2">
        {rows.map((c) => (
          <li key={c.id} className={cardVariants("p-3 flex flex-wrap items-center justify-between gap-2")}>
            <div>
              <p className="font-semibold">
                {c.filename} {c.isActive && <Badge>Actif</Badge>}
              </p>
              <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>
                {formatDateFr(c.uploadedAt)} · {Math.round(c.bytes / 1024)} Ko {c.note && `· ${c.note}`}
              </p>
            </div>
            {!c.isActive && (
              <div className="flex gap-2">
                {(["activate", "delete"] as const).map((op) => (
                  <form key={op} action={cvAction}>
                    <input type="hidden" name="_csrf" value={session.csrfToken} />
                    <input type="hidden" name="_id" value={c.id} />
                    <input type="hidden" name="_op" value={op} />
                    <ConfirmButton className={buttonVariants({ size: "sm", variant: op === "delete" ? "outline-destructive" : "outline" })} message={op === "delete" ? "Supprimer ce CV ?" : "Activer ce CV (il remplacera l'actuel) ?"}>
                      {op === "delete" ? "Supprimer" : "Activer"}
                    </ConfirmButton>
                  </form>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
