/**
 * Liste des étapes du parcours.
 */
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { adminExperiences } from "@/lib/admin/queries";
import { PageHeader, StatusBadge } from "@/components/admin/ui";
import { cardVariants } from "@/components/ui/card";

export const metadata = { title: "Parcours" };

export default async function ExperiencesAdmin() {
  await requireAdmin();
  const rows = await adminExperiences();
  return (
    <>
      <PageHeader title="Parcours" action={[{ href: "/admin/parcours/nouveau", label: "Nouvelle étape" }]} />
      <ul className="space-y-2">
        {rows.map((e) => (
          <li key={e.id} className={cardVariants("p-3 flex items-center justify-between gap-2")}>
            <Link href={`/admin/parcours/${e.id}`} className="link">
              {e.title} <span style={{ color: "var(--muted-foreground)" }}>· {e.periodLabel}</span>
            </Link>
            <StatusBadge status={e.status} />
          </li>
        ))}
      </ul>
    </>
  );
}
