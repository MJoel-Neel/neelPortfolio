/**
 * Carte de projet (accueil et catalogue) : image, résumé, technologies, lien vers la fiche
 * /projets/[slug].
 */
import Link from "next/link";
import Img from "./Img";
import type { ProjectWithCover } from "@/lib/content/queries";
import { badgeVariants } from "@/components/ui/badge";
import { cardVariants } from "@/components/ui/card";

export default function ProjectCard({ project, priority = false }: { project: ProjectWithCover; priority?: boolean }) {
  const cover = project.cover;
  return (
    <article className={cardVariants("group relative flex h-full flex-col overflow-hidden transition-transform hover:-translate-y-1")}>
      <div className="aspect-[16/10] overflow-hidden bg-secondary">
        {cover ? (
          <Img src={cover.url} alt={cover.alt || `Capture du projet ${project.title}`} width={cover.width} height={cover.height} priority={priority} className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]" />
        ) : (
          <div className="flex h-full items-center justify-center font-display text-4xl font-extrabold text-muted-foreground" aria-hidden="true">
            {project.title.slice(0, 2).toUpperCase()}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        {project.category && <p className="text-xs font-semibold uppercase tracking-widest text-link">{project.category}</p>}
        <h3 className="text-xl font-bold">
          {/* Le lien couvre toute la carte (zone cliquable large) tout en gardant un nom accessible clair. */}
          <Link href={`/projets/${project.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-2xl">
            {project.title}
          </Link>
        </h3>
        {project.summary && <p className="text-sm text-muted-foreground">{project.summary}</p>}
        {project.technologies.length > 0 && (
          <ul className="mt-auto flex flex-wrap gap-2 pt-2" aria-label="Technologies">
            {project.technologies.slice(0, 5).map((t) => (
              <li key={t} className={badgeVariants()}>{t}</li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
