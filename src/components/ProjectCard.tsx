/**
 * Carte de projet (accueil et catalogue) : grande capture arrondie, puis catégorie, titre,
 * résumé et technologies en texte. Pas de boîte autour : c'est l'image qui porte la carte.
 * Le titre est un lien étendu à toute la carte (zone cliquable large).
 */
import Link from "next/link";
import Img from "./Img";
import type { ProjectWithCover } from "@/lib/content/queries";

export default function ProjectCard({ project, priority = false }: { project: ProjectWithCover; priority?: boolean }) {
  const cover = project.cover;
  return (
    <article className="group relative flex h-full flex-col">
      <div className="aspect-[16/10] overflow-hidden rounded-2xl bg-secondary ring-1 ring-border/60">
        {cover ? (
          <Img src={cover.url} alt={cover.alt || `Capture du projet ${project.title}`} width={cover.width} height={cover.height} priority={priority} className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]" />
        ) : (
          <div className="flex h-full items-center justify-center font-display text-5xl text-muted-foreground" aria-hidden="true">
            {project.title.slice(0, 2).toUpperCase()}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col pt-5">
        {project.category && <p className="text-sm text-link">{project.category}</p>}
        <h3 className="mt-1 text-2xl">
          <Link href={`/projets/${project.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-2xl">
            {project.title}
          </Link>
        </h3>
        {project.summary && <p className="mt-2 text-muted-foreground">{project.summary}</p>}
        {project.technologies.length > 0 && (
          <p className="mt-auto pt-4 text-sm text-muted-foreground">
            <span className="sr-only">Technologies : </span>
            {project.technologies.slice(0, 5).join(" · ")}
          </p>
        )}
      </div>
    </article>
  );
}
