/**
 * Page d'accueil : sections accueil, à propos, parcours, compétences, projets à la une,
 * veille, contact. Les ancres (#projets, #contact…) sont conservées pour les liens déjà
 * diffusés.
 */
import type { Metadata } from "next";
import Link from "next/link";
import Img from "@/components/Img";
import JsonLd from "@/components/JsonLd";
import ProjectCard from "@/components/ProjectCard";
import SectionHeader from "@/components/SectionHeader";
import ContactForm from "@/components/ContactForm";
import {
  countPublishedProjects,
  getActiveCv,
  getFeaturedProjects,
  getPublishedExperiences,
  getPublishedSkillsGrouped,
  listPosts,
  listVeille,
} from "@/lib/content/queries";
import { getSite } from "@/lib/site";
import { createFormToken } from "@/lib/security/tokens";
import { formatDateFr, initials } from "@/lib/utils/text";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cardVariants } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return { title: { absolute: `${site.name} — ${site.headline}` }, description: site.description, alternates: { canonical: "/" } };
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ contact?: string }> }) {
  const { contact } = await searchParams;
  const site = await getSite();
  const s = site.settings;
  const [featured, total, groups, xp, veille, posts, cv] = await Promise.all([
    getFeaturedProjects(6).catch(() => []),
    countPublishedProjects().catch(() => 0),
    getPublishedSkillsGrouped().catch(() => []),
    getPublishedExperiences().catch(() => ({ formations: [], experiences: [] })),
    listVeille({ pageSize: 4 }).catch(() => ({ items: [], total: 0, page: 1, pageSize: 4, pages: 1 })),
    listPosts({ pageSize: 3 }).catch(() => ({ items: [], total: 0, page: 1, pageSize: 3, pages: 1 })),
    getActiveCv().catch(() => null),
  ]);

  const turnstileKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined;
  const sameAs = [s?.linkedinUrl, s?.githubUrl].filter(Boolean);
  const personLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: site.name,
    jobTitle: site.headline,
    url: site.siteUrl,
    ...(s?.city ? { address: { "@type": "PostalAddress", addressLocality: s.city, addressCountry: "FR" } } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
  const websiteLd = { "@context": "https://schema.org", "@type": "WebSite", name: site.name, url: site.siteUrl, inLanguage: "fr-FR" };

  return (
    <>
      <JsonLd data={personLd} />
      <JsonLd data={websiteLd} />

      {/* ---------------------------------- HERO ---------------------------------- */}
      <section id="accueil" aria-labelledby="hero-title" className="relative overflow-hidden">
        <div className="container-page grid items-center gap-10 py-14 md:grid-cols-[1.2fr_0.8fr] md:py-24">
          <div className="rise">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-muted-foreground">Bonjour, je suis</p>
            <h1 id="hero-title" className="mt-3 text-5xl font-extrabold leading-none sm:text-6xl lg:text-7xl">
              {site.name}
            </h1>
            <p className="mt-4 font-display text-2xl font-bold sm:text-3xl">
              <span className="text-link">{site.headline}</span>
            </p>
            {s?.tagline && <p className="mt-4 max-w-xl text-lg text-muted-foreground">{s.tagline}</p>}
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/#contact" className={buttonVariants()}>Me contacter</Link>
              <Link href="/projets" className={buttonVariants({ variant: "outline" })}>Voir mes projets</Link>
            </div>
          </div>
          {s?.heroMedia && (
            <div className="rise relative mx-auto w-full max-w-sm md:max-w-none">
              <div className={cardVariants("overflow-hidden rounded-3xl border border-border shadow-card")}>
                <Img src={s.heroMedia.url} alt={s.heroMedia.alt} width={s.heroMedia.width} height={s.heroMedia.height} priority sizes="(min-width: 768px) 40vw, 90vw" className="h-auto w-full" />
              </div>
              {s.alternanceOpen && (
                <p className={cardVariants("absolute -bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-secondary px-4 py-2 text-sm font-semibold shadow-card")}>
                  <span className="h-2.5 w-2.5 rounded-full bg-ok" aria-hidden="true" />
                  Recherche une alternance{s.alternanceStart ? ` · ${s.alternanceStart}` : ""}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* --------------------------------- À PROPOS --------------------------------- */}
      <section id="propos" aria-labelledby="propos-title" className="section border-t border-border">
        <div className="container-page">
          <SectionHeader tag="01 — À propos" title="Qui suis-je ?" id="propos-title" />
          <div className="grid gap-10 md:grid-cols-[0.7fr_1.3fr]">
            {s?.aboutMedia && (
              <div className="mx-auto w-full max-w-xs overflow-hidden rounded-3xl border border-border md:max-w-none">
                <Img src={s.aboutMedia.url} alt={s.aboutMedia.alt} width={s.aboutMedia.width} height={s.aboutMedia.height} sizes="(min-width: 768px) 30vw, 80vw" className="h-auto w-full" />
              </div>
            )}
            <div>
              {s?.bio && <p className="text-lg">{s.bio}</p>}
              <dl className="mt-6 grid gap-x-6 gap-y-3 sm:grid-cols-[auto_1fr]">
                {s?.city && (<><dt className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Ville</dt><dd>{s.city}</dd></>)}
                {s?.region && (<><dt className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Mobilité</dt><dd>{s.region}</dd></>)}
                {s?.email && (<><dt className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">E-mail</dt><dd><a className="link" href={`mailto:${s.email}`}>{s.email}</a></dd></>)}
                {s?.linkedinUrl && (<><dt className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">LinkedIn</dt><dd><a className="link" href={s.linkedinUrl} target="_blank" rel="noopener noreferrer">{s.linkedinUrl.replace(/^https?:\/\/(www\.)?/, "")}<span className="sr-only"> (nouvel onglet)</span></a></dd></>)}
                {s?.githubUrl && (<><dt className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">GitHub</dt><dd><a className="link" href={s.githubUrl} target="_blank" rel="noopener noreferrer">{s.githubUrl.replace(/^https?:\/\/(www\.)?github\.com\//, "")}<span className="sr-only"> (nouvel onglet)</span></a></dd></>)}
                {s?.showPhone && s.phone && (<><dt className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Téléphone</dt><dd><a className="link" href={`tel:${s.phone.replace(/[^+\d]/g, "")}`}>{s.phone}</a></dd></>)}
              </dl>
              {cv && (
                <div className="mt-8 flex flex-wrap gap-3">
                  <a href="/cv" target="_blank" rel="noopener" className={buttonVariants()}>Consulter mon CV<span className="sr-only"> (PDF, nouvel onglet)</span></a>
                  <a href="/cv?download=1" className={buttonVariants({ variant: "outline" })}>Télécharger le CV</a>
                </div>
              )}
            </div>
          </div>

          {s?.alternanceOpen && (
            <aside aria-labelledby="alternance-title" className={cardVariants("mt-12 p-6 sm:p-8")}>
              <h3 id="alternance-title" className="text-xl font-bold">{s.alternanceTitle || "Recherche d'une alternance"}</h3>
              <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {s.alternanceDomain && (<div><dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Domaine</dt><dd>{s.alternanceDomain}</dd></div>)}
                {s.alternanceStart && (<div><dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Début souhaité</dt><dd>{s.alternanceStart}</dd></div>)}
                {s.alternanceRhythm && (<div><dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Rythme</dt><dd>{s.alternanceRhythm}</dd></div>)}
                {s.alternanceZone && (<div><dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Zone</dt><dd>{s.alternanceZone}</dd></div>)}
              </dl>
              {s.alternanceNote && <p className="mt-4 text-muted-foreground">{s.alternanceNote}</p>}
              <Link href="/#contact" className={buttonVariants({ className: "mt-6" })}>Échangeons</Link>
            </aside>
          )}
        </div>
      </section>

      {/* ---------------------------------- PARCOURS ---------------------------------- */}
      <section id="parcours" aria-labelledby="parcours-title" className={cardVariants("section border-t border-border bg-card")}>
        <div className="container-page">
          <SectionHeader tag="02 — Parcours" title="Formation & expériences" id="parcours-title" />
          <div className="grid gap-12 lg:grid-cols-2">
            {([["Formation", xp.formations], ["Expériences", xp.experiences]] as const).map(([label, items]) => (
              <div key={label}>
                <h3 className="mb-5 text-xl font-bold">{label}</h3>
                {items.length === 0 ? (
                  <p className="text-muted-foreground">Bientôt disponible.</p>
                ) : (
                  <ol className="relative space-y-5 border-l-2 border-border pl-6">
                    {items.map((e) => (
                      <li key={e.id} className="relative">
                        <span aria-hidden="true" className={`absolute -left-[33px] top-2 h-3.5 w-3.5 rounded-full border-2 border-background ${e.isCurrent ? "bg-ok" : "bg-primary"}`} />
                        <article className={cardVariants("p-5")}>
                          <p className="text-sm font-semibold text-link">{e.periodLabel}</p>
                          <h4 className="mt-1 text-lg font-bold">{e.title}</h4>
                          {(e.organization || e.location) && <p className="text-sm text-muted-foreground">{[e.organization, e.location].filter(Boolean).join(", ")}</p>}
                          {e.missions.length > 0 && (
                            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
                              {e.missions.map((m) => (<li key={m}>{m}</li>))}
                            </ul>
                          )}
                        </article>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            ))}
          </div>
          {cv && (
            <p className="mt-10"><a href="/cv?download=1" className={buttonVariants({ variant: "outline" })}>Télécharger mon CV (PDF)</a></p>
          )}
        </div>
      </section>

      {/* -------------------------------- COMPÉTENCES -------------------------------- */}
      <section id="skills" aria-labelledby="skills-title" className="section border-t border-border">
        <div className="container-page">
          <SectionHeader tag="03 — Compétences" title="Mon stack technique" id="skills-title" />
          {groups.length === 0 && <p className="text-muted-foreground">Bientôt disponible.</p>}
          <div className="space-y-12">
            {groups.map((g) => (
              <div key={g.category}>
                <h3 className="mb-5 text-xl font-bold">{g.category}</h3>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-4">
                  {g.items.map((sk) => (
                    <li key={sk.id} className={cardVariants("flex flex-col items-center gap-2 p-4 text-center")}>
                      {sk.icon ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={`/icons/${sk.icon}.svg`} alt="" width={40} height={40} loading="lazy" className="h-10 w-10" />
                      ) : (
                        <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-sm font-bold text-link">{initials(sk.name)}</span>
                      )}
                      <span className="text-sm font-semibold">{sk.name}</span>
                      {sk.level && <Badge>{{ debutant: "Débutant", intermediaire: "Intermédiaire", avance: "Avancé" }[sk.level]}</Badge>}
                      {sk.proofs.length > 0 && (
                        <span className="text-xs text-muted-foreground">
                          Utilisé dans{" "}
                          {sk.proofs.slice(0, 2).map((p, i) => (
                            <span key={p.slug}>{i > 0 && ", "}<Link className="link" href={`/projets/${p.slug}`}>{p.title}</Link></span>
                          ))}
                          {sk.proofs.length > 2 && ` +${sk.proofs.length - 2}`}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------- PROJETS ---------------------------------- */}
      <section id="projets" aria-labelledby="projets-title" className={cardVariants("section border-t border-border bg-card")}>
        <div className="container-page">
          <SectionHeader tag="04 — Projets" title="Mes réalisations" id="projets-title" intro="Une sélection de projets. Chaque fiche détaille le contexte, les technologies et les liens." />
          {featured.length === 0 ? (
            <p className="text-muted-foreground">Les premiers projets arrivent bientôt.</p>
          ) : (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((p) => (<li key={p.id}><ProjectCard project={p} priority={false} /></li>))}
            </ul>
          )}
          <p className="mt-10"><Link href="/projets" className={buttonVariants({ variant: "outline" })}>Voir tous les projets{total > 0 ? ` (${total})` : ""}</Link></p>
        </div>
      </section>

      {/* ----------------------------------- VEILLE ----------------------------------- */}
      <section id="veille" aria-labelledby="veille-title" className="section border-t border-border">
        <div className="container-page">
          <SectionHeader tag="05 — Veille" title="Veille technologique" id="veille-title" intro="Les sujets que je suis, avec la source de chaque information." />
          {veille.items.length === 0 ? (
            <p className="text-muted-foreground">Les prochaines entrées de veille seront publiées prochainement.</p>
          ) : (
            <ul className="grid gap-5 md:grid-cols-2">
              {veille.items.map((v) => (
                <li key={v.id} className={cardVariants("p-5")}>
                  <p className="text-xs text-muted-foreground">
                    <time dateTime={v.publishedOn}>{formatDateFr(v.publishedOn)}</time>
                    {v.category && <> · <span className="font-semibold text-link">{v.category}</span></>}
                  </p>
                  <h3 className="mt-1 text-lg font-bold">{v.title}</h3>
                  {v.summary && <p className="mt-2 text-sm">{v.summary}</p>}
                  <p className="mt-3 text-sm">
                    Source :{" "}
                    <a className="link" href={v.sourceUrl} target="_blank" rel="noopener noreferrer">{v.sourceName}<span className="sr-only"> (nouvel onglet)</span></a>
                  </p>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-8"><Link href="/veille" className={buttonVariants({ variant: "outline" })}>Toute la veille{veille.total > 0 ? ` (${veille.total})` : ""}</Link></p>
        </div>
      </section>

      {/* ------------------------------------ BLOG ------------------------------------ */}
      {posts.items.length > 0 && (
        <section id="blog" aria-labelledby="blog-title" className={cardVariants("section border-t border-border bg-card")}>
          <div className="container-page">
            <SectionHeader tag="06 — Blog" title="Derniers articles" id="blog-title" />
            <ul className="grid gap-5 md:grid-cols-3">
              {posts.items.map((p) => (
                <li key={p.id} className={cardVariants("p-5")}>
                  <p className="text-xs text-muted-foreground">{p.publishedAt && <time dateTime={p.publishedAt.toISOString()}>{formatDateFr(p.publishedAt)}</time>}</p>
                  <h3 className="mt-1 text-lg font-bold"><Link className="hover:text-link" href={`/blog/${p.slug}`}>{p.title}</Link></h3>
                  {p.excerpt && <p className="mt-2 text-sm text-muted-foreground">{p.excerpt}</p>}
                </li>
              ))}
            </ul>
            <p className="mt-8"><Link href="/blog" className={buttonVariants({ variant: "outline" })}>Tous les articles</Link></p>
          </div>
        </section>
      )}

      {/* ----------------------------------- CONTACT ----------------------------------- */}
      <section id="contact" aria-labelledby="contact-title" className="section border-t border-border">
        <div className="container-page">
          <SectionHeader tag={posts.items.length > 0 ? "07 — Contact" : "06 — Contact"} title="Travaillons ensemble" id="contact-title" />
          {contact === "sent" && <p role="status" className="mb-6 rounded-lg border border-ok p-4 text-ok">✓ Message bien reçu, je vous répondrai rapidement.</p>}
          {contact === "error" && <p role="alert" className="mb-6 rounded-lg border border-link bg-destructive/10 p-4 text-link">✗ Votre message n&apos;a pas pu être envoyé. Réessayez ou écrivez-moi directement par e-mail.</p>}
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-lg">Un projet, une question, une opportunité d&apos;alternance ? Écrivez-moi : je réponds dès que possible.</p>
              <ul className="mt-6 space-y-3">
                {s?.email && <li><a className="link" href={`mailto:${s.email}`}>{s.email}</a></li>}
                {s?.showPhone && s.phone && <li><a className="link" href={`tel:${s.phone.replace(/[^+\d]/g, "")}`}>{s.phone}</a></li>}
                {s?.linkedinUrl && <li><a className="link" href={s.linkedinUrl} target="_blank" rel="noopener noreferrer">LinkedIn<span className="sr-only"> (nouvel onglet)</span></a></li>}
                {s?.githubUrl && <li><a className="link" href={s.githubUrl} target="_blank" rel="noopener noreferrer">GitHub<span className="sr-only"> (nouvel onglet)</span></a></li>}
              </ul>
            </div>
            <ContactForm formToken={createFormToken()} turnstileSiteKey={turnstileKey} />
          </div>
        </div>
      </section>
    </>
  );
}
