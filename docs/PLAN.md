# Plan par jalon

Source : [cahier des charges](cahier-des-charges.pdf). Chaque jalon se termine par une démo
sur l'Immich local et une CI verte.

## Jalon 0 — Environnement (en cours)
- [x] Repo `obscura`, licence AGPL-3.0 (ADR 0002)
- [x] `dev/immich/` : compose et `.env` officiels v3.4.2, version épinglée (ADR 0003)
- [x] Scripts `pnpm dev:immich`, `dev:immich:down`, `dev:immich:reset`
- [ ] Moteur Docker installé (OrbStack) et instance lancée
- [ ] Compte admin créé par le propriétaire, clé API dans `.env`
- [ ] `pnpm dev:seed` : ~100 photos libres (plusieurs années, GPS, vidéos) + albums imbriqués
- **Fait quand** : `pnpm dev:immich && pnpm dev:seed` donne un Immich peuplé ; le reset le vide.

## Jalon 1 — Fondations
- Monorepo pnpm + Turborepo, `packages/config` (tsconfig strict, ESLint, Prettier), Husky, Changesets
- `packages/immich-adapter` sur `@immich/sdk@3.4.2`, testé (Vitest, 90 %)
- `apps/server` (Hono) : session argon2 + cookie httpOnly/Secure/SameSite=Strict, proxy `/api/*`
  avec `x-api-key`, service des fichiers statiques, alerte si version Immich différente
- `apps/web` (Vite, React, TanStack Router/Query, i18next FR/EN) : login + liste des albums
- Dockerfile unique, `docker/docker-compose.example.yml`, CI GitHub Actions
- ADR : monorepo, BFF, stratégie de session, CSS Modules vs Tailwind
- **Fait quand** : `docker compose up` sert l'app, la connexion fonctionne, la page liste les
  albums réels, la clé API n'apparaît dans aucune réponse au navigateur.

## Jalon 2 — Design system
- Tokens (couleurs, rayons, espacements, ombres, durées, niveaux de verre) dans `packages/ui`
- Composants de base Radix stylés, effet liquid glass, page `/design`
- **Fait quand** : le propriétaire valide `/design`.

## Jalon 3 — Timeline et visionneuse
- Time buckets, grille TanStack Virtual, barre temporelle, sélection multiple
- Visionneuse plein écran chargée à la demande : clavier, swipe, pinch, vidéo, panneau infos, actions
- **Fait quand** : défilement fluide sur toute la bibliothèque, navigation clavier et swipe.

## Jalon 4 — Albums imbriqués
- `packages/album-tree` pur et testé (espaces, `/` doublés, casse, nœuds virtuels)
- Vue nœud + fil d'Ariane, « Tout afficher », création de sous-album, renommage avec aperçu
- **Fait quand** : arbre affiché, fusion des descendants, renommage en cascade après aperçu.

## Jalon 5 — Souvenirs et recherche
- Rangée de souvenirs + lecteur stories ; recherche ⌘K, CLIP, filtres combinés
- **Fait quand** : souvenirs en stories, recherche en langage naturel + filtres renvoient des résultats.

## Jalon 6 — Upload
- Glisser-déposer, 3 envois parallèles, progression, reprise, doublons par checksum, album cible
- **Fait quand** : 100 photos partent avec progression, doublons signalés, photos visibles.

## Jalon 7 — Partage, PWA et publication
- Liens partagés avec mot de passe, zone invité `/s/:clé` + `/guest-api/*` en liste blanche, rate limit
- PWA installable, hors ligne, zones sûres iOS ; Playwright + MSW sur les six fonctionnalités
- README, ARCHITECTURE, CONTRIBUTING complets ; repo passé public
- **Fait quand** : un invité voit uniquement son album ; installation sur iPhone et Android.

## Points ouverts
- [x] Nom : **Obscura** (libre sur GitHub ; `obscura` est pris sur npm mais le scope `@obscura` est libre, et les paquets restent privés)
- [x] Licence : `@immich/sdk` est AGPL-3.0, donc le projet est en AGPL-3.0
- [x] Version Immich épinglée : v3.4.2
- [ ] Exposition de la zone invité : Cloudflare Tunnel, Tailscale Funnel ou reverse proxy du NAS
- [ ] Références visuelles (capture de l'app de tâches, shots Dribbble/Mobbin) à ranger dans `docs/design/`
