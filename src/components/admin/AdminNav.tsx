"use client";
/**
 * Menu latéral du dashboard : met en évidence la page courante (aria-current) pour que
 * l'on sache toujours où l'on se trouve.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type AdminNavItem = { href: string; label: string };

export default function AdminNav({ items }: { items: readonly AdminNavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Administration">
      <ul className="flex flex-wrap gap-1 lg:flex-col">
        {items.map(({ href, label }) => {
          // « /admin » n'est actif que sur lui-même ; les autres le sont aussi sur leurs sous-pages.
          const active = href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(href + "/");
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "block rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "bg-primary/12 text-link font-semibold" : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
