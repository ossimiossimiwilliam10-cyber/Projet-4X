# Compte rendu — F1, moteur

## Fait

- Génération déterministe des cartes petite, standard et grande, avec bruit à plusieurs octaves
  périodique d’est en ouest, climats selon la latitude, relief, végétation et côtes.
- Tables de terrains, reliefs, végétation et unités ; huit peuples inventés avec quinze noms de
  villes chacun.
- Nouvelle partie pour un joueur humain et une à quatre IA, avec trois unités par peuple, des
  positions de départ valides et un brouillard initial.
- Chemins A*, cases atteignables, trajets multi-tours, reprise et détour quand la route change,
  villes, territoire, commandes validées et événements.
- Tours des IA, exploration simple par les Éclaireurs, visibilité qui respecte les obstacles,
  sauvegarde JSON versionnée.
- Documentation d’architecture dans `docs/architecture.md`.

## Choix

- Une case terrestre plate coûte 1 ; collines, forêt, jungle et marais ajoutent 1. Montagnes et
  eaux sont infranchissables. Montagnes, forêts et jungles bloquent la vue après leur propre case.
- La part demandée correspond aux cases terrestres franchissables, hors océan et côte. La côte
  occupe la première rangée d’eau au contact des terres.
- Un départ exige au moins douze cases franchissables dans un rayon de deux cases. Les départs sont
  choisis en maximisant leur éloignement ; ils sont séparés d’au moins huit cases quand c’est
  possible, avec un seuil minimal supérieur à trois pour respecter l’écart entre villes.
- Les unités étrangères sur une case explorée mais non visible ne bloquent pas un chemin connu.
  Si une unité cachée interrompt le déplacement, le moteur émet `MoveInterrupted`.
- Après épuisement de la liste de villes, le nom suivant est formé avec le nom du peuple et son
  rang, par exemple « Avéloriens 16 ».
- Aucune dépendance ajoutée.

## Le contrat

Aucun champ, type, refus ou événement n’a été ajouté à `contract.ts` ; rien n’a été renommé ni
supprimé. `src/engine/index.ts` fournit `engine: EngineApi` et réexporte les types du contrat. Les
fonctions demandées sont accessibles par cette porte d’entrée. Je n’ai pas identifié de
changement indispensable au contrat pour F1.

## Vérification et vitesse

- `npm run check` : réussi — types stricts, ESLint sans avertissement, **47 essais Vitest réussis**.
- L’essai couvre notamment les motifs de refus, la détermination, les détours, la sauvegarde et une
  partie de 200 tours où la même IA joue le joueur 0 et les quatre adversaires.
- Sur l’i7-1255U : grande carte, quatre IA, 200 fins de tour mesurées ; moyenne **17,27 ms**,
  maximum **52,02 ms**. Le maximum reste sous le seuil de 100 ms.

## Pour essayer

Dans le dépôt, lancer `npm run check`. L’interface de cette branche est construite séparément ;
après réunion des branches, `npm run dev` permettra de jouer à l’écran.

## Non fait et limites

La Terre réelle, l’économie, la production, la croissance des villes, le combat, les technologies,
la diplomatie et une IA stratégique restent hors de F1, conformément à la feuille de route. L’IA
actuelle fonde sa ville de départ, explore avec son Éclaireur et garde sa Milice près de sa capitale.
