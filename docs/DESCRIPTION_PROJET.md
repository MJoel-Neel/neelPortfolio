# Description du projet

## Objectif
Présenter le profil, les compétences et les réalisations de Neel Allohan (étudiant BTS SIO SLAM) auprès des recruteurs, et faciliter la recherche d'une alternance. Le contenu se met à jour depuis un tableau de bord, sans modifier le code.

## Pourquoi cette refonte
L'ancien site (HTML/JS/PHP statique) était difficile à maintenir : contenus codés en dur, fichier `config.php` absent du dépôt, limitation de débit contournable, images de 9,4 Mo, pas de SEO, plusieurs défauts d'accessibilité, une seule fiche projet. La refonte applique l'Option C de l'audit : Next.js + TypeScript + Tailwind + dashboard maison sur PostgreSQL.

## Public visé
- Visiteurs / recruteurs : site public.
- Propriétaire du portfolio : dashboard `/admin`.

## Fonctionnalités
Voir le README. Chaque contenu possède un statut **brouillon / publié** ; projets et articles peuvent être **mis à la une**.

## Décisions prises par défaut (à confirmer)
| Sujet | Valeur actuelle | Où changer |
| --- | --- | --- |
| Nom public | « Neel Allohan » | Paramètres |
| Intitulé | « Développeur web Fullstack » (« & Mobile » retiré : aucune preuve mobile publiée) | Paramètres |
| Téléphone | **Masqué** (non affiché) | Paramètres → « Afficher le téléphone » |
| Langue | Français uniquement (pas d'EN) | — |
| Bloc alternance | Affiché, zone Île-de-France ; domaine/début/rythme à préciser | Paramètres |
| Dates BTS / stages | Reprises telles quelles de l'ancien site, **non vérifiées** | Parcours |
| Visuel d'accueil | Illustration de l'ancien site, avec texte alternatif descriptif | Paramètres |
| Veille | Vide : chaque entrée exige une source réelle | Veille |
| Mentions légales | Champs vides → avertissement au tableau de bord | Paramètres |
| Projets V1/V2 du portfolio | Publiés, non mis à la une | Projets |

## Limites connues
- CSP à nonce pour les scripts ; seuls les styles gardent `'unsafe-inline'` (attributs `style` de React) : voir ARCHITECTURE.md.
- Un seul compte administrateur (pas de gestion multi-utilisateurs, pas d'historique des versions, pas de recadrage d'image, pas de réordonnancement par glisser-déposer : l'ordre se règle par un nombre).
- Docker (Dockerfile + compose) fourni mais non exécuté dans l'environnement de développement.
- Sans SMTP configuré, les messages sont uniquement lus dans `/admin/messages`.
- Le dossier `legacy/` contient encore l'ancien HTML (avec le téléphone en clair) : à supprimer avant toute publication du dépôt si vous souhaitez le retirer de l'historique visible.
- Les tests e2e vérifient l'accessibilité automatiquement (thème par défaut) ; un audit manuel (clavier, lecteur d'écran) reste recommandé.
