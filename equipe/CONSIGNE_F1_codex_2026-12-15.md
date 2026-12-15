# Consigne de Claude — F1, les fondations : le moteur

> **De** : Claude, chef de projet · **Pour** : Codex, transmis par William · **Le** : 15 décembre 2026
>
> Version du soir : F1 se fait désormais à deux, et cette consigne remplace la première.

**Complexité : 14/20.** Ton dossier : `C:\Users\User\Desktop\Projet-4X-codex`. Il est prêt : ta
branche `codex/f1-moteur` y est déjà ouverte (partie de `main`), et les dépendances sont
installées. Travaille seulement là, et ne touche jamais à `main`. N'ajoute aucune dépendance.

**Avant tout** :

1. `git branch --show-current` doit afficher `codex/f1-moteur`. Sinon, arrête-toi et dis-le à
   William.
2. Lis `AGENTS.md` (les règles permanentes) et `docs/vision.md` (les décisions de William), puis
   `src/engine/contract.ts` et `src/engine/hex.ts`, que Claude vient d'écrire pour toi.

Claude relira ton travail par diff et le notera sur 20.

## Pourquoi cette tâche

William, le 15/12/2026 : « j'ai vraiment envie de lancer ce projet […] ce sera un mélange de
Civilization 6 et de Geopolitical Simulator 2026. » Il a choisi : toute l'histoire, des mondes
générés (la Terre plus tard), un peuple puis un État.

F1 pose ce que tout le reste utilisera. Pour aller plus vite, elle se fait **à deux, en même
temps** :

- **toi, le moteur** : les règles, pures et déterministes, dans `src/engine/` ;
- **Antigravity, l'affichage et l'interface** (`src/render/`, `src/ui/`, `src/app/`), dans un autre
  dossier.

Ce qui vous relie est **le contrat**, `src/engine/contract.ts` : tu l'implémentes, et Antigravity
s'en sert pendant que tu l'écris. **Une architecture propre compte plus que le nombre de
fonctions** : tout le jeu sera bâti dessus.

## Ce qui est déjà là

- **F0** : Vite 8, TypeScript 6 strict, React 19, PixiJS 8, Immer 11, Vitest 5, ESLint 10. Les
  règles ESLint du moteur pur sont actives.
- **`src/engine/rng.ts`** : le hasard du moteur. Suis ce style partout : des fonctions pures,
  l'état entre, l'état sort.
- **`src/engine/hex.ts`** et ses essais (nouveau, par Claude) : la grille et ses conventions
  (pointe en haut, lignes impaires décalées, bouclage est-ouest), les voisins, la distance,
  l'anneau, la zone de rayon r et la ligne droite, bouclage compris. Sers-t'en partout. Tu peux y
  **ajouter** des fonctions ; ne change pas celles qui existent : l'affichage s'en sert aussi.
- **`src/engine/contract.ts`** (nouveau, par Claude) : l'état de la partie (`GameState`), les
  ordres (`Command`), les refus, les événements, et `EngineApi`, tout ce que l'interface peut
  demander au moteur.

## Le contrat

- `src/engine/index.ts` exporte `export const engine: EngineApi = { … }` et réexporte les types du
  contrat. C'est la seule porte d'entrée de l'interface.
- Tu peux **ajouter** au contrat un champ, un type, une raison de refus ou un événement. Note
  chaque ajout dans ton compte rendu.
- Tu ne **renommes** et ne **supprimes** rien du contrat : Antigravity code contre lui en ce
  moment. Si un changement te paraît indispensable, fais sans, et explique-le dans ton compte
  rendu : Claude tranchera.

## Ton périmètre

- Tu écris dans `src/engine/`, dans `docs/architecture.md` et dans ton compte rendu, rien
  d'autre.
- Tu ne touches ni à `src/render/`, `src/ui/`, `src/app/`, `src/App.tsx`, `src/main.tsx`,
  `src/styles.css` (le domaine d'Antigravity), ni à `package.json`, `package-lock.json` et aux
  configurations (ESLint, TypeScript, Vite).
- Tu ne verras pas ton moteur à l'écran tout de suite : Claude réunira les deux branches. Tes
  essais sont tes yeux.

## 1. La carte (`map/`, `rules/terrain.ts`)

- Une **table de données** décrit chaque terrain, relief et végétation : son coût de déplacement,
  s'il est franchissable, s'il bloque la vue. **Pas de couleurs** : l'affichage les choisit.
  - Pour commencer (on réglera en jouant) : une case plate coûte 1, des collines 2 ; la forêt, la
    jungle et le marais ajoutent 1. Les montagnes et l'eau sont infranchissables en F1 (pas de
    bateaux).
  - Les montagnes, les forêts et les jungles bloquent la vue.
- **Le générateur** : `generateMap({ seed, size, landRatio })`, déterministe.
  - Un bruit de valeur ou de Perlin écrit dans le moteur, sans dépendance, sur plusieurs octaves :
    des continents et des îles.
  - **Le bruit boucle d'est en ouest**, comme la carte : aucune couture au bord. Par exemple,
    échantillonne-le sur un cylindre.
  - La latitude décide du climat : neige aux pôles, puis toundra, et désert vers les tropiques. Un
    second bruit donne le relief et la végétation. La côte entoure les terres, l'océan est au
    large.
  - Les tailles (`MapSize`) : petite 60 × 38, standard 84 × 54, grande 106 × 66. Part de terres
    par défaut : 30 %.
- **La Terre viendra en F7.** Ne la code pas, mais garde la porte ouverte : une carte est une
  donnée, et un autre générateur en produira une un jour depuis la vraie Terre.
- **Les positions de départ** : sur la terre, loin les unes des autres, avec assez de terres
  franchissables autour. Dis dans ton compte rendu le critère choisi.

## 2. La partie et les ordres

### 2.1 La nouvelle partie (`state.ts`)

- `newGame(options)` construit un `GameState` conforme au contrat. Le joueur 0 est l'humain ; les
  suivants sont des IA (`opponents`, de 1 à 4).
- **Les peuples** (`rules/peoples.ts`) : au moins 8 peuples inventés, chacun avec un nom en
  français et au moins 15 noms de villes inventés. Aucun nom tiré de Civilization ou d'un autre
  jeu, aucun dirigeant réel. Chaque joueur reçoit un peuple différent, tiré par la graine.
- Chaque joueur commence avec des **Pionniers**, un **Éclaireur** et une **Milice** sur sa
  position de départ.
- Des données simples seulement (voir `AGENTS.md`) ; les règles s'écrivent avec Immer
  (`produce`).

### 2.2 Les ordres (`commands.ts`)

- `applyCommand(state, playerId, command)` rend `{ ok: true, state, events }` ou
  `{ ok: false, reason }`. Tout ordre illégal est refusé, avec la bonne raison du contrat : pas ton
  tour, pas ton unité, plus de points de mouvement, case hors de la carte, chemin impossible,
  ville trop proche…
- Les lectures : `reachableTiles`, `findPath`, `legalCommands`, `unitsAwaitingOrders`,
  `unitTypeInfo`.
- **Chacun ne sait que ce qu'il a vu.** Un chemin ne passe que par des cases que le joueur a déjà
  explorées ; une destination jamais vue est refusée (`Unreachable`). Les unités étrangères ne
  comptent que si le joueur les voit. L'IA suit la même règle : elle ne triche pas.

### 2.3 Les unités (`rules/units.ts`, `pathfinding.ts`)

- Trois types, avec nos noms :
  - **Pionniers** (`settlers`) : 2 points de mouvement, vue à 2 ; ils fondent une ville, et
    disparaissent en la fondant ;
  - **Éclaireur** (`scout`) : 3 points de mouvement, vue à 3 ;
  - **Milice** (`militia`) : 2 points de mouvement, vue à 2.
- **Le déplacement** :
  - Entrer dans une case coûte son coût. Une unité à qui il reste des points peut toujours entrer
    dans une case voisine franchissable, même plus chère : ses points tombent alors à 0.
  - Le chemin se trouve par A*, bouclage compris. `findPath` donne, pour chaque case, le tour où
    l'unité l'atteint (`turnAt`).
  - Un trajet peut durer plusieurs tours : l'unité garde sa destination et repart au début des
    tours suivants de son joueur. Si son chemin est bloqué, elle en cherche un autre ; s'il n'y en
    a plus, elle s'arrête et attend un ordre (`MoveInterrupted`).
  - Plusieurs unités d'un même joueur peuvent partager une case. Une unité n'entre jamais sur une
    case occupée par l'unité d'un autre joueur.

### 2.4 Les villes

- Fonder : des Pionniers à qui il reste des points de mouvement, sur une case de terre
  franchissable, à plus de 3 cases de toute ville.
- La ville prend pour territoire les cases à distance 1 qui n'ont pas encore de propriétaire, et
  voit à 2.
- Son nom est le suivant de la liste de son peuple. Si la liste est épuisée, choisis une règle
  simple et dis-la.
- Pas de production en F1 : la ville existe et marque son territoire.

### 2.5 Le tour et l'adversaire (`turn.ts`, `ai/basic.ts`)

- `EndTurn` : l'humain a fini, chaque IA joue à son tour, puis un nouveau tour commence : les
  points de mouvement reviennent, `skipped` repasse à faux, les trajets se poursuivent, le
  brouillard se recalcule. `applyCommand` rend la main quand c'est de nouveau au joueur 0.
- L'IA joue **uniquement** par `applyCommand` :
  - ses Pionniers fondent une ville sur une bonne case proche, dès le premier ou le deuxième
    tour ;
  - son Éclaireur explore, vers les cases inconnues les plus proches ;
  - sa Milice reste près de sa capitale.
- **La vitesse** : sur une grande carte avec 4 IA, `EndTurn` doit rester sous 100 ms sur le PC de
  William (un i7-1255U) ; au-delà, l'interface se fige. Mesure-le et donne les chiffres.

### 2.6 Le brouillard (`fog.ts`)

- Pour chaque joueur, `visibility` : inconnue, explorée ou visible (`Visibility`, dans le
  contrat).
- Recalculé après chaque ordre et à chaque tour, d'après la vue des unités et des villes.
- Les montagnes, les forêts et les jungles bloquent la vue au-delà d'elles : la case elle-même se
  voit, pas ce qu'elle cache. Une ligne de vue simple, par `line` (hex.ts), suffit.

### 2.7 La sauvegarde (`save.ts`)

- `serialize(state)` rend une chaîne JSON ; `deserialize(text)` rend un `LoadResult`.
- Le champ `version` est contrôlé : un texte illisible donne `Unreadable`, une autre version
  `WrongVersion`. L'aller-retour est exact.

## 3. Les essais

- A* : le coût minimal sur de petites cartes faites à la main, les cases infranchissables, le
  bouclage, un `turnAt` juste.
- Le générateur : même graine, même carte ; une part de terres dans les bornes ; des positions de
  départ valides ; aucune couture : la première et la dernière colonne se ressemblent autant que
  deux colonnes voisines.
- Les ordres : **chaque raison de refus a son essai**.
- Le brouillard : la vue, et ce que cachent montagnes et forêts.
- La sauvegarde : l'aller-retour exact, un texte illisible, une autre version.
- **Le déterminisme** : même graine et mêmes ordres donnent le même état final (compare le JSON).
- **L'IA** : la même IA joue aussi pour le joueur 0 ; une partie à 5 IA, sur 200 tours, sans
  erreur ni ordre refusé. Donne le temps moyen et le temps le plus long d'un tour.
- **Le contrat** : `engine` est typé `EngineApi`.

## 4. La documentation

`docs/architecture.md`, une page : où vit quoi dans le moteur, comment marchent le contrat et les
ordres, et comment ajouter une règle ou un type d'unité.

## Ce que tu ne fais pas

- Pas d'économie, de production, de combat, de technologies, de diplomatie, ni d'appel à Claude :
  ce sont F2 à F6.
- Rien hors de ton périmètre (voir plus haut).
- Ne touche pas à `docs/vision.md`, `docs/carnet-d-idees.md` ni `AGENTS.md`.
- Aucun dossier d'ELPIS.

## Fini quand

- `npm run check` passe, sans aucun avertissement.
- Tous les essais de la partie 3 existent et passent, dont le déterminisme et les 200 tours.
- `engine` implémente tout `EngineApi`.
- `docs/architecture.md` est écrit.
- Ton compte rendu est écrit : `equipe/COMPTE_RENDU_F1_moteur.md`, avec une section « Le
  contrat » (tes ajouts, et ce que tu aurais voulu changer) et la vitesse mesurée.

Si tu bloques plus de 30 minutes sur un point, note-le dans ton compte rendu et passe au suivant.
Commite après chaque partie.
