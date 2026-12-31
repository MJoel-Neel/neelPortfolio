/**
 * Petits éléments d'interface partagés par les pages du dashboard (en-tête de page, pastilles
 * de statut, formulaire de suppression, bandeau d'information).
 */
import Link from "next/link";
import { deleteAction } from "@/app/admin/actions";
import ConfirmButton from "./ConfirmButton";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cardVariants } from "@/components/ui/card";

export function PageHeader({ title, action }: { title: string; action?: { href: string; label: string }[] }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="flex gap-2">
        {action?.map((a) => (
          <Link key={a.href} href={a.href} className={buttonVariants({ size: "sm" })}>
            {a.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

export function StatusBadge({ status, featured }: { status: string; featured?: boolean }) {
  return (
    <span className="inline-flex gap-1">
      <Badge>{status === "published" ? "Publié" : "Brouillon"}</Badge>
      {featured && <Badge>À la une</Badge>}
    </span>
  );
}

export function DeleteForm({ kind, id, csrf, label = "Supprimer", message }: { kind: string; id: string; csrf: string; label?: string; message: string }) {
  return (
    <form action={deleteAction}>
      <input type="hidden" name="_csrf" value={csrf} />
      <input type="hidden" name="_kind" value={kind} />
      <input type="hidden" name="_id" value={id} />
      <ConfirmButton message={message}>{label}</ConfirmButton>
    </form>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className={cardVariants("p-3 text-sm mb-4")}>
      {children}
    </p>
  );
}

export const statusOptions = [
  { value: "draft", label: "Brouillon (non visible)" },
  { value: "published", label: "Publié" },
];
