# Architecture du moteur

Le moteur vit dans `src/engine/`. Il reçoit un `GameState` composé de données sérialisables et
renvoie un nouvel état sans modifier celui reçu. L’interface ne passe que par `engine: EngineApi`,
exporté depuis `src/engine/index.ts`. Les règles restent indépendantes de React, PixiJS et du
navigateur ; le hasard vient de `rng.ts` et son état reste dans la partie.

## Où vivent les règles

- `contract.ts` décrit la carte, les joueurs, les unités, les villes, les commandes, les refus, les
  événements et l’API publique.
- `hex.ts` définit les coordonnées hexagonales, les voisins, la distance et les lignes de vue, avec
  un bouclage est-ouest.
- `rules/terrain.ts`, `rules/units.ts` et `rules/peoples.ts` contiennent les déplacements, les
  caractéristiques des unités et les peuples inventés.
- `rules/yields.ts`, `rules/works.ts`, `rules/buildings.ts` et `rules/cities.ts` regroupent les
  rendements du sol, les travaux, les bonus et coûts des bâtiments, ainsi que la croissance et le
  territoire. `rules/ai.ts` garde les seuils de décision de l’adversaire.
- `map/generate.ts` crée une carte à partir d’une graine. Le bruit à plusieurs octaves est
  périodique en longitude ; la latitude règle le climat, puis un second bruit le relief et la
  végétation. `chooseStartingPositions` place les joueurs sur une terre franchissable ayant au
  moins douze cases franchissables dans son rayon de deux cases et les éloigne autant que possible.
- `state.ts` assemble la nouvelle partie, les joueurs et leurs unités de départ.
- `pathfinding.ts` calcule les chemins A*, les cases atteignables et le tour d’arrivée de chaque
  case du chemin. Il ne traverse que les cases que le joueur a explorées.
- `fog.ts` calcule la visibilité des unités et des villes. Les montagnes, les forêts et les jungles
  arrêtent la ligne de vue après leur propre case.
- `cities.ts` choisit les cases travaillées et calcule les rapports, les options et le tour des
  villes. `workers.ts` fait avancer les chantiers des Ouvriers.
- `commands.ts` valide les ordres du joueur et de l’IA, applique leurs effets avec Immer, reprend les
  trajets et orchestre les tours.
- `ai/basic.ts` choisit les ordres et les productions de l’adversaire en respectant le brouillard.
  Les Pionniers évaluent les sites connus, les Ouvriers aménagent les cases exploitées et les
  Éclaireurs visent les fronts connus, même éloignés.
- `save/` (un dossier depuis les sauvegardes éternelles) sérialise le `GameState` en JSON,
  migre les vieux formats et valide l’état relu : tout est décrit dans « Les sauvegardes »
  ci-dessous.

## Le contrat et les ordres

`EngineApi` est la seule API destinée à l’affichage. Une commande passe par `applyCommand` et
produit soit un nouvel état avec ses événements, soit une raison de refus du contrat. Les
déplacements vérifient les cases connues, les terrains franchissables et les unités étrangères
visibles. Les unités amies peuvent partager une case. Une destination lointaine reste dans
`Unit.destination` ; au prochain tour de son propriétaire, le moteur recalcule le chemin et
continue le déplacement ou émet `MoveInterrupted`.

Au début du tour d’un joueur, les points de mouvement reviennent, les chantiers des Ouvriers
avancent, puis les villes agissent par numéro croissant. Une ville travaille sa case centrale puis
une case par habitant parmi ses cases possédées, dans son rayon. Chaque case n’est attribuée qu’une
fois : les villes anciennes choisissent d’abord. L’orientation applique les poids de
`CITY_RULES.selectionWeights` ; si la meilleure sélection ferait tomber le stock de nourriture
sous zéro alors qu’un choix nourrissant l’évite, les cases restantes privilégient la nourriture
jusqu’au seuil de survie. À égalité, l’index de case le plus petit gagne. Le rapport et le tour
utilisent le même calcul de rendement.

Le tour d’une ville ajoute le surplus de nourriture et la production, traite au plus une croissance
ou une famine, termine au plus un objet de production, puis étend le territoire si le stock de
frontière le permet. Un chantier achevé avant ce calcul donne son nouveau rendement dès ce tour.
Les unités en chantier ne réclament pas d’ordre ; un nouvel ordre accepté annule leur travail
inachevé.

## Ajouter une règle

Ajouter un rendement ou un coût commence dans la table concernée, puis dans ses essais Vitest. Pour
un bâtiment, compléter `Building` et `BUILDING_RULES`, l’ordre de production dans `cities.ts`, la
validation du format dans `save/validate.ts`, puis ses essais de coût, d’achèvement et de bonus. Pour
un type d’unité, compléter `UnitType` et `UNIT_RULES`, l’ordre de production, le choix de l’IA et la
validation de sauvegarde ; tester ses déplacements, ses ordres et son coût de population. Pour un
aménagement, compléter `Improvement`, `IMPROVEMENT_RULES` et les rendements, puis vérifier les
refus, le chantier, la sauvegarde et le calcul des cases travaillées. Les règles génériques
consomment ces tables plutôt que de recopier leurs chiffres dans des conditions dispersées.

Chaque changement du contrat reste compatible avec `EngineApi`. Ajouter un champ est possible ;
renommer ou retirer une donnée suppose une décision de projet, car l’affichage lit ce contrat en
parallèle du moteur. Ajouter un champ à l’état change sa forme : voir le gardien de la forme
ci-dessous avant de commiter.

## Les sauvegardes

Une partie doit se recharger après chaque mise à jour du jeu, et survivre à une carte gigantesque :
c’est le chantier des sauvegardes éternelles.

**Les formats.** `GameState.version` porte le format de la partie ; `SAVE_VERSION` (dans
`state.ts`) est le format que le jeu sait lire. Le format 1 est celui de F1, le 2 celui de F2.

**La chaîne de migrations** (`src/engine/save/`). `deserialize` lit la version, applique chaque
marche de la table `MIGRATIONS` (une fonction par format N → N + 1) jusqu’à `SAVE_VERSION`, puis
valide. Une sauvegarde d’une version plus récente que le jeu est refusée (`WrongVersion`, et le
message de `formatLoadError` le dit) ; une sauvegarde trop vieille pour être migrée, ou abîmée, est
refusée (`Unreadable`). `validate.ts` refuse ce qui casserait une partie en cours : unité ou ville
hors de la carte, identifiants en double, propriétaires inexistants, `nextUnitId` et `nextCityId`
pas plus grands que tous les identifiants en place.

**Les sauvegardes de référence** (`src/engine/fixtures/v1.json`, `v2.json`, et leur `LISEZMOI.md`).
Une par format, produite par le vrai code de ce format, jamais écrite à la main, jamais modifiée.
Les essais les lisent comme du texte (`node:fs`) et rejouent 30 tours dessus, l’IA tenant chaque
joueur : une migration doit donner une vraie partie, pas seulement un fichier qui passe.

**Le gardien de la forme** (`src/engine/save/shape.ts`). Il décrit la forme d’un état : chaque
chemin (par exemple `units[].work.turnsLeft`) avec les types qu’on y trouve ; les longueurs ne
comptent pas. Chaque format a sa forme de référence, `src/engine/fixtures/forme-vN.json` (aujourd’hui
`forme-v2.json`), calculée sur une
partie riche : carte standard, 4 adversaires, 60 tours joués par l’IA, graine 20261216. Si la forme
change alors que `SAVE_VERSION` n’a pas bougé, l’essai échoue en disant quels chemins ont changé et
quoi faire. Enregistrer une forme est un geste voulu : `$env:WRITE_FORME="1"; npx vitest run
src/engine/save/shape.test.ts` ; `npm run check` n’écrit jamais ce fichier.

**Les tiroirs** (`src/app/vault.ts`, `src/app/storage.ts`). IndexedDB remplace le `localStorage`.
Deux magasins : les fiches des tiroirs (nom, type, tour, peuple, date, format, taille — la liste ne
lit jamais les parties) et les parties, en gzip sans base64. Une sauvegarde s’écrit en une seule
transaction : jamais une fiche sans ses données. Les trois dernières sauvegardes automatiques sont
gardées ; « Continuer » prend la plus récente qui se charge, sinon la précédente, et le dit. Au
premier lancement, les deux anciennes sauvegardes du `localStorage` sont copiées dans des tiroirs,
rechargées pour vérification, et seulement ensuite effacées. `navigator.storage.persist()` est
demandé une fois. Sans IndexedDB (certains modes privés), le jeu marche quand même et le dit sur
l’écran d’accueil ; l’export et l’import de fichiers (JSON lisible) restent possibles.

**Marche à suivre pour un nouveau format N** :

1. Monter `SAVE_VERSION` dans `state.ts`.
2. Écrire la migration de N − 1 à N dans `src/engine/save/migrations.ts` (jamais réécrire une
   marche existante).
3. Produire `vN.json` avec le code qui introduit ce format, sur la même partie que les autres
   (même graine, même carte, même adversaire, 40 tours), et ajouter sa ligne au `LISEZMOI.md`.
4. Enregistrer la forme du nouveau format, `forme-vN.json` (garder les anciennes) :
   `$env:WRITE_FORME="1"; npx vitest run src/engine/save/shape.test.ts`.
5. `npm run check` avant de commiter.

Les mesures de taille et de temps (`src/app/measures.test.ts`) ne tournent que sur demande, car
elles prennent une dizaine de secondes : `$env:MESURES="1"; npx vitest run src/app/measures.test.ts`.
