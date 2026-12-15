# Projet 4X — carnet d'idées

> Ouvert le 14 décembre 2026 sur ton bureau, « à rouvrir à l'été 2027 ». Le 15 décembre, tu as
> décidé de lancer le projet : le carnet vit désormais dans le dossier du jeu. Les décisions qui
> en sortent sont dans `vision.md`.

## La règle du carnet

- Une idée te vient (une règle, un concept, ce qui t'agace dans Civ 6) : tu l'envoies à Claude, ou
  tu l'écris ici, en une ligne. Claude la range et te dit franchement ce qu'il en pense.
- Le jeu sera le nôtre. On s'inspire des mécaniques du genre (les hexagones, les villes, les
  technologies), même de près. On ne recopie pas Civ 6 lui-même : son nom, ses dirigeants, ses
  images, sa musique, son allure.

## Ce qui t'agace dans Civ 6

- Trop de bugs.
- Pas assez personnalisable à ton goût.

## Les idées

### 1. Des adversaires pensés par Claude (14/12/2026)

**Ton idée** : brancher l'intelligence des adversaires sur une clé API, pour combler le point faible
des 4X.

**L'avis de Claude** : bonne intuition, à condition de ne pas tout confier au modèle.
- Un modèle de langage raisonne bien en mots, moins bien sur une carte. Déplacer des dizaines
  d'unités sur des hexagones à chaque tour reste le travail d'un algorithme classique : instantané
  et gratuit.
- Ce que le modèle fait mieux que tout : donner à chaque dirigeant adverse une personnalité, une
  stratégie d'ensemble revue tous les dix tours environ, et surtout une diplomatie en vraies
  phrases. Tu négocies, il ment, il se souvient de tes trahisons.
- C'est la recette de CICERO, l'IA de Meta qui a joué au niveau humain à Diplomacy : un modèle de
  langage pour parler, un moteur de planification pour les coups (*Science*, 2022).

**Le coût**, à vue de nez, pour une partie de 300 tours contre 5 adversaires (tarifs de l'API
Anthropic relevés début novembre 2026) :

| La façon de faire | Claude Haiku 5.5 | Claude Sonnet 5.5 |
| :--- | :--- | :--- |
| Tout par l'API : chaque adversaire, à chaque tour | ≈ 3 $ par partie, et 10 à 20 s d'attente à chaque tour | ≈ 60 $ par partie |
| Le mélange : la stratégie tous les 10 tours, la diplomatie quand tu parles | ≈ 0,30 $ par partie, sans attente entre les tours | ≈ 6 $ par partie |

Hypothèses :
- tout par l'API : 1 500 appels de 10 000 jetons lus et 2 000 écrits ;
- le mélange : 150 appels de stratégie (8 000 jetons lus, 1 500 écrits) et 60 échanges de
  diplomatie (6 000 lus, 500 écrits).

À garder :
- une clé et un budget à part, jamais ceux d'ELPIS (10 € par mois) ;
- rien de personnel dans ce que le jeu envoie : la partie seulement.

### 2. Civilization 6 et Geopolitical Simulator, en un seul jeu (15/12/2026)

**Ton idée** : « ce sera un mélange de Civilization 6 et de Geopolitical Simulator 2026 ».

**Ce qu'on en a fait** : tes quatre choix du 15/12 (toute l'histoire ; des mondes générés, puis la
Terre ; un peuple, puis un État ; un nom de code en attendant) sont dans `vision.md`, avec la
feuille de route de F0 à F7.

## Repères

- Un prototype jouable : de l'ordre de 10 000 lignes et d'une dizaine de longues sessions.
- Un jeu complet : la taille d'ELPIS (plus de 90 000 lignes sans les essais, écrites depuis le
  11/06/2026), plus des mois de réglages.
- Le plus dur dans un 4X : l'IA des adversaires (voir l'idée 1).
