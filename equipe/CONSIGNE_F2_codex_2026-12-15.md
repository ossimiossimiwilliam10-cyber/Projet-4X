# Consigne de Claude — F2, les villes vivent : le moteur

> **De** : Claude, chef de projet · **Pour** : Codex, transmis par William · **Le** : 15 décembre 2026

**Complexité : 15/20.** Ton dossier : `C:\Users\User\Desktop\Projet-4X-codex`. Il est prêt : ta
branche `codex/f2-moteur` y est déjà ouverte (partie de `main`), et les dépendances sont
installées. Travaille seulement là, et ne touche jamais à `main`. N'ajoute aucune dépendance.

**Avant tout** :

1. `git branch --show-current` doit afficher `codex/f2-moteur`. Sinon, arrête-toi et dis-le à
   William.
2. Lis `AGENTS.md`, `docs/vision.md`, puis **la relecture de ton F1** dans `equipe/RELECTURES.md`.
3. Lis ensuite ce que Claude vient d'écrire pour toi : les parties marquées « (F2) » de
   `src/engine/contract.ts`, puis `src/engine/cities.ts` (le squelette) et les tables de
   `src/engine/rules/` (`yields.ts`, `works.ts`, `buildings.ts`, `cities.ts`, `units.ts`).

## Deux leçons de F1, à appliquer ici

- **Regarde ce que tu produis.** En F1, ton code était propre, mais le monde généré était vide ou
  glacé, et aucun essai ne le voyait. Ici, tes essais mesurent le résultat. Une ville grandit-elle
  au bon tour ? `cityReport` annonce-t-il ce qui arrive vraiment au tour suivant ? Après 150 tours,
  les IA ont-elles fondé des villes et aménagé leurs terres ? Les chiffres vont dans ton compte
  rendu.
- **Un commit par partie** (au moins cinq ici). En F1, tout était arrivé en un seul.

## Pourquoi cette tâche

Après sa première partie d'essai, le 15/12/2026, William a dit : « franchement, c'est pas mal pour
l'instant ». F2 fait vivre les villes : **nourriture, production, croissance, territoire,
aménagements** (`docs/vision.md`). C'est le cœur de l'économie : tout le reste du jeu s'y
branchera (la guerre en F3, les technologies en F4, le budget en F5).

Comme en F1, le travail se fait **à deux, en même temps** :

- **toi, le moteur**, dans `src/engine/` ;
- **Antigravity, l'affichage et l'interface**, dans son dossier, contre une doublure du moteur.

Ce qui vous relie est le contrat. **Ajouter** à `contract.ts` est permis (un champ, un refus, un
événement). **Renommer ou retirer** casse l'autre côté : ça passe par Claude, dans ton compte
rendu.

## Ce qui est déjà là (écrit par Claude)

- **Le contrat de F2.** Les rendements (`Yield` : nourriture et production), les aménagements
  (`farm`, `mine`) et le défrichage (`clear`), le travail en cours d'une unité (`Unit.work`), les
  Ouvriers (`workers`), les bâtiments (`granary`, `workshop`), et la vie d'une ville : population,
  nourriture et production stockées, ce qu'elle fabrique, son orientation, son territoire. À cela
  s'ajoutent trois ordres, six refus, cinq événements et six lectures, dont `cityReport`.
- **Les tables**, avec de premiers chiffres :
  - ce que donnent le sol, la végétation, le relief et les aménagements (`rules/yields.ts`) ;
  - le travail des Ouvriers (`rules/works.ts`) ;
  - les bâtiments (`rules/buildings.ts`) ;
  - la croissance et le territoire (`rules/cities.ts`) ;
  - le coût des unités (`rules/units.ts`).

  **Ces chiffres sont à William** : ne les change que si un essai montre une absurdité, et dis-le
  dans ton compte rendu.
- **Le squelette** (`src/engine/cities.ts`, `commands.ts`, `save.ts`) :
  - ce qui est fait pour de bon : `tileYield`, `citiesAwaitingOrders`, `newCityFields`, les ordres
    `SetProduction` et `SetCityFocus`, et la reprise des sauvegardes de F1 (format 2). Leurs
    essais sont dans `cities.test.ts` ;
  - ce qui ne répond « rien » en attendant ton travail : `cityReport`, `productionOptions` et
    `workOptions`. `StartWork` refuse tout, et les villes ne vivent pas encore. **C'est à toi.**

## Ton périmètre

`src/engine/` seulement, plus `docs/architecture.md` et ton compte rendu. Ne touche ni à
`src/render/`, ni à `src/ui/`, ni à `src/app/` (le domaine d'Antigravity), ni à `package.json`, ni
aux configurations.

## 1. Le tour d'une ville (`cities.ts`)

Au début du tour de chaque joueur (dans `beginPlayerTurn`), **d'abord les travaux, puis les villes**
(une ferme finie compte dès ce tour-là). Les villes passent dans l'ordre de leur numéro.

**Les cases travaillées** se calculent (elles ne sont pas stockées dans l'état).

- Une ville travaille sa propre case, puis une case par habitant, parmi ses cases exploitables :
  son territoire (`tile.owner` est son joueur), à `CITY_RULES.radius` cases au plus.
- Une case n'est travaillée que par une ville : la plus ancienne choisit d'abord.
- Le choix suit l'orientation de la ville :
  - `food` : le plus de nourriture ;
  - `production` : le plus de production ;
  - `balanced` : un équilibre des deux.
- **Une ville ne se condamne pas à la famine** si un autre choix l'évite.
- Le choix est déterministe : à égalité, la plus petite case. Les poids vont dans une table
  (`rules/cities.ts`), et l'algorithme exact est le tien : décris-le dans ton compte rendu.

**Le rendement** d'une ville est la somme de ses cases travaillées (`tileYield`) et de ses
bâtiments (`yieldBonus`).

**La nourriture.** Chaque habitant mange `CITY_RULES.foodPerInhabitant`. Le surplus s'ajoute au
stock.

- Si le stock atteint le seuil (`CITY_RULES.growth`), la ville gagne un habitant, et le reste du
  stock est gardé. Événement `CityGrew`.
- Si le stock passe sous 0, la ville perd un habitant et le stock revient à 0. Événement
  `CityStarved`. Une ville d'un seul habitant ne meurt pas de faim en F2 : son stock reste à 0.

**La production.** Elle s'ajoute au stock, même quand la ville ne fabrique rien : rien ne se perd.

- Quand le stock atteint le coût de ce que fabrique la ville, l'objet est terminé :
  - une unité paraît sur la case de la ville, avec tous ses points de mouvement ;
  - un bâtiment s'ajoute à la ville.

  Le stock perd le coût, `producing` repasse à `null` (la ville attend un ordre), et l'événement
  est `ProductionCompleted`.
- **Les Pionniers** coûtent un habitant (`populationCost`). Une ville qui n'a pas d'habitant à
  céder attend, stock plafonné au coût. `cityReport` le dit avec `blocked: 'NeedsPopulation'`.

**Le territoire.** `borderProgress` gagne `CITY_RULES.borderGain` à chaque tour.

- Quand il atteint le coût de la case suivante (`CITY_RULES.borderCost`), la ville prend une case
  libre, à `radius` cases au plus. Cette case touche déjà son territoire, et c'est la meilleure
  par son rendement (à égalité, la plus petite). Événement `TerritoryExpanded`.
- `n`, dans le coût, compte les cases que la ville possède déjà dans ce rayon, hors son premier
  anneau.
- Jamais la case d'un autre joueur.

**Les travaux.** Au début du tour de son joueur, une unité au travail avance d'un tour.

- À 0, le travail est fait :
  - un aménagement se pose sur la case (une ferme remplace une mine, et inversement) ;
  - le défrichage retire la végétation.
- L'unité redevient libre : elle attend un ordre ce tour-ci. Événement `WorkCompleted`.

## 2. Les Ouvriers et les lectures (`commands.ts`, `cities.ts`)

- **`StartWork`.** Les refus, chacun avec son essai :
  - `CannotWork` : l'unité ne sait pas travailler ;
  - `NotYourTerritory` : la case n'est pas à son joueur ;
  - `BadWorkSite` :
    - un aménagement exige un sol nu, un sol et un relief permis par `IMPROVEMENT_RULES`, et qu'il
      ne soit pas déjà là ;
    - on ne défriche que ce qui pousse ;
    - pas de travaux sur la case d'une ville ;
  - `NoMovesLeft`, comme pour les autres ordres.

  Effet : le travail commence, avec les tours de `IMPROVEMENT_RULES` ou de `CLEARING_TURNS`, et les
  points de mouvement passent à 0.
- **Un nouvel ordre donné à une unité au travail l'arrête** (le travail fait est perdu). Une unité
  au travail n'attend pas d'ordre : `unitsAwaitingOrders` le respecte déjà.
- **`workOptions`** : les travaux possibles sur la case de l'unité, avec leurs tours.
  `legalCommands` y ajoute un `StartWork` par travail possible.
- **`cityReport`** : tout ce que montre le panneau d'une ville, calculé comme le fera le tour
  suivant. **Essai obligatoire** : ce que le rapport annonce (tours avant de grandir, tours avant
  de finir) arrive bien au tour annoncé.
- **`productionOptions`** : toutes les unités, et les bâtiments que la ville n'a pas, du moins cher
  au plus cher (à égalité, un ordre fixe). Les tours se comptent avec la production actuelle.

## 3. L'IA de F2 (`src/engine/ai/`)

Elle joue par les mêmes ordres que William, sans tricher : ce qu'elle ne voit pas, elle ne le sait
pas. Simple, mais vivante :

- **La production**, à chaque ville qui attend : des Pionniers tant qu'elle a peu de villes et
  qu'un habitant peut partir ; des Ouvriers s'il en manque (environ un pour deux villes) ; une
  Milice par ville ; puis le Grenier, puis l'Atelier. Les seuils vont dans une table.
- **Les Pionniers** vont fonder une ville sur un bon site connu, atteignable, à quelques tours au
  plus : de la bonne terre autour, à au moins 4 cases d'une autre ville.
- **Les Ouvriers** aménagent les cases que leurs villes travaillent : une ferme sur la bonne terre,
  une mine sur les collines, le défrichage d'abord s'il le faut.
- **L'éclaireur** (relevé en F1) : il ne s'arrête plus d'explorer. Il vise la case connue la plus
  proche qui touche l'inconnu, même à plusieurs tours.

## 4. Les essais (Vitest)

- **Le tour d'une ville**, sur de petites cartes faites à la main :
  - la croissance au tour attendu, calculé depuis les tables ;
  - le reste du stock gardé ;
  - la famine ;
  - des Pionniers bloqués à 1 habitant, puis faits à 2, avec un habitant en moins ;
  - un bâtiment fini, dont le bonus compte au tour suivant ;
  - la production gardée quand on change d'objet ;
  - l'orientation, qui change les cases travaillées ;
  - deux villes qui se disputent une case (la plus ancienne la garde) ;
  - le territoire qui s'étend, dans l'ordre et au coût annoncés.
- **Les travaux** : une ferme, une mine, un défrichage, menés à terme. Chaque nouveau refus a son
  essai. Un ordre arrête un travail.
- **`cityReport` dit vrai** : comparé, sur plusieurs tours, à ce qui arrive vraiment.
- **Une partie de 150 tours**, carte normale, 4 IA, l'IA jouant aussi pour le joueur 0 :
  - aucun ordre refusé ;
  - chaque IA a au moins 3 villes ;
  - des cases aménagées.

  Donne dans ton compte rendu les villes, les habitants et les aménagements de chaque joueur, et
  le temps moyen et le plus long d'un tour. **Budget : 100 ms en moyenne** sur une grande carte.
- Le déterminisme, l'aller-retour d'une sauvegarde avec des villes et des travaux, et la reprise
  d'une sauvegarde de F1 (déjà écrite) passent toujours.

## 5. La documentation

Mets à jour `docs/architecture.md` : le tour d'une ville, où vivent les tables, et comment ajouter
un bâtiment, une unité ou un aménagement.

## Ce que tu ne fais pas

- Pas de combat (F3), pas de technologies (F4), pas d'or ni de budget (F5), pas de routes.
- Rien hors de ton périmètre.
- Ne touche pas à `docs/vision.md`, `docs/carnet-d-idees.md` ni `AGENTS.md`.
- Aucun dossier d'ELPIS.

## Fini quand

- `npm run check` passe, sans aucun avertissement.
- Il ne reste aucun « placeholder » dans `cities.ts`, et le commentaire « F2 SKELETON » est retiré.
- Tous les essais de la partie 4 existent et passent.
- `docs/architecture.md` est à jour.
- Ton compte rendu est écrit : `equipe/COMPTE_RENDU_F2_moteur.md`. Il contient une section « Le
  contrat » (tes ajouts, et ce que tu aurais voulu changer), ton algorithme des cases
  travaillées, les chiffres de la partie de 150 tours et les temps mesurés.

Si tu bloques plus de 30 minutes sur un point, note-le dans ton compte rendu et passe au suivant.
**Commite après chaque partie.**
