# Consigne de Claude — F1, les fondations du jeu

> **De** : Claude, chef de projet · **Pour** : Codex, transmis par William · **Le** : 15 décembre 2026

**Complexité : 15/20.** Ton dossier : `C:\Users\User\Desktop\Projet-4X`. Crée la branche
`codex/f1-fondations` depuis `main` et travaille dessus ; ne touche jamais à `main`. Les
dépendances sont déjà installées : n'en ajoute pas sans nécessité.

Avant tout, lis `AGENTS.md` (les règles permanentes) et `docs/vision.md` (les décisions de
William). Claude relira ton travail par diff et le notera sur 20.

## Pourquoi cette tâche

William, le 15/12/2026 : « j'ai vraiment envie de lancer ce projet […] ce sera un mélange de
Civilization 6 et de Geopolitical Simulator 2026. » Il a choisi : toute l'histoire, des mondes
générés (la Terre plus tard), un peuple puis un État.

F1 pose ce que tout le reste utilisera : une carte en hexagones qu'on explore, des unités qu'on
déplace, des villes qu'on fonde, des tours qui passent, un adversaire qui joue, une partie qui se
sauvegarde. Rien de plus : l'économie, la guerre et les technologies viendront en F2, F3 et F4.
**Une architecture propre compte plus que le nombre de fonctions** : tout le jeu sera bâti dessus.

## Ce qui est déjà là (F0, par Claude)

- Vite 8, TypeScript 6 strict, React 19, PixiJS 8, Immer 11, Vitest 5, ESLint 10. Les règles
  ESLint du moteur pur sont actives et vérifiées.
- `src/engine/rng.ts` et ses essais : le hasard du moteur. Suis ce style partout dans le moteur :
  des fonctions pures, l'état entre, l'état sort.
- `npm run dev` et `npm run check` fonctionnent ; `src/App.tsx` n'est qu'une page d'attente, à
  remplacer.

## 1. Le moteur (`src/engine/`)

### 1.1 Les hexagones (`hex.ts`)

- Des hexagones **pointe en haut**, rangés en lignes décalées (« odd-r ») : `{ col, row }`.
  Conversions vers les coordonnées cubiques pour les calculs.
- **La carte boucle d'est en ouest**, comme une planète : la colonne se prend modulo la largeur. Le
  nord et le sud ne bouclent pas. Voisins, distance, anneau et zone de rayon r tiennent compte du
  bouclage.
- L'index d'une case : `row * width + col`.

### 1.2 La carte (`map/` et `rules/terrain.ts`)

- Une case a un **terrain** (océan, côte, prairie, plaine, désert, toundra, neige), un **relief**
  (plat, collines, montagnes) et une **végétation** (aucune, forêt, jungle, marais).
- Une table de données décrit chaque valeur : coût de déplacement, franchissable ou non, bloque la
  vue ou non, couleur proposée pour le rendu.
- **Le générateur** : `generateMap({ seed, size, landRatio })`, déterministe.
  - Un bruit de valeur ou de Perlin écrit dans le moteur, sans dépendance, sur plusieurs octaves :
    des continents et des îles.
  - La latitude décide du climat : neige aux pôles, puis toundra, désert vers les tropiques. Un
    second bruit donne le relief. La côte entoure les terres.
  - Tailles : petite 60 × 38, standard 84 × 54, grande 106 × 66. Part de terres par défaut : 30 %.
- **La Terre viendra en F7.** Ne la code pas, mais garde la porte ouverte : une carte est une
  donnée, et un autre générateur pourra un jour en produire une depuis la vraie Terre.
- **Les positions de départ** : sur la terre, loin les unes des autres, avec assez de terres
  franchissables autour.

### 1.3 L'état de la partie (`state.ts`)

- `GameState` : `version`, `seed`, `rng`, `turn`, `map`, `players`, `units`, `cities`, le brouillard
  de chaque joueur, `currentPlayer`, et les compteurs d'identifiants.
- Un joueur : humain ou IA, une couleur, un nom de peuple inventé (pas un peuple de Civ).
- Des données simples seulement (voir `AGENTS.md`). Écris les règles avec Immer (`produce`).

### 1.4 Les ordres (`commands.ts`)

- `Command`, une union discriminée : `MoveUnit`, `FoundCity`, `SkipUnit`, `EndTurn`.
- `applyCommand(state, playerId, command)` rend soit `{ ok: true, state, events }`, soit
  `{ ok: false, reason }`. Tout ordre illégal est refusé : pas ton unité, pas ton tour, points de
  mouvement épuisés, case infranchissable, ville trop proche…
- `events` décrit ce qui s'est passé : l'interface s'en sert (et plus tard le son).
- Des fonctions de lecture pour l'interface : `reachableTiles`, `findPath`, `legalCommands`.

### 1.5 Les unités (`rules/units.ts`)

- Trois types, avec nos noms :
  - **Pionniers** : fondent une ville, et disparaissent en la fondant ;
  - **Éclaireur** : 3 points de mouvement, vue à 3 ;
  - **Milice** : 2 points de mouvement, vue à 2.
- Chaque joueur commence avec des Pionniers, un Éclaireur et une Milice.
- Le déplacement :
  - des points de mouvement par tour, et un coût par case selon la table ;
  - un chemin par A* (`pathfinding.ts`), bouclage compris ;
  - un trajet peut durer plusieurs tours : l'unité garde sa destination et continue au début de
    ses tours suivants ;
  - une unité n'entre pas sur une case occupée par l'unité d'un autre joueur.

### 1.6 Les villes

- Fonder : des Pionniers sur une case de terre franchissable, à plus de 3 cases de toute ville.
- La ville prend pour territoire les cases à distance 1 qui n'ont pas encore de propriétaire, et
  voit à 2.
- Son nom vient d'une liste propre à chaque peuple, de noms inventés.
- Pas de production en F1 : la ville existe et marque son territoire.

### 1.7 Le tour et l'adversaire (`turn.ts`, `ai/basic.ts`)

- `EndTurn` : l'humain a fini, chaque IA joue à son tour, puis un nouveau tour commence. Les points
  de mouvement reviennent, les trajets se poursuivent, le brouillard se recalcule.
- L'IA joue **uniquement** par `applyCommand`.
  - Ses Pionniers fondent une ville sur une bonne case proche, dès le premier ou le deuxième tour.
  - Son Éclaireur explore, vers les cases inconnues les plus proches.
  - Sa Milice reste près de sa capitale.
- Elle doit tenir 200 tours sans erreur et sans ordre refusé.

### 1.8 Le brouillard (`fog.ts`)

- Pour chaque joueur : les cases **explorées** (déjà vues) et **visibles** (vues maintenant).
- Recalculé après chaque ordre et à chaque tour, d'après la vue des unités et des villes.
- Les montagnes et les forêts bloquent la vue au-delà d'elles, par une ligne de vue simple. Si
  c'est trop long, prends un simple rayon et dis-le dans ton compte rendu.

### 1.9 La sauvegarde (`save.ts`)

- `serialize(state)` rend une chaîne, `deserialize(text)` rend un `GameState`.
- Le champ `version` est contrôlé : un fichier d'une autre version donne un message clair.
- L'aller-retour est exact.

## 2. Le rendu (`src/render/`)

- PixiJS 8, dans un composant React (`MapView`). `Application.init()` est asynchrone, et le
  `StrictMode` monte deux fois en développement : l'application doit se détruire proprement au
  démontage, même avant la fin de son initialisation.
- **Les cases** : des hexagones colorés selon le terrain, avec un signe discret pour les collines,
  les montagnes, la forêt, la jungle et le marais. Une palette sobre : l'univers est sérieux. Pas
  d'images en F1, seulement des formes simples.
- **Les frontières** : un liseré de la couleur du propriétaire. **Les villes** : un repère et leur
  nom. **Les unités** : un disque de la couleur du joueur, avec une lettre ou un symbole simple.
- **Le brouillard** : une case inconnue est noire ; une case connue mais pas visible est assombrie,
  sans les unités adverses.
- **La caméra** :
  - glisser pour déplacer, molette pour zoomer vers le curseur ;
  - les flèches, ou ZQSD sur le clavier AZERTY de William : lis `event.code` (`KeyW`, `KeyA`,
    `KeyS`, `KeyD`), qui suit la place des touches et marche donc aussi en QWERTY ;
  - le bouclage est-ouest se voit : on fait le tour du monde sans couture.
- **La performance** : 60 images par seconde sur une grande carte (106 × 66), sur une puce Intel
  Iris Xe. Dessine le terrain par blocs une fois, redessine seulement ce qui change, et ne dessine
  que ce qui est à l'écran.
- **Le survol** : la case survolée est soulignée. Quand une unité est choisie, le trajet vers la
  case survolée s'affiche, avec le nombre de tours.

## 3. L'interface (`src/ui/`, React)

- **L'accueil** : « Nouvelle partie » (graine, taille de carte, de 1 à 4 adversaires) et
  « Charger ».
- **En partie** :
  - une barre en haut : le tour, ton peuple, le bouton « Fin du tour » ;
  - le panneau de l'unité choisie : son type, ses points de mouvement, ses ordres possibles
    (« Fonder une ville », « Passer ») ;
  - un menu : Sauvegarder, Charger, Exporter dans un fichier, Importer un fichier, Retour à
    l'accueil.
- **Les raccourcis** : Entrée pour finir le tour, Échap pour désélectionner, F pour fonder, Espace
  pour passer, Tab pour l'unité suivante qui attend un ordre (empêche Tab de déplacer le focus).
- **La sauvegarde automatique** à chaque fin de tour, dans le navigateur (`localStorage`, par
  `src/app/`).
- Tout en français, sobre et lisible en 1080p.

## 4. Les essais

Pour le moteur :
- les hexagones : voisins et distance avec bouclage, aller-retour des conversions ;
- A* : coût minimal sur de petites cartes faites à la main, cases infranchissables, bouclage ;
- le générateur : même graine, même carte ; part de terres dans les bornes ; positions de départ
  valides ;
- les ordres : chaque refus a son essai ;
- le brouillard ;
- la sauvegarde : l'aller-retour est exact ;
- **le déterminisme** : même graine et mêmes ordres donnent le même état final (compare le JSON) ;
- **l'IA** : une partie à 4 IA, jouée 200 tours, sans erreur ni ordre refusé.

Pour l'interface : quelques essais des panneaux React, en jsdom. Pixi n'a pas besoin d'essais.

## Ce que tu ne fais pas

- Pas d'économie, de production, de combat, de technologies, de diplomatie, ni d'appel à Claude :
  ce sont F2 à F6.
- Pas d'images, de sons ni de polices téléchargés.
- Ne touche pas à `docs/vision.md`, `docs/carnet-d-idees.md` ni `AGENTS.md`.
- Aucun dossier d'ELPIS.

## Fini quand

- `npm run check` passe, sans aucun avertissement.
- Avec `npm run dev`, on crée une partie, on explore, on fonde une ville, on finit des tours,
  l'adversaire joue, on sauvegarde, on recharge la page, on charge : la partie reprend à
  l'identique.
- `docs/architecture.md` explique en une page où vit quoi, et comment ajouter une règle ou un type
  d'unité.
- Ton compte rendu est écrit : `equipe/COMPTE_RENDU_F1.md`.

Si tu bloques plus de 30 minutes sur un point, note-le dans ton compte rendu et passe au suivant.
Commite souvent.
