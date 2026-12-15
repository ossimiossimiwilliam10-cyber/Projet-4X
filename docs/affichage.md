# Architecture de l'affichage et de l'interface (F1)

Ce document décrit l'organisation des trois dossiers de présentation (`src/app/`, `src/render/`, `src/ui/`), qui dialoguent avec le moteur uniquement par le contrat `src/engine/contract.ts`.

## 1. Organisation des dossiers

- **`src/app/` — La partie en cours et la persistance**
  - `meta.ts` : le titre du jeu (`GAME_TITLE`).
  - `engine.ts` : l'unique point d'entrée vers le moteur (`export const engine: EngineApi`). Aujourd'hui branché sur `doublure.ts`, il basculera en une ligne sur `src/engine` à l'intégration.
  - `doublure.ts` : implémentation temporaire et pure de `EngineApi` (carte cylindrique de démonstration, déplacements, fondation de villes, brouillard, tours).
  - `session.ts` : le hook `useGameSession`, **seul endroit** qui détient le `GameState` courant, l'unité choisie et le journal d'événements, et seul endroit qui appelle `engine.applyCommand`. L'état reçu du moteur n'y est jamais muté.
  - `storage.ts` : sauvegarde automatique (`auto`) et manuelle (`manual`) dans `localStorage` compressée en gzip (`CompressionStream('gzip')`), ainsi que l'export et l'import de fichiers `.json` lisibles.

- **`src/render/` — La carte hexagonale (PixiJS 8)**
  - `palette.ts` : toutes les couleurs de la carte et des cinq joueurs.
  - `hexGeometry.ts` : conversion grille ↔ pixels (pointe en haut, `odd-r`), arêtes de frontières, dépliage continu des trajets et centroïde avec bouclage est-ouest.
  - `WorldRenderer.ts` : scène WebGL découplée de React. Le terrain et le brouillard sont découpés en blocs (`16 × 16` cases) dont chaque `GraphicsContext` est partagé entre trois copies horizontales (`-1`, `0`, `+1`) pour assurer un tour du monde sans couture. Seuls les blocs modifiés sont redessinés et seuls les blocs visibles à l'écran sont affichés (frustum culling).
  - `MapView.tsx` : composant React enveloppant `WorldRenderer` et gérant proprement le cycle asynchrone `Application.init()` / `destroy()` sous `StrictMode`.

- **`src/ui/` — Les écrans et panneaux (React + CSS simple)**
  - `labels.ts` : tous les textes français, libellés de terrains et d'unités, raisons de refus du moteur, erreurs de chargement et filtrage des événements IA selon la visibilité du joueur 0.
  - `HomeScreen.tsx` : accueil (nouvelle partie, graine, taille, adversaires, continuer, charger, importer).
  - `GameScreen.tsx` : écran de jeu assemblant `TopBar`, `MapView`, `UnitPanel`, `EventFeed`, `GameMenu`, le bandeau de lecture de case et les raccourcis clavier.

## 2. Où vivent les couleurs et les mots

- **Les couleurs** vivent exclusivement dans `src/render/palette.ts` (`TERRAIN_COLORS`, `RELIEF_COLORS`, `VEGETATION_COLORS`, `PLAYER_PALETTE`, `OVERLAY_COLORS`) et dans les variables CSS en tête de `src/styles.css` pour l'habillage des panneaux. Les cinq teintes de joueurs sont inspirées de la palette Okabe-Ito afin de rester distinctes sur tous les terrains, y compris pour les daltoniens.
- **Les mots** vivent dans `src/ui/labels.ts` (`UNIT_TYPE_LABELS`, `TERRAIN_LABELS`, `RELIEF_LABELS`, `VEGETATION_LABELS`, `REFUSAL_MESSAGES`, `UI_LABELS`). Toute nouvelle raison de refus ajoutée au contrat est traduite dans `REFUSAL_MESSAGES`, avec repli automatique sur `DEFAULT_REFUSAL_MESSAGE`.

## 3. Comment étendre l'interface

- **Ajouter une couche sur la carte** : dans `src/render/WorldRenderer.ts`, créer un `Container` dédié (et, pour une couche statique ou semi-statique, un `GraphicsContext` partagé entre les trois copies `WRAP_COPIES = [-1, 0, 1]`), l'insérer à la hauteur voulue dans `this.worldRoot.addChild(...)`, mettre à jour son décalage dans `updateWrapOffsets()` et son masquage hors écran dans `updateViewportCulling()`.
- **Ajouter un panneau React** : créer un composant pur dans `src/ui/` (uniquement des composants exportés dans les fichiers `.tsx` pour respecter `react-refresh`), lire les données depuis `GameState` ou `engine` sans jamais muter l'état, envoyer les ordres via `onCommand`, et monter le panneau dans `src/ui/GameScreen.tsx`.
- **Ajouter un raccourci clavier** : l'enregistrer dans l'écouteur `handleKeyDown` de `src/ui/GameScreen.tsx` (en ignorant les champs de formulaire et le menu ouvert, et en appelant `event.preventDefault()`), puis ajouter son essai dans `src/ui/GameUi.test.tsx`. Pour les touches directionnelles liées à la position physique sur le clavier (comme ZQSD), lire `event.code` dans `WorldRenderer.ts`.
