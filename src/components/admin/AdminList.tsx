/**
 * Liste du dashboard réutilisable (projets, compétences, veille, blog, messages) : recherche
 * GET, filtre, cases à cocher + actions en lot (POST), pagination. Server Component : aucune
 * logique métier ici, tout passe par lib/admin/lists.ts et bulk.ts.
 */
import type { ReactNode } from "react";
import Pagination from "../Pagination";
import { bulkAction } from "@/app/admin/actions";
import { bulkOpsFor, type BulkKind } from "@/lib/admin/bulk";
import BulkBar from "./BulkBar";
import { Notice } from "./ui";
import { buttonVariants } from "@/components/ui/button";
import { cardVariants } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/input";

const OP_LABELS: Record<string, string> = {
  publish: "Publier",
  draft: "Repasser en brouillon",
  delete: "Supprimer",
  feature: "Mettre à la une",
  unfeature: "Retirer de la une",
  read: "Marquer comme lus",
  unread: "Marquer comme non lus",
};

export type Row = { id: string; content: ReactNode };

/**
 * Liste du dashboard : recherche (GET), filtre de statut, actions en lot (POST), pagination.
 * Le formulaire de recherche et celui des actions en lot sont séparés (les <form> ne s'imbriquent pas).
 */
export default function AdminList({
  kind,
  basePath,
  csrf,
  rows,
  total,
  page,
  pages,
  q,
  status,
  filters,
  flash,
  empty = "Aucun élément.",
}: {
  kind: BulkKind;
  basePath: string;
  csrf: string;
  rows: Row[];
  total: number;
  page: number;
  pages: number;
  q?: string;
  status?: string;
  filters: { value: string; label: string }[];
  flash?: { fait?: string; ignores?: string };
  empty?: string;
}) {
  const ops = bulkOpsFor(kind).map((v) => ({ value: v, label: OP_LABELS[v], danger: v === "delete" }));
  return (
    <>
      {flash?.fait !== undefined && (
        <Notice>
          {flash.fait} élément(s) modifié(s){Number(flash.ignores) > 0 ? `, ${flash.ignores} ignoré(s) (informations incomplètes : résumé, synthèse ou contenu manquant).` : "."}
        </Notice>
      )}
      <form method="get" action={basePath} role="search" className="flex flex-wrap items-end gap-3 mb-4">
        <div>
          <Label htmlFor="q">
            Rechercher
          </Label>
          <Input id="q" name="q" type="search" defaultValue={q ?? ""} maxLength={80} />
        </div>
        <div>
          <Label htmlFor="status">
            Filtre
          </Label>
          <Select id="status" name="status" defaultValue={status ?? ""}>
            <option value="">Tous</option>
            {filters.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </Select>
        </div>
        <button type="submit" className={buttonVariants({ variant: "outline", size: "sm" })}>
          Filtrer
        </button>
      </form>
      <p className="text-sm mb-3" aria-live="polite">
        {total} résultat(s)
      </p>
      {rows.length === 0 ? (
        <p>{empty}</p>
      ) : (
        <form action={bulkAction}>
          <input type="hidden" name="_csrf" value={csrf} />
          <input type="hidden" name="_kind" value={kind} />
          <BulkBar ops={ops} />
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.id} className={cardVariants("p-3 flex items-center gap-3")}>
                <input type="checkbox" name="ids" value={r.id} className="size-4 shrink-0" aria-label="Sélectionner cette ligne" />
                <div className="min-w-0 flex-1 flex flex-wrap items-center justify-between gap-2">{r.content}</div>
              </li>
            ))}
          </ul>
        </form>
      )}
      <Pagination page={page} pages={pages} basePath={basePath} params={{ q, status }} />
    </>
  );
}
