# Portfolio de Neel Allohan

Portfolio professionnel (BTS SIO option SLAM, recherche d'alternance) : site public + tableau de bord privé `/admin` pour gérer tous les contenus sans toucher au code.

## Fonctionnalités

- Accueil avec ancres conservées (`#projets`, `#contact`…), parcours, compétences, veille, blog.
- Catalogue `/projets` (recherche, filtres, pagination) et fiche dédiée `/projets/[slug]`.
- Dashboard `/admin` : projets, compétences (liées aux projets « preuve »), parcours, veille (source obligatoire), blog Markdown, CV (URL stable `/cv`), paramètres du site, messages reçus ; recherche, filtres, pagination et **actions en lot** dans les listes ; **export JSON** ; alerte « modifications non enregistrées ».
- Connexion sécurisée : mot de passe haché, **code de vérification par e-mail (MFA)**, **mot de passe oublié**, changement de mot de passe, limitation des tentatives.
- **Flux RSS** du blog (`/blog/rss.xml`) et de la veille (`/veille/rss.xml`).
- **Thème modifiable avec [tweakcn](https://tweakcn.com)** : composants shadcn/ui + variables CSS dans `src/app/globals.css`.
- Import de projets assisté par IA (JSON → brouillon à relire) : voir [docs/WORKFLOW_IA_PROJETS.md](docs/WORKFLOW_IA_PROJETS.md).
- Formulaire de contact sécurisé (anti-robot, limitation de débit, messages enregistrés en base avant l'envoi e-mail).
- SEO (métadonnées, Open Graph, sitemap, robots, Schema.org, 404), accessibilité (RGAA/WCAG AA visée), thème clair/sombre.

## Technologies

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · shadcn/ui (Radix) · PostgreSQL 16 · Drizzle ORM · zod · sharp · Nodemailer · Vitest · Playwright + axe-core.

## Prérequis

- Node.js 22 ou plus, npm
- PostgreSQL 16 (ou Docker)

## Installation

```bash
npm install
cp .env.example .env        # puis renseigner DATABASE_URL, SITE_URL, APP_SECRET
npm run db:migrate          # crée les tables
npm run db:seed             # (facultatif) importe les contenus de l'ancien site, idempotent
npm run admin:create        # crée le compte administrateur (e-mail + mot de passe ≥ 12 caractères)
```

Toutes les variables sont décrites dans [docs/CONFIGURATION.md](docs/CONFIGURATION.md). **Ne versionnez jamais `.env`.**

## Commandes

| Action | Commande |
| --- | --- |
| Développement | `npm run dev` → http://localhost:3000 |
| Compilation | `npm run build` |
| Production | `npm run start:prod` (applique les migrations puis démarre) |
| Sauvegarde (contenu + fichiers) | `npm run backup` (voir CONFIGURATION) |
| Double authentification on/off (secours) | `npm run admin:mfa -- off votre@email.fr` |
| Lint / types | `npm run lint` · `npm run typecheck` |
| Tests unitaires et base de données | `TEST_DATABASE_URL=postgres://… npm test` (la base doit s'appeler `…test…`, elle est vidée) |
| Tests e2e + accessibilité | `npm run build && npm run test:e2e` (base seedée + compte admin, voir CONFIGURATION) |

## Docker

```bash
export APP_SECRET=$(openssl rand -base64 48)
docker compose up -d --build
docker compose exec app npm run db:seed
docker compose exec app npm run admin:create
```

## Déploiement

Tout hébergeur Node 22 + PostgreSQL convient (VPS, Railway, Render, Fly.io, Vercel + Neon + R2). Un hébergement PHP/MySQL comme InfinityFree ne convient pas. Pas à pas : [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md). Points d'attention : `SITE_URL` définitif, `APP_SECRET` unique, `TRUST_PROXY=1` derrière un proxy de confiance, stockage persistant (volume) ou S3/R2 (`STORAGE_DRIVER=s3`), HTTPS obligatoire (cookie de session `__Host-`). Détails : [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

## Documentation

- [Guide d'utilisation](docs/GUIDE_UTILISATION.md) · [Description du projet](docs/DESCRIPTION_PROJET.md) · [Architecture](docs/ARCHITECTURE.md) · [Configuration](docs/CONFIGURATION.md) · [Tests et mise en production](docs/DEPLOIEMENT.md) · [Workflow IA des projets](docs/WORKFLOW_IA_PROJETS.md)

## Ancien site

L'ancien site statique (HTML/JS/PHP) est conservé tel quel dans `legacy/` pour référence et pour la reprise des données ; il n'est pas servi. Voir `legacy/README.legacy.md`.

## Éléments provisoires

Les fichiers de favicon (`public/favicon.*`, `apple-touch-icon.png`, `site.webmanifest`, icônes android) sont **provisoires** : remplacez-les par votre identité (voir docs/CONFIGURATION.md).
