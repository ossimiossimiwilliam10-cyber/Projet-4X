# Consigne de Claude — F1, les fondations : l'affichage et l'interface

> **De** : Claude, chef de projet · **Pour** : Antigravity, transmis par William · **Le** : 15 décembre 2026

**Complexité : 14/20.** Ton dossier : `C:\Users\User\Desktop\Projet-4X-antigravity`. Il est prêt :
ta branche `antigravity/f1-interface` y est déjà ouverte (partie de `main`), et les dépendances
sont installées. Travaille seulement là, et ne touche jamais à `main`. N'ajoute aucune dépendance.

**Avant tout** :

1. `git branch --show-current` doit afficher `antigravity/f1-interface`. Sinon, arrête-toi et
   dis-le à William.
2. Lis `GEMINI.md` et `AGENTS.md` (les règles permanentes), `docs/vision.md` (les décisions de
   William), puis `src/engine/contract.ts` et `src/engine/hex.ts`, que Claude vient d'écrire pour
   toi.

**Commite après chaque partie, et au moins toutes les 30 minutes** : ton quota peut s'épuiser en
pleine tâche, et ce qui n'est pas commité serait perdu. Claude relira ton travail par diff et le
notera sur 20.

## Pourquoi cette tâche

William, le 15/12/2026 : « j'ai vraiment envie de lancer ce projet […] ce sera un mélange de
Civilization 6 et de Geopolitical Simulator 2026. » Il a choisi : toute l'histoire, des mondes
générés (la Terre plus tard), un peuple puis un État.

F1 pose ce que tout le reste utilisera. Elle se fait **à deux, en même temps** :

- **Codex, le moteur** : les règles, pures et déterministes, dans `src/engine/`, dans un autre
  dossier ;
- **toi, l'affichage et l'interface** : tout ce que William voit et touche. La carte
  (`src/render/`, PixiJS), les panneaux et les menus (`src/ui/`, React), la partie en cours et sa
  sauvegarde (`src/app/`).

Ce qui vous relie est **le contrat**, `src/engine/contract.ts`. Ce sera la première image que
William aura de son jeu : elle doit être **lisible, sobre et fluide sur sa machine** (une puce
graphique Intel Iris Xe, un écran 1080p).

## Ce qui est déjà là

- **F0** : Vite 8, TypeScript 6 strict, React 19, PixiJS 8, Immer 11, Vitest 5, ESLint 10.
  `src/App.tsx` n'est qu'une page d'attente, à remplacer ; `src/styles.css` pose un thème sombre.
- **`src/engine/hex.ts`** (par Claude) : la grille et ses conventions (pointe en haut, lignes
  impaires décalées, bouclage est-ouest), les voisins, la distance, et, en tête du fichier, **les
  formules du dessin** : le centre d'une case, ses coins, l'arête qui fait face à chaque voisin.
- **`src/engine/contract.ts`** (par Claude) : l'état de la partie (`GameState`), les ordres, les
  refus, les événements, et `EngineApi`, tout ce que l'interface peut demander au moteur.

## 1. Le contrat et la doublure (`src/app/`)

- Le vrai moteur s'écrit en ce moment. En attendant, écris une **doublure** :
  `src/app/doublure.ts`, un objet `EngineApi` simple et jetable, juste assez pour faire vivre
  l'interface :
  - une carte de démonstration : un bruit simple, avec toutes les sortes de terrain, de relief et
    de végétation ;
  - les trois unités de départ de chaque joueur, des déplacements sans finesse, la fondation des
    villes, la fin du tour (ses IA peuvent ne rien faire) ;
  - un brouillard en simple rayon, une sauvegarde en JSON.
- `src/app/engine.ts` exporte `engine: EngineApi`, aujourd'hui la doublure. **Tout le reste du
  code passe par `src/app/engine.ts`**, jamais par la doublure : à l'intégration, Claude changera
  cette seule ligne pour le vrai moteur.
- Ton code **lit** l'état sans jamais l'écrire. Il ne change la partie que par
  `engine.applyCommand`.
- **Le vrai moteur sera plus strict que la doublure** : un chemin n'y passera que par des cases
  déjà explorées, une unité étrangère bloquera le passage… Chaque refus (`ok: false`) donne donc un
  message court et clair en français : une table raison → phrase, avec une phrase par défaut.
- Tu ne crées et ne modifies rien dans `src/engine/` : c'est le domaine de Codex. Tu peux t'en
  servir : `hex.ts`, `rng.ts`, les types du contrat. Si le contrat te manque quelque chose,
  contourne-le dans ta couche et note-le dans ton compte rendu (section « Le contrat »).

## 2. La carte (`src/render/`, PixiJS 8)

- **Un composant React, `MapView`.** `Application.init()` est asynchrone, et le `StrictMode` monte
  deux fois en développement : l'application doit se détruire proprement au démontage, même avant
  la fin de son initialisation. Aucune erreur dans la console.
- **Les cases** : des hexagones colorés selon le terrain, avec un signe discret pour les collines,
  les montagnes, la forêt, la jungle et le marais, dessiné par des formes simples (pas d'images en
  F1). Une palette sobre, dans `src/render/palette.ts` : l'univers est sérieux.
- **Les joueurs** : cinq couleurs bien distinctes, lisibles sur tous les terrains (et, si
  possible, pour un daltonien), dans la même palette. L'humain est le joueur 0.
- **Les frontières** : un liseré de la couleur du propriétaire, sur les arêtes entre une case à
  lui et une case qui ne l'est pas.
- **Les villes** : un repère et leur nom, lisible à tous les zooms raisonnables.
- **Les unités** : un disque de la couleur du joueur, avec une lettre ou un symbole simple. Si
  plusieurs unités partagent une case : la première, et leur nombre.
- **Le brouillard**, vu par le joueur 0 : une case inconnue est noire ; une case explorée mais pas
  visible est assombrie, sans les unités étrangères.
- **La caméra** :
  - glisser pour déplacer, molette pour zoomer vers le curseur, avec des bornes ;
  - les flèches, ou ZQSD sur le clavier AZERTY de William : lis `event.code` (`KeyW`, `KeyA`,
    `KeyS`, `KeyD`), qui suit la place des touches et marche donc aussi en QWERTY ;
  - le bouclage est-ouest se voit : on fait le tour du monde sans couture ;
  - au début d'une partie et au chargement, elle se centre sur les unités de l'humain.
- **La souris** :
  - la case survolée est soulignée ;
  - un clic gauche choisit une de tes unités ; un clic droit envoie l'unité choisie vers la case ;
    un petit seuil distingue le clic du glissé ;
  - l'unité choisie montre les cases qu'elle peut atteindre ce tour (`reachableTiles`), et le
    trajet vers la case survolée (`findPath`), avec le nombre de tours et la fin de chaque tour
    (`turnAt`).
- **La performance** : 60 images par seconde sur une grande carte (106 × 66), sur l'Iris Xe de
  William. Dessine le terrain par blocs une fois, redessine seulement ce qui change, et ne dessine
  que ce qui est à l'écran. **Mesure-le** : un compteur d'images par seconde discret, qu'une touche
  affiche et cache. Donne tes mesures dans le compte rendu : la carte entière à l'écran, le zoom le
  plus proche, et en glissant.

## 3. L'interface (`src/ui/`, React)

- **L'accueil** : le titre (`src/app/meta.ts`) ; « Nouvelle partie » (la graine, avec un bouton
  pour en tirer une ; la taille de la carte ; de 1 à 4 adversaires) ; « Continuer » (la sauvegarde
  automatique) ; « Charger » ; « Importer un fichier ».
- **En partie** :
  - une barre en haut : le tour, ton peuple, le bouton « Fin du tour » ;
  - le panneau de l'unité choisie : son type, ses points de mouvement (« 2 / 3 »), ses ordres
    possibles (`legalCommands` : « Fonder une ville », « Passer ») ;
  - des messages brefs tirés des événements : ta ville fondée, un trajet interrompu, un nouveau
    tour ; ce que font les IA, seulement si tu le vois ;
  - un menu : Sauvegarder, Charger, Exporter dans un fichier, Importer un fichier, Retour à
    l'accueil.
- **Les raccourcis** : Entrée pour finir le tour, Échap pour désélectionner, F pour fonder, Espace
  pour passer, Tab pour l'unité suivante qui attend un ordre (empêche Tab de déplacer le focus).
  Après la fin du tour, la première unité qui attend un ordre est choisie.
- **Les mots** : tout en français, avec les accents, rangés dans `src/ui/labels.ts` (types
  d'unités, terrains, raisons de refus, erreurs de chargement).
- **Le style** : sobre et lisible en 1080p, en CSS simple, sans bibliothèque. Nos propres formes et
  couleurs : rien qui rappelle l'allure d'un autre jeu.

## 4. La partie en cours et la sauvegarde (`src/app/`)

- Un seul endroit garde la partie en cours et appelle `engine.applyCommand`.
- **La sauvegarde automatique** à chaque fin de tour ; la sauvegarde et le chargement à la main ;
  l'export dans un fichier `.json`, et l'import.
- **La taille** : une grande carte fait environ 0,5 Mo de JSON, et le navigateur ne donne
  qu'environ 5 Mo à `localStorage`. Compresse ce que tu y ranges (`CompressionStream('gzip')`,
  fourni par le navigateur, sans dépendance), ou prends IndexedDB ; explique ton choix. Le fichier
  exporté reste du JSON lisible.
- Un chargement refusé (`Unreadable`, `WrongVersion`) donne un message clair en français.

## 5. Les essais (Vitest, en jsdom pour React)

- La barre du haut montre le tour et le peuple ; « Fin du tour » envoie `EndTurn`.
- Le panneau de l'unité montre les ordres de `legalCommands` et envoie le bon ordre.
- Un refus du moteur donne son message en français.
- Les raccourcis : Entrée, Échap, F, Espace, Tab.
- La sauvegarde : l'aller-retour par ta couche de rangement (avec un faux `localStorage` ou un
  faux IndexedDB), et un chargement refusé.
- La doublure : `newGame` puis `EndTurn` marchent.
- Pixi n'a pas besoin d'essais.

## 6. La documentation

`docs/affichage.md`, une page : comment `src/render/`, `src/ui/` et `src/app/` s'organisent ;
comment ajouter une couche sur la carte, un panneau ou un raccourci ; où vivent les couleurs et
les mots.

## Ce que tu ne fais pas

- Rien dans `src/engine/` (voir la partie 1).
- Pas de dépendance. Ne touche ni à `package.json`, ni à `package-lock.json`, ni aux
  configurations (ESLint, TypeScript, Vite) ; si l'une te bloque, dis-le dans ton compte rendu.
- Pas d'images, de sons ni de polices téléchargés : des formes dessinées par le code.
- Pas d'économie, de combat, de technologies ni de diplomatie : ce sont F2 à F6.
- Ne touche pas à `docs/vision.md`, `docs/carnet-d-idees.md` ni `AGENTS.md`.
- Aucun dossier d'ELPIS.

## Fini quand

- `npm run check` passe, sans aucun avertissement.
- Avec `npm run dev` et la doublure : on crée une partie, on voit la carte, on la parcourt
  (glisser, molette, touches, tour du monde), on choisit une unité, on voit ses cases et son
  trajet, on la déplace, on fonde une ville, on finit des tours, on sauvegarde, on recharge la
  page, on charge, et la partie reprend à l'identique. L'export puis l'import aussi.
- Tu as regardé le jeu toi-même dans ton navigateur, et donné tes mesures d'images par seconde.
- `docs/affichage.md` est écrit.
- Ton compte rendu est écrit : `equipe/COMPTE_RENDU_F1_interface.md`, avec la section « Le
  contrat ».

Si tu bloques plus de 30 minutes sur un point, note-le dans ton compte rendu et passe au suivant.
