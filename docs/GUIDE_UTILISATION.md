# Guide d'utilisation du dashboard

Connexion : `/admin/login` (compte créé avec `npm run admin:create`). Déconnexion : bouton en bas du menu. La session expire après 12 h d'inactivité.

**Mon compte** : activer le code par e-mail (MFA), changer le mot de passe. **Mot de passe oublié** : lien sur la page de connexion (nécessite le SMTP).

Le **tableau de bord** liste les points à compléter (mentions légales, CV actif, e-mail public…).

## Listes, recherche et actions en lot
Chaque liste (projets, compétences, veille, blog, messages) a une recherche, un filtre et une pagination (20 par page). Cochez des lignes (ou « Tout sélectionner »), choisissez une action (publier, repasser en brouillon, mettre à la une, supprimer, marquer lu…) puis « Appliquer ». Les éléments incomplets (projet sans résumé, veille sans synthèse, article trop court) ne sont **pas** publiés et sont comptés comme « ignorés ». La suppression demande confirmation.

## Export et sauvegarde
Tableau de bord → « Exporter toutes mes données (JSON) ». La sauvegarde automatique se configure côté serveur (`npm run backup`, voir CONFIGURATION).

## Flux RSS
`/blog/rss.xml` et `/veille/rss.xml` : à donner aux lecteurs d'actualités. Ils se mettent à jour tout seuls à chaque publication.

## Statuts
**Brouillon** = invisible du public. **Publié** = visible. **À la une** (projets) = affiché sur l'accueil.

## Projets
Admin → Projets → *Nouveau projet*. Titre obligatoire ; résumé obligatoire pour publier ; slug = adresse de la page (généré depuis le titre si vide). Description en Markdown avec aperçu. Liens démo/Git : `http(s)` uniquement. Image de couverture et galerie : JPEG/PNG/WebP/AVIF, convertis automatiquement en WebP ; renseignez le texte alternatif. Cochez les **compétences prouvées** par le projet. Les *notes de relecture* sont privées. Pour ~30 projets, utilisez l'ordre d'affichage et la case « à la une » (3 à 6 projets phares).

## Import assisté par IA
Admin → Projets → *Importer (JSON IA)*. Voir [WORKFLOW_IA_PROJETS.md](WORKFLOW_IA_PROJETS.md). Toujours créé en brouillon.

## Compétences
Nom + catégorie (uniques ensemble), niveau, icône (nom d'un fichier de `public/icons`), statut, projets « preuve ».

## Parcours
Formations et expériences : période affichée en texte libre, missions (une par ligne). Vérifiez toutes les dates.

## Veille
Chaque entrée exige un titre, une **source (nom + URL)**, la date de la source ; une entrée publiée exige votre synthèse (≥ 20 caractères).

## Blog
Articles Markdown, étiquettes, image, date de publication. Un article publié doit faire au moins 50 caractères.

## CV
Téléversez un PDF (10 Mo max). Il devient actif s'il est le premier ; sinon cliquez *Activer*. L'adresse publique `/cv` (et `/cv?download=1`, ainsi que l'ancien `/assets/cv/neelCV.pdf`) ne change jamais. Le CV actif ne peut pas être supprimé.

## Messages
Tous les messages du formulaire y sont conservés, même si l'e-mail n'a pas pu partir (statut affiché). Marquez lus ou supprimez. Suppression automatique au-delà de la durée de conservation (Paramètres).

## Paramètres
Identité publique unique, accroche, présentation, SEO, contact, téléphone (case d'affichage), bloc alternance, mentions légales, visuels.

## Dépannage
- « Jeton CSRF invalide » : rechargez la page.
- « Trop de tentatives » à la connexion : attendez 15 minutes.
- Code MFA non reçu : vérifiez les courriers indésirables et la configuration SMTP ; sinon `npm run admin:mfa -- off votre@email.fr` sur le serveur.
- Une modification non enregistrée : le navigateur vous prévient si vous quittez la page.
- Image refusée : format ou taille (8 Mo) ; PDF refusé : fichier non PDF ou > 10 Mo.
