# Consigne de Claude — F2, les villes vivent : l'affichage et l'interface

> **De** : Claude, chef de projet · **Pour** : Antigravity, transmis par William · **Le** : 15 décembre 2026

**Complexité : 13/20.** Ton dossier : `C:\Users\User\Desktop\Projet-4X-antigravity`. Il est prêt :
ta branche `antigravity/f2-interface` y est déjà ouverte (partie de `main`), et les dépendances
sont installées. Travaille seulement là, et ne touche jamais à `main`. N'ajoute aucune dépendance.

**Avant tout** :

1. `git branch --show-current` doit afficher `antigravity/f2-interface`. Sinon, arrête-toi et
   dis-le à William.
2. Lis `GEMINI.md` et `AGENTS.md`, `docs/vision.md`, puis **la relecture de ton F1** dans
   `equipe/RELECTURES.md` (16/20, bravo : tout a marché du premier coup sur le vrai moteur).
3. Lis les parties marquées « (F2) » de `src/engine/contract.ts`, que Claude vient d'écrire.

**Commite après chaque partie, et au moins toutes les 30 minutes** : ton quota peut s'épuiser en
pleine tâche, et ce qui n'est pas commité serait perdu.

## Pourquoi cette tâche

Après sa première partie d'essai, le 15/12/2026, William a dit : « franchement, c'est pas mal pour
l'instant ». F2 fait vivre les villes : **nourriture, production, croissance, territoire,
aménagements** (`docs/vision.md`). Pour William, une ville devient quelque chose qu'on regarde
grandir et qu'on dirige : son panneau doit se lire d'un coup d'œil.

Comme en F1, le travail se fait **à deux, en même temps** : Codex écrit les règles de F2 dans le
moteur, dans son dossier ; toi, tout ce que William voit et touche. Ce qui vous relie est le
contrat. S'il te manque quelque chose, ne touche pas au moteur : écris-le dans ton compte rendu,
section « Le contrat ».

## Ce qui est déjà là

- **Le vrai moteur de F1**, branché dans `src/app/engine.ts` depuis l'intégration.
- **Le contrat de F2**, avec ses premières réponses. `tileYield`, `citiesAwaitingOrders`,
  `SetProduction` et `SetCityFocus` marchent déjà pour de bon.
- **Ce qui ne répond pas encore** : `cityReport` rend `null`, `productionOptions` et `workOptions`
  rendent des listes vides, `StartWork` est refusé, et les villes ne grandissent pas. Codex
  l'écrit en ce moment.

## La doublure de F2 (`src/app/doublure.ts`)

Pour travailler sans attendre Codex, écris une petite doublure, comme en F1, mais **beaucoup plus
petite** (300 lignes au plus) :

- elle enveloppe le vrai moteur : tout ce qui marche déjà passe par lui ;
- elle ne remplace que `cityReport`, `productionOptions`, `workOptions` et l'ordre `StartWork` ;
- après un `EndTurn`, elle fait vivre les villes et les travaux, grossièrement : de la nourriture
  et de la production qui montent, une ville qui grandit, un objet terminé, une case de territoire
  en plus, un travail fini, avec leurs événements ;
- `src/app/engine.ts` pointe vers elle pendant ton travail. À l'intégration, Claude la supprimera
  et rebranchera le vrai moteur.

Elle est jetable : pas d'essais pour elle. Ce qui compte, c'est que ton interface ne parle qu'au
contrat (`EngineApi`), jamais à la doublure elle-même.

## 1. Les restes de F1 (relevés à la relecture)

- **La sélection avance seule.** Quand l'unité choisie n'a plus de points après un ordre, la
  sélection passe à l'unité suivante qui attend un ordre, puis aux villes qui attendent.
- **Le trajet se lit bien.** Le contrat compte le tour en cours comme le tour 1 : « Trajet :
  2 tours » se lit mal pour une unité qui arrive au tour suivant. Écris plutôt « arrivée ce tour-ci
  », « arrivée au prochain tour », « arrivée dans 3 tours ». Les repères sur le trajet doivent dire
  la même chose que le texte.
- **Deux ordres rapides ne se marchent pas dessus.** `dispatchCommand` lit l'état dans une
  fermeture : deux ordres envoyés dans le même instant partent du même état. Lis le dernier état
  (par une référence, par exemple), avec un essai.
- **Mesure les images par seconde.** En F1, Chrome a refusé le débogage à distance. Cette fois,
  ajoute un outil de développement : une touche (F9) qui dessine **toute la carte** comme si elle
  était connue, sans rien changer à la partie, et seulement quand `import.meta.env.DEV` est vrai.
  Lance une grande carte (106 × 66), toute visible, puis relève à la main le compteur F3 :
  dézoomé au maximum, au zoom moyen, au zoom le plus fort, et en faisant glisser la carte. Les
  chiffres vont dans ton compte rendu.

## 2. Les villes sur la carte (`src/render/`)

- Le nom de chaque ville montre aussi sa population (« Aubéclat · 3 »).
- **Les aménagements** se dessinent sur leurs cases : la ferme, la mine. Fais des dessins à toi,
  simples et lisibles dans le style de F1. Rien de repris d'un autre jeu.
- **Les Ouvriers au travail** ont un signe sur leur pion, qui montre que l'unité travaille.
- **Quand une ville est choisie** :
  - ses cases exploitables sont cerclées (son territoire, à 2 cases au plus) ;
  - ses cases travaillées sont mises en avant ;
  - chaque case exploitable montre ce qu'elle donne (`tileYield`) : de petits signes pour la
    nourriture et la production, lisibles sans zoomer fort.
- Le territoire est déjà dessiné : il s'étendra tout seul quand les villes prendront des cases.

## 3. Le panneau de ville (`src/ui/`)

**L'ouvrir.** Un clic gauche sur une de vos villes l'ouvre, sauf si une de vos unités y attend un
ordre : l'unité passe d'abord. Un clic sur le nom de la ville l'ouvre toujours. Échap le ferme.

**Ce qu'il montre**, tout depuis `cityReport` :

- le nom et la population ;
- **la nourriture** : le stock et le seuil, le surplus par tour, et « grandit dans 4 tours »,
  « stagne » ou « famine dans 2 tours » ;
- **la production** : la production par tour, ce que fabrique la ville avec une barre de progrès
  et le nombre de tours, ou « en attente : il faut un habitant de plus » (`blocked`) ;
- **la liste de production** (`productionOptions`), avec le coût et les tours de chaque objet. Un
  clic envoie `SetProduction` ;
- **l'orientation** : trois boutons, Équilibre, Nourriture et Production (`SetCityFocus`) ;
- les bâtiments de la ville.

**Les noms en français** :

| Dans le contrat | À l'écran |
| :--- | :--- |
| `granary`, `workshop` | Grenier, Atelier |
| `farm`, `mine`, `clear` | Ferme, Mine, Défrichage |
| `workers` | Ouvriers |
| `food`, `production` | Nourriture, Production |

## 4. Les ordres, la barre du haut, le fil des événements

- **La barre du haut** compte les unités et les villes qui attendent (« 2 unités et 1 ville
  attendent un ordre »). Un clic dessus choisit la suivante.
- **Tab** passe aux unités qui attendent, puis aux villes qui attendent.
- **Le panneau des Ouvriers** montre leurs travaux possibles (`legalCommands`, avec les tours de
  `workOptions`) : « Bâtir une ferme (5 tours) ». Pendant le travail, il montre le travail en
  cours et les tours restants.
- **Le fil des événements**, en phrases courtes et au « vous », comme en F1 :
  - `CityGrew` : « Aubéclat compte maintenant 3 habitants. » ;
  - `CityStarved` : la famine ;
  - `ProductionCompleted` : « Aubéclat a terminé : Ouvriers. » ;
  - `TerritoryExpanded` : seulement pour vos villes, sans noyer le fil ;
  - `WorkCompleted` : « Ferme terminée. ».

  Les événements des IA restent cachés hors de ce que vous voyez.

## 5. Les essais (Vitest, en jsdom)

- Le panneau de ville, avec un `CityReport` fait à la main :
  - ce qu'il affiche (les tours, la famine, le blocage) ;
  - l'ordre exact envoyé par la liste de production et par l'orientation.
- La barre du haut, qui compte unités et villes. L'ordre de Tab.
- Le panneau des Ouvriers et ses ordres.
- Le texte des nouveaux événements.
- Deux ordres rapides qui partent bien l'un après l'autre.
- La sélection qui avance seule.

## 6. La documentation

Mets à jour `docs/affichage.md` : le panneau de ville, les nouveaux dessins, l'outil F9.

## Ce que tu ne fais pas

- Rien dans `src/engine/` : c'est le domaine de Codex.
- Pas de nouvelle dépendance, pas de bibliothèque d'interface.
- Pas de combat, de technologies, d'or ni de budget : ce sont les phases suivantes.
- Ne touche pas à `docs/vision.md`, `docs/carnet-d-idees.md` ni `AGENTS.md`.
- Aucun dossier d'ELPIS.

## Fini quand

- `npm run check` passe, sans aucun avertissement.
- Les restes de F1 sont réglés, et les images par seconde mesurées.
- Les villes vivent à l'écran avec la doublure : panneau, production, orientation, Ouvriers,
  aménagements, événements.
- Les essais de la partie 5 existent et passent.
- `docs/affichage.md` est à jour.
- Ton compte rendu est écrit : `equipe/COMPTE_RENDU_F2_interface.md`. Il contient une section « Le
  contrat » (ce qui t'a manqué), tes mesures d'images par seconde, et comment essayer.

Si tu bloques plus de 30 minutes sur un point, note-le dans ton compte rendu et passe au suivant.
