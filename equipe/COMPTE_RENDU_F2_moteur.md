# Compte rendu F2 — le moteur des villes

Branche : `codex/f2-moteur`.

## Travail réalisé

- Les villes calculent leurs cases travaillées, leurs rendements, leur rapport, leurs options de
  production et les travaux disponibles pour les Ouvriers.
- Au début de chaque tour de joueur, les chantiers avancent avant les villes. Les villes agissent
  par identifiant : nourriture, croissance ou famine, production, puis expansion du territoire.
- `StartWork` valide le type d’unité, le propriétaire du terrain, le site et les points de
  mouvement. Les fermes, mines et défrichages aboutissent selon les tables. Un nouvel ordre accepté
  annule un chantier inachevé.
- Les IA règlent la production, fondent trois villes, produisent environ un Ouvrier pour deux
  villes, une Milice par ville, puis le Grenier et l’Atelier. Les Pionniers évaluent les sites
  connus, les Ouvriers aménagent les cases travaillées et les Éclaireurs rejoignent un front connu
  même à plusieurs tours de marche.
- `docs/architecture.md` décrit maintenant les modules, le tour des villes et l’ajout de règles.
- Aucune dépendance ajoutée. Aucune valeur existante des tables de William n’a été modifiée.

## Le contrat

Aucun champ, type, refus ou événement de `contract.ts` n’a été ajouté, renommé ou retiré. Le contrat
F2 fourni par Claude suffisait. J’ai ajouté `selectionWeights` à `CITY_RULES` pour que les
orientations alimentaire, production et équilibrée expriment leurs poids dans une table. J’ai créé
`rules/ai.ts` pour les seuils de décision de l’IA (cible de villes, rayon et qualité des sites,
nombre d’Ouvriers et de Milices, candidats d’exploration).

## Choix des cases travaillées

Les villes sont traitées dans l’ordre croissant de leur identifiant. Chacune réserve d’abord sa
case centrale, puis choisit une case par habitant parmi les cases de son territoire situées dans le
rayon. Les cases déjà retenues par une ville plus ancienne sont retirées des choix suivants.
L’orientation applique les poids de `CITY_RULES.selectionWeights`. Si le stock courant et les
meilleures cases alimentaires peuvent éviter une famine, les choix restants privilégient la
nourriture jusqu’à couvrir la consommation ; sinon, l’orientation normale s’applique. Les égalités
sont départagées par le plus petit index de case. Les cases travaillées sont recalculées depuis
l’état, jamais enregistrées dans la sauvegarde.

## Partie d’essai de 150 tours

Carte standard, graine `15122026`, quatre adversaires et la même IA aux commandes du joueur 0. Les
ordres du joueur 0 sont appliqués et vérifiés individuellement par `engine.applyCommand`. Tous les
joueurs atteignent trois villes et aménagent leur territoire.

| Joueur | Villes | Habitants | Ouvriers | Fermes | Mines |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 | 3 | 26 | 2 | 10 | 11 |
| 1 | 3 | 18 | 2 | 4 | 9 |
| 2 | 3 | 17 | 2 | 7 | 9 |
| 3 | 3 | 31 | 2 | 18 | 5 |
| 4 | 3 | 32 | 2 | 4 | 10 |

Sur cette partie, un tour complet (ordres du joueur 0 puis `EndTurn`, qui fait jouer les quatre
adversaires) a pris **41,25 ms en moyenne**, **107,53 ms au maximum**. Le test de charge F1 mesure
`EndTurn` pendant 200 tours, sur une grande carte et avec quatre IA : **30,93 ms en moyenne**,
**112,16 ms au maximum**. La machine de mesure est bien un **Intel Core i7-1255U**. La moyenne reste
sous le budget de 100 ms ; les maxima ponctuels le dépassent.

## Essais et vérification

`npm run check` passe : TypeScript strict, ESLint sans avertissement et **89 essais dans 10 fichiers**.
Les essais vérifient notamment les rapports sur plusieurs tours, les délais de ferme, mine et
défrichage, les refus de `StartWork`, l’annulation d’un chantier, la sauvegarde F2 en cours de
travail, la migration F1, le déterminisme, l’IA sur 150 tours et la charge sur 200 tours.

Pour revoir les statistiques détaillées de la simulation :
`npx vitest run src/engine/ai/simulation.test.ts --silent=false`.

## État restant et limites

Aucun point F2 de la consigne ne reste en attente. L’économie plus large, le combat et les
technologies restent hors de ce jalon. Les durées varient légèrement d’une exécution à l’autre ;
les moyennes et maxima ci-dessus sont ceux mesurés pendant cette session.

## Commits de la partie

- `3eb50d4` Ajoute les rapports et calculs des villes
- `d2f8842` Intègre le tour de ville à la partie
- `173bb6c` Ajoute les travaux des Ouvriers
- `8a68666` Ajoute la production et les Ouvriers de l’IA
- `d0e0e7b` Fait explorer les frontières connues aux Éclaireurs
- `1b2b0f5` Valide 150 tours et laisse travailler les Ouvriers
- `2568aee` Vérifie les délais et la sauvegarde F2
