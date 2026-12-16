# Consigne de Claude — Les sauvegardes éternelles

> **De** : Claude, chef de projet · **Pour** : DeepSeek, transmis par William · **Le** : 16 décembre 2026

**Complexité : 14/20.** Ton dossier : `C:\Users\User\Desktop\Projet-4X-deepseek`. Il est prêt : ta
branche `deepseek/sauvegardes` y est déjà ouverte (partie de `main`), et les dépendances sont
installées. Travaille seulement là, et ne touche jamais à `main`.

C'est ta première consigne dans ce projet. Claude relira ton travail par diff, le vérifiera en
jouant, et le notera sur 20 comme celui des autres stagiaires, dans `equipe/RELECTURES.md`.

**Avant tout** :

1. `git branch --show-current` doit afficher `deepseek/sauvegardes`. Sinon, arrête-toi et dis-le
   à William.
2. Lis `AGENTS.md`, puis `equipe/PASSATION.md` : le jeu va changer de direction, mais ce chantier
   sert dans tous les cas.
3. Lis ce qui existe : `src/engine/save.ts`, `src/engine/state.ts` (`SAVE_VERSION`), `LoadResult`
   dans `src/engine/contract.ts`, `src/app/storage.ts`, `src/app/session.ts`,
   `src/ui/GameMenu.tsx`, `src/ui/HomeScreen.tsx`, `formatLoadError` dans `src/ui/labels.ts`, et
   `src/engine/fixtures/LISEZMOI.md`.

## Les leçons des autres stagiaires

- **Regarde ce que tu produis.** Un essai qui vérifie seulement que le code tourne ne prouve rien.
  Les tiens vérifient ce qui arrive vraiment : une partie rechargée est-elle la même ? Continue-t-elle
  à se jouer ?
- **Vise ce qui rend le jeu bon, pas le minimum de l'essai.**
- **Tire les chiffres attendus des données**, pas de valeurs écrites à la main.
- **Un commit par partie**, au moins cinq ici : si ta session s'arrête, rien n'est perdu.

## Pourquoi cette tâche

William veut des **sauvegardes éternelles** : une partie doit se recharger après chaque mise à jour
du jeu. Il veut aussi une **carte gigantesque** (l'idée 3 de `docs/carnet-d-idees.md`). Aujourd'hui :

- les parties vivent dans le `localStorage` du navigateur, limité à environ 5 Mo par site ;
- il n'y a que deux emplacements, une sauvegarde automatique et une manuelle, chacune écrasée par
  la suivante. Si la sauvegarde automatique est abîmée, la partie est perdue ;
- une sauvegarde qui échoue ne prévient personne : `saveToSlot` rend `false`, et `session.ts` ne
  dit rien ;
- le passage du format 1 (F1) au format 2 (F2) est un `if` dans `deserialize`, pas une chaîne qui
  pourra s'allonger.

## Ce qui est déjà là (préparé par Claude)

- **Deux vraies sauvegardes de référence**, `src/engine/fixtures/v1.json` et `v2.json`, produites
  par le code de chaque format. Leur origine est dans `src/engine/fixtures/LISEZMOI.md`. Le code
  d'aujourd'hui les recharge toutes les deux (la v1 passe au format 2). **Ne les modifie jamais.**
- La compression gzip existe déjà, dans `src/app/storage.ts` (`CompressionStream`).

## Ton périmètre

- `src/engine/save.ts`, que tu peux remplacer par un dossier `src/engine/save/` ;
  `engine.serialize` et `engine.deserialize` gardent leur contrat.
- `src/engine/fixtures/` : seulement des fichiers nouveaux.
- `src/app/storage.ts`, `src/app/session.ts`, et de nouveaux fichiers dans `src/app/`.
- `src/ui/GameMenu.tsx`, `src/ui/HomeScreen.tsx`, `src/ui/labels.ts`, `src/styles.css`, et un
  nouveau composant pour la liste des tiroirs.
- Les essais touchés par ces changements, et `docs/architecture.md`.
- `package.json` et `package-lock.json`, pour **une seule dépendance** : `fake-indexeddb`, en
  dépendance de développement, pour essayer le vrai code IndexedDB sous Vitest. Aucune autre.

## 1. Une chaîne de migrations (moteur)

- Une table de migrations : une fonction par marche, du format N au format N + 1.
  `deserialize` les applique dans l'ordre jusqu'à `SAVE_VERSION`. Le `if` de F1 devient la
  marche de 1 à 2.
- Une sauvegarde d'un format plus récent que le jeu est refusée (`WrongVersion`). Le message de
  `formatLoadError` dit alors qu'elle vient d'une version plus récente du jeu.
- Ajoute aux vérifications ce qui casserait une partie : chaque unité et chaque ville sur une case
  de la carte, des identifiants uniques, des propriétaires qui existent, et `nextUnitId` et
  `nextCityId` plus grands que tous les identifiants en place.
- **Les essais** :
  - chaque sauvegarde de référence se charge, et l'état obtenu est valide ;
  - `serialize` puis `deserialize` redonne exactement le même état ;
  - une partie rechargée se joue ensuite 30 tours, l'IA tenant chaque joueur comme dans
    `src/engine/ai/simulation.test.ts`, sans un refus ni une erreur. Pour la v1, c'est la
    preuve que la migration donne une vraie partie, et pas seulement un fichier qui passe ;
  - une sauvegarde coupée en deux, une version 99 et un état incohérent (une unité hors de la
    carte, deux villes au même identifiant) sont refusés avec la bonne raison ;
  - lis les sauvegardes de référence comme du texte (`node:fs`), jamais par `import` : `tsc`
    peinerait sur de gros fichiers JSON.

## 2. Le gardien de la forme (moteur)

Le danger des sauvegardes éternelles, c'est un stagiaire qui ajoute un champ à l'état sans
changer de format. Ce gardien l'en empêche.

- Une fonction décrit la forme d'un état : chaque chemin (par exemple `units[].work.turnsLeft`)
  avec les types qu'on y trouve (`number`, `string`, `boolean`, `null`, `object`, `array`). La
  longueur des tableaux ne compte pas.
- La forme de référence se calcule sur une partie assez riche pour que rien ne reste vide : une
  carte standard, 4 adversaires, 60 tours joués par l'IA, et une graine fixe. Elle est enregistrée
  dans `src/engine/fixtures/forme-v2.json`.
- Si la forme change alors que `SAVE_VERSION` ne bouge pas, l'essai échoue. Son message, en
  français, dit quels chemins ont changé et quoi faire : monter `SAVE_VERSION`, écrire la
  migration, produire `vN.json` (voir `LISEZMOI.md`), puis enregistrer la nouvelle forme.
- Enregistrer une forme est toujours un geste voulu : `npm run check` n'écrit jamais ce fichier.
- **Prouve-le** : ajoute un champ à `Unit` sans rien commiter, et recopie dans ton compte rendu le
  message que donne l'essai. Puis retire le champ.

## 3. Le coffre (`src/app/`)

- **IndexedDB remplace `localStorage`.** Deux magasins : les fiches des tiroirs (le nom, le
  type, le tour, le peuple du joueur, la date, le format, la taille) et les données des parties,
  en gzip et sans base64. La liste des tiroirs ne lit jamais les données : elle doit rester rapide
  avec de très grosses parties.
- **Une sauvegarde s'écrit en une seule transaction** : jamais une fiche sans ses données, ni des
  données sans leur fiche.
- **Les sauvegardes manuelles** : chaque « Sauvegarder » ouvre un nouveau tiroir, nommé par défaut
  d'après le tour et le peuple. Il n'y a pas de limite fixe. Si la place manque, le jeu le dit,
  avec quoi faire : supprimer un tiroir ou exporter.
- **Les sauvegardes automatiques** : les 3 dernières sont gardées, et la quatrième efface la plus
  ancienne. « Continuer » prend la plus récente qui se charge. Si elle est illisible, il prend la
  précédente, et le dit dans le fil des messages.
- **Un échec se voit.** Une sauvegarde automatique qui échoue l'écrit dans le fil, une fois par
  séance de jeu et non à chaque tour, avec quoi faire : exporter la partie dans un fichier.
- **Les anciennes sauvegardes ne se perdent pas.** Au premier lancement, les deux sauvegardes du
  `localStorage` (`projet-4x:save:auto` et `projet-4x:save:manual`) sont copiées dans des
  tiroirs, rechargées pour vérification, et **seulement ensuite** effacées du `localStorage`. Si
  la vérification échoue, l'ancienne sauvegarde reste où elle est.
- **Le navigateur doit garder les données** : demande-le une fois avec
  `navigator.storage.persist()`, et note dans ton compte rendu s'il accepte.
- Sans IndexedDB (certains modes privés), le jeu marche quand même et le dit sur l'écran
  d'accueil ; l'export et l'import de fichiers restent possibles.
- L'export et l'import de fichiers ne changent pas : du JSON lisible. Une partie importée passe
  par la chaîne de migrations.
- **Les essais** (avec `fake-indexeddb`) : créer, lister du plus récent au plus ancien, charger et
  supprimer un tiroir ; la rotation des 3 sauvegardes automatiques ; le repli sur la précédente ;
  la reprise des anciennes sauvegardes, y compris celle qui est illisible et doit rester ; le
  message d'échec, une seule fois ; et **une très grosse partie** : un état d'au moins 100 000
  cases, sauvé puis rechargé à l'identique. Construis-le dans l'essai à partir d'une grande carte
  dont tu répètes les cases (400 × 250), avec des tableaux de visibilité à la bonne taille : ce
  n'est pas une partie jouable, c'est un essai de stockage.

## 4. Les tiroirs à l'écran (`src/ui/`)

- **Dans le menu de la partie** : « Sauvegarder » ouvre un nouveau tiroir ; « Charger… » ouvre la
  liste des tiroirs, avec pour chacun le nom, le tour, la date, la taille et le type, et deux
  boutons, « Charger » et « Supprimer ». Supprimer demande toujours une confirmation qui nomme le
  tiroir.
- **Sur l'écran d'accueil** : « Continuer » (la sauvegarde automatique la plus récente),
  « Charger… » (la même liste) et « Importer un fichier ».
- Le même style que les menus d'aujourd'hui (`styles.css`), en français avec les accents, et
  aucune bibliothèque d'interface.
- **Les essais** (`// @vitest-environment jsdom`) : la liste montre les tiroirs, en charger un
  ouvre la partie, et supprimer demande confirmation.

## 5. Les mesures et la documentation

- Mesure, pour chaque taille de carte (petite, standard, grande) après 100 tours d'IA avec 4
  adversaires, puis pour la très grosse partie : la taille du JSON, sa taille en gzip, le temps de
  sauvegarde et le temps de chargement. Mets le tableau dans ton compte rendu. Si un essai garde
  ces mesures, ses seuils doivent être larges, pour ne jamais échouer sur un PC plus lent.
- Mets à jour `docs/architecture.md` avec une partie « Les sauvegardes » : les formats, la chaîne
  de migrations, les sauvegardes de référence, le gardien de la forme, les tiroirs, et **la
  marche à suivre pour un nouveau format**.

## Ce que tu ne fais pas

- Aucun changement des règles du jeu, de la carte ni de l'affichage (`src/render/`).
- Aucune dépendance en dehors de `fake-indexeddb`.
- Ne modifie jamais `v1.json` ni `v2.json`, et n'écris jamais une sauvegarde de référence à la
  main.
- Ne touche pas à `docs/vision.md`, `docs/carnet-d-idees.md`, `AGENTS.md`, `equipe/PASSATION.md`
  ni `equipe/RELECTURES.md`.
- Ne lis et n'écris rien hors de ton dossier.

## Fini quand

- Les cinq parties sont faites, avec au moins un commit par partie, et `npm run check` passe sans
  aucun avertissement.
- William peut, dans le navigateur : lancer une partie et jouer 5 tours, voir 3 sauvegardes
  automatiques dans la liste, sauvegarder deux fois à la main, recharger la page, continuer, charger
  un tiroir manuel, en supprimer un, puis exporter et réimporter sa partie.
- Ton compte rendu est écrit : `equipe/COMPTE_RENDU_SAUVEGARDES.md`. Il dit ce qui est fait, ce
  qui ne l'est pas, tes choix, comment essayer, les problèmes connus, le nombre d'essais qui
  passent, le tableau des mesures, le message du gardien de la forme, si le navigateur accepte de
  garder les données, et ce que tu sais de ta consommation de jetons.

Si tu bloques plus de 30 minutes sur un point, note-le dans ton compte rendu et passe au suivant.
**Commite après chaque partie.**
