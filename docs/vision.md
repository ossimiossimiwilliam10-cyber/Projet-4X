# Projet 4X — la vision

> Tenue par Claude, chef de projet. Les décisions de William y font foi : lui seul les change.
> Ouverte le 15 décembre 2026. Projet 4X est un nom de code, en attendant le vrai nom.

## En une phrase

Un jeu de stratégie au tour par tour où tu guides un peuple de sa première ville jusqu'à
aujourd'hui et au-delà, comme dans Civilization, et où l'ère moderne ouvre la profondeur d'un
simulateur géopolitique : budget, lois, ministres, opinion, élections, diplomatie.

## Les décisions de William (15/12/2026)

| Question | Sa réponse |
| :--- | :--- |
| Le projet | « Ce sera un mélange de Civilization 6 et de Geopolitical Simulator 2026. » Un projet à lui, indépendant d'ELPIS, dans son propre dossier. |
| L'époque | **Toute l'histoire** : de la première ville à aujourd'hui et au-delà. La gouvernance moderne s'ouvre au fil des ères. |
| La carte | **Des mondes générés** à chaque partie, et **la vraie Terre** en scénario, plus tard. Le moteur prévoit les deux dès le départ. |
| Son rôle | **Un peuple, puis un État** : il guide son peuple à travers les âges ; à l'ère moderne, il gouverne en chef d'État. |
| Le nom | Un nom de code en attendant ; il choisira. |

## Ce qu'on prend à chaque modèle : les mécaniques, jamais le reste

**Du côté de Civilization** : la carte en hexagones et le brouillard ; l'exploration ; fonder des
villes, les faire grandir, étendre son territoire ; les technologies et les ères ; la guerre au
tour par tour ; plusieurs façons de gagner.

**Du côté des simulateurs géopolitiques** : un État qui se gouverne pour de vrai ; un budget, des
impôts, une dette ; des lois et des ministres ; une opinion publique, des partis, des élections ;
une diplomatie fine, avec traités, sanctions et organisations internationales ; et, sur la Terre,
des données réelles (population, économie).

**La règle** : on s'inspire des mécaniques, même de près. On ne reprend ni les noms propres de ces
jeux, ni leurs dirigeants, ni leurs images, sons, musiques ou textes, ni l'allure de leur
interface. Les noms du jeu sont les nôtres. Sur la Terre, les pays sont réels, mais les personnages
sont inventés : aucune personne réelle comme dirigeant.

## Les piliers

1. **Lisible avant tout** : une carte claire, une interface sobre, en français ; un univers
   sérieux.
2. **Crédible** : des systèmes qui tiennent debout ; à l'ère moderne, des ordres de grandeur
   réalistes (budget, croissance, population).
3. **Des adversaires vivants** : un algorithme joue les coups ; plus tard, Claude donne à chaque
   dirigeant une personnalité, une stratégie et une diplomatie en vraies phrases (carnet, idée 1).
4. **À ton goût** : les règles et les chiffres vivent dans des tables de données, réglables sans
   toucher au reste du code.
5. **Fait pour ton PC** : en 2D, fluide sur ta puce Intel Iris Xe en 1080p, à la souris et au
   clavier (la manette Xbox viendra plus tard).

## Comment le temps passe

Au tour par tour. Un tour dure longtemps au début (des dizaines d'années), puis de moins en moins.
À l'ère moderne, un tour vaut quelques mois : il faut que le budget, les lois et les élections
aient le temps de compter. Les durées exactes se régleront en jouant.

## Les choix techniques (Claude)

- **TypeScript** en mode strict, **Vite** pour lancer le jeu dans le navigateur.
- **Le moteur** (`src/engine/`) : les règles seules, pures et déterministes. Même graine et mêmes
  ordres donnent la même partie. Ni affichage, ni horloge, ni hasard caché : ESLint le refuse.
  L'état d'une partie est une donnée simple, qui se sauvegarde telle quelle.
- **La carte** (`src/render/`) : PixiJS 8, en WebGL et en 2D.
- **Les panneaux et menus** (`src/ui/`) : React.
- **Les essais** : Vitest. `npm run check` (types, ESLint, essais) passe avant chaque commit.
- Les adversaires jouent par les mêmes ordres que toi : ils ne trichent pas.

Pourquoi : c'est l'outillage que l'équipe maîtrise déjà avec ELPIS ; tout est du texte, donc
relisable et vérifiable par des essais ; la 2D en WebGL tourne bien sur une puce intégrée ; et le
jeu pourra devenir une application de bureau plus tard, sans tout refaire.

## La feuille de route

| Étape | Ce qu'elle apporte | Qui |
| :--- | :--- | :--- |
| **F0** | Le socle : ce dossier, l'outillage, cette vision, les règles des agents | Claude, le 15/12/2026 |
| **F1** | Les fondations : la carte en hexagones, les unités, les villes, les tours, le brouillard, la sauvegarde, un adversaire simple | À deux, en même temps : Codex le moteur, Antigravity l'affichage et l'interface, sur un contrat écrit par Claude ; réunies et intégrées par Claude le 15/12/2026 |
| **F2** | Les villes vivent : nourriture, production, croissance, territoire, aménagements | À deux, en même temps : Codex le moteur, Antigravity l'affichage et l'interface, sur un contrat et des tables écrits par Claude ; réunies et intégrées par Claude le 15/12/2026 |
| F3 | La guerre, et une IA qui joue vraiment | à attribuer |
| F4 | Les technologies et les ères | à attribuer |
| F5 | L'État moderne : budget, lois, ministres, opinion, élections | à attribuer |
| F6 | La diplomatie, et les dirigeants joués par Claude | à attribuer |
| F7 | La Terre : la vraie carte, puis les vrais pays | à attribuer |

L'ordre peut bouger selon tes envies. Chaque étape commence par ta partie d'essai : tu joues, tu
dis ce qui te plaît et ce qui t'agace, et l'étape suivante en tient compte.

## Comment l'équipe travaille

1. Claude écrit la consigne de l'étape dans `equipe/`. Quand deux stagiaires travaillent en même
   temps, il écrit d'abord le contrat qui relie leurs deux parties.
2. Chaque stagiaire a son propre dossier sur le bureau, prêt sur sa branche : `Projet-4X-codex`
   pour Codex, `Projet-4X-antigravity` pour Antigravity. William l'y ouvre et lui donne la
   consigne. `Projet-4X` garde `main` : c'est là que tu joues.
3. Le stagiaire travaille sur sa branche et écrit son compte rendu.
4. Claude relit le travail par diff, le vérifie, le note sur 20, corrige si besoin, puis le
   fusionne dans `main`.

## Les garde-fous

- **Ta règle** : le jeu vit dans la détente de ta journée, après l'étude, le sport, la méditation
  et le journal.
- **L'API de Claude**, quand les dirigeants parleront : une clé et un budget à part, jamais ceux
  d'ELPIS. Le jeu n'envoie que la partie, jamais rien de personnel.
- **Le code reste sur ton PC** tant que tu ne demandes pas de sauvegarde en ligne.
