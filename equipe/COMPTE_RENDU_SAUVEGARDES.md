# Compte rendu de DeepSeek — Les sauvegardes éternelles

> Branche `deepseek/sauvegardes`, le 16 décembre 2026. Consigne :
> `equipe/CONSIGNE_SAUVEGARDES_deepseek_2026-12-16.md`. Relu par Claude, chef de projet.

## Ce qui est fait

Les cinq parties, chacune committée séparément, `npm run check` vert avant chaque commit :

1. **La chaîne de migrations** (`b9dd1e9`) : `src/engine/save.ts` devient le dossier `src/engine/save/`
   (`index.ts`, `migrations.ts`, `validate.ts`). Une marche par format dans `MIGRATIONS`, appliquées
   dans l'ordre jusqu'à `SAVE_VERSION` ; le `if` de F1 devient la marche 1 → 2. Une sauvegarde plus
   récente est refusée (`WrongVersion`) et `formatLoadError` dit en français qu'elle vient d'une
   version plus récente du jeu. La validation refuse ce qui casserait une partie : unité ou ville
   hors de la carte, identifiants en double, propriétaires inexistants, `nextUnitId`/`nextCityId`
   pas plus grands que tous les identifiants en place. Les essais lisent `v1.json` et `v2.json`
   comme du texte (`node:fs`), rejouent 30 tours dessus, et vérifient l'aller-retour exact.
2. **Le gardien de la forme** (`014757c`) : `src/engine/save/shape.ts` décrit chaque chemin de
   l'état avec les types qu'on y trouve ; les longueurs ne comptent pas. La forme de référence,
   `src/engine/fixtures/forme-v2.json`, vient d'une partie riche (carte standard, 4 adversaires,
   60 tours d'IA, graine 20261216). Si la forme change alors que `SAVE_VERSION` ne bouge pas,
   l'essai échoue avec la marche à suivre. Enregistrer une forme reste un geste voulu
   (`WRITE_FORME=1` seulement ; `npm run check` n'écrit jamais). Preuve faite, message recopié
   plus bas, champ retiré ensuite.
3. **Le coffre** (`d9080db`) : IndexedDB remplace `localStorage`. Deux magasins : les fiches des
   tiroirs (nom, type, tour, peuple, date, format, taille — la liste ne lit jamais les parties) et
   les parties en gzip sans base64. Une sauvegarde = une transaction. Trois sauvegardes
   automatiques au plus, la quatrième efface la plus ancienne ; « Continuer » retombe sur la
   précédente quand la plus récente est illisible et le dit ; reprise vérifiée des anciennes
   sauvegardes du `localStorage` (celle qui est illisible reste où elle est) ;
   `navigator.storage.persist()` demandé une fois ; sans IndexedDB, le jeu marche quand même.
4. **Les tiroirs à l'écran** (`09c158f`) : la liste des tiroirs (`SaveDrawers.tsx`) avec nom, tour,
   date, taille, type, et les boutons Charger et Supprimer ; supprimer demande toujours
   confirmation en nommant le tiroir. Dans le menu : « Sauvegarder » ouvre un nouveau tiroir,
   « Charger… » ouvre la liste. Sur l'accueil : « Continuer », « Charger… », « Importer un
   fichier », et le message quand le stockage manque.
5. **Les mesures et la documentation** (`b70affc`) : `src/app/measures.test.ts` mesure, pour
   chaque taille de carte après 100 tours d'IA avec 4 adversaires puis pour la très grosse partie,
   la taille du JSON, sa taille en gzip, le temps de sauvegarde et de chargement (seuils larges).
   `docs/architecture.md` a sa partie « Les sauvegardes », avec la marche à suivre pour un nouveau
   format.

Plus un commit d'essais (`5d9a2f2`) qui prouve le « une fois par séance » du message d'échec, le
repli de « Continuer » et le nom du tiroir manuel.

## Ce qui ne l'est pas

- **Le parcours final dans un vrai navigateur.** Tous les comportements sont couverts par les
  essais (jsdom + fake-indexeddb), mais je n'ai pas de navigateur ici : c'est à William de jouer
  les 5 tours, les deux sauvegardes manuelles, le rechargement, etc. (`Fini quand` de la consigne).
- **La réponse de `navigator.storage.persist()`.** Le jeu la demande une fois au lancement ; je ne
  peux pas connaître la réponse du navigateur depuis cet environnement (les essais tournent sous
  Node et jsdom, où `navigator.storage` n'existe pas).
- **Renommer un tiroir, paginer la liste** : pas demandés, pas faits. Une liste de très nombreux
  tiroirs restera longue.
- Le vrai déclenchement de `QuotaExceededError` par le navigateur : le chemin est codé et
  l'essai le simule (compression en échec), mais je n'ai pas pu remplir un vrai disque ici.

## Mes choix

- **La forme de référence est échantillonnée après les ordres du joueur humain du 60ᵉ tour**
  (avant la fin de tour), pour que destinations, chantiers, bâtiments et aménagements soient tous
  présents — c'est un état réel produit par le moteur, simplement pris en cours de tour.
- **La taille de la fiche est celle des données stockées** (gzip), pas celle du JSON : c'est ce qui
  compte pour la place du navigateur.
- **Les anciennes sauvegardes gardent leur type** (`auto`/`manual`) en devenant des tiroirs, et ne
  sont effacées du `localStorage` qu'après relecture et vérification réussies.
- **`loadManual` disparaît au profit de la liste** : « Charger… » ouvre les tiroirs partout, plus
  de bouton « charger l'emplacement manuel » séparé.
- **La confirmation de suppression passe par `window.confirm`**, qui nomme le tiroir : simple,
  sans bibliothèque, et testable.
- **Dates et tailles en français calculées à la main** (mois français codés), pour ne pas dépendre
  de la locale de la machine.
- **`fake-indexeddb` est la seule dépendance ajoutée** (de développement), comme autorisé.
- J'ai dû corriger **un essai existant** (`cities.test.ts`) : son état de test avait une ville
  d'id 1 mais `nextCityId` encore à 1, un état que le vrai moteur ne produit jamais ; la
  validation renforcée le refuse à juste titre. L'essai monte `nextCityId` à 2.

## Comment essayer

- `npm install`, puis `npm run check` (types, ESLint sans avertissement, essais) : tout passe.
- `npm run dev` pour jouer ; `npm run build` compile aussi (un avertissement de taille de paquet
  Vite, déjà présent avant ce chantier).
- Le parcours demandé : lancer une partie, jouer 5 tours (3 sauvegardes automatiques apparaissent
  dans « Charger… »), sauvegarder deux fois à la main, recharger la page, Continuer, charger un
  tiroir manuel, en supprimer un (confirmation), exporter puis réimporter sa partie.
- Enregistrer une forme est un geste voulu :
  `$env:WRITE_FORME="1"; npx vitest run src/engine/save/shape.test.ts`

## Le tableau des mesures

Mesurées ici (Node 24, fake-indexeddb), graine 20261216, 100 tours d'IA avec 4 adversaires, puis
l'essai de stockage :

| Carte | JSON | gzip | Sauvegarde | Chargement |
| :--- | ---: | ---: | ---: | ---: |
| Petite (60 × 38) | 237 019 o | 5 085 o | 6,5 ms | 3,8 ms |
| Normale (84 × 54) | 460 480 o | 6 742 o | 5,4 ms | 3,8 ms |
| Grande (106 × 66) | 704 069 o | 8 391 o | 5,7 ms | 5,9 ms |
| Très grosse (400 × 250, 100 000 cases) | 9 400 478 o | 40 345 o | 47,8 ms | 64,4 ms |

Le gzip écrase bien le JSON (2 % de la taille sur les vraies parties), et la très grosse partie
(qui serait ~9 Mo en JSON, ~40 Ko comprimée) tient sans peine dans le coffre.

## Le message du gardien de la forme

Preuve demandée : un champ `proof?: string` ajouté à `Unit` (sans rien commiter), puis retiré.
L'essai a dit :

```
La forme de l'état a changé alors que SAVE_VERSION (2) n'a pas bougé.
Chemins modifiés :
- units[].proof : champ ajouté
À faire : monter SAVE_VERSION, écrire la migration, produire vN.json (voir src/engine/fixtures/LISEZMOI.md),
puis enregistrer la nouvelle forme, d'un geste voulu : $env:WRITE_FORME="1"; npx vitest run src/engine/save/shape.test.ts
```

## Le navigateur et les données

Le jeu demande `navigator.storage.persist()` une fois au lancement. **Je ne sais pas s'il
accepte** : dans mon environnement d'essais (Node, jsdom), `navigator.storage` n'existe pas, et je
n'ai pas de navigateur. À vérifier en jouant ; si le navigateur refuse, le jeu continue de
marcher, mais les tiroirs restent sous la discrétion du navigateur (et l'export en fichier reste
la valeur sûre).

## Problèmes connus

- **fake-indexeddb ferme une transaction dès qu'un `await` fait de vraies entrées-sorties** : la
  compression est donc faite avant l'ouverture de la transaction (commenté dans le code). Le vrai
  IndexedDB n'a pas cette fragilité.
- La garantie « jamais une fiche sans ses données » est structurelle (une seule transaction) ;
  l'essai de place manquante la vérifie en amont de la transaction (compression en échec), pas au
  milieu d'une écriture.
- `window.confirm` pour la suppression : sobre mais abrupt ; un petit dialogue maison pourrait le
  remplacer plus tard si William préfère.
- L'essai du gardien de la forme rejoue 60 tours d'IA à chaque `npm run check` (~2 s) : c'est le
  prix du garde-fou.
- L'essai des mesures ajoute ~10 s au check (300 tours d'IA en tout) : voulu pour le tableau.

## Les essais

**18 fichiers, 136 essais, tous verts** ; `npm run check` passe sans aucun avertissement. C'était
99 essais avant ce chantier : +37 (chaîne de migrations 12, gardien 4, coffre 16, tiroirs 5,
messages de session 4, moins les essais d'ancienne couche remplacés, mesures 2).

## Ma consommation de jetons

Ce que l'outil me dit, à la fin de la séance : ~262 000 jetons de contexte utilisés sur 1 000 000
(~26 %), ~132 000 jetons produits, ~36 minutes de travail, coût d'environ 1,03 $. Une session
unique, sans reprise : tout est dans les sept commits de `deepseek/sauvegardes`.
