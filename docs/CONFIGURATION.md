# Configuration

## Variables d'environnement (`.env`, modèle : `.env.example`)
| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `DATABASE_URL` | oui | Connexion PostgreSQL |
| `SITE_URL` | oui | URL publique (canonical, sitemap, Open Graph), sans `/` final |
| `APP_SECRET` | oui | ≥ 32 caractères aléatoires (`openssl rand -base64 48`) ; signe les jetons de formulaire |
| `TRUST_PROXY` | non | `1` derrière un proxy de confiance (IP réelle pour la limitation de débit) |
| `SMTP_HOST/PORT/USER/PASS`, `SMTP_FROM`, `SMTP_FROM_NAME`, `MAIL_TO` | non | Envoi des e-mails de contact (mêmes noms que l'ancien `config.php`) ; sans SMTP les messages restent consultables dans `/admin/messages` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | non | Anti-robot Cloudflare Turnstile |
| `STORAGE_DRIVER` | non | `local` (défaut) ou `s3` |
| `UPLOAD_DIR` | non | Dossier local des fichiers (monter un volume en production) |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL` | si S3 | Stockage S3 / Cloudflare R2 |
| `CONTACT_MIN_FILL_SECONDS` | non | Délai minimal de remplissage (3 s) |
| `BACKUP_DIR`, `BACKUP_KEEP` | non | Dossier et nombre de sauvegardes conservées (`npm run backup`) |

Ne placez jamais de secrets dans le dépôt. L'ancien `config.php` (qui lisait `.env` via phpdotenv) est conservé dans `legacy/` ; il ne contient aucun secret. Si d'anciens mots de passe SMTP ont circulé, changez-les.

## Connexion sécurisée : MFA et mot de passe oublié
- Ces deux fonctions envoient un e-mail : elles exigent `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (le destinataire est l'e-mail du compte, `MAIL_TO` n'est pas utilisé).
- **MFA** : activez-la dans Admin → Mon compte (impossible tant que le SMTP n'est pas configuré). `npm run admin:create` l'active d'office pour un nouveau compte si le SMTP est configuré (`ADMIN_MFA=0` pour l'éviter). Le code à 6 chiffres est valable 10 minutes, 5 essais maximum.
- **Mot de passe oublié** : `/admin/login/oublie` envoie un lien valable 30 minutes, à usage unique. Changer le mot de passe ferme toutes les sessions.
- **Secours** (SMTP en panne, accès perdu) : `npm run admin:mfa -- off votre@email.fr` désactive la MFA ; `npm run admin:create` réinitialise le mot de passe. Ces commandes exigent un accès au serveur, pas au site.

## Thème et couleurs (shadcn/ui + tweakcn)
Les couleurs, rayons, polices et ombres sont des variables CSS au format shadcn/ui dans `src/app/globals.css` (blocs `:root` = thème clair, `.dark` = sombre). Pour changer l'apparence : sur tweakcn.com, éditez un thème, cliquez « Code », puis remplacez ces deux blocs. Les couleurs de lien et d'erreur textuelle sont recalculées automatiquement pour rester lisibles. Après un changement : `npm run test:e2e` (les tests d'accessibilité vérifient les contrastes en clair et en sombre) ; un thème très clair/fluo peut échouer au contraste AA, c'est le but du test. Les composants sont dans `src/components/ui/` (code shadcn/ui, modifiable).

## Sauvegardes et export
- **Export à la demande** : Admin → Tableau de bord → « Exporter toutes mes données (JSON) » (sans mot de passe ni donnée technique sensible).
- **Sauvegarde automatique** : `npm run backup` crée `backups/<date>/content.json` + `uploads.tar.gz` (stockage local) et garde les `BACKUP_KEEP` dernières (14). Exemple cron : `0 3 * * * cd /chemin/projet && npm run backup >> backups/backup.log 2>&1`.
- Ce n'est pas une sauvegarde complète de la base : planifiez aussi `pg_dump` (ex. `pg_dump "$DATABASE_URL" | gzip > neel-$(date +%F).sql.gz`) ou activez les sauvegardes de votre hébergeur PostgreSQL. Avec S3/R2, activez le versionnage du bucket. Testez une restauration au moins une fois.

## Base de données
`npm run db:migrate` (aussi exécuté par `npm run start:prod`). `npm run db:seed` reprend les données de l'ancien site (idempotent : relancer ne duplique rien). `npm run admin:create` crée ou met à jour le compte (variables `ADMIN_EMAIL` / `ADMIN_PASSWORD` possibles pour l'automatisation ; changer le mot de passe révoque les sessions).

## Tests
- Unitaires / base : `TEST_DATABASE_URL=postgres://user:pass@host/neel_test npm test` (base dédiée, **vidée à chaque lancement**).
- E2E : base seedée, compte admin `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` créé via `admin:create`, `npm run build`, puis `npm run test:e2e` (lance `next start` sur le port 3100 ; `DATABASE_URL` doit être défini : les compteurs de débit sont remis à zéro et une session admin est ouverte une fois pour tous les tests). Chromium via Playwright (`npx playwright install chromium`).

## Favicon et identité visuelle (PROVISOIRES)
Fichiers génériques générés par `npm run assets:favicons` : `public/favicon.svg`, `favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`, `android-chrome-192x192.png`, `android-chrome-512x512.png`, `site.webmanifest`. Pour utiliser votre logo : remplacez simplement ces fichiers en gardant les mêmes noms (ou modifiez `scripts/generate-favicons.mjs` puis relancez la commande), et ajustez `theme_color` dans `site.webmanifest`. Les références HTML sont dans `src/app/layout.tsx`.

## Mentions légales
Renseignez éditeur, e-mail légal et hébergeur dans Admin → Paramètres : le tableau de bord signale ce qui manque. Ces informations sont à fournir par vous, rien n'est inventé.

## Déploiement : check-list
1. PostgreSQL + variables d'environnement. 2. `npm ci && npm run build`. 3. `npm run start:prod`. 4. HTTPS actif. 5. `npm run admin:create`. 6. Stockage persistant. 7. Compléter Paramètres, CV, projets. 8. Soumettre `/sitemap.xml` aux moteurs de recherche. 9. (option) tâche planifiée `npm run maintenance:purge`.
