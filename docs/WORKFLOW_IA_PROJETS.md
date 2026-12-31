# Workflow : remplir un projet avec une IA (lien Git + captures)

Principe : l'IA propose un **brouillon JSON**, vous **vérifiez** dans le dashboard, puis vous publiez. Rien n'est jamais publié automatiquement.

## Étapes
1. Donnez à votre assistant IA : le lien du dépôt Git (public), 1 à 5 captures d'écran, et le prompt ci-dessous.
2. Copiez le JSON obtenu dans Admin → Projets → *Importer (JSON IA)*. Un **brouillon** est créé avec des notes de relecture.
3. Ouvrez le brouillon : relisez chaque champ, ajoutez les captures (couverture/galerie avec texte alternatif), liez les compétences, corrigez, videz les notes, puis passez en *Publié*.

## Prompt à fournir à l'IA
```
Tu analyses un projet logiciel à partir du dépôt Git et de captures d'écran que je te fournis.
Produis UNIQUEMENT un objet JSON conforme au schéma ci-dessous. Règles strictes :
- N'invente rien : pas de lien, de métrique, de fonctionnalité, de date, de rôle ni de technologie qui ne soit visible dans le dépôt (README, package.json, code) ou sur les captures.
- Ce que tu ne peux pas vérifier = null (ou []), et tu le listes dans "a_verifier".
- "lien_depot" = l'URL du dépôt fournie. "lien_demo" = null sauf si une URL de démo figure explicitement dans le dépôt.
- "technologies" : uniquement celles prouvées (dépendances, fichiers de config).
- "resume" : 220 caractères maximum ; "description_markdown" : Markdown sobre (contexte, fonctionnalités observées, choix techniques), sans titre de niveau 1.
- Texte en français.

Schéma : voir ci-dessous.
```

## Format (champs en français)
```json
{
  "titre": "Nom du projet",
  "slug": null,
  "resume": "Une phrase de 220 caractères maximum.",
  "description_markdown": "## Contexte\n…\n\n## Fonctionnalités\n- …",
  "categorie": "Web",
  "role": null,
  "periode": null,
  "technologies": ["Next.js", "PostgreSQL"],
  "lien_demo": null,
  "lien_depot": "https://github.com/utilisateur/depot",
  "a_verifier": ["Rôle exact dans le projet", "Existence d'une démo en ligne"]
}
```
Schéma formel généré depuis le code : [project-import.schema.json](project-import.schema.json) (`npm run docs:schema` le régénère). Validation côté serveur : URLs `http(s)` uniquement, longueurs limitées, slug unique (suffixe `-2`, `-3`… si besoin). Les titres, textes et liens importés sont toujours relus par vous avant publication.
