# Consigne de Claude — F3 « Une vie » : le temps, la mémoire et l'écran

> **De** : Claude, chef de projet · **Pour** : DeepSeek, transmis par William · **Le** : 16 décembre 2026

**Complexité : 17/20.** Ton dossier : `C:\Users\User\Desktop\Projet-4X-deepseek`. Ta branche
`deepseek/f3-temps` y est déjà ouverte (partie de `main`), et les dépendances sont installées.
Travaille seulement là, et ne touche jamais à `main`.

**Avant tout** :

1. `git branch --show-current` doit afficher `deepseek/f3-temps`. Sinon, arrête-toi et dis-le à
   William.
2. Lis `AGENTS.md`, puis **`docs/vision.md` en entier : le jeu a changé**. Le joueur incarne une
   personne mortelle ; un tour est un jour ; le monde de F2 devient un décor ; l'écran ne montre que
   ce que le personnage sait (la troisième loi).
3. Lis `equipe/PASSATION.md`, puis ta relecture dans `equipe/RELECTURES.md` (les sauvegardes,
   17/20).
4. Lis le squelette de F3 :
   - la partie « F3: a life » à la fin de `src/engine/contract.ts`, surtout `PerceivedState` et
     `LifeApi` ;
   - les tables `src/engine/rules/life.ts` (`DEFAULT_STOPS`, `PUBLIC_EVENTS`, `RECORD`),
     `src/engine/rules/calendar.ts` et `src/engine/rules/decor.ts` ;
   - **tes fonctions, vides pour l'instant** : `src/engine/time/index.ts` ;
   - `src/engine/life/` (l'aiguillage des ordres dans `index.ts`, `family.ts`, `decor.ts`,
     `test-utils.ts`), `src/engine/calendar.ts`, `src/engine/random.ts`, `src/engine/salts.ts` ;
   - les fonctions de Codex que tu appelles : `src/engine/people/index.ts` (vides elles aussi) ;
   - l'écran d'aujourd'hui : `src/App.tsx`, `src/app/session.ts`, `src/ui/GameScreen.tsx` ;
   - les mots de la vie : `src/ui/lifeLabels.ts`, et le panneau d'Antigravity, encore vide :
     `src/ui/person/PersonPanel.tsx`.

**Trois stagiaires travaillent en même temps sur le PC de William.** Si un essai long (la
simulation de 150 tours de l'IA, le gardien de la forme, la naissance du décor) échoue parce qu'il
a dépassé son temps, relance `npm run check` seul avant de conclure : un autre stagiaire faisait
sans doute tourner ses essais au même moment. Ne rallonge jamais le délai d'un essai qui n'est pas
à toi, et ne retire jamais un essai pour le faire passer.

## Tes leçons

Ta relecture t'a donné 17/20. Trois choses à faire mieux :

- **Lance le jeu et regarde-le** avant d'écrire ton compte rendu. Aux sauvegardes, tu ne l'avais
  pas ouvert. Ici, la moitié de ton travail est à l'écran. Si quelque chose ne peut pas se voir,
  dis-le.
- **Mesure sur des données réalistes.** Ta « très grosse partie » répétait trois terrains : sa
  compression était trop belle de trois fois.
- **Chaque phrase de ton compte rendu se vérifie.** Une phrase sur IndexedDB y était fausse.

## Pourquoi cette tâche

William vivra désormais une vie, jour après jour. Ta part, c'est **le temps qui passe** et **la
mémoire du personnage** :
- les jours défilent vite, une année en 10 secondes au plus, et s'arrêtent d'eux-mêmes quand
  quelque chose le touche ;
- chaque matin, la chronique dit ce qu'il a appris ;
- l'écran ne montre que ce que le personnage sait.

Codex écrit en même temps ce qui arrive aux gens (`src/engine/people/`). Antigravity écrit le
panneau du personnage (`src/ui/person/`) et les choix de la nouvelle partie (`HomeScreen.tsx`).

## Ce qui est déjà là (préparé par Claude)

- **`LifeApi`** (`lifeEngine`, exporté par `src/app/engine.ts`) : `newGame` ; `startDecor`,
  `growDecor` et `finishDecor` pour faire naître le monde tour par tour ; `applyCommand` ;
  `perceive` ; `dateOf` et `nextBoundary`.
- **L'aiguillage** (`life/index.ts`) : chaque ordre passe par sa règle, puis par ta fonction
  `learn`, qui trie ce que le personnage apprend.
- **Le décor** : 120 tours de F2 joués par l'IA pour chaque peuple, puis gelés. Mesuré : 1,6 s
  sur une petite carte, 6,2 s sur une carte normale, 6,9 s sur une grande.
- **Le format 3** : `SAVE_VERSION` vaut 3, la marche 2 → 3 ajoute les tranches vides de la vie,
  `v3.json` existe, et `isGameState` vérifie que ces tranches sont là, sans plus.
- **Une règle d'ESLint** interdit à `src/ui/person/` et `src/ui/time/` d'importer `GameState` ou
  `Person` : ces écrans ne lisent que `PerceivedState`.
- **Les modules vides de Codex** gardent le jeu en marche : un personnage seul, à qui rien
  n'arrive. Tes essais construisent donc leurs propres gens (`testPerson`, `lifeTestState`), et
  leurs propres événements quand il le faut.

## Ton périmètre

- **À toi** : `src/engine/time/`, `src/engine/save/`, tes sels dans `src/engine/salts.ts` (**de
  2000 à 2999**), `src/app/`, `src/App.tsx`, `src/ui/GameScreen.tsx`, `src/ui/time/` (crée-le),
  `src/styles.css`, et la suppression des écrans de F2 (partie 5).
- **Pas à toi** : `src/engine/people/` (Codex), `src/ui/person/` et `src/ui/HomeScreen.tsx`
  (Antigravity), `contract.ts` et les tables (si un manque te bloque, fais le plus petit changement
  possible et explique-le en tête de ton compte rendu).

## 1. Un jour qui passe (`advanceDay`)

L'ordre est déjà écrit : le jour est compté, puis les gens le vivent (`liveOneDay`), puis vient la
succession (`succeed`). Ajoute **la tenue du registre** (`RECORD`) : le premier jour de chaque
mois, les morts qui ne sont pas de la famille du personnage quittent le registre
`forgetDeadAfterDays` jours après leur mort. Le registre reste trié par identifiant.

## 2. Ce que le personnage apprend (`learn`)

- Il apprend tout ce qui touche **sa famille proche** (`familyOf`, parenté autre que `'none'`) et
  les **`PUBLIC_EVENTS` des notables de sa ville**. Rien d'autre en F3.
- Le jour où il meurt, c'est ce qu'il savait encore ce jour-là qui compte. `Succession` et
  `LineExtinct` s'apprennent toujours.
- Ce qu'il apprend entre dans la chronique, qui garde `RECORD.chronicleDays` jours.
- `stop` est vrai quand l'un de ces événements est dans `life.stops`, ou est `Succession` ou
  `LineExtinct`.
- **Essais de résultat** : une mort dans une autre ville ne s'apprend pas ; une naissance chez un
  notable de sa ville, si ; une grossesse chez un notable, non (seulement dans la famille).

## 3. La seule porte (`perceive`)

`PerceivedState` en entier, comme le contrat le décrit :
- la famille, morts compris, le personnage d'abord ;
- les notables vivants de sa ville, du plus renommé au moins renommé ;
- les candidats au mariage et l'héritier présomptif (les fonctions de Codex) ;
- la chronique ;
- une `PersonView` pour chaque personne nommée.

**Ce qui se cache** : le tempérament, les compétences et les marques ne se voient que pour le
personnage et sa famille proche (`null` pour les autres) ; une grossesse, pour la famille seulement ;
une maladie se voit de toute la ville. La chronique peut nommer une personne oubliée du
registre : elle n'a alors pas de `PersonView`, et l'écran doit le supporter.

`perceive` tourne au plus une fois par image : **2 ms au plus** sur un registre de 3 000 personnes.

## 4. Le format 3 (`src/engine/save/`)

- **La validation complète** des tranches de la vie dans `isGameState` : chaque champ de chaque
  personne, de chaque entrée de la chronique et de `life` ; des identifiants triés et uniques ;
  `nextPersonId` au-dessus de tous ; un personnage présent et vivant, ou `null`. Les liens (parents,
  conjoint) peuvent désigner une personne absente.
- **Une partie de F1 ou de F2 devient une vie en se chargeant.** Un monde sans personne (registre
  vide, ce que donne la marche 2 → 3) passe par `lifeFromWorld` (`life/index.ts`) : son monde
  gelé reçoit ses notables et un personnage. Essai : `v1.json`, `v2.json` et `v3.json` se chargent
  avec un personnage, puis se jouent encore **30 jours** sans un refus.
- **Le gardien de la forme** (`shape.test.ts`) n'est pas à toi en F3. La forme du format 3 sera
  enregistrée une fois, à l'intégration, à partir d'une vraie vie. Ne réenregistre `forme-v3.json`
  que si l'essai l'exige, et dis-le.

## 5. L'écran d'une vie (`src/app/`, `src/App.tsx`, `src/ui/GameScreen.tsx`)

**La session** (`session.ts`) joue désormais une vie :
- `startNewGame(options: NewLifeOptions)` fait naître le monde **tour par tour** (`startDecor`,
  `growDecor` une fois par image, `finishDecor`). Un écran à toi (`src/ui/time/`) montre
  « Le monde se forme… » et l'avancement. **La fenêtre ne fige jamais plus de 100 ms d'affilée.**
- Elle tient l'état, appelle `lifeEngine.applyCommand`, et passe à l'écran **`perceive(state)`,
  calculé une fois par changement**.
- Les sauvegardes restent celles d'aujourd'hui. Pour la sauvegarde automatique, à toi de choisir
  quand : **jamais plus d'une toutes les 5 secondes, et jamais plus d'un mois de jeu perdu**.
- Les refus parlent français (`LIFE_REFUSAL_LABELS`).

**L'écran de jeu** :
- en haut, la barre du calendrier ;
- au centre, la carte (le décor), centrée au départ sur la ville du personnage, sans sélection ni
  trajet ;
- à gauche, le panneau d'Antigravity, `<PersonPanel perceived={…} onCommand={…} />`, dans une
  colonne de **340 px**, toute la hauteur, qui défile ;
- à droite, la chronique ;
- le menu et les tiroirs de sauvegarde, comme aujourd'hui.

**Retire ce qui était F2** : `UnitPanel`, `CityPanel`, `TopBar` (son « Fin du tour »), les
raccourcis des unités, la sélection et les trajets dans la session, et leurs essais
(`CityAndF2.test.tsx`, ce qui ne vaut plus dans `GameUi.test.tsx` et `SessionSave.test.tsx`).
Garde ce qui sert encore : `EventFeed` pour les messages, le menu, les tiroirs, la carte.
**Le moteur de F2 reste** : il fait pousser le décor.

**Quand la lignée s'éteint** (`characterId` à `null`) : un écran le dit, avec « Nouvelle partie » et
« Charger ».

## 6. Le temps à l'écran (`src/ui/time/`)

- **La barre du calendrier** : la date (`formatDate`), la saison, l'âge du personnage, et les
  boutons du temps : un jour, jusqu'à la semaine, au mois, à la saison, à l'année (`nextBoundary`),
  et pause. Des raccourcis clavier, écrits à l'écran.
- **L'avance rapide** : à chaque image, autant de jours que tiennent dans **12 ms**, puis la main
  rend à l'écran. Elle s'arrête à la limite choisie, sur un `stop`, ou sur pause.
- **La chronique** : ce que le personnage a appris, groupé par jour, du plus récent au plus ancien.
  Chaque entrée est **une phrase française** construite avec les noms et la parenté (par exemple
  « Votre sœur Élise est morte de la toux d'hiver, à 34 ans »). Les événements qui ont arrêté le
  temps se voient, et **la chronique du matin** marque ce qui est nouveau depuis le dernier arrêt.
- Le jeu vouvoie le joueur, comme depuis F1.

## 7. Les mesures

Sur demande (`MESURES=1`), sur la grande carte avec 4 adversaires :
- le temps de naissance du monde, tour par tour ;
- **une année de jeu** (360 `AdvanceDay`) : le temps total et le pire jour ;
- `perceive` : le temps moyen et le pire ;
- la taille d'une sauvegarde, brute et compressée.

Avec les modules vides de Codex, ces chiffres seront trop beaux : c'est normal. Écris les mesures
pour qu'à l'intégration je n'aie qu'à les relancer avec les vraies règles. **Le but : une année en
10 secondes au plus, écran compris.**

## Ce que tu ne fais pas

- Ni ce qui arrive aux gens (Codex), ni le panneau du personnage ou les choix de la nouvelle partie
  (Antigravity).
- Pas de voix, d'argent, de guerre : ce sont les étapes suivantes.

## Fini quand

- `npm run check` passe.
- **Tu as joué** : une nouvelle partie se crée sans figer la fenêtre ; les jours défilent jusqu'à
  la limite choisie ; une pause marche ; une sauvegarde se recharge ; une partie de F2 se charge en
  vie. Avec les modules vides, rien n'arrive aux gens : dis ce que tu n'as pas pu voir.
- Au moins sept commits, un par partie.
- Ton compte rendu est écrit : **`equipe/COMPTE_RENDU_F3_temps.md`**, avec ce qui est fait et ce
  qui ne l'est pas, tes choix, comment essayer, tes mesures (et sur quelles données), les problèmes
  connus, le nombre d'essais qui passent, et ce que tu as dépensé chez DeepSeek si tu le sais.

**Commite après chaque partie.**
