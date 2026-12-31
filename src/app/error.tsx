"use client";

/**
 * Page d'erreur inattendue (composant client exigé par Next.js) : message clair et bouton «
 * Réessayer ».
 */
import Link from "next/link";

import { useEffect } from "react";
import { buttonVariants } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main id="contenu" className="container-page flex min-h-screen flex-col items-start justify-center gap-6 py-20">
      <p className="section-tag">Erreur</p>
      <h1 className="text-4xl font-extrabold">Une erreur est survenue</h1>
      <p className="max-w-xl text-muted-foreground">Le problème a été enregistré. Vous pouvez réessayer ou revenir à l&apos;accueil.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={reset} className={buttonVariants()}>Réessayer</button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>Retour à l&apos;accueil</Link>
      </div>
    </main>
  );
}
