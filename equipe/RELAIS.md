# Le relais : quand Claude est absent

Claude, le chef de projet, a une limite d'usage par semaine. Quand il l'atteint, un stagiaire tient
le projet jusqu'à son retour : c'est **le chef par intérim**. Ce fichier dit qui le tient, ce qu'il
fait et ce qu'il ne fait jamais. Les messages que William copie sont à la fin.

L'état du projet, tenu à jour par Claude, est dans `equipe/PASSATION.md`.

## Qui

- **Le chef par intérim est DeepSeek**, nommé par William le 16/12/2026 après sa première
  consigne (les sauvegardes éternelles, 17/20). Payé à l'usage, il n'a pas de limite par semaine :
  il est là quand Claude ne l'est pas.
- **Codex le remplace** si DeepSeek ne peut plus travailler (plus de crédit, ou une panne). Il
  reprend où dit le journal.
- **Personne ne relit son propre travail.** Quand le chef par intérim a codé lui-même, c'est son
  remplaçant qui relit.
- Un seul chef par intérim à la fois.

## Où

- Le chef par intérim travaille dans `C:\Users\User\Desktop\Projet-4X-relais`, sur la branche
  `relais`. Il y fusionne le travail relu.
- **`main` ne reçoit que ce que Claude a relu.** Personne d'autre n'y touche, pas même pour une
  avance rapide.
- Pendant le relais, William joue dans `Projet-4X-relais` (`npm run dev`).
- Les stagiaires partent de `relais` : `git switch -c <leur branche> relais`.

## Au début du relais

1. Dans `Projet-4X-relais`, `git status` doit être propre. Puis `git merge main`, `npm ci` et
   `npm run check`. Au moindre conflit ou échec, arrête-toi et dis-le à William.
2. Lis, dans l'ordre : `AGENTS.md`, `equipe/PASSATION.md`, `docs/vision.md`, la dernière relecture
   de `equipe/RELECTURES.md` (elle montre comment Claude relit), puis les consignes de la file.
3. Ouvre `equipe/JOURNAL_RELAIS.md` (crée-le s'il n'existe pas). Une ligne datée par décision, par
   fusion et par problème : c'est ce que lira ton remplaçant, puis Claude.
4. Dis à William ce qui est prêt à lancer, et donne-lui le message de chaque stagiaire (le modèle
   est à la fin de ce fichier).

## Quand un stagiaire a fini

1. Lis son compte rendu, puis son diff : `git diff relais...<sa branche>`.
2. Dans `Projet-4X-relais` : `git merge --no-ff --no-commit <sa branche>`, puis `npm run check`.
   - S'il échoue : `git merge --abort`, et le travail retourne au stagiaire avec ce qui ne va pas.
   - S'il passe : `git commit -m "Fusionne <sa branche> dans relais (relu par <toi>)"`.
3. Demande à William d'essayer le jeu (`npm run dev` dans `Projet-4X-relais`), en suivant la partie
   « comment essayer » du compte rendu. Ce qu'il voit compte plus que les essais.
4. Écris ta relecture dans `equipe/RELECTURES_RELAIS.md`, sur le modèle de `equipe/RELECTURES.md` :
   ce qui est bien, ce qui ne va pas (mesuré, pas supposé), ce qui reste à faire, et une note sur
   20 marquée « provisoire ». Claude la confirme à son retour.
5. Note la fusion au journal, puis dis à William ce qui vient ensuite.

Tu peux corriger toi-même un petit défaut (quelques lignes), avec son essai, en un commit
« Correction du relais : … ». Au-delà, écris une consigne de correction pour le stagiaire.

## Les repères de la relecture

| Repère | Points |
| :--- | :---: |
| La consigne est faite en entier, et le contrat est tenu | 5 |
| Le résultat marche quand on le regarde : le jeu, pas seulement les essais | 5 |
| Les essais vérifient ce qui arrive vraiment, et `npm run check` passe | 4 |
| Les règles d'`AGENTS.md` : architecture, moteur pur, état en données simples, langue | 3 |
| Des commits petits, un par partie, et un compte rendu honnête | 3 |

Vérifie toujours aussi :

- aucune dépendance ajoutée sans une raison écrite ;
- aucun nom, texte, image ou son repris d'un autre jeu, et aucune personne réelle ;
- si la forme de l'état change, une ancienne sauvegarde se charge encore : il faut une migration et
  son essai ;
- chaque chiffre d'un compte rendu (une mesure, un coût, un nombre d'essais) se vérifie par une
  commande avant d'être repris. Tes propres chiffres aussi.

## Écrire une consigne

Les consignes viennent de Claude, et la file de `PASSATION.md` dit lesquelles sont prêtes. Si la
file est vide, tu peux en écrire une, à trois conditions :

- l'étape est décrite dans la feuille de route de `docs/vision.md` ;
- tu suis le format des consignes de Claude (les dernières dans `equipe/`), avec en tête
  « Écrite par <toi>, chef par intérim » ;
- tu la montres à William avant de la donner. Une question de jeu (une règle, un chiffre, un choix)
  se tranche avec lui, jamais par toi seul : note sa réponse au journal, avec ses mots.

Garde-les petites : une partie d'étape à la fois, le moteur d'un côté et l'interface de l'autre,
reliés par un contrat écrit.

## Les idées de William

Recopie-les mot pour mot, datées, dans `equipe/IDEES_EN_ATTENTE.md`. Claude les range au carnet à
son retour. Ne touche pas `docs/carnet-d-idees.md`.

## La vision

`docs/vision.md` ne change pas pendant le relais, sauf dans un cas : si William te dit qu'il valide
le brouillon de nouvelle vision écrit par Claude, fusionne la branche `claude/brouillon-vision`
dans `relais` (`git merge claude/brouillon-vision`) et note-le au journal, avec ses mots.

## Ce que tu ne fais jamais

- Toucher `main`, `git push`, `--force`.
- Modifier `docs/vision.md` (hors du cas ci-dessus), `docs/carnet-d-idees.md`, `AGENTS.md`,
  `equipe/RELECTURES.md` ou `equipe/PASSATION.md` : ce sont les fichiers de Claude.
- Relire ton propre travail, ou fusionner un travail dont le contrôle échoue.
- Lire ou écrire hors des dossiers `Projet-4X…` du bureau.

## Le retour de Claude

Avant de rendre la main, le chef par intérim écrit au journal l'état exact : ce qui est fusionné,
ce qui est en cours et chez qui, ce qui bloque.

William dit alors à Claude « reprends les rênes ». Claude lit le journal et les relectures du
relais, relit le diff `main...relais`, vérifie et joue, confirme les notes, puis fait entrer dans
`main` ce qu'il garde. `relais` repart ensuite de `main`.

## Pour William : les messages à copier

**Lancer le relais** : ouvre un nouveau PowerShell, tape
`Set-Location C:\Users\User\Desktop\Projet-4X-relais`, puis `codewhale`, et donne à DeepSeek :

```text
Bonjour DeepSeek. Claude, le chef de projet, est absent pour quelques jours. Tu es le chef par intérim. Tu travailles dans C:\Users\User\Desktop\Projet-4X-relais, sur la branche relais. Lis AGENTS.md, puis equipe/RELAIS.md, et fais ce que dit « Au début du relais ».
```

DeepSeek te demande ton accord avant chaque commande : lis-la avant d'accepter. Les commandes
`git` et `npm` de ce fichier sont la routine. Refuse tout `git push`, toute commande qui touche
`main`, et tout ce qui sort des dossiers `Projet-4X…` du bureau.

**Quand un stagiaire a fini**, au chef par intérim :

```text
<Nom> a fini : sa branche est <branche> et son compte rendu <fichier>. Relis son travail comme le dit equipe/RELAIS.md.
```

**Si DeepSeek s'arrête en route** (plus de crédit, ou une panne) : ouvre Codex dans
`C:\Users\User\Desktop\Projet-4X-relais` et donne-lui le premier message, en commençant par
« Bonjour Codex » et en ajoutant : « Reprends où dit le journal, equipe/JOURNAL_RELAIS.md. »

**Lancer un stagiaire** : le chef par intérim te donne son message. Il ressemble à celui-ci :

```text
Bonjour <nom>. Tu travailles dans <dossier>. Vérifie que git status est propre, puis crée ta branche : git switch -c <branche> relais. Lis AGENTS.md, puis ta consigne : <fichier>. Fais-la en entier, commite après chaque partie, et termine par ton compte rendu : <fichier>.
```

**Quand Claude revient** : dis-lui « reprends les rênes ».
