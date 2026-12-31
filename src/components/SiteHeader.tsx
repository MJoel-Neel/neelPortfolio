/**
 * En-tête public : logo, navigation (SiteNav) et bouton de thème.
 */
import Link from "next/link";
import SiteNav, { type NavItem } from "./SiteNav";
import ThemeToggle from "./ThemeToggle";

export default function SiteHeader({ brand, hasBlog }: { brand: string; hasBlog: boolean }) {
  const items: NavItem[] = [
    { label: "Accueil", href: "/" },
    { label: "À propos", href: "/#propos" },
    { label: "Parcours", href: "/#parcours" },
    { label: "Compétences", href: "/#skills" },
    { label: "Projets", href: "/projets" },
    { label: "Veille", href: "/veille" },
    ...(hasBlog ? [{ label: "Blog", href: "/blog" }] : []),
    { label: "Contact", href: "/#contact" },
  ];
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link href="/" className="font-display text-2xl font-extrabold tracking-tight" aria-label={`${brand} — accueil`}>
          {brand}
          <span className="text-link" aria-hidden="true">
            .
          </span>
        </Link>
        <SiteNav items={items} brand={brand}>
          <ThemeToggle />
        </SiteNav>
      </div>
    </header>
  );
}
