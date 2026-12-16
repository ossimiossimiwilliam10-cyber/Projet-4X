# Les sauvegardes de référence

Une sauvegarde par format, **produite par le vrai code de ce format, jamais écrite à la main**.
Elles prouvent qu'une vieille partie se recharge encore : **ne les modifie jamais**.

| Fichier | Format | Produite par | La partie |
| :--- | :---: | :--- | :--- |
| `v1.json` | 1 (F1) | le commit `00cad7f`, dernier état de F1 | graine 20261216, petite carte, 1 adversaire, 40 tours joués par l'IA : 2 villes, 4 unités |
| `v2.json` | 2 (F2) | le commit `1cf1703` | la même partie : 10 villes, 15 unités dont 2 Ouvriers au travail, 3 bâtiments, 6 aménagements |
| `v3.json` | 3 (F3) | le squelette de F3 (commit du 16/12/2026) | la même partie, devenue le décor d'une vie : 40 tours joués par l'IA, le monde gelé (plus d'unités), puis 10 jours ; un seul personnage, celui du squelette |

Toutes trois ont été produites par Claude le 16/12/2026. Le joueur humain y est joué par l'IA, comme
dans `src/engine/ai/simulation.test.ts`.

**Pour un nouveau format N** : monte `SAVE_VERSION`, écris la migration de N − 1 à N, puis produis
`vN.json` avec le code qui introduit ce format, sur la même partie (même graine, même carte, même
adversaire, 40 tours), ajoute sa ligne ici, puis enregistre sa forme, `forme-vN.json` (voir
`docs/architecture.md`, « Les sauvegardes »).

**La forme du format 3 est provisoire jusqu'à l'intégration de F3.** `forme-v3.json` vient d'un
monde de F2 sans personne : elle ne décrit pas encore une vraie vie (des malades, des femmes
enceintes, des morts, une chronique). À l'intégration de F3, le chef la réenregistre une seule fois
à partir d'une vie riche ; ensuite, elle ne bouge plus. `v3.json`, elle, ne se modifie jamais.
