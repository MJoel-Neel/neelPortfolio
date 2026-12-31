/**
 * Gabarit des pages publiques : en-tête, contenu principal, pied de page.
 */
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { getSite } from "@/lib/site";
import { countPublishedPosts } from "@/lib/content/queries";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const site = await getSite();
  const hasBlog = await countPublishedPosts().then((n) => n > 0).catch(() => false);
  return (
    <>
      <SiteHeader brand={site.shortName} hasBlog={hasBlog} />
      <main id="contenu" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <SiteFooter
        name={site.name}
        headline={site.headline}
        city={site.settings?.city ?? ""}
        email={site.settings?.email ?? ""}
        linkedinUrl={site.settings?.linkedinUrl ?? ""}
        githubUrl={site.settings?.githubUrl ?? ""}
        hasBlog={hasBlog}
      />
    </>
  );
}
