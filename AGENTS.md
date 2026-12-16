# Règles du projet, pour tous les agents (Codex, Antigravity, DeepSeek, Claude)

**Projet 4X** est le jeu de stratégie personnel de William (nom de code, en attendant le vrai nom).
C'est un projet **indépendant d'ELPIS** : ne lis ni ne modifie jamais
`C:\Users\User\Desktop\Dev & Code\ELPIS`, `C:\Users\User\Desktop\ELPIS-preparateur` ni
`C:\Users\User\Desktop\ELPIS-preparateur-codex`.

## Avant de commencer

- Lis `docs/vision.md`, puis ta consigne dans `equipe/`.
- Travaille sur la branche que ta consigne nomme, jamais sur `main` : Claude, le chef de projet,
  relit, note et fusionne.
- Reste dans ton dossier de travail : ne lis et n'écris rien en dehors.

## L'architecture (ne la contourne pas)

- **`src/engine/`, le moteur** : les règles du jeu, pures et déterministes. Même graine et mêmes
  ordres donnent la même partie. ESLint y refuse tout import de `pixi.js`, de `react`, de
  `src/render`, `src/ui` ou `src/app`, ainsi que `Math.random`, `Date`, `window`, `document`,
  `localStorage` et `performance`. Le hasard passe par `src/engine/rng.ts`, et son état vit dans
  l'état de la partie.
- **L'état d'une partie est une donnée simple** (objets, tableaux, nombres, chaînes, booléens) :
  `JSON.stringify` suffit à le sauvegarder. Pas de classes, de `Map`, de `Set` ni de tableaux typés
  dans l'état. Les règles l'écrivent avec Immer (`produce`), sans muter l'état reçu.
- **Le joueur et les adversaires changent la partie par les mêmes ordres** (`Command`), que le
  moteur valide. Une IA ne triche pas : elle n'a pas d'autre porte.
- **Les données de règles** (terrains, unités, coûts, portées) vivent dans des tables
  (`src/engine/rules/`), pas dans des `if` dispersés.
- `src/render/` : la carte, avec PixiJS 8. `src/ui/` : les panneaux et menus, avec React.
  `src/app/` : le lien entre les trois (la partie en cours, la sauvegarde dans le navigateur).
- Pas de bibliothèque d'interface (ni MUI, ni Tailwind) : React et du CSS simple.

## La qualité

- TypeScript strict. Pas de `any`. Pas de `@ts-ignore` ; un `@ts-expect-error` seulement avec la
  raison sur la même ligne.
- `npm run check` (types, ESLint sans aucun avertissement, essais) passe **avant chaque commit**.
- Chaque règle du moteur a ses essais Vitest. Les essais de composants React commencent par
  `// @vitest-environment jsdom`.
- N'ajoute une dépendance que si elle est nécessaire, et dis pourquoi dans ton compte rendu.

## La langue

- **Le code et ses commentaires** : en anglais.
- **Tout ce que William lit** : en français, avec les accents. C'est-à-dire l'interface, les
  documents, les messages de commit et ton compte rendu.

## Ce qu'on ne copie pas

On s'inspire des mécaniques de Civilization et des simulateurs géopolitiques, même de près : les
hexagones, les villes, les technologies, le budget, les élections appartiennent à tout le genre.
On ne reprend rien d'autre de ces jeux : ni leurs noms propres, ni leurs dirigeants, ni leurs
images, sons, musiques ou textes, ni l'allure de leur interface. Les noms du jeu sont les nôtres.
Aucune personne réelle comme dirigeant.

## Git

- Des commits petits et fréquents, messages en français : si ta session s'arrête, rien n'est perdu.
- Jamais de `git push`, de `--force`, ni de réécriture de `main`.
- Ne modifie pas `docs/vision.md`, `docs/carnet-d-idees.md`, `equipe/PASSATION.md`,
  `equipe/RELECTURES.md` ni ce fichier : propose tes idées dans ton compte rendu.

## Quand Claude est absent

Claude a une limite d'usage par semaine. Pendant son absence, un stagiaire tient le projet comme
chef par intérim, sans jamais toucher `main` : tout est dans `equipe/RELAIS.md`. L'état du projet
est dans `equipe/PASSATION.md`.

## À la fin

Écris ton compte rendu dans `equipe/` (le nom du fichier est dans ta consigne) : ce qui est fait,
ce qui ne l'est pas, tes choix, comment essayer, les problèmes connus, et le nombre d'essais qui
passent.
