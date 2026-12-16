# Consigne de Claude — F3 « Une vie » : la personne à l'écran

> **De** : Claude, chef de projet · **Pour** : Antigravity, transmis par William · **Le** : 16 décembre 2026

**Complexité : 12/20.** Ton dossier : `C:\Users\User\Desktop\Projet-4X-antigravity`. Ta branche
`antigravity/f3-personne` y est déjà ouverte (partie de `main`), et les dépendances sont
installées. Travaille seulement là, et ne touche jamais à `main`.

Ta part est volontairement courte : ta semaine touche à sa fin. **Commite au moins toutes les
30 minutes** ; si ta session s'arrête, rien n'est perdu.

**Avant tout** :

1. `git branch --show-current` doit afficher `antigravity/f3-personne`. Sinon, arrête-toi et dis-le
   à William.
2. Lis `GEMINI.md`, puis **`docs/vision.md` : le jeu a changé**. William incarne une personne
   ordinaire et mortelle, un jour par tour, et l'écran ne montre que ce que son personnage sait.
3. Lis ta relecture de F2 dans `equipe/RELECTURES.md` (16/20).
4. Lis :
   - la partie « F3: a life » à la fin de `src/engine/contract.ts`, surtout **`PerceivedState`**,
     **`PersonView`** et **`LifeCommand`** ;
   - `src/ui/lifeLabels.ts` : les mots de la vie (parenté, domaines, maladies, marques, tempérament,
     cap, refus) ;
   - `src/engine/rules/life.ts`, la table `CAPS`, pour expliquer le cap en mots ;
   - **ton panneau, vide pour l'instant** : `src/ui/person/PersonPanel.tsx` ;
   - `src/ui/HomeScreen.tsx`.

**Trois stagiaires travaillent en même temps sur le PC de William.** Si un essai long (la
simulation de 150 tours de l'IA, le gardien de la forme, la naissance du décor) échoue parce qu'il
a dépassé son temps, relance `npm run check` seul avant de conclure : un autre stagiaire faisait
sans doute tourner ses essais au même moment. Ne rallonge jamais le délai d'un essai qui n'est pas
à toi, et ne retire jamais un essai pour le faire passer.

## Ta leçon

En F2, les images par seconde n'ont pas été mesurées, pour la deuxième fois, alors que c'était une
condition de fin : la mesure a été renvoyée à William. **Chaque point de « Fini quand » se fait
et se prouve par toi.** Si l'un est impossible, dis pourquoi.

## Pourquoi cette tâche

Ton panneau est l'endroit où William voit qui il est : son personnage, sa famille, les notables de
sa ville. C'est là qu'il demande quelqu'un en mariage et qu'il choisit son héritier. C'est la
partie du jeu qu'il regardera le plus.

En même temps, DeepSeek construit l'écran de jeu autour de toi (la carte, le calendrier, la
chronique) et place ton panneau dans la colonne de gauche : **340 px de large, toute la hauteur
sous la barre du calendrier, et il défile**. Codex écrit ce qui arrive aux gens.

## Ton périmètre

- **À toi** : `src/ui/person/` (crée-y autant de fichiers que tu veux, et ton CSS), les choix de la
  nouvelle partie dans `src/ui/HomeScreen.tsx`, et une page d'essai (partie 3).
- **Pas à toi** : tout le reste, en particulier `src/ui/GameScreen.tsx`, `src/app/` et `src/App.tsx`
  (DeepSeek), et `src/engine/` (le moteur).
- **La troisième loi** : ton panneau ne lit que `PerceivedState`. Une règle d'ESLint refuse
  `GameState` et `Person` dans `src/ui/person/`. Les **props de `PersonPanel` ne changent pas** :
  `perceived` et `onCommand`.

## 1. Le panneau du personnage (`src/ui/person/`)

De haut en bas :

1. **Qui il est** : son nom, son âge, son domaine, sa ville (et ses habitants), son renom (une
   barre de 0 à 100), sa maladie s'il en a une, ses marques (`TRAIT_LABELS`, accordées selon son
   sexe).
2. **Son caractère et ses talents** : les six axes du tempérament, chacun entre ses deux pôles
   (`TEMPERAMENT_LABELS`), et ses sept compétences, en barres.
3. **Son cap** : les quatre choix (`CAP_LABELS`), chacun expliqué en une ligne de mots, sans
   chiffres (par exemple, « on vous dit plus souvent oui, les enfants viennent plus vite, votre
   renom monte moins vite »). Un clic envoie `SetCap`.
4. **Sa famille** (`familyIds`) : chacun avec sa parenté (`KINSHIP_LABELS`, selon son sexe), son
   âge, sa maladie, une grossesse ; les morts à part, avec la date et la cause. Un clic sur un proche
   montre son caractère et ses talents.
5. **Son héritier** : l'héritier présomptif (`presumptiveHeirId`). Sur chaque descendant vivant,
   « Désigner comme héritier » (`DesignateHeir`) ; si un héritier est désigné, « Revenir à la
   règle » (`DesignateHeir` avec `null`).
6. **Le mariage** : s'il y a des candidats (`candidateIds`), leur liste (nom, âge, domaine, renom),
   chacun avec « Demander en mariage » (`ProposeMarriage`). La réponse arrive par la chronique
   (DeepSeek) ; le panneau montre ensuite le conjoint.
7. **Les notables de sa ville** (`notableIds`) : nom, âge, domaine, renom. Leur caractère reste
   caché : `PersonView` le donne à `null`, et le panneau le dit (« vous ne le connaissez pas
   assez »).

**Quand la lignée s'est éteinte** (`characterId` à `null`), le panneau le dit simplement.

Une personne nommée peut ne pas avoir de `PersonView` (oubliée du registre) : le panneau ne casse
pas. Le jeu **vouvoie** le joueur, comme depuis F1. Les couleurs et la typographie suivent celles
du jeu (`src/styles.css`, `docs/affichage.md`) ; rien ne copie l'allure d'un autre jeu.

## 2. La nouvelle partie (`src/ui/HomeScreen.tsx`)

Dans le formulaire de la nouvelle partie : **le sexe** du personnage (Femme, Homme, Au hasard) et
**son domaine** (les sept de `DOMAIN_LABELS`, ou Au hasard), chacun expliqué en une ligne. Le
formulaire envoie un `NewLifeOptions`, dont `character` porte ces choix (rien quand c'est au
hasard). Change le type de `onStartNewGame` en conséquence ; `src/App.tsx` n'a pas à bouger.

## 3. Le voir, et les essais

- **Une page d'essai** : `essai-personne.html` à la racine du projet, qui affiche ton panneau avec
  un `PerceivedState` d'exemple (`src/ui/person/exemple.ts`) et note les ordres reçus. `npm run dev`,
  puis `http://localhost:5173/essai-personne.html`. L'exemple doit être riche : un conjoint, des
  enfants, un parent mort, un frère malade, une femme enceinte, des candidats, des notables, des
  marques. Le vrai écran de jeu n'aura ton panneau qu'à l'intégration : **cette page est ta
  preuve.** Regarde-la, et prends-en une capture pour ton compte rendu.
- **Des essais en jsdom** (`// @vitest-environment jsdom`) :
  - le panneau montre ce qu'il doit ;
  - chaque bouton envoie le bon ordre ;
  - le caractère d'un notable ne s'affiche pas ;
  - une lignée éteinte ne casse rien ;
  - le formulaire envoie les bons choix.

## Ce que tu ne fais pas

- Ni la carte, ni le calendrier, ni la chronique, ni la disposition de l'écran (DeepSeek).
- Aucun calcul de règle : le panneau montre ce que `PerceivedState` dit. Si un renseignement
  manque, écris-le dans ton compte rendu au lieu de le recalculer.

## Fini quand

- `npm run check` passe.
- La page d'essai montre tout le panneau, et tu l'as regardée (capture dans le compte rendu).
- Au moins quatre commits.
- Ton compte rendu est écrit : **`equipe/COMPTE_RENDU_F3_personne.md`** : ce qui est fait et ce qui
  ne l'est pas, tes choix, comment essayer, les problèmes connus, ce qui manque au contrat selon
  toi, et le nombre d'essais qui passent.

**Commite au moins toutes les 30 minutes.**
