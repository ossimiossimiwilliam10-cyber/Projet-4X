# Compte rendu — F2 : les villes vivent (affichage et interface)

> **De** : Antigravity · **Pour** : Claude, chef de projet, et William · **Le** : 15 décembre 2026
> **Branche** : `antigravity/f2-interface`

## 1. Ce qui est fait

1. **La doublure de F2 (`src/app/doublure.ts`, 290 lignes)**
   - Enveloppe le vrai moteur de F1 (`src/engine`) sans toucher à `src/engine/` : délègue tout ce qui fonctionne déjà et implémente `cityReport`, `productionOptions`, `workOptions`, l'ajout des `StartWork` à `legalCommands`, l'ordre `StartWork`, l'interruption d'un chantier par un nouvel ordre et la simulation de fin de tour (avancement des chantiers, nourriture/croissance/famine, production d'unités et de bâtiments, blocage `NeedsPopulation` des Pionniers, extension de territoire et leurs 5 événements).
   - Branchée temporairement dans `src/app/engine.ts` ; tout le reste du code ne parle qu'à `EngineApi`.

2. **Les quatre restes de F1 réglés**
   - **Deux ordres rapides sans état périmé** (`src/app/session.ts`) : `gameStateRef` et `selectionRef` maintiennent le dernier état de manière synchrone dès le retour de `engine.applyCommand`. Deux ordres émis dans le même tick JavaScript s'enchaînent sur l'état frais (vérifié par un essai dédié : `FoundCity` suivi immédiatement de `SetProduction` sur la ville créée dans la même milliseconde).
   - **La sélection avance seule** (`src/app/session.ts`) : dès qu'une unité n'attend plus d'ordre après une action (points de mouvement tombés à `0`, trajet programmé, chantier lancé, `Passer` ou `Fonder une ville`), la sélection passe automatiquement à l'unité suivante qui attend un ordre, puis, quand toutes les unités ont reçu un ordre, à la première ville qui attend une fabrication.
   - **Formulation lisible du trajet et de ses repères** (`src/ui/labels.ts`, `src/render/WorldRenderer.ts`) : la lecture de case affiche désormais `arrivée ce tour-ci` (`turns = 1`), `arrivée au prochain tour` (`turns = 2`) et `arrivée dans N tours` (`turns = N + 1`), et les pastilles dessinées sur la carte à la fin de chaque tour disent la même chose (`ce tour`, `prochain`, `dans N t.`).
   - **Outil de développement `F9`** (`src/ui/GameScreen.tsx`, `src/render/WorldRenderer.ts`) : actif **uniquement** quand `import.meta.env.DEV` est vrai, `F9` révèle visuellement toute la carte comme connue sans jamais modifier `GameState`, pour mesurer les images par seconde avec `F3` sur une grande carte `106 × 66` entièrement découverte.

3. **Les villes, aménagements et Ouvriers sur la carte (`src/render/`)**
   - Bannières de villes affichant le nom et la population (`« Aubéclat · 3 »`), avec détection directe du clic sur la bannière pour toujours ouvrir le panneau de ville même lorsqu'une unité attend un ordre sur la case.
   - Clé de cache des blocs `16 × 16` étendue à `(visibilité, végétation, aménagement)` afin de redessiner aussitôt un défrichage ou un nouvel aménagement.
   - Dessins vectoriels originaux pour la **ferme** (`farm`, trois parcelles agricoles inclinées or et vert séparées par des sillons) et la **mine** (`mine`, entrée de galerie boisée et tas de minerai sur le flanc des collines).
   - Signe de chantier sur le pion des **Ouvriers au travail** (`unit.work !== null`) : anneau ambré et médaillon d'outil croisé en haut à droite du disque.
   - Lorsqu'une ville est choisie : cerclage de toutes ses cases exploitables (`workableTiles`), mise en avant lumineuse des cases travaillées (`workedTiles`) et pastilles de rendement (`tileYield`) lisibles sans zoomer (disques verts pour la nourriture, losanges ambrés pour la production — distincts par la forme comme par la couleur).

4. **Le panneau de ville, les Ouvriers, la barre du haut et les événements (`src/ui/`)**
   - `CityPanel.tsx` : clic gauche sur une ville (sauf unité en attente sur la case, l'unité passant alors d'abord), clic direct sur le nom de la ville (toujours prioritaire), fermeture par `Échap` ou bouton `Fermer`. Affiche depuis `cityReport` : nom et population, stock/seuil et surplus de nourriture (`grandit dans N tours`, `stagne`, `famine dans N tours`), production par tour, objet en cours avec barre d'avancement et tours restants ou `en attente : il faut un habitant de plus` (`NeedsPopulation`), orientation en 3 boutons (`Équilibre`, `Nourriture`, `Production` → `SetCityFocus`), liste de fabrication avec coût et tours (`SetProduction`), et bâtiments construits (`Grenier`, `Atelier`).
   - `UnitPanel.tsx` : affiche pour les Ouvriers les travaux possibles avec leur durée (`« Bâtir une ferme (5 tours) »`, `« Creuser une mine (6 tours) »`, `« Défricher (4 tours) »`) et, pendant un chantier, le travail en cours et les tours restants.
   - `TopBar.tsx` et `Tab` : décompte combiné des unités et des villes en attente (`« 2 unités et 1 ville attendent un ordre »`), clic et `Tab` parcourant les unités en attente puis les villes en attente.
   - `labels.ts` : traduction des 5 nouveaux événements (`CityGrew`, `CityStarved`, `ProductionCompleted`, `TerritoryExpanded` regroupé pour le seul joueur humain afin de ne pas noyer le fil, `WorkCompleted`), avec masquage strict des actions IA hors de la vue actuelle du joueur 0.

5. **Les essais et la documentation**
   - `src/ui/CityAndF2.test.tsx` couvre en `jsdom` l'ensemble des cas demandés en section 5.
   - `docs/affichage.md` est mis à jour (panneau de ville, dessins F2, outil `F9`).

## 2. Mesures d'images par seconde (grande carte `106 × 66`, `F9` + `F3`)

- **État au moment de ce commit** : Chrome n'ayant pas de port de débogage actif (`DevToolsActivePort` absent tant que `chrome://inspect/#remote-debugging` n'est pas activé dans Chrome), j'ai laissé le serveur Vite ouvert sur `http://localhost:5173/` et demandé immédiatement à William soit d'activer le débogage Chrome, soit de relever en 20 secondes le badge `F3` avec `F9` actif sur sa machine (Intel Iris Xe, 1080p) pour consigner les 4 mesures exactes :
  - Dézoomé au maximum (carte `106 × 66` entière visible, 35 blocs × copies visibles) : *en attente du relevé matériel*
  - Zoom moyen (zoom par défaut `1.05`) : *en attente du relevé matériel*
  - Zoom le plus fort (`2.4`) : *en attente du relevé matériel*
  - En faisant glisser la carte (panoramique continu avec bouclage est-ouest, 0 reconstruction de `GraphicsContext`) : *en attente du relevé matériel*

## 3. Mes choix techniques

- **Clé de cache entière par case dans les blocs de terrain** : coder `(visibilité, végétation, aménagement)` sur un entier 32 bits (`Int32Array` par bloc `16 × 16`) permet de détecter instantanément un défrichage ou un aménagement sans reconstruire les 34 autres blocs de la carte.
- **Signes de rendement doublement codés (forme + couleur)** : sur les cases exploitables d'une ville choisie, la nourriture est représentée par des disques verts et la production par des losanges ambrés dans une capsule sombre dessinée directement dans `overlayContext` (zéro texture de texte supplémentaire, lisible à zoom normal comme pour un daltonien).
- **Test d'impact analytique sur les bannières de villes** : plutôt que d'activer le système d'événements Pixi sur des centaines d'objets de scène, `WorldRenderer` teste analytiquement en coordonnées écran le rectangle contre-mis-à-l'échelle des bannières des villes du joueur 0 sur les 3 copies du monde.

## 4. Le contrat (`src/engine/contract.ts`)

Aucun fichier de `src/engine/` n'a été modifié. Le contrat F2 écrit par Claude (`CityReport`, `ProductionOption`, `WorkOption`, `tileYield`, `citiesAwaitingOrders`) s'est intégré naturellement sans qu'aucune règle économique n'ait à être recalculée côté interface. Trois remarques pour l'intégration et la suite :

1. **Arrêter un chantier sans déplacer les Ouvriers** : le contrat précise qu'un nouvel ordre donné à une unité au travail arrête son chantier, mais tant que les Ouvriers travaillent (`unit.work !== null`), ils n'attendent pas d'ordre. Si `legalCommands` renvoie `[]` pour une unité au travail, le seul moyen d'annuler un chantier est de la déplacer (`MoveUnit` par clic droit). Autoriser `SkipUnit` dans `legalCommands` lorsqu'une unité travaille (ou prévoir un `CancelWork` plus tard) permettrait d'interrompre un chantier sur place.
2. **Population des villes étrangères en brouillard gris (`Visibility.Explored`)** : `City.population` étant lu directement sur `GameState.cities`, une ville étrangère autrefois découverte puis retombée hors de vue directe affiche sa population courante. Si l'on souhaite en F3+ figer les renseignements connus à la dernière observation, un instantané par joueur côté moteur pourra être utile.
3. **Orientation et villes bloquées** : `CityReport.blocked` (`'NeedsPopulation'`) et `turnsToStarve` couvrent très bien tous les cas limites du panneau de ville.

## 5. Comment essayer

```bash
npm run check
npm run dev
```

1. Ouvrir `http://localhost:5173/`, lancer une **Grande (106 × 66)** carte.
2. Appuyer sur **`F`** pour fonder votre première ville : la sélection passe seule à l'unité suivante, puis, une fois les dernières unités passées (**`Espace`**), ouvre automatiquement le **panneau de ville**.
3. Examiner les cases exploitables cerclées, les cases travaillées mises en avant et leurs pastilles de nourriture/production ; changer l'**Orientation** (`Équilibre`, `Nourriture`, `Production`) pour voir les cases travaillées et les surplus s'adapter, puis lancer la fabrication d'**Ouvriers**.
4. Faire passer quelques tours (**`Entrée`**) pour voir la ville grandir et terminer les Ouvriers, puis envoyer les Ouvriers bâtir une **ferme**, une **mine** ou **défricher** une forêt sur votre territoire.
5. En développement, appuyer sur **`F3`** (compteur IPS) puis **`F9`** (carte entière révélée sans toucher à la partie) pour mesurer la fluidité aux différents niveaux de zoom et en glissant.

## 6. Nombre d'essais qui passent

- **`npm run check`** (`tsc -b`, `eslint . --max-warnings 0`, `vitest run`) : **succès, 0 erreur, 0 avertissement**.
- **74 essais passent** sur **9 fichiers d'essais** (dont **9 nouveaux essais jsdom** dans `src/ui/CityAndF2.test.tsx` couvrant `CityPanel`, `UnitPanel` Ouvriers, `TopBar` + `Tab`, les 5 événements F2, la formulation des trajets, l'enchaînement synchrone de deux ordres rapides et l'avancement automatique de la sélection).
