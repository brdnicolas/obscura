# Plan par jalon

Source : [cahier des charges](cahier-des-charges.pdf). Chaque jalon se termine par une démo
sur l'Immich local et une CI verte.

## Jalon 0 — Environnement (terminé)

- [x] Repo `obscura`, licence AGPL-3.0 (ADR 0002)
- [x] `dev/immich/` : compose et `.env` officiels v3.4.2, version épinglée (ADR 0003)
- [x] Scripts `pnpm dev:immich`, `dev:immich:down`, `dev:immich:reset`
- [x] Moteur Docker installé (OrbStack) et instance lancée
- [x] Compte admin créé par le propriétaire, clé API dans `.env`
- [x] `pnpm dev:seed` : ~100 photos libres (plusieurs années, GPS, vidéos) + albums imbriqués
- **Fait quand** : `pnpm dev:immich && pnpm dev:seed` donne un Immich peuplé ; le reset le vide.

## Jalon 1 — Fondations (terminé)

- [x] Monorepo pnpm + Turborepo, `packages/config` (TS strict, ESLint, Prettier), Husky + lint-staged, Changesets
- [x] `packages/immich-adapter` sur `@immich/sdk@3.4.2`, 100 % de couverture
- [x] `apps/server` (Hono) : session argon2 + cookie signé httpOnly/Secure/SameSite=Strict, limitation
      des essais, proxy `/api/*` avec `x-api-key`, fichiers statiques + fallback SPA, alerte de version Immich
- [x] `apps/web` (Vite, React, TanStack Router/Query, i18next FR/EN typé) : login + liste des albums
- [x] Dockerfile unique, `docker/docker-compose.example.yml`, overlay de dev, CI GitHub Actions
- [x] ADR 0004 à 0008 (monorepo, BFF, session, frontière du SDK, stack front)
- **Validé** : l'image Docker branchée sur l'Immich local sert l'app, la connexion fonctionne, la page
  liste les 4 albums réels, la clé API n'apparaît dans aucune réponse (test automatisé + vérification manuelle).

## Jalon 2 — Design system (validé)

- [x] Tokens dans `packages/ui` : surfaces, texte, accent, rayons, espacements, ombres, durées, verre
- [x] Contraste WCAG AA vérifié par un test sur les tokens
- [x] Composants Radix stylés : Button, IconButton, TextField, SearchField, Chip, Switch, SegmentedControl,
      Dialog, Menu, Tooltip, Glass, Surface, Sidebar, TabBar, Thumbnail, Avatar, ProgressBar, Spinner (tests)
- [x] Site de documentation `/design` : page de garde, 7 fondations, 17 composants (démo, code, props, à faire / à éviter), 4 motifs, recherche ⌘K
- [x] L'app existante (login, albums, coque barre latérale / onglets) utilise le design system
- [x] **Validation de `/design` par le propriétaire**

## Jalon 3 — Timeline et visionneuse

- [x] Adaptateur : mois de la timeline, contenu d'un mois, détail, favori, corbeille (jamais de suppression définitive), URLs médias
- [x] Grille carrée par mois (TanStack Virtual, fenêtre) : mise en page calculée à partir des seuls comptes,
      donc aucun saut au chargement ; aperçus ThumbHash, badges vidéo et favori
- [x] Barre temporelle (années, position, bulle du mois en glissant)
- [x] Sélection multiple : bouton Sélectionner, ⌘-clic, ⇧-clic pour une plage, appui long ; favori et corbeille
- [x] Visionneuse plein écran chargée à la demande (`/?asset=<id>`) : ← → entre les mois, Échap, I, F, Suppr ;
      swipe, tirer vers le bas pour fermer, pinch, double-tap, pinch trackpad ; vidéo en flux (Range via le BFF) ;
      panneau infos (date, lieu, appareil, fichier, personnes) ; télécharger l'original
- [ ] Mesurer la fluidité sur une grosse bibliothèque (~50 000 éléments) — non mesuré, l'Immich local n'en a que 100
- **Fait quand** : défilement fluide sur toute la bibliothèque, navigation clavier et swipe.

## Jalon 4 — Albums imbriqués

- [x] `packages/album-tree` pur et testé (espaces, `/` doublés, casse, nœuds virtuels) — ADR 0010
- [x] Vue nœud + fil d'Ariane, sous-albums, photos des sous-albums toujours fusionnées (via la recherche)
- [x] Création et renommage sur place dans la tuile, suppression avec confirmation (photos conservées), renommage en cascade avec aperçu et conflits
- **Fait quand** : arbre affiché, fusion des descendants, renommage en cascade après aperçu.

## Jalon 5 — Souvenirs et recherche

- [x] Rangée de souvenirs « ce jour-là » + lecteur stories (barres, tap/maintien, ← → Espace, enchaînement, vu)
- [x] Recherche ⌘K en overlay verre au-dessus de l'écran courant : langage naturel (CLIP, par pertinence) combiné à personnes, lieu, type, favoris
- [x] Personnes : rangée d'avatars dans la recherche (une ou plusieurs), page `/people`, photos d'une personne, nommer un visage
- [ ] Vérifier les personnes sur de vraies photos : la bibliothèque de test n'a aucun visage reconnu
- **Fait quand** : souvenirs en stories, recherche en langage naturel + filtres (dont personnes) renvoient des résultats.

## Jalon 6 — Upload

- Glisser-déposer, 3 envois parallèles, progression, reprise, doublons par checksum, album cible
- **Fait quand** : 100 photos partent avec progression, doublons signalés, photos visibles.
- [x] File d'envoi (3 en parallèle, reprises automatiques puis manuelles), SHA-1 + bulk-upload-check (ADR 0011)
- [x] Bouton Importer dans les en-têtes, dépôt n'importe où, album cible sur la page d'un album
- [x] Panneau de progression (octets), doublons et formats refusés signalés
- [ ] Envoyer 100 nouvelles photos d'un coup sur une vraie instance (testé : doublons réels, et 18 RAW importés)

## Jalon 7 — Partage, PWA et publication

- Liens partagés avec mot de passe, zone invité `/s/:clé` + `/guest-api/*` en liste blanche, rate limit
- PWA installable, hors ligne, zones sûres iOS ; Playwright + MSW sur les six fonctionnalités
- README, ARCHITECTURE, CONTRIBUTING complets ; repo passé public
- **Fait quand** : un invité voit uniquement son album ; installation sur iPhone et Android.
- [x] Liens partagés : créer (mot de passe, expiration, téléchargement), copier, révoquer (ADR 0012)
- [x] Zone invité `/guest-api/:clé` en liste blanche, cookie scopé, limite d'essais, vérifiée sur l'Immich local
- [x] Page invité `/s/:clé` : mot de passe, grille et visionneuse en lecture seule
- [x] PWA installable, hors ligne (miniatures vues, vidé à la déconnexion), zones sûres iOS (ADR 0013)
- [ ] Installation vérifiée sur un vrai iPhone et un Android
- [x] Playwright sur les parcours principaux (connexion, timeline et visionneuse, corbeille, albums, recherche, import, partage invité ; ordinateur et iPhone, contre un faux Immich)
- [x] README (installation, configuration, exposition), ARCHITECTURE, DEVELOPMENT, CONTRIBUTING complets
- [x] Repo passé public (12/12/2026)

## Points ouverts

- [x] Nom : **Obscura** (libre sur GitHub ; `obscura` est pris sur npm mais le scope `@obscura` est libre, et les paquets restent privés)
- [x] Licence : `@immich/sdk` est AGPL-3.0, donc le projet est en AGPL-3.0
- [x] Version Immich épinglée : v3.4.2
- [ ] Exposition de la zone invité : Cloudflare Tunnel, Tailscale Funnel ou reverse proxy du NAS
- [ ] Références visuelles (capture de l'app de tâches, shots Dribbble/Mobbin) à ranger dans `docs/design/`
