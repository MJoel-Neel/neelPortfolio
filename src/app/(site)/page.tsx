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
      <section id="accueil" aria-labelledby="hero-title">
        <div className="container-page grid items-center gap-12 py-16 md:grid-cols-[1.15fr_0.85fr] md:gap-16 md:py-28">
          <div className="rise">
            <p className="text-muted-foreground">Bonjour, je suis</p>
            <h1 id="hero-title" className="mt-2 text-5xl sm:text-6xl lg:text-7xl">
              {site.name}
            </h1>
            <p className="mt-5 font-display text-2xl text-link sm:text-3xl">{site.headline}</p>
            {s?.tagline && <p className="mt-6 max-w-xl text-lg text-muted-foreground">{s.tagline}</p>}
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/#contact" className={buttonVariants({ size: "lg" })}>Me contacter</Link>
              <Link href="/projets" className={buttonVariants({ variant: "outline", size: "lg" })}>Voir mes projets</Link>
            </div>
            {s?.alternanceOpen && (
              <p className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-ok" aria-hidden="true" />
                Recherche une alternance{s.alternanceStart ? ` · ${s.alternanceStart}` : ""}
              </p>
            )}
          </div>
          {s?.heroMedia && (
            <div className="rise mx-auto w-full max-w-sm md:max-w-none">
              <div className="overflow-hidden rounded-[2rem] shadow-lg ring-1 ring-border/60">
                <Img src={s.heroMedia.url} alt={s.heroMedia.alt} width={s.heroMedia.width} height={s.heroMedia.height} priority sizes="(min-width: 768px) 40vw, 90vw" className="h-auto w-full" />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* --------------------------------- À PROPOS --------------------------------- */}
      <section id="propos" aria-labelledby="propos-title" className="section section-alt">
        <div className="container-page">
          <SectionHeader tag="À propos" title="Qui suis-je ?" id="propos-title" />
          <div className="grid gap-12 md:grid-cols-[0.7fr_1.3fr] md:gap-16">
            {s?.aboutMedia && (
              <div className="mx-auto w-full max-w-xs overflow-hidden rounded-3xl ring-1 ring-border/60 md:max-w-none">
                <Img src={s.aboutMedia.url} alt={s.aboutMedia.alt} width={s.aboutMedia.width} height={s.aboutMedia.height} sizes="(min-width: 768px) 30vw, 80vw" className="h-auto w-full" />
              </div>
            )}
            <div>
              {s?.bio && <p className="text-xl leading-relaxed">{s.bio}</p>}
              <dl className="rule-list mt-10 text-base">
                {([
                  ["Ville", s?.city ? <>{s.city}</> : null],
                  ["Mobilité", s?.region ? <>{s.region}</> : null],
                  ["E-mail", s?.email ? <a className="link" href={`mailto:${s.email}`}>{s.email}</a> : null],
                  ["LinkedIn", s?.linkedinUrl ? <a className="link" href={s.linkedinUrl} target="_blank" rel="noopener noreferrer">{s.linkedinUrl.replace(/^https?:\/\/(www\.)?/, "")}<span className="sr-only"> (nouvel onglet)</span></a> : null],
                  ["GitHub", s?.githubUrl ? <a className="link" href={s.githubUrl} target="_blank" rel="noopener noreferrer">{s.githubUrl.replace(/^https?:\/\/(www\.)?github\.com\//, "")}<span className="sr-only"> (nouvel onglet)</span></a> : null],
                  ["Téléphone", s?.showPhone && s.phone ? <a className="link" href={`tel:${s.phone.replace(/[^+\d]/g, "")}`}>{s.phone}</a> : null],
                ] as const)
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <li key={k} className="grid grid-cols-[7rem_1fr] gap-4 py-3 first:pt-0">
                      <dt className="text-muted-foreground">{k}</dt>
                      <dd>{v}</dd>
                    </li>
                  ))}
              </dl>
              {cv && (
                <div className="mt-10 flex flex-wrap gap-3">
                  <a href="/cv" target="_blank" rel="noopener" className={buttonVariants()}>Consulter mon CV<span className="sr-only"> (PDF, nouvel onglet)</span></a>
                  <a href="/cv?download=1" className={buttonVariants({ variant: "outline" })}>Télécharger le CV</a>
                </div>
              )}
            </div>
          </div>

          {s?.alternanceOpen && (
            <aside aria-labelledby="alternance-title" className="mt-16 rounded-3xl bg-card p-8 shadow-xs ring-1 ring-border/60 sm:p-10">
              <h3 id="alternance-title" className="text-2xl">{s.alternanceTitle || "Recherche d'une alternance"}</h3>
              <dl className="mt-6 grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
                {s.alternanceDomain && (<div><dt className="text-sm text-muted-foreground">Domaine</dt><dd className="mt-0.5">{s.alternanceDomain}</dd></div>)}
                {s.alternanceStart && (<div><dt className="text-sm text-muted-foreground">Début souhaité</dt><dd className="mt-0.5">{s.alternanceStart}</dd></div>)}
                {s.alternanceRhythm && (<div><dt className="text-sm text-muted-foreground">Rythme</dt><dd className="mt-0.5">{s.alternanceRhythm}</dd></div>)}
                {s.alternanceZone && (<div><dt className="text-sm text-muted-foreground">Zone</dt><dd className="mt-0.5">{s.alternanceZone}</dd></div>)}
              </dl>
              {s.alternanceNote && <p className="mt-6 max-w-2xl text-muted-foreground">{s.alternanceNote}</p>}
              <Link href="/#contact" className={buttonVariants({ className: "mt-8" })}>Échangeons</Link>
            </aside>
          )}
        </div>
      </section>

      {/* ---------------------------------- PARCOURS ---------------------------------- */}
      <section id="parcours" aria-labelledby="parcours-title" className="section">
        <div className="container-page">
          <SectionHeader tag="Parcours" title="Formation & expériences" id="parcours-title" />
          <div className="grid gap-16 lg:grid-cols-2 lg:gap-24">
            {([["Formation", xp.formations], ["Expériences", xp.experiences]] as const).map(([label, items]) => (
              <div key={label}>
                <h3 className="mb-8 text-2xl">{label}</h3>
                {items.length === 0 ? (
                  <p className="text-muted-foreground">Bientôt disponible.</p>
                ) : (
                  <ol className="relative space-y-10 border-l border-border pl-8">
                    {items.map((e) => (
                      <li key={e.id} className="relative">
                        <span aria-hidden="true" className={`absolute -left-[37px] top-2 h-2.5 w-2.5 rounded-full ring-4 ring-background ${e.isCurrent ? "bg-ok" : "bg-primary"}`} />
                        <article>
                          <p className="text-sm text-link">{e.periodLabel}</p>
                          <h4 className="mt-1 text-xl">{e.title}</h4>
                          {(e.organization || e.location) && <p className="text-muted-foreground">{[e.organization, e.location].filter(Boolean).join(", ")}</p>}
                          {e.missions.length > 0 && (
                            <ul className="mt-4 list-disc space-y-1.5 pl-5 marker:text-muted-foreground">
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
            <p className="mt-14"><a href="/cv?download=1" className={buttonVariants({ variant: "outline" })}>Télécharger mon CV (PDF)</a></p>
          )}
        </div>
      </section>

      {/* -------------------------------- COMPÉTENCES -------------------------------- */}
      <section id="skills" aria-labelledby="skills-title" className="section section-alt">
        <div className="container-page">
          <SectionHeader tag="Compétences" title="Mon stack technique" id="skills-title" />
          {groups.length === 0 && <p className="text-muted-foreground">Bientôt disponible.</p>}
          <div className="rule-list">
            {groups.map((g) => (
              <div key={g.category} className="grid gap-6 py-10 first:pt-0 last:pb-0 md:grid-cols-[14rem_1fr] md:gap-12">
                <h3 className="text-xl">{g.category}</h3>
                <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
                  {g.items.map((sk) => (
                    <li key={sk.id} className="flex items-start gap-3">
                      {sk.icon ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={`/icons/${sk.icon}.svg`} alt="" width={28} height={28} loading="lazy" className={`mt-0.5 h-7 w-7 shrink-0 ${["github","vercel","express","nextjs"].includes(sk.icon) ? "dark:invert" : ""}`} />
                      ) : (
                        <span aria-hidden="true" className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-[0.65rem] font-semibold text-link">{initials(sk.name)}</span>
                      )}
                      <div className="min-w-0">
                        <p className="font-medium leading-snug">
                          {sk.name}
                          {sk.level && <span className="ml-2 text-sm font-normal text-muted-foreground">{{ debutant: "Débutant", intermediaire: "Intermédiaire", avance: "Avancé" }[sk.level]}</span>}
                        </p>
                        {sk.proofs.length > 0 && (
                          <p className="mt-0.5 text-sm text-muted-foreground">
                            Utilisé dans{" "}
                            {sk.proofs.slice(0, 2).map((p, i) => (
                              <span key={p.slug}>{i > 0 && ", "}<Link className="link" href={`/projets/${p.slug}`}>{p.title}</Link></span>
                            ))}
                            {sk.proofs.length > 2 && ` +${sk.proofs.length - 2}`}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------- PROJETS ---------------------------------- */}
      <section id="projets" aria-labelledby="projets-title" className="section">
        <div className="container-page">
          <SectionHeader tag="Projets" title="Mes réalisations" id="projets-title" intro="Une sélection de projets. Chaque fiche détaille le contexte, les technologies et les liens." />
          {featured.length === 0 ? (
            <p className="text-muted-foreground">Les premiers projets arrivent bientôt.</p>
          ) : (
            <ul className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((p) => (<li key={p.id}><ProjectCard project={p} priority={false} /></li>))}
            </ul>
          )}
          <p className="mt-14"><Link href="/projets" className={buttonVariants({ variant: "outline" })}>Voir tous les projets{total > 0 ? ` (${total})` : ""}</Link></p>
        </div>
      </section>

      {/* ----------------------------------- VEILLE ----------------------------------- */}
      <section id="veille" aria-labelledby="veille-title" className="section section-alt">
        <div className="container-page">
          <SectionHeader tag="Veille" title="Veille technologique" id="veille-title" intro="Les sujets que je suis, avec la source de chaque information." />
          {veille.items.length === 0 ? (
            <p className="text-muted-foreground">Les prochaines entrées de veille seront publiées prochainement.</p>
          ) : (
            <ul className="rule-list">
              {veille.items.map((v) => (
                <li key={v.id} className="grid gap-2 py-7 first:pt-0 md:grid-cols-[12rem_1fr] md:gap-12">
                  <p className="text-sm text-muted-foreground">
                    <time dateTime={v.publishedOn}>{formatDateFr(v.publishedOn)}</time>
                    {v.category && <span className="block text-link">{v.category}</span>}
                  </p>
                  <div>
                    <h3 className="text-xl">{v.title}</h3>
                    {v.summary && <p className="mt-2 text-muted-foreground">{v.summary}</p>}
                    <p className="mt-3 text-sm">
                      Source :{" "}
                      <a className="link" href={v.sourceUrl} target="_blank" rel="noopener noreferrer">{v.sourceName}<span className="sr-only"> (nouvel onglet)</span></a>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-12"><Link href="/veille" className={buttonVariants({ variant: "outline" })}>Toute la veille{veille.total > 0 ? ` (${veille.total})` : ""}</Link></p>
        </div>
      </section>

      {/* ------------------------------------ BLOG ------------------------------------ */}
      {posts.items.length > 0 && (
        <section id="blog" aria-labelledby="blog-title" className="section">
          <div className="container-page">
            <SectionHeader tag="Blog" title="Derniers articles" id="blog-title" />
            <ul className="rule-list">
              {posts.items.map((p) => (
                <li key={p.id} className="grid gap-2 py-7 first:pt-0 md:grid-cols-[12rem_1fr] md:gap-12">
                  <p className="text-sm text-muted-foreground">{p.publishedAt && <time dateTime={p.publishedAt.toISOString()}>{formatDateFr(p.publishedAt)}</time>}</p>
                  <div>
                    <h3 className="text-xl"><Link className="hover:text-link" href={`/blog/${p.slug}`}>{p.title}</Link></h3>
                    {p.excerpt && <p className="mt-2 text-muted-foreground">{p.excerpt}</p>}
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-12"><Link href="/blog" className={buttonVariants({ variant: "outline" })}>Tous les articles</Link></p>
          </div>
        </section>
      )}

      {/* ----------------------------------- CONTACT ----------------------------------- */}
      <section id="contact" aria-labelledby="contact-title" className={`section ${posts.items.length > 0 ? "section-alt" : ""}`}>
        <div className="container-page">
          <SectionHeader tag="Contact" title="Travaillons ensemble" id="contact-title" />
          {contact === "sent" && <p role="status" className="mb-8 rounded-xl bg-ok/10 p-4 text-ok">✓ Message bien reçu, je vous répondrai rapidement.</p>}
          {contact === "error" && <p role="alert" className="mb-8 rounded-xl bg-destructive/10 p-4 text-destructive-text">✗ Votre message n&apos;a pas pu être envoyé. Réessayez ou écrivez-moi directement par e-mail.</p>}
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div>
              <p className="text-xl leading-relaxed">Un projet, une question, une opportunité d&apos;alternance ? Écrivez-moi : je réponds dès que possible.</p>
              <ul className="mt-8 space-y-3">
                {s?.email && <li><a className="link" href={`mailto:${s.email}`}>{s.email}</a></li>}
                {s?.showPhone && s.phone && <li><a className="link" href={`tel:${s.phone.replace(/[^+\d]/g, "")}`}>{s.phone}</a></li>}
                {s?.linkedinUrl && <li><a className="link" href={s.linkedinUrl} target="_blank" rel="noopener noreferrer">LinkedIn<span className="sr-only"> (nouvel onglet)</span></a></li>}
                {s?.githubUrl && <li><a className="link" href={s.githubUrl} target="_blank" rel="noopener noreferrer">GitHub<span className="sr-only"> (nouvel onglet)</span></a></li>}
              </ul>
            </div>
            <div className="rounded-3xl bg-card p-6 shadow-xs ring-1 ring-border/60 sm:p-8">
              <ContactForm formToken={createFormToken()} turnstileSiteKey={turnstileKey} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
