# Tests et mise en production

## 1. Avant de déployer : recette en local (≈ 20 min)
1. `npm install`, `.env` rempli, `npm run db:migrate`, `npm run db:seed`, `npm run admin:create`.
2. Qualité automatique : `npm run lint && npm run typecheck`, `TEST_DATABASE_URL=… npm test`, puis `npm run build && npm run test:e2e` (voir CONFIGURATION).
3. Recette manuelle, `npm run build && npm run start` puis http://localhost:3000 :
   - Accueil : toutes les ancres du menu, thème clair/sombre, menu mobile (réduisez la fenêtre), navigation **au clavier uniquement** (Tab, Entrée, Échap).
   - `/projets` : recherche, filtres, pagination, ouverture d'une fiche, 404 sur une fausse adresse.
   - Contact : envoyez un vrai message ; vérifiez Admin → Messages **et** l'e-mail reçu si le SMTP est configuré. Coupez le SMTP : le message doit rester enregistré.
   - `/cv` et `/cv?download=1` : le PDF s'ouvre / se télécharge.
   - Admin : connexion, MFA par e-mail (si SMTP), « mot de passe oublié », création → publication → suppression d'un projet, import d'un JSON IA (doit rester en brouillon), envoi d'une image de 3–4 Mo, export JSON.
   - Contrôles externes (après mise en ligne) : PageSpeed Insights, https://validator.w3.org/feed/ pour les flux RSS, partage d'un lien sur LinkedIn (aperçu Open Graph), Google Search Console (soumettre `/sitemap.xml`).

## 2. Hébergeurs : ce qui marche et ce qui ne marche pas

### InfinityFree : **impossible**
InfinityFree est un hébergement gratuit **PHP + MySQL**. Ce site exige **Node.js 22 et PostgreSQL** : il ne peut pas y fonctionner (ni en dossier, ni en le « compilant »), car le dashboard, la base et le formulaire de contact sont dynamiques. Seul l'ancien site statique (`legacy/`) y tournerait, ce qui n'a pas d'intérêt. Vous pouvez en revanche y acheter ou garder un nom de domaine et le faire pointer vers Vercel (DNS).

### Vercel + Neon + Cloudflare R2 : **recommandé, gratuit pour ce volume**
- **Vercel** héberge l'application. Son disque est en lecture seule : les fichiers téléversés vont dans **R2** (stockage S3 gratuit jusqu'à 10 Go).
- **Neon** (ou Supabase) fournit PostgreSQL gratuit.
- **Limite de Vercel** : une requête ne peut pas dépasser **4,5 Mo**. Compressez vos images (≤ 4 Mo, 1600 px suffisent) et gardez un CV < 4 Mo. Au-delà, le téléversement échoue. (Sur un serveur classique : jusqu'à 8 Mo pour les images et 10 Mo pour le CV.)
- `npm run backup` ne fonctionne pas sur Vercel (pas de disque). Utilisez les sauvegardes de Neon + le bouton d'export JSON + le versionnage du bucket R2.

#### Pas à pas
**A. Base de données (Neon)** : créez un projet, copiez deux adresses : l'adresse **directe** (pour les migrations) et l'adresse **« pooled »** (contient `-pooler`, pour l'application).

**B. Stockage (Cloudflare R2)** : créez un bucket, une clé d'API (lecture/écriture sur ce bucket). Notez : nom du bucket, `https://<ID_COMPTE>.r2.cloudflarestorage.com`, clé et secret. Les fichiers sont servis par le site lui-même (`/media/…`) : le bucket peut rester **privé**.

**C. Initialiser la base depuis votre ordinateur** (une seule fois, avec l'adresse directe) :
```bash
export DATABASE_URL="postgres://…neon.tech/neondb?sslmode=require"
export APP_SECRET="une-longue-valeur"          # la même que sur Vercel
npm run db:migrate
npm run db:seed          # reprend vos 9 projets (le CV s'importe depuis legacy/ s'il est présent)
npm run admin:create
```

**D. Vercel** : « Add New → Project », importez le dépôt GitHub (Framework : Next.js, aucune commande à changer). Variables d'environnement :

| Variable | Valeur |
| --- | --- |
| `DATABASE_URL` | adresse **pooled** de Neon |
| `DB_POOL_MAX` | `1` |
| `DB_PREPARE` | `0` (nécessaire avec le pooleur de Neon) |
| `SITE_URL` | `https://votre-domaine.fr` (ou l'adresse `.vercel.app` pour commencer) |
| `APP_SECRET` | la même valeur qu'à l'étape C |
| `TRUST_PROXY` | `1` |
| `STORAGE_DRIVER` | `s3` |
| `S3_BUCKET`, `S3_REGION` (`auto`), `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | valeurs de R2 |
| `SMTP_*`, `SMTP_FROM_NAME`, `MAIL_TO` | votre messagerie (obligatoire pour MFA et « mot de passe oublié ») |

Déployez. Ne mettez **jamais** ces valeurs dans le dépôt.

**E. Domaine** : Vercel → Settings → Domains → ajoutez votre domaine et créez les enregistrements DNS indiqués chez votre registraire ; mettez ensuite `SITE_URL` à jour et redéployez (canonical, sitemap et aperçus de partage en dépendent).

**F. Après la mise en ligne** : connectez-vous à `/admin`, complétez Paramètres (mentions légales), ajoutez votre CV si besoin (Admin → CV), relancez la recette de la section 1 sur l'adresse publique, soumettez le sitemap à Google Search Console.

**Mises à jour ultérieures** : `git push` → Vercel redéploie. Si une version ajoute une migration, lancez `npm run db:migrate` (étape C) **avant** de pousser.

### Alternatives simples (sans limite de 4,5 Mo)
Railway, Render ou Fly.io (Node + PostgreSQL gérés, ou Docker avec le `Dockerfile` fourni), ou un petit VPS avec `docker compose`. Sur ces hébergeurs `npm run start:prod` applique les migrations automatiquement et le stockage local sur volume suffit.

## 3. Check-list finale de mise en production
- [ ] `APP_SECRET` unique, long, hors dépôt · [ ] HTTPS actif · [ ] `SITE_URL` définitif
- [ ] Compte admin avec mot de passe fort + MFA activée · [ ] SMTP testé
- [ ] Mentions légales complètes · [ ] CV actif · [ ] favicon définitif
- [ ] Sauvegardes configurées (base + export) et restauration testée une fois
- [ ] Sitemap soumis · [ ] aperçu LinkedIn vérifié
