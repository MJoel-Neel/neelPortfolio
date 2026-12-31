/**
 * Titre de section standard (étiquette + titre h2 + introduction) pour garder une hiérarchie
 * de titres cohérente.
 */
export default function SectionHeader({ tag, title, id, intro }: { tag: string; title: string; id: string; intro?: string }) {
  return (
    <header className="mb-10 max-w-3xl">
      <p className="section-tag">{tag}</p>
      <h2 id={id} className="section-title">
        {title}
      </h2>
      {intro && <p className="mt-3 text-muted-foreground">{intro}</p>}
    </header>
  );
}
