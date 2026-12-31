/**
 * Pied de page public : liens légaux, réseaux, flux RSS.
 */
import Link from "next/link";
import { cardVariants } from "@/components/ui/card";

type Props = { name: string; headline: string; city: string; email: string; linkedinUrl: string; githubUrl: string; hasBlog: boolean };

export default function SiteFooter({ name, headline, city, email, linkedinUrl, githubUrl, hasBlog }: Props) {
  return (
    <footer className={cardVariants("border-t border-border bg-card")}>
      <div className="container-page flex flex-col gap-8 py-12">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <p className="font-display text-2xl font-extrabold">
              {name.split(/\s+/)[0]}
              <span className="text-link" aria-hidden="true">
                .
              </span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {headline}
              {city ? ` · ${city}` : ""}
            </p>
          </div>
          <nav aria-label="Pied de page">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <li><Link className="hover:text-link" href="/#propos">À propos</Link></li>
              <li><Link className="hover:text-link" href="/#parcours">Parcours</Link></li>
              <li><Link className="hover:text-link" href="/#skills">Compétences</Link></li>
              <li><Link className="hover:text-link" href="/projets">Projets</Link></li>
              <li><Link className="hover:text-link" href="/veille">Veille</Link></li>
              {hasBlog && <li><Link className="hover:text-link" href="/blog">Blog</Link></li>}
              <li><Link className="hover:text-link" href="/#contact">Contact</Link></li>
            </ul>
          </nav>
          <ul className="flex gap-3">
            {linkedinUrl && (
              <li>
                <a href={linkedinUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border hover:border-link">
                  <span className="sr-only">LinkedIn (nouvel onglet)</span>
                  <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM9.5 9.5h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7V21h-4z" /></svg>
                </a>
              </li>
            )}
            {githubUrl && (
              <li>
                <a href={githubUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border hover:border-link">
                  <span className="sr-only">GitHub (nouvel onglet)</span>
                  <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 .5A11.5 11.5 0 0 0 .5 12c0 5.08 3.29 9.38 7.86 10.9.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.39-3.87-1.39-.53-1.33-1.3-1.69-1.3-1.69-1.06-.72.08-.71.08-.71 1.17.08 1.78 1.2 1.78 1.2 1.04 1.78 2.73 1.27 3.4.97.1-.76.41-1.27.75-1.56-2.55-.29-5.23-1.28-5.23-5.7 0-1.26.45-2.29 1.2-3.1-.12-.29-.52-1.46.11-3.04 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.58.23 2.75.11 3.04.75.81 1.2 1.84 1.2 3.1 0 4.43-2.69 5.41-5.25 5.69.42.36.8 1.08.8 2.18v3.23c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5z" /></svg>
                </a>
              </li>
            )}
            {email && (
              <li>
                <a href={`mailto:${email}`} className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border hover:border-link">
                  <span className="sr-only">Envoyer un e-mail</span>
                  <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
                </a>
              </li>
            )}
          </ul>
        </div>
        <div className="flex flex-col gap-2 border-t border-border pt-6 text-sm text-muted-foreground sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} {name} — Tous droits réservés.</p>
          <p>
            <Link className="hover:text-link" href="/mentions-legales">Mentions légales</Link>
            {" · "}
            <Link className="hover:text-link" href="/confidentialite">Confidentialité</Link>
            {" · "}
            {/* Flux RSS : <a> et non <Link>, ce sont des fichiers XML et non des pages de l'application. */}
            <a className="hover:text-link" href="/blog/rss.xml">RSS blog</a>
            {" · "}
            <a className="hover:text-link" href="/veille/rss.xml">RSS veille</a>
          </p>
        </div>
      </div>
    </footer>
  );
}
