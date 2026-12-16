# Passation : où en est le projet

Tenue à jour par Claude, le chef de projet, à la fin de chaque séance. Elle sert à quiconque
reprend le projet : le chef par intérim pendant un relais (voir `equipe/RELAIS.md`), ou Claude
lui-même à son retour.

**Dernière mise à jour : 16/12/2026, au lancement de F3.**

## Ce qui est fait

| Étape | Contenu | Notes |
| :--- | :--- | :--- |
| F0, le socle | Vite, TypeScript strict, React, PixiJS, Immer, Vitest, ESLint ; le moteur pur | Claude |
| F1, les fondations | La carte en hexagones, les unités, le brouillard, les adversaires, la sauvegarde | Codex 12/20 (moteur), Antigravity 16/20 (interface) |
| F2, les villes vivent | La croissance, la production, les colons et les ouvriers, les aménagements, l'IA qui s'étend | Codex 15/20, Antigravity 16/20 |
| Les sauvegardes éternelles | Une chaîne de migrations, le gardien de la forme, IndexedDB et des tiroirs sans limite, la reprise des anciennes sauvegardes | DeepSeek 17/20 |
| La nouvelle vision | Une simulation de vie, validée par William le 16/12 | Claude, avec les idées de William et de Gemini |

Les relectures détaillées sont dans `equipe/RELECTURES.md`. Le jeu se lance par `npm run dev`. Il
doit rester fluide sur la machine de William, un portable à puce graphique Intel Iris Xe.

## La direction : la nouvelle vision, validée le 16/12

Le 16/12, William a changé de cap avec Gemini : le 4X classique devient une simulation de vie. Il
a validé la nouvelle vision, qui est dans `main` (`docs/vision.md`). En bref :

- William incarne un personnage mortel, ordinaire au départ ; à sa mort, il continue avec son
  héritier ;
- un jour par tour, avec une avance rapide qui s'arrête quand quelque chose le concerne ;
- l'écran ne montre que ce que le personnage sait (la troisième loi) ;
- une voix IA, un petit modèle de langue installé sur son PC, donne la parole aux personnages ;
  le moteur décide, la voix ne fait que dire ;
- les étapes : F3 Une vie, F4 Des gens qui pensent, F5 La parole, F6 Le grand monde, F7 La
  matière, F8 Les organisations et l'État, F9 Le savoir, F10 Le pouvoir et la guerre.

Les sources : `docs/carnet-d-idees.md` (les idées 1 à 7, avec l'avis de Claude) et
`docs/sources/` (la conversation de William avec Gemini et le rapport d'architecture de 76 pages).
**Le rapport contient des erreurs de formules** (voir l'idée 7 du carnet) : vérifie toute formule
par un essai avant de l'utiliser.

## F3 « Une vie » : en cours depuis le 16/12

Claude a écrit le contrat (la fin de `src/engine/contract.ts`), les tables (`rules/calendar.ts`,
`rules/life.ts`, `rules/decor.ts`) et un squelette qui compile : le jeu tourne avec des modules
vides, un personnage seul à qui rien n'arrive. Le format des sauvegardes est passé à 3.

Trois stagiaires travaillent en même temps, chacun dans ses dossiers de code :

| Qui | Branche | Consigne | Compte rendu attendu |
| :--- | :--- | :--- | :--- |
| Codex, la vie des gens (`src/engine/people/`) | `codex/f3-vie` | `CONSIGNE_F3_codex_2026-12-16.md` | `COMPTE_RENDU_F3_vie.md` |
| DeepSeek, le temps, la mémoire et l'écran (`src/engine/time/`, `save/`, `src/app/`, `GameScreen`, `src/ui/time/`) | `deepseek/f3-temps` | `CONSIGNE_F3_deepseek_2026-12-16.md` | `COMPTE_RENDU_F3_temps.md` |
| Antigravity, la personne à l'écran (`src/ui/person/`, `HomeScreen`) | `antigravity/f3-personne` | `CONSIGNE_F3_antigravity_2026-12-16.md` | `COMPTE_RENDU_F3_personne.md` |

**L'intégration** (Claude à son retour, ou le chef par intérim) : réunir les trois branches, puis
relancer les mesures de DeepSeek avec les vraies règles (une année en 10 secondes au plus, écran
compris), réenregistrer une seule fois `forme-v3.json` à partir d'une vie riche (voir
`src/engine/fixtures/LISEZMOI.md`), et jouer : naître, se marier, avoir des enfants, mourir,
continuer avec l'héritier.

## La file : ce qui est prêt à lancer

Les trois consignes de F3, ci-dessus. Rien d'autre n'attend.

## L'équipe

| Stagiaire | Dossier | Notes | À savoir |
| :--- | :--- | :--- | :--- |
| Codex (OpenAI) | `Projet-4X-codex` | F1 12, F2 15 | **Remplaçant du chef par intérim.** Précis quand la consigne est détaillée. Exige des essais qui regardent le résultat, pas seulement le code. Quota mensuel. |
| Antigravity (Google) | `Projet-4X-antigravity` | F1 16, F2 16 | Le meilleur à l'interface. Quota hebdomadaire court : un commit au moins toutes les 30 minutes. S'il s'arrête, ne lui dis pas « continue » : regarde ses commits et relance-le au bon endroit. |
| DeepSeek (V4 Pro, par Codewhale) | `Projet-4X-deepseek` | Sauvegardes 17 | **Chef par intérim** depuis le 16/12, nommé par William (voir `equipe/RELAIS.md`). Rapide et bon marché : 36 minutes et 1,37 $ pour sa première consigne (il en annonçait 1,03), qui a marché du premier coup. Il ne regarde pas le jeu lui-même : exige qu'il dise ce qu'il n'a pas vu, et vérifie ses chiffres. Payé à l'usage, sans limite par semaine. Il se lance dans un PowerShell, par `codewhale` dans son dossier, et demande l'accord avant chaque commande. |

## Les dossiers

- `C:\Users\User\Desktop\Projet-4X` : `main`, où William joue quand Claude est là.
- `C:\Users\User\Desktop\Projet-4X-relais` : la branche `relais`, pour le chef par intérim.
- `Projet-4X-codex`, `Projet-4X-antigravity` et `Projet-4X-deepseek` : un par stagiaire.

## Ce qui marche (les leçons de F1 et F2)

- Couper chaque étape en deux moitiés, le moteur et l'interface, reliées par un contrat écrit et
  un squelette qui compile : les deux travaillent en même temps, et leur réunion est courte.
- Écrire dans la consigne les tables de chiffres (rendements, coûts, croissance) : ce sont les
  réglages de William.
- Exiger des essais qui regardent le résultat. En F1, le monde généré était vide ou glacé, et
  aucun essai ne le voyait.
- Relire par diff, lancer le contrôle complet, puis jouer.
- Un commit par partie : si une session s'arrête, rien n'est perdu.
- Donner de vraies données de référence, produites par le code d'avant (les sauvegardes v1 et
  v2) : la reprise des anciennes parties a marché du premier coup.

## Les décisions qui attendent William

- Aucune pour l'instant. Les tables de F3 (`rules/life.ts`) sont ses réglages : il peut les
  changer à tout moment, par exemple le nom des mois (`src/ui/lifeLabels.ts`) ou le mariage entre
  personnes du même sexe (`MARRIAGE.sameSex`, désactivé pour l'instant).
