/**
 * Titre de section standard : étiquette discrète, titre h2 en serif, introduction à droite sur
 * grand écran (disposition éditoriale). Garde une hiérarchie de titres cohérente.
 */
export default function SectionHeader({ tag, title, id, intro }: { tag: string; title: string; id: string; intro?: string }) {
  return (
    <header className="mb-12 grid gap-4 md:mb-16 md:grid-cols-[1.2fr_0.8fr] md:items-end md:gap-16">
      <div>
        <p className="section-tag">{tag}</p>
        <h2 id={id} className="section-title">
          {title}
        </h2>
      </div>
      {intro && <p className="text-muted-foreground md:pb-1.5">{intro}</p>}
    </header>
  );
}
