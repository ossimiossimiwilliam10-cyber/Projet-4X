# Les relectures de Claude

Chaque travail rendu est relu par diff, vérifié (le contrôle complet, puis le jeu lui-même),
noté sur 20 et fusionné dans `main`. Ce qui reste à faire part dans les consignes suivantes.

## F1, les fondations (15/12/2026)

### Codex, le moteur (`codex/f1-moteur`) : 12/20

**Ce qui est bien.**

- L'architecture est respectée à la lettre : un moteur pur, des tables de règles
  (`rules/terrain.ts`, `rules/units.ts`, `rules/peoples.ts`), un état en données simples écrit
  avec Immer, et le contrat tenu sans une retouche.
- Les ordres sont validés proprement, avec un essai pour chaque raison de refus. Le déterminisme
  est vérifié, et un essai fait jouer l'IA 200 tours à la place du joueur humain.
- C'est rapide : sur une grande carte, un tour complet prend 8,6 ms en moyenne et 27 ms au pire
  (mesuré sur 60 tours). Le budget était de 100 ms.
- Les 8 peuples et leurs 120 noms de villes sont inventés et sonnent bien.
- Le compte rendu est honnête et précis.

**Ce qui n'allait pas (mesuré).**

- **Le monde n'était pas jouable.** Sur 10 graines par taille :
  - la jungle et le marais n'apparaissaient jamais, et la jungle était même impossible : il
    fallait à la fois moins de 0,58 et plus de 0,79 sur le même bruit ;
  - les montagnes couvraient 0,1 % des terres et la forêt 1,2 % ;
  - la bande de l'équateur était désertique à 77 %, alors que la consigne plaçait les déserts
    « vers les tropiques » ;
  - la neige et la toundra couvraient 34 % des terres ;
  - deux variables avaient le nom l'une de l'autre (`climate` et le bruit du relief).
- **Le joueur humain partait sur la neige du pôle nord dans 8 parties sur 12.** Le premier départ
  était le plus petit indice parmi les meilleurs, donc le plus au nord, et la neige comptait comme
  une terre où s'installer.
- **`reachableTiles` était faux.** Une case atteinte sans point de mouvement restant ouvrait
  quand même ses voisines : une unité à 2 points voyait 36 cases au lieu de 18, dont 18 qu'elle ne
  pouvait atteindre qu'au tour suivant.
- Le pire est la méthode, pas le défaut : un seul coup d'œil au résultat montrait le monde vide
  ou glacé. La consigne le disait, puisqu'il ne verrait pas son moteur à l'écran : « Tes essais
  sont tes yeux. » Aucun essai ne regardait la variété du monde ni le terrain des départs.
- Un seul commit pour tout le travail, alors que la consigne en demandait un par partie.
- Plus petit : `Visibility` exporté comme un type seulement (l'affichage ne pouvait pas lire ses
  valeurs), deux fonctions en double (`findUnitPath` et `findPathForUnit`), et l'éclaireur de l'IA
  qui cesse d'explorer tôt (193 cases connues après 60 tours).

**Ce que Claude a corrigé.**

- Le générateur, refait : des parts réglables dans une table `WORLD` (5 % de montagnes, 15 % de
  collines), une humidité qui mêle grandes régions et taches de 2 à 8 cases, la forêt dans un champ
  à elle, la jungle dans les tropiques humides, les marais dans les basses terres les plus humides,
  et les déserts dans les bandes sèches de part et d'autre de l'équateur.
- Les départs : sur la prairie ou la plaine, le premier tiré par la graine parmi les meilleures
  terres, les suivants loin des autres, puis sur la meilleure terre.
- `reachableTiles`, avec son essai ; l'export de `Visibility`.
- Vérifié sur 240 parties (40 graines, 3 tailles, 1 ou 4 adversaires) : aucun départ hors de la
  prairie ou de la plaine, au moins 6 cases entre deux peuples, au plus 20 % de froid.

**Pour la suite** : l'exploration de l'éclaireur de l'IA (F3, avec l'IA qui joue vraiment) et le
doublon `findUnitPath` / `findPathForUnit`.

### Antigravity, l'affichage et l'interface (`antigravity/f1-interface`) : 16/20

**Ce qui est bien.**

- **Branchée sur le vrai moteur, l'interface a marché du premier coup** : aucune erreur de types,
  aucune retouche. C'est la preuve que le contrat a été suivi à la lettre.
- Vérifié à l'écran : nouvelle partie, fondation d'une ville, sélection, aperçu du trajet avec
  le tour d'arrivée, trajets sur plusieurs tours qui reprennent seuls, fin de tour, sauvegarde,
  rechargement de la page, reprise. Aucune erreur dans la console.
- Un affichage pensé pour durer : la carte en blocs de 16 × 16 cases, chaque bloc dessiné une fois
  et partagé par les trois copies du bouclage, et seuls les blocs touchés par le brouillard sont
  redessinés. Le compteur (F3) affiche 60 images par seconde sur le PC de William, pour la petite
  zone explorée.
- La sauvegarde est compressée dans le navigateur, tandis que le fichier exporté reste du JSON
  lisible. Toutes les écritures passent par un seul fichier (`session.ts`).
- Des libellés français clairs, une phrase par raison de refus, et une documentation
  (`docs/affichage.md`) utile.
- Six commits, comme demandé, et un compte rendu honnête.

**Ce qui n'allait pas.**

- Les images par seconde n'ont pas été mesurées, alors que la consigne le demandait : Chrome a
  refusé le débogage à distance. Il fallait le dire plus tôt, ou mesurer à la main avec le
  compteur F3.
- `dispatchCommand` lit l'état de la partie dans une fermeture : deux ordres très rapides
  pourraient agir sur un état périmé.
- Quand une unité a dépensé tous ses points, la sélection reste sur elle au lieu de passer à
  l'unité suivante qui attend un ordre ; « Passer » lui renvoie alors un refus.
- « Trajet : 2 tours » s'affiche pour une unité qui arrivera au tour suivant. La convention du
  contrat (le tour en cours compte pour 1) se lit mal pour un joueur.

**Pour la suite** (consigne F2) : la sélection qui passe seule à l'unité suivante, la formulation
du trajet, la fermeture de `dispatchCommand`, et une mesure des images par seconde sur la carte
entière quand elle sera explorée.

### L'intégration (Claude)

- `src/app/engine.ts` pointe vers le vrai moteur ; la doublure a été retirée.
- L'essai des 200 tours garde la moyenne sous 100 ms. Le tour le plus long a désormais un plafond
  de 500 ms : il dépassait 100 ms quand tous les essais tournaient en même temps.
- **61 essais passent** (types, ESLint sans avertissement, Vitest).
