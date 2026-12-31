/**
 * Page 404 personnalisée (non indexée).
 */
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Page introuvable", robots: { index: false, follow: false } };

export default function NotFound() {
  return (
    <main id="contenu" className="container-page flex min-h-screen flex-col items-start justify-center gap-6 py-20">
      <p className="section-tag">Erreur 404</p>
      <h1 className="text-5xl font-extrabold">Page introuvable</h1>
      <p className="max-w-xl text-muted-foreground">Cette page n&apos;existe pas ou a été déplacée. Vous pouvez revenir à l&apos;accueil ou parcourir les projets.</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/" className={buttonVariants()}>Retour à l&apos;accueil</Link>
        <Link href="/projets" className={buttonVariants({ variant: "outline" })}>Voir les projets</Link>
      </div>
    </main>
  );
}
