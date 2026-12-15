# Architecture de l'affichage et de l'interface (F1–F2)

Ce document décrit l'organisation des trois dossiers de présentation (`src/app/`, `src/render/`, `src/ui/`), qui dialoguent avec le moteur uniquement par le contrat `src/engine/contract.ts`.

## 1. Organisation des dossiers

- **`src/app/` — La partie en cours et la persistance**
  - `meta.ts` : le titre du jeu (`GAME_TITLE`).
  - `engine.ts` : l'unique point d'entrée vers le moteur (`export const engine: EngineApi`). Branché sur `doublure.ts` pendant le développement en parallèle de F2, il rebascule en une ligne sur `src/engine` à l'intégration.
  - `doublure.ts` : fine enveloppe temporaire (< 300 lignes) autour du moteur réel pour simuler `cityReport`, `productionOptions`, `workOptions`, `StartWork` et la vie des villes/travaux en fin de tour.
  - `session.ts` : le hook `useGameSession`, **seul endroit** qui détient le `GameState` courant (doublé d'une référence synchrone `gameStateRef` pour enchaîner deux ordres rapides sans état périmé), la sélection active (unité ou ville) et le journal d'événements, et seul endroit qui appelle `engine.applyCommand`. Quand une unité n'attend plus d'ordre, la sélection avance seule vers l'unité suivante puis vers les villes qui attendent.
  - `storage.ts` : sauvegarde automatique (`auto`) et manuelle (`manual`) dans `localStorage` compressée en gzip (`CompressionStream('gzip')`), ainsi que l'export et l'import de fichiers `.json` lisibles.

- **`src/render/` — La carte hexagonale (PixiJS 8)**
  - `palette.ts` : toutes les couleurs de la carte, des aménagements, des pastilles de rendement et des cinq joueurs.
  - `hexGeometry.ts` : conversion grille ↔ pixels (pointe en haut, `odd-r`), arêtes de frontières, dépliage continu des trajets et centroïde avec bouclage est-ouest.
  - `WorldRenderer.ts` : scène WebGL découplée de React.
    - **Blocs `16 × 16`** : chaque bloc construit sa géométrie dans un `GraphicsContext` partagé entre trois copies horizontales (`-1`, `0`, `+1`) pour un tour du monde sans couture. La clé de cache de chaque case encode `(visibilité, végétation, aménagement)` afin de redessiner immédiatement un défrichage ou la pose d'une ferme (`farm`, trois bandes agricoles inclinées) ou d'une mine (`mine`, galerie boisée et tas de minerai). Seuls les blocs visibles à l'écran sont affichés (frustum culling).
    - **Villes et unités** : chaque bannière de ville affiche `Nom · population` et détecte les clics directs pour toujours ouvrir le panneau de ville. Les Ouvriers au travail (`unit.work !== null`) portent un anneau ambré et un médaillon d'outil croisé en haut à droite de leur pion.
    - **Surcouches (`overlayLayer`)** : cases atteignables, trajet continu avec pastilles textuelles de fin de tour (`ce tour`, `prochain`, `dans N t.`), et, lorsqu'une ville est choisie, cerclage de ses cases exploitables (`workableTiles`), mise en valeur de ses cases travaillées (`workedTiles`) et affichage de leurs rendements (`tileYield`) par des signes géométriques lisibles sans zoomer (disques verts pour la nourriture, losanges ambrés pour la production).
  - `MapView.tsx` : composant React enveloppant `WorldRenderer`, gérant proprement le cycle asynchrone `Application.init()` / `destroy()` sous `StrictMode`, le badge IPS (`F3`) et le mode de révélation complète de développement (`F9`).

- **`src/ui/` — Les écrans et panneaux (React + CSS simple)**
  - `labels.ts` : tous les textes français (terrains, unités, bâtiments, aménagements, orientations, formulation des trajets, phrases de refus avec repli par défaut, erreurs de chargement et événements filtrés selon la visibilité du joueur 0).
  - `HomeScreen.tsx` : accueil (nouvelle partie, graine, taille, adversaires, continuer, charger, importer).
  - `TopBar.tsx` : barre supérieure affichant le peuple, le tour et le décompte combiné des unités et villes qui attendent un ordre (cliquable, comme `Tab`).
  - `UnitPanel.tsx` : panneau de l'unité choisie, incluant pour les Ouvriers les travaux possibles avec leur durée (`workOptions`) et l'état du chantier en cours (`unit.work`).
  - `CityPanel.tsx` : panneau de la ville choisie, alimenté par `cityReport` et `productionOptions` (nom, population, stock/surplus/croissance ou famine, production avec barre d'avancement et blocage éventuel `NeedsPopulation`, orientation en 3 boutons `SetCityFocus`, liste de fabrication `SetProduction`, bâtiments).
  - `GameScreen.tsx` : écran de jeu reliant la carte, les panneaux, le menu (`GameMenu`), le fil d'événements (`EventFeed`), la lecture de case et les raccourcis clavier.

## 2. Où vivent les couleurs et les mots

- **Les couleurs** vivent dans `src/render/palette.ts` (`TERRAIN_COLORS`, `RELIEF_COLORS`, `VEGETATION_COLORS`, `IMPROVEMENT_COLORS`, `PLAYER_PALETTE`, `OVERLAY_COLORS`) et dans les variables CSS en tête de `src/styles.css`.
- **Les mots** vivent dans `src/ui/labels.ts` (`UNIT_TYPE_LABELS`, `BUILDING_LABELS`, `IMPROVEMENT_LABELS`, `WORK_LABELS`, `CITY_FOCUS_LABELS`, `TERRAIN_LABELS`, `REFUSAL_MESSAGES`, `UI_LABELS`).

## 3. Outils de mesure et d'extension

- **Compteur IPS (`F3`) et carte révélée en développement (`F9`)** :
  - `F3` affiche/masque le compteur discret d'images par seconde, le temps moyen par image en millisecondes et le nombre de blocs affichés.
  - `F9` (actif **uniquement** quand `import.meta.env.DEV` est vrai) demande à `WorldRenderer` de dessiner toute la carte comme connue (`Visibility.Visible`) sans jamais modifier `GameState`, ce qui permet de mesurer les performances réelles sur une grande carte `106 × 66` entièrement découverte.
- **Ajouter une couche, un panneau ou un raccourci** :
  - *Couche carte* : ajouter un `Container` (ou un `GraphicsContext` partagé sur `WRAP_COPIES`) dans `WorldRenderer.ts`, mettre à jour `updateWrapOffsets()` et `updateViewportCulling()`. Pour un nouvel aménagement, compléter `encodeImprovement` et `drawImprovement`.
  - *Panneau React* : créer un composant pur dans `src/ui/` (exporter uniquement des composants dans les `.tsx`), lire l'état via `GameState` / `engine`, émettre les ordres via `onCommand`, et l'intégrer dans `GameScreen.tsx`.
  - *Raccourci clavier* : l'ajouter dans `handleKeyDown` de `GameScreen.tsx` avec `event.preventDefault()`, et couvrir son comportement dans `src/ui/GameUi.test.tsx` ou `src/ui/CityAndF2.test.tsx`.
