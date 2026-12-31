"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cardVariants } from "@/components/ui/card";

export type NavItem = { label: string; href: string };

const HOME_SECTIONS = ["propos", "parcours", "skills", "projets", "veille", "contact"];

/** Section visible de la page d'accueil (surbrillance du lien actif), via IntersectionObserver. */
function useActiveSection(enabled: boolean): string {
  const [active, setActive] = useState("");
  useEffect(() => {
    if (!enabled) return;
    const targets = HOME_SECTIONS.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => Boolean(el));
    if (targets.length === 0) return;
    const visible = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.set(e.target.id, e.intersectionRatio);
          else visible.delete(e.target.id);
        }
        const best = [...visible.entries()].sort((a, b) => b[1] - a[1])[0];
        setActive(best ? best[0] : "");
      },
      { rootMargin: "-30% 0px -55% 0px", threshold: [0, 0.25, 0.5, 1] },
    );
    targets.forEach((t) => observer.observe(t));
    return () => observer.disconnect();
  }, [enabled]);
  return enabled ? active : "";
}

function isCurrent(item: NavItem, pathname: string, section: string): boolean {
  if (item.href === "/") return pathname === "/" && section === "";
  if (item.href.startsWith("/#")) return pathname === "/" && section === item.href.slice(2);
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export default function SiteNav({ items, brand, children }: { items: NavItem[]; brand: string; children?: React.ReactNode }) {
  const pathname = usePathname();
  const section = useActiveSection(pathname === "/");
  const [open, setOpen] = useState(false);
  const burgerRef = useRef<HTMLButtonElement>(null);

  // Fermeture avec Échap (et retour du focus sur le bouton), verrouillage du défilement quand ouvert.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        burgerRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const linkClass = (current: boolean) =>
    `rounded-md px-1 py-1 text-sm font-medium transition-colors hover:text-link ${current ? "text-link underline decoration-2 underline-offset-8" : "text-foreground"}`;

  return (
    <>
      <nav aria-label="Navigation principale" className="hidden items-center gap-6 md:flex">
        <ul className="flex items-center gap-5 lg:gap-7">
          {items.map((item) => {
            const current = isCurrent(item, pathname, section);
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={current ? (item.href.includes("#") || item.href === "/" ? "location" : "page") : undefined} className={linkClass(current)}>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex items-center gap-2">
        {children}
        <button
          ref={burgerRef}
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-secondary md:hidden"
          aria-expanded={open}
          aria-controls="menu-mobile"
          aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          onClick={() => setOpen((v) => !v)}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      {/* Menu mobile : `hidden` + `inert` quand fermé => liens ni focalisables ni lus par les lecteurs d'écran. */}
      <div
        id="menu-mobile"
        hidden={!open}
        // @ts-expect-error `inert` est valide en HTML mais pas encore dans les types React de cet élément
        inert={!open ? "" : undefined}
        className={cardVariants("fixed inset-x-0 top-16 z-40 border-b border-border bg-card p-5 shadow-card md:hidden")}
      >
        <nav aria-label={`Menu de ${brand}`}>
          <ul className="flex flex-col gap-1">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={isCurrent(item, pathname, section) ? "location" : undefined}
                  className="block rounded-lg px-3 py-3 font-display text-lg font-bold hover:bg-accent aria-[current]:text-link"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  );
}
