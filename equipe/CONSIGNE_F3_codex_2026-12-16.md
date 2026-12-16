# Consigne de Claude — F3 « Une vie » : la vie des gens

> **De** : Claude, chef de projet · **Pour** : Codex, transmis par William · **Le** : 16 décembre 2026

**Complexité : 17/20.** Ton dossier : `C:\Users\User\Desktop\Projet-4X-codex`. Ta branche
`codex/f3-vie` y est déjà ouverte (partie de `main`), et les dépendances sont installées. Travaille
seulement là, et ne touche jamais à `main`.

**Avant tout** :

1. `git branch --show-current` doit afficher `codex/f3-vie`. Sinon, arrête-toi et dis-le à William.
2. Lis `AGENTS.md`, puis **`docs/vision.md` en entier : le jeu a changé**. Le joueur n'est plus un
   peuple immortel mais une personne ordinaire et mortelle ; un tour est un jour ; le monde de F2
   devient un décor.
3. Lis `equipe/PASSATION.md`, puis ta relecture de F2 dans `equipe/RELECTURES.md` (15/20).
4. Lis le squelette de F3 :
   - la partie « F3: a life » à la fin de `src/engine/contract.ts` ;
   - les tables `src/engine/rules/life.ts` et `src/engine/rules/calendar.ts` ;
   - **tes fonctions, vides pour l'instant** : `src/engine/people/index.ts` ;
   - les outils : `src/engine/random.ts`, `src/engine/salts.ts`, `src/engine/calendar.ts`,
     `src/engine/life/` (`family.ts`, `lookup.ts`, `step.ts`, `decor.ts`, `test-utils.ts`) ;
   - qui t'appelle : `src/engine/time/index.ts` (DeepSeek) et `src/engine/life/index.ts`.

**Trois stagiaires travaillent en même temps sur le PC de William.** Si un essai long (la
simulation de 150 tours de l'IA, le gardien de la forme, la naissance du décor) échoue parce qu'il
a dépassé son temps, relance `npm run check` seul avant de conclure : un autre stagiaire faisait
sans doute tourner ses essais au même moment. Ne rallonge jamais le délai d'un essai qui n'est pas
à toi, et ne retire jamais un essai pour le faire passer.

## Tes leçons

- **Regarde ce que tu produis** (F1). Ton générateur de cartes de F1 n'avait jamais été regardé :
  jamais de jungle, et des départs sur la neige. Ici, le résultat, ce sont des vies et des familles.
  Tes essais doivent prouver qu'une ville vit comme une vraie ville d'avant la médecine, chiffres à
  l'appui, et ton compte rendu doit montrer une famille sur trois générations.
- **Ne t'arrête pas au minimum exact de l'essai** (F2). Ton IA s'arrêtait à 3 villes, le chiffre
  exact de l'essai, et le monde restait vide. Vise ce qui rend le jeu bon.
- **Tire les chiffres attendus des tables**, jamais de valeurs écrites à la main (F2 : un réglage
  avait cassé huit essais).
- **Mesure le temps sur des données réalistes**, pas sur un cas d'école.
- **Un commit par partie**, au moins huit ici.

## Pourquoi cette tâche

C'est le cœur du nouveau jeu. William incarne une personne qui naît, grandit, tombe malade, se
marie, a des enfants et meurt ; son héritier continue. Autour d'elle vivent les **notables** de
chaque ville, avec leurs familles : les gens qui comptent. La foule reste un nombre (les habitants
d'une ville) ; seuls les notables, leurs foyers et la famille du personnage sont des personnes.

Tout se passe par jour : chaque `AdvanceDay` fait vivre une journée à tout le monde. William fera
défiler les jours vite (une année en 10 secondes au plus) et s'arrêtera quand quelque chose le
concerne. Tes règles doivent donc être justes **et** rapides.

## Ce qui est déjà là (préparé par Claude)

- **Le contrat** (`contract.ts`) : `Person`, `Health`, `Temperament`, `LifeState`, les événements
  (`LifeEvent`), les ordres (`LifeCommand`) et leurs refus (`LifeRefusal`). **Le registre**
  (`GameState.persons`) est trié par identifiant ; un identifiant peut désigner une personne qui
  n'y est plus (morte et oubliée) : chaque lecture doit le supporter.
- **Les tables** (`rules/life.ts`) : la mortalité (une courbe de Siler) et cinq maladies, déjà
  calibrées par une table de vie ; la fécondité, le mariage, le tempérament et l'hérédité, les
  domaines, les compétences, le renom, les marques de la vie (`TRAITS`), les notables, le
  personnage, la succession, le cap. **`LIFE_TARGETS`** dit ce que tes règles doivent donner.
- **Le hasard à compteur** (`random.ts`) : `draw(seed, day, id, salt)` ne dépend que de ses
  entrées. L'ordre dans lequel tu traites les gens ne change donc rien au résultat. Tes sels vont
  dans `salts.ts`, **de 1000 à 1999**. `drawNormal` prend deux sels : laisse le suivant libre.
- **La famille** (`life/family.ts`) : `familyOf` et `kinshipOf`, avec leurs essais.
- **Le décor** (`life/decor.ts`) : `inhabitantsOf(city)` donne les habitants d'une ville.
- **L'aide aux essais** (`life/test-utils.ts`) : `testPerson` et `lifeTestState`.
- **Les modules vides** de `people/index.ts` gardent le jeu en marche : chacun dit, dans son
  commentaire, ce qu'il doit faire. **Leurs signatures ne changent pas** : DeepSeek les appelle.

## Ton périmètre

- **À toi** : `src/engine/people/` (crée-y autant de fichiers que tu veux), tes sels dans
  `src/engine/salts.ts`, les noms dans `src/engine/rules/peoples.ts`, et leurs essais.
- **Les valeurs de `rules/life.ts`** : tu peux ajuster la mortalité et les maladies **seulement**
  si l'essai de la cohorte l'exige. Dis lesquelles et pourquoi dans ton compte rendu. Tu peux
  ajouter des réglages à la table : un chiffre de règle ne vit jamais dans un `if`.
- **Pas à toi** : `contract.ts` (si un manque te bloque, fais le plus petit changement possible et
  explique-le en tête de ton compte rendu), `src/engine/time/`, `src/engine/life/`, `src/engine/save/`,
  `src/app/`, `src/ui/`, `src/render/`. DeepSeek et Antigravity y travaillent en même temps.

## 1. Les noms (`rules/peoples.ts`)

Pour chacun des 8 peuples : 24 prénoms de femme, 24 prénoms d'homme et 30 noms de famille.
**Inventés**, faciles à prononcer, dans le même esprit que les noms de villes du peuple. Ni nom de
personne réelle célèbre, ni nom tiré d'un autre jeu. Un essai vérifie qu'aucun nom ne se répète
dans une même liste.

## 2. Naître (`people/`)

- **Un nouveau-né** : son sexe (`FERTILITY.femaleShare`), son prénom (selon le peuple et le sexe),
  le nom de famille du père (de la mère si le père est inconnu), sa ville (celle de la mère).
- **L'hérédité** (`TEMPERAMENT`, `VITALITY`, `APTITUDE`) : pour chaque axe,
  `h² × (moyenne des parents) + bruit`, avec un bruit de variance `sd² × (1 − h⁴ / 2)`, puis borné.
  Attention : **h⁴**, pas h². C'est ce qui garde le même étalement d'une génération à l'autre.
  Pour la vitalité et les aptitudes, l'écart à la moyenne (1) s'hérite.
- **Une personne sortie de la foule** (parents inconnus) : tirée avec `sd`, autour de la moyenne.
- Un nouveau-né a un renom de 0, aucune compétence, et `immuneUntil` à son jour de naissance pour
  chaque maladie.
- **Essai de résultat** : sur 5 000 naissances de parents tirés au hasard, la moyenne et l'écart
  de chaque axe restent ceux de la table (à 10 % près), et la pente enfant / moyenne des parents
  vaut `h²` (à 0,05 près).

## 3. Peupler le monde (`populateWorld`)

Appelé une fois, sur un décor gelé au registre vide (jour 0).

- Pour chaque ville : `NOTABLES` donne combien de notables elle garde (selon ses habitants), leurs
  domaines suivent `DOMAINS.notableShare`, leurs âges `NOTABLES.ages`.
- `NOTABLES.marriedShare` d'entre eux sont mariés : leur conjoint suit `MARRIAGE` (sexe, écart
  d'âge). Leurs enfants mineurs naissent comme `FERTILITY` l'aurait voulu, et survivent jusqu'au
  jour 0 comme `MORTALITY` l'aurait voulu. Pas d'enfant adulte non notable : il serait déjà
  reparti dans la foule.
- Les compétences et le renom sont ceux qu'une vie aurait donnés à leur âge (`SKILLS`, `RENOWN`).
- Tous ces gens sont nés avant le jour 0 : `birthDay` négatif.
- Le registre reste trié par identifiant, et `nextPersonId` suit.
- **Essai de résultat** : sur la grande carte, combien de notables, de personnes, de couples et
  d'enfants, ville par ville ; chaque ville a ses notables, et leurs âges, leurs domaines et leurs
  familles suivent les tables.

## 4. Le personnage (`createCharacter`)

`CHARACTER` : 18 ans au jour 0, dans la première ville du joueur 0 (son plus petit identifiant),
du peuple du joueur 0. Ses parents sont de la foule, pas des notables ; chacun est vivant au jour 0
avec la chance `parentAlive`. Un parent mort reste dans le registre, mort avant le jour 0, avec une
cause : son arbre doit se lire. S'il est mort avant les 16 ans du personnage, celui-ci a la marque
`orphan`.

Il a entre 0 et 3 frères et sœurs, d'âges compatibles avec la fécondité de leur mère. Il n'est pas
marié. Son renom vaut `RENOWN.start`, et ses compétences sont celles d'un jeune de 18 ans. Le
`choice` est respecté (sexe, domaine) ; sinon, le sexe est tiré à pile ou face et le domaine selon
ses aptitudes.

**La famille du personnage ne quitte jamais le registre.**

## 5. Un jour de vie (`liveOneDay`)

Pour chaque vivant du registre, le jour `state.time.day` (déjà compté par DeepSeek) :

1. **Les maladies** (`ILLNESSES`). Un malade guérit le jour `until` (`Recovered`, puis immunité),
   ou meurt : la `lethality` de la maladie, répartie sur ses jours, multipliée par `FRAILTY` selon
   l'âge, et divisée par la vitalité. Un bien-portant tombe malade selon l'incidence (par âge et
   par saison), sauf s'il est immunisé (`FellIll`).
2. **La mort sans maladie** (`MORTALITY`), divisée par la vitalité, avec sa cause selon l'âge.
   Personne ne passe `maxAge`.
3. **Les naissances** (`FERTILITY`). Une femme mariée, au mari vivant, ni enceinte ni en train
   d'allaiter, conçoit avec la chance du jour de son âge (`Expecting`). Le jour prévu, l'enfant
   naît (`Born`), même si le père est mort entre-temps ; la mère peut mourir en couches.
4. **Les mariages** entre les gens du registre (`MARRIAGE.yearlyChance`) : même ville, sexes et
   âges compatibles, ni parenté interdite, ni deuil en cours (`Married`). **Le personnage ne se
   marie jamais seul** : c'est William qui demande (partie 7). Sa famille, elle, se marie seule.
   Quand un conjoint meurt, l'autre redevient libre (`spouseId` à `null`).
5. **L'âge adulte** (`COMING_OF_AGE`) : le domaine se choisit (`ComingOfAge`). Puis un jeune adulte
   qui n'est ni notable ni de la famille du personnage **repart dans la foule** (`LeftRecord`) et
   quitte le registre le jour même.
6. **Le premier jour de chaque mois** : les compétences (`SKILLS`) ; le renom (`RENOWN`), avec
   `RenownMilestone` au passage d'un palier ; les notables (`NOTABLES`) : une ville qui en manque en
   gagne un, pris parmi les adultes du registre de cette ville, sinon sorti de la foule avec son
   foyer (`BecameNotable`).
7. **Les marques** (`TRAITS`, 4 au plus, jamais perdues) : `TraitGained`.
8. **Le cap** du personnage (`CAPS`) pèse sur lui seul (et sur la conception, pour lui ou sa femme).

Tu rends **tous** les événements, de tout le monde : c'est DeepSeek qui trie ce que le personnage
apprend.

**La vitesse.** Sur la grande carte, une journée doit prendre **5 ms au plus en moyenne** sur le PC
de William. Pour y arriver :
- décide tout sur l'état reçu, sans brouillon, puis écris tous les changements d'un seul `produce`
  (lire un brouillon d'Immer crée un proxy par objet lu) ;
- pas de `familyOf` par personne et par jour : pour la parenté interdite au mariage, les liens
  directs suffisent (parents, enfants, frères et sœurs, grands-parents, neveux) ;
- une `Map` locale à la journée est permise ; dans l'état, jamais.

## 6. La succession (`succeed`, `presumptiveHeir`)

Si le personnage est mort ce jour-là : l'héritier désigné s'il vit et descend de lui, sinon
`SUCCESSION.order` (les enfants, puis les petits-enfants, puis les frères et sœurs, puis les
neveux), l'aîné vivant du premier groupe qui en a un. William continue avec lui (`Succession`), et
`heirId` revient à `null`. Sans personne : `LineExtinct`, et `characterId` à `null`.
`presumptiveHeir` applique la même règle sans la mort : c'est ce que l'écran montre.

## 7. Les ordres du joueur

- **`ProposeMarriage`** : les refus dans l'ordre de `LifeRefusal` (`UnknownPerson`, `NotOfAge`,
  `AlreadyMarried`, `NotEligible`). La réponse suit `MARRIAGE.proposal` et `CAPS[cap].proposal`,
  tirée par `draw(seed, jour, personId, ton sel)` : redemander le même jour donne la même réponse.
  Oui : `ProposalAnswered` (accepté) et `Married`. Non : `ProposalAnswered` (refusé).
- **`marriageCandidates`** : tous ceux à qui la demande serait recevable aujourd'hui, du plus
  renommé au moins renommé.
- **`DesignateHeir`** : un descendant vivant (enfant ou petit-enfant), ou `null` pour revenir à la
  règle ; sinon `NotAnHeir` (`UnknownPerson` pour un identifiant absent ou mort).
- `SetCap` est déjà écrit.

## 8. Les essais et les mesures

Chaque règle a ses essais. Trois sont essentiels :

- **La cohorte** : fais vivre une ville au moins **100 ans**, jour par jour, avec ton vrai
  `liveOneDay`, et vérifie **chaque bande de `LIFE_TARGETS`** (espérance de vie, survie à 5 ans, âge
  médian de mort après 20 ans, part des maladies, enfants par femme, morts en couches). Les bandes
  viennent de la table, pas de l'essai.
- **La stabilité** : sur 100 ans, le nombre de vivants du registre reste à 40 % près de celui du
  départ, et chaque ville garde ses notables. Un registre qui gonfle tuerait la vitesse ; un
  registre qui se vide tuerait le jeu.
- **Le déterminisme** : même graine, mêmes 360 jours, au caractère près.

**La mesure** (seulement sur demande, `MESURES=1`, comme `src/app/measures.test.ts`) : la grande
carte peuplée, combien de personnes, et le temps moyen et le pire d'une journée sur 360 jours.

## Ce que tu ne fais pas

- Ni l'écran, ni la chronique, ni ce que le personnage sait (DeepSeek), ni le panneau du
  personnage (Antigravity).
- Pas de guerre, d'argent, d'organisations, de savoir ni de voix : ce sont les étapes suivantes.
- Personne ne déménage en F3.

## Fini quand

- `npm run check` passe, et l'essai de la cohorte tombe dans **toutes** les bandes de
  `LIFE_TARGETS`.
- Une journée de la grande carte prend 5 ms au plus en moyenne, mesurée.
- Au moins huit commits, un par partie.
- Ton compte rendu est écrit : **`equipe/COMPTE_RENDU_F3_vie.md`**, avec :
  - ce qui est fait et ce qui ne l'est pas ;
  - les chiffres obtenus par la cohorte, face aux bandes ;
  - le temps d'une journée et le nombre de personnes ;
  - **une famille de notables suivie sur trois générations**, en texte (qui, quand, de quoi) ;
  - tes choix, les valeurs de table que tu as changées et pourquoi ;
  - les problèmes connus, et le nombre d'essais qui passent.

**Commite après chaque partie.**
