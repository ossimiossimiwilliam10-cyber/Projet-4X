# Architecture du moteur

Le moteur vit dans `src/engine/`. Il reçoit un `GameState` composé de données sérialisables et
renvoie un nouvel état sans modifier celui reçu. L’interface importe le moteur uniquement depuis
`src/engine/index.ts`, par l’objet `engine: EngineApi` et les types réexportés du contrat.

## Où vivent les règles

- `contract.ts` décrit la carte, les joueurs, les unités, les villes, les commandes, les refus et
  les événements échangés avec l’interface.
- `hex.ts` définit les coordonnées hexagonales, les voisins, la distance et les lignes de vue,
  avec un bouclage est-ouest.
- `rules/terrain.ts`, `rules/units.ts` et `rules/peoples.ts` contiennent les tables de terrains,
  les caractéristiques des unités et les peuples inventés.
- `map/generate.ts` crée une carte à partir d’une graine. Le bruit à plusieurs octaves est
  périodique en longitude ; la latitude règle le climat, puis un second bruit le relief et la
  végétation. `chooseStartingPositions` place les joueurs sur une terre franchissable ayant au
  moins douze cases franchissables dans son rayon de deux cases et les éloigne autant que possible.
- `state.ts` assemble la nouvelle partie, les joueurs et leurs trois unités de départ.
- `pathfinding.ts` calcule les chemins A*, les cases atteignables et le tour d’arrivée de chaque
  case du chemin.
- `fog.ts` calcule les niveaux de visibilité à partir des unités et des villes. Les montagnes, les
  forêts et les jungles arrêtent la ligne de vue après leur propre case.
- `commands.ts` valide les ordres du joueur et de l’IA, applique leurs effets avec Immer, reprend
  les trajets au début du tour du propriétaire et orchestre les tours des IA.
- `ai/basic.ts` choisit des ordres simples. Les Pionniers fondent une ville dès qu’un site connu
  convient, l’Éclaireur avance vers les cases qui révèlent de l’inconnu et la Milice attend.
- `save.ts` sérialise le `GameState` en JSON et vérifie la version ainsi que la forme des données
  au chargement.

## Le contrat et les ordres

`EngineApi` est la seule API destinée à l’affichage. Une commande passe par `applyCommand` et
produit soit un nouvel état avec ses événements, soit une raison de refus du contrat. Les
déplacements vérifient les cases connues, les terrains franchissables et les unités étrangères
visibles. Les unités amies peuvent partager une case. Une destination lointaine reste dans
`Unit.destination` ; au prochain tour de son propriétaire, le moteur recalcule le chemin et
continue le déplacement ou émet `MoveInterrupted`.

Les règles sont ajoutées dans les tables correspondantes, puis utilisées par les fonctions
génériques. Pour ajouter un type d’unité, ajouter sa ligne dans `rules/units.ts` et traiter ses
ordres spécifiques dans `ai/basic.ts` ou `commands.ts` si nécessaire. Pour ajouter un terrain,
compléter `Terrain` dans le contrat, la table de `rules/terrain.ts` et les choix du générateur.
Ajouter ensuite des essais Vitest dans `src/engine/` pour les nouveaux coûts, déplacements, refus
ou événements.
