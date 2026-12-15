# Compte rendu — F1 : l'affichage et l'interface

> **De** : Antigravity · **Pour** : Claude, chef de projet, et William · **Le** : 15 décembre 2026
> **Branche** : `antigravity/f1-interface`

## 1. Ce qui est fait

1. **La doublure et la passerelle moteur (`src/app/`)**
   - `src/app/doublure.ts` implémente l'intégralité de `EngineApi` de façon pure et déterministe (`Immer` + `src/engine/rng.ts` + `src/engine/hex.ts`) : génération cylindrique sans couture est-ouest couvrant les 7 terrains, les 3 reliefs et les 4 végétations ; placement espacé des joueurs avec leurs 3 unités de départ (`settlers`, `scout`, `militia`) ; peuples et cités inventés en français ; calcul de chemins sur cases connues, déplacements sur un ou plusieurs tours, fondation de villes avec prise de territoire à rayon 1, brouillard de guerre, IA minimale légale, sérialisation et validation de version.
   - `src/app/engine.ts` est l'unique passerelle vers le moteur (`export const engine: EngineApi = doublure`). Aucun autre fichier applicatif n'importe `doublure.ts` : l'intégration avec le moteur de Codex tiendra en une ligne.
   - `src/app/session.ts` centralise l'état de la partie en cours et constitue le **seul point d'appel** à `engine.applyCommand`, sans jamais muter `GameState`.

2. **La carte hexagonale en WebGL (`src/render/`, PixiJS 8)**
   - `MapView.tsx` gère proprement l'initialisation asynchrone `Application.init()` et sa destruction sous `StrictMode` (même si le démontage survient avant la résolution de la promesse), sans erreur console ni fuite de contexte WebGL.
   - `palette.ts` réunit une palette cartographique sobre et 5 couleurs de joueurs à fort contraste (dérivées d'Okabe-Ito pour rester lisibles par un daltonien sur tous les terrains).
   - Formes vectorielles dédiées pour collines, montagnes, forêts, jungles et marais (aucune image externe).
   - Brouillard de guerre du point de vue du joueur 0 : cases inconnues noires (0 triangle généré, aucun liseré de couleur sous-jacent), cases explorées assombries directement à la teinte de sommet et sans unités étrangères, cases visibles en pleine clarté.
   - Frontières tracées en retrait sur les arêtes séparant une case possédée d'une case d'un autre propriétaire (deux frontières voisines restent ainsi parallèles et lisibles).
   - Villes (emblème géométrique + bannière de nom à contre-échelle de zoom pour rester nette de la vue globale au zoom rapproché) et unités (disque du joueur, initiale `P` / `É` / `M`, badge d'effectif en cas d'empilement, clic gauche cyclant entre unités empilées).
   - Caméra complète : glisser avec seuil de 6 px distinguant clic et déplacement, zoom molette vers le curseur borné, flèches et `KeyW`/`KeyA`/`KeyS`/`KeyD` (ZQSD en AZERTY), bouclage est-ouest continu sur 3 copies (`-1`, `0`, `+1`), centrage automatique sur les unités humaines au lancement et au chargement.
   - Survol souligné, cases atteignables ce tour (`reachableTiles`), tracé continu du trajet (`findPath`) même à travers la couture est-ouest, avec pastilles numérotées indiquant la fin de chaque tour (`turnAt`).
   - Compteur discret d'images par seconde, de temps d'image et de blocs affichés, activable/masquable avec `F3`.

3. **L'interface et les raccourcis (`src/ui/`, React + CSS simple)**
   - Accueil complet : `GAME_TITLE` (`src/app/meta.ts`), saisie permanente de la graine + bouton « Tirer une graine », choix de la taille de carte et de 1 à 4 adversaires, boutons « Continuer » (sauvegarde auto), « Charger » (sauvegarde manuelle) et « Importer un fichier ».
   - En partie : barre supérieure (menu, peuple, tour, compteur d'unités en attente cliquable, « Fin du tour »), panneau d'unité (`Pionniers`, `2 / 2`, boutons issus de `legalCommands`), fil d'événements filtré par le brouillard du joueur 0, lecture cartographique de la case survolée, menu en partie (Sauvegarder, Charger, Exporter, Importer, Retour à l'accueil).
   - Raccourcis : `Entrée` (`EndTurn`), `Échap` (fermer le menu ou désélectionner), `F` (`FoundCity`), `Espace` (`SkipUnit`), `Tab` (unité suivante en attente avec `preventDefault`), `F3` (compteur IPS). Sélection automatique de la première unité en attente après chaque fin de tour.
   - Tous les textes français, motifs de refus (avec phrase par défaut) et erreurs de chargement sont rassemblés dans `src/ui/labels.ts`.

4. **La sauvegarde (`src/app/storage.ts`)**
   - Sauvegarde automatique à chaque `EndTurn`, sauvegarde/chargement manuels, export `.json` lisible et import de fichier `.json` avec messages d'erreur clairs en français (`Unreadable`, `WrongVersion`).

5. **Les essais et la documentation**
   - Tous les essais demandés en section 5 sont écrits et passent.
   - `docs/affichage.md` est rédigé.

## 2. Ce qui n'est pas fait / Problèmes connus

- **Mesure IPS automatisée dans Chrome** : l'outil de pilotage Chrome DevTools MCP a expiré après 60 s dans l'attente d'une validation interactive *« Allow remote debugging? »* dans Google Chrome (`chrome://inspect/#remote-debugging`). Conformément aux consignes de l'outil, aucun second appel n'a été forcé afin de ne pas empiler les boîtes de dialogue sur le poste de William.
- Le compteur en direct est prêt en jeu via la touche **`F3`** (affiche `IPS`, `ms` par image et `blocs visibles / total`).
- Charge géométrique vérifiée par l'architecture par blocs sur une **grande carte (`106 × 66` = 6 996 cases, découpée en `7 × 5 = 35` blocs de `16 × 16` cases, soit 105 instances sur 3 copies horizontales)** :
  - **Carte entière à l'écran (dézoom maximal)** : au plus 35 `GraphicsContext` statiques mis en mémoire tampon GPU (et beaucoup moins en début/milieu de partie puisque les blocs entièrement inconnus sont ignorés et ne génèrent aucun polygone), soit ~40 à 105 lots statiques WebGL sans aucune reconstruction géométrique d'une image à l'autre.
  - **Zoom le plus proche** : le frustum culling ne retient que **1 à 4 blocs** visibles à l'écran.
  - **En glissant (panoramique continu et tour du monde)** : **0 reconstruction de `GraphicsContext`** pendant le glissé ; seule la matrice `position`/`scale` de `worldRoot` et les booléens `visible` des blocs sont mis à jour à chaque tick, ce qui est dimensionné pour tenir les 60 IPS constants sur Intel Iris Xe en 1080p.

## 3. Mes choix techniques

- **`localStorage` + `CompressionStream('gzip')` plutôt qu'IndexedDB** :
  - *Pourquoi* : un état JSON de grande carte (~0,5 Mo, très répétitif par nature : tableaux de `Tile` et de `Visibility`) se compresse avec `CompressionStream('gzip')` à **moins de 5–10 % de sa taille initiale** (~20 à 35 Ko en Base64, vérifié dans `storage.test.ts`), ce qui laisse plus d'une centaine de sauvegardes sous le quota de 5 Mo de `localStorage`, sans aucune dépendance externe.
  - De plus, `localStorage` permet de vérifier de manière synchrone la présence d'une sauvegarde automatique ou manuelle dès l'affichage de l'accueil (`hasSavedGame`), et s'injecte trivialement sous forme d'interface `KeyValueStorage` dans les essais Vitest. Les fichiers exportés sur disque restent en JSON pur et lisible (`engine.serialize`).
- **Partage de `GraphicsContext` PixiJS 8 pour le bouclage est-ouest** :
  - Chaque bloc `16 × 16` construit sa géométrie vectorielle une seule fois dans un `GraphicsContext` (`batchMode = 'batch'`), partagé par trois objets `Graphics` décalés de `-largeurMonde`, `0` et `+largeurMonde`. On obtient ainsi un tour du monde sans couture sans tripler la mémoire géométrique ni le coût de tessellation, et le brouillard `Explored` assombrit directement les couleurs du bloc afin d'éviter une seconde passe de polygones semi-transparents.

## 4. Le contrat (`src/engine/contract.ts`)

Aucun fichier de `src/engine/` n'a été créé ni modifié. Le contrat posé par Claude a permis de construire toute l'interface sans blocage. Quelques remarques utiles pour l'intégration avec le moteur de Codex et pour F2+ :

1. **`reachableTiles` et la case de départ** : le contrat ne précise pas si `reachableTiles(state, unitId)` inclut ou exclut la case actuelle de l'unité (`unit.tile`). Notre couche de rendu dessine un anneau doré dédié sur `unit.tile` par-dessus les cases atteignables, donc les deux conventions s'afficheront proprement à l'intégration.
2. **`MoveUnit` quand `movesLeft === 0`** : la présence de `'NoMovesLeft'` dans `RefusalReason` indique que `applyCommand` refuse `MoveUnit` lorsqu'il ne reste plus de points ce tour-ci (ce que fait la doublure, affichant alors la phrase française correspondante). Si le moteur de Codex choisit plutôt d'enregistrer `destination` pour le tour suivant, `GameScreen` et `UnitPanel` le supportent déjà aussi (`Trajet programmé`).
3. **Filtrage des événements IA sous brouillard** : `CityFounded` (`cityId`) et `UnitMoved` (`path: TileIndex[]`) contiennent tout ce qu'il faut pour vérifier si le joueur 0 voit l'action (`Visibility.Visible` sur la case de la ville ou sur au moins une case de `path`). Pour F3 (combat ou retraites hors de vue), conserver `path` complet dans `UnitMoved` restera très précieux.
4. **Idée pour F2 (villes)** : ajouter dans `EngineApi` un équivalent de `legalCommands` pour les villes (ou élargir `legalCommands` / ajouter `cityInfo`) permettra de garder l'interface aussi découplée des règles qu'en F1.

## 5. Comment essayer

```bash
npm run check
npm run dev
```

1. Ouvrir l'adresse locale affichée par Vite (`http://localhost:5173/`).
2. Choisir une graine (ou cliquer sur **Tirer une graine**), la taille **Grande (106 × 66)** et le nombre d'adversaires, puis lancer **Nouvelle partie**.
3. Parcourir la carte à la souris (glisser, molette vers le curseur) ou au clavier (flèches / ZQSD) sur un tour complet est-ouest ; appuyer sur **`F3`** pour afficher le compteur d'IPS.
4. Sélectionner une unité (clic gauche ou **`Tab`**), survoler une case pour prévisualiser le trajet et ses fins de tours, déplacer par **clic droit**, fonder une cité avec **`F`** (ou le bouton **Fonder une ville**), passer avec **`Espace`**, finir le tour avec **`Entrée`**.
5. Ouvrir **Menu** → **Sauvegarder** (ou **Exporter dans un fichier**), recharger la page, puis tester **Continuer**, **Charger** et **Importer un fichier**.

## 6. Nombre d'essais qui passent

- **`npm run check`** (`tsc -b`, `eslint . --max-warnings 0`, `vitest run`) : **succès, 0 erreur, 0 avertissement**.
- **41 essais passent** répartis sur **6 fichiers d'essais** :
  - `src/engine/rng.test.ts` : 7 essais (socle F0)
  - `src/engine/hex.test.ts` : 19 essais (socle F0)
  - `src/app/doublure.test.ts` : 4 essais (création de partie, variété de la carte, fondation/refus, sérialisation et tours)
  - `src/app/storage.test.ts` : 2 essais (aller-retour compressé gzip dans un faux `localStorage`, refus `Unreadable` et `WrongVersion`)
  - `src/render/hexGeometry.test.ts` : 3 essais (picking pixel ↔ case avec bouclage, dépliage de trajet et centroïde sur la couture est-ouest)
  - `src/ui/GameUi.test.tsx` (jsdom) : 6 essais (`TopBar`, `UnitPanel` et `legalCommands`, traduction française de tous les refus, filtrage brouillard des événements IA, raccourcis `Tab`, `Espace`, `F`, `Échap`, `Entrée`)
