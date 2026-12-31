/**
 * Pagination accessible (nav + aria-current), utilisée par le catalogue public et les listes
 * du dashboard.
 */
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

type Props = { page: number; pages: number; basePath: string; params?: Record<string, string | undefined> };

function href(basePath: string, params: Record<string, string | undefined>, page: number) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  if (page > 1) qs.set("page", String(page));
  const s = qs.toString();
  return s ? `${basePath}?${s}` : basePath;
}

export default function Pagination({ page, pages, basePath, params = {} }: Props) {
  if (pages <= 1) return null;
  const numbers = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  return (
    <nav aria-label="Pagination" className="mt-10 flex flex-wrap items-center justify-center gap-2">
      {page > 1 && (
        <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={href(basePath, params, page - 1)} rel="prev">
          Précédent
        </Link>
      )}
      {numbers.map((n, i) => (
        <span key={n} className="flex items-center gap-2">
          {i > 0 && numbers[i - 1] !== n - 1 && <span aria-hidden="true">…</span>}
          <Link
            href={href(basePath, params, n)}
            aria-current={n === page ? "page" : undefined}
            aria-label={`Page ${n}`}
            className={buttonVariants({ size: "sm", variant: n === page ? "default" : "outline" })}
          >
            {n}
          </Link>
        </span>
      ))}
      {page < pages && (
        <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={href(basePath, params, page + 1)} rel="next">
          Suivant
        </Link>
      )}
    </nav>
  );
}
