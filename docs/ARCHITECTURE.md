# Architecture

```
src/
├── app/
│   ├── (site)/            pages publiques (accueil, projets, veille, blog, mentions…)
│   ├── admin/             login + (panel)/ pages du dashboard + actions.ts (Server Actions)
│   ├── api/contact/       formulaire de contact (JSON ou redirection sans JS)
│   ├── cv/ media/         CV à URL stable, médias servis depuis le stockage
│   └── sitemap, robots, opengraph-image, not-found, error
├── components/            UI publique ; ui/ = shadcn/ui ; admin/ = formulaires et listes génériques
├── lib/
│   ├── db/                schéma Drizzle + connexion
│   ├── auth/              mots de passe (scrypt), sessions, défis MFA / réinitialisation, compte
│   ├── security/          jetons, CSRF/origine, limitation de débit
│   ├── storage/           disque local ou S3/R2, traitement d'images (sharp)
│   ├── content/queries.ts lecture publique (source unique de contenu : ARC-02)
│   ├── admin/             écriture : content.ts (CRUD testable), lists.ts (recherche/pagination), bulk.ts (actions en lot), export.ts
│   ├── rss.ts             génération RSS 2.0 (texte échappé)
│   └── validation/        schémas zod (contact, import IA, helpers)
├── proxy.ts               filtre optimiste de /admin (cookie présent)
drizzle/                   migrations SQL · scripts/ migrate, seed, create-admin, images, favicons
tests/                     Vitest (base PostgreSQL réelle) · e2e/ Playwright + axe
legacy/                    ancien site conservé
```

## Source unique de contenu (ARC-02)
Les pages publiques ne lisent que `lib/content/queries.ts` (statut `published` uniquement). Accueil (projets à la une), catalogue et fiches projets viennent de la même table `projects`. Les compétences référencent les projets « preuve » (`skill_projects`).

## Modèle de données
`site_settings` (ligne unique) · `projects` (+ `project_media`, `skill_projects`) · `skills` · `experiences` · `veille_entries` (URL source obligatoire, vérifiée par contrainte) · `posts` · `media` · `cv_files` (un seul actif, garanti par index unique partiel) · `contact_messages` · `admin_users` · `admin_sessions` · `rate_limits`. Migrations : `drizzle/` (`npm run db:generate` après modification du schéma, `npm run db:migrate`).

## Sécurité
- **Authentification** : mot de passe haché scrypt ; session = jeton aléatoire dont seul le SHA-256 est stocké ; cookie `HttpOnly`, `SameSite=Strict`, `Secure` + préfixe `__Host-` en production ; expiration 7 jours max / 12 h d'inactivité.
- **Écritures** : toute Server Action appelle `assertAdminWrite` (session valide côté serveur + origine identique + jeton CSRF propre à la session). `proxy.ts` n'est qu'un premier filtre.
- **Login** : limitation par IP (10/15 min) et par e-mail (5/15 min) en base, message d'erreur générique, hash factice pour les e-mails inconnus.
- **Contact** : champ piège invisible, jeton signé HMAC horodaté (délai minimal), limite par empreinte d'IP (3/10 min) + plafond global, Turnstile optionnel, validation zod, message enregistré **avant** l'envoi SMTP, IP jamais stockée en clair, purge selon la durée annoncée (12 mois par défaut).
- **Fichiers** : images décodées puis ré-encodées en WebP (EXIF retiré, 8 Mo max) ; CV : signature PDF vérifiée, 10 Mo ; clés de stockage validées (pas de traversée de chemin).
- **Markdown** : HTML brut ignoré + `rehype-sanitize`.
- **En-têtes** : CSP, HSTS (prod), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy ; `X-Robots-Tag: noindex` sur `/admin` et `/api`.
- **CSP à nonce** : `src/proxy.ts` génère un nonce par requête ; `script-src` n'autorise que `'self'`, ce nonce et `'strict-dynamic'` (aucun `'unsafe-inline'` pour les scripts). Possible car toutes les pages sont rendues dynamiquement. Reste `style-src 'unsafe-inline'` (attributs `style=""` de React) : risque faible, pas d'exécution de code.
- **MFA / oubli de mot de passe** : table `admin_challenges` (empreintes seulement), code à 6 chiffres HMAC, 5 essais, usage unique, réponses identiques pour un compte inexistant, sessions révoquées à chaque changement de mot de passe.
- L'IP client n'est lue dans `X-Forwarded-For` que si `TRUST_PROXY=1`.

## Choix techniques
Drizzle (typé, migrations SQL lisibles), pages dynamiques (`force-dynamic`) pour afficher immédiatement les modifications du dashboard et builder sans base, stockage abstrait (local/S3) pour héberger partout.
