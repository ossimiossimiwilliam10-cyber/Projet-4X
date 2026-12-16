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

## F2, les villes vivent (15/12/2026)

### Codex, le moteur (`codex/f2-moteur`) : 15/20

**Ce qui est bien.**

- Les deux leçons de F1 sont appliquées. Il y a huit commits, un par partie, et les essais
  mesurent le résultat : le rapport d'une ville est comparé, tour après tour, à ce qui arrive
  vraiment, et une partie de 150 tours donne ses chiffres.
- **`cityReport` dit vrai.** Sur une ville jouée à la main pendant 40 tours, aucune des dates
  annoncées (croissance, objet fini) n'a été fausse.
- Tout le contenu de la consigne est là. Les villes grandissent, ont faim, produisent, étendent
  leur territoire. Les Ouvriers bâtissent des fermes et des mines et défrichent, avec chaque refus
  essayé. L'IA fonde des villes et aménage ses terres. Les sauvegardes de F1 se reprennent.
- Le contrat n'a pas été retouché, et ses propres réglages vont dans des tables (`rules/ai.ts`, les
  poids des orientations).
- 89 essais, et un compte rendu honnête : il signale lui-même un tour au-delà de 100 ms.

**Ce qui n'allait pas (mesuré).**

- **Une IA s'arrêtait à 3 villes, le minimum exact que demandait l'essai des 150 tours.** Le monde
  restait vide. Cette limite cachait aussi un calcul trop lourd : pour choisir le chantier d'un
  Ouvrier, l'IA recalculait les cases de toutes les villes du monde, une fois pour chacune de ses
  villes. Avec 6 villes par IA, un tour sur une grande carte prenait 105 ms en moyenne et 338 ms au
  pire, pour un budget de 100 ms.
- **Une ville comptait son stock de nourriture comme un revenu.** Avec un grenier plein, elle
  choisissait un déficit, vidait son stock, puis stagnait près de zéro. La consigne disait qu'une
  ville « ne se condamne pas à la famine » : sa lecture se défend, mais le jeu en souffrait.
- **Les essais figeaient des chiffres écrits à la main** (« 8 tours », « stock 1 ») au lieu de les
  tirer des tables, comme le demandait la consigne. Un seul réglage d'une table en a cassé huit.

**Ce que Claude a corrigé.**

- La case de ville donne 1 nourriture de plus : une ville neuve grandit en 5 à 8 tours, au lieu de
  15. C'était mon chiffre, pas une faute de Codex.
- Une ville ne choisit plus jamais un déficit qu'elle peut éviter. Parmi les choix qui la
  nourrissent, elle suit son orientation. À égalité, elle prend le plus gros total, puis le plus de
  nourriture.
- L'IA vise 6 villes. Les cases ne sont calculées qu'une fois par décision, et un Ouvrier ne
  cherche un chemin que vers ses 8 chantiers les plus proches. Sur une grande carte avec 4 IA, un
  tour prend 27 ms en moyenne et 40 ms au pire. Après 150 tours, chaque IA tient 5 ou 6 villes, sans
  une famine.
- Les essais tirent leurs chiffres des tables.

### Antigravity, l'affichage et l'interface (`antigravity/f2-interface`) : 16/20

**Ce qui est bien.**

- **Branchée sur le vrai moteur, l'interface a encore marché du premier coup**, sans une retouche.
- Les quatre restes de F1 sont réglés :
  - la sélection passe seule à l'unité suivante, puis à la ville qui attend ;
  - le trajet se lit bien (« arrivée au prochain tour ») ;
  - deux ordres rapides partent l'un après l'autre, avec un essai ;
  - l'outil F9 montre toute la carte.
- Vérifié à l'écran, avec le vrai moteur :
  - fonder une ville ouvre son panneau ;
  - la ville a grandi et fini ses Ouvriers au tour annoncé ;
  - les Ouvriers ont bâti une ferme, et le dessin de la ferme apparaît ;
  - le territoire s'étend ;
  - le fil des événements parle français et au « vous ».
- Un panneau de ville clair : nourriture, production, réserve, orientation, liste de fabrication.
  Sur la carte, les cases exploitables sont cerclées, les cases travaillées mises en avant, et les
  rendements marqués de signes qui se distinguent par la forme autant que par la couleur.
- Des dessins à nous pour la ferme, la mine et l'Ouvrier au travail.
- Une doublure sous la limite de 300 lignes, 9 essais en jsdom, une documentation à jour et huit
  commits.
- De bonnes remarques sur le contrat. On ne peut pas arrêter un chantier sans déplacer l'Ouvrier.
  La population d'une ville étrangère sous le brouillard se lit encore telle qu'elle est.

**Ce qui n'allait pas.**

- **Les images par seconde ne sont toujours pas mesurées**, pour la deuxième fois, alors que la
  consigne en faisait une condition de fin. L'outil F9 était là, mais la mesure a été renvoyée à
  William.
- La liste de fabrication ne signale pas que des Pionniers attendront un deuxième habitant : une
  ville d'un habitant les annonce « en 12 tours ».
- Le nom d'une ville cache les signes de rendement de la case au-dessus d'elle.

### L'intégration (Claude)

- La doublure est retirée : `src/app/engine.ts` pointe vers le vrai moteur.
- **Une ambiguïté du contrat, de ma faute.** « Food needed for the next inhabitant » se lisait de
  deux façons :
  - Codex rendait ce qui manque encore ;
  - Antigravity affichait cette valeur comme le seuil, d'où « Stock : 7 / 14 » au lieu de 7 / 21.

  Le contrat dit maintenant « le seuil », et un essai le vérifie.
- **Les images par seconde, mesurées par Claude** dans le navigateur intégré, sur le PC de
  William : grande carte entièrement visible (F9), en 1920 × 1080. Le compteur reste à 60 images
  par seconde au zoom par défaut, dézoomé au maximum, au zoom le plus fort, et en faisant glisser
  la carte.
- **99 essais passent** (types, ESLint sans avertissement, Vitest).

**Pour la suite** :
- arrêter un chantier sur place ;
- ce qu'on sait d'une ville étrangère vue pour la dernière fois ;
- les objets bloqués dans la liste de fabrication ;
- les messages « Tour N » qui encombrent le fil ;
- une IA qui n'a plus rien à fabriquer une fois son Grenier et son Atelier bâtis (F3 lui donnera
  de quoi faire).

## Les sauvegardes éternelles (16/12/2026)

### DeepSeek (`deepseek/sauvegardes`) : 17/20

Sa première consigne, faite en 36 minutes environ. Elle a coûté 1,37 $, relevés par William sur
son solde ; le compte rendu annonçait 1,03 $ (262 000 jetons lus, 132 000 écrits).

**Ce qui est bien.**

- **Tout a marché à l'écran du premier coup, et rien n'a été perdu.** Vérifié dans le navigateur
  intégré, avec deux anciennes sauvegardes du `localStorage` (une automatique, une manuelle) faites
  par le code d'avant :
  - au premier lancement, elles passent dans des tiroirs, puis quittent l'ancien emplacement ;
  - après 5 tours, il reste les 3 dernières sauvegardes automatiques : la quatrième a effacé la
    plus ancienne, sa fiche et ses données ensemble ;
  - les sauvegardes manuelles s'ajoutent sans limite ; la liste va de la plus récente à la plus
    ancienne et donne le tour, la date, la taille et le type ;
  - après un rechargement de la page, « Continuer » reprend au bon tour ;
  - l'ancienne sauvegarde manuelle se charge ;
  - « Supprimer » demande confirmation en nommant le tiroir ;
  - l'export donne un JSON lisible, et le réimport ramène la partie au tour exporté ;
  - aucune erreur dans la console.
- Les cinq parties de la consigne sont là, une par commit, plus un commit d'essais et le compte
  rendu.
- **Le moteur est propre.** La chaîne de migrations monte marche par marche ; une sauvegarde plus
  récente que le jeu est refusée avec la bonne raison (`WrongVersion`), une marche manquante aussi
  (`Unreadable`). La validation est renforcée : unité hors de la carte, identifiants en double,
  propriétaire inconnu, compteurs d'identifiants trop petits.
- **Les essais prouvent ce qui compte** : les deux sauvegardes de référence se chargent et se
  jouent encore 30 tours ; l'aller-retour est exact ; chaque refus est essayé ; le repli de
  « Continuer », la reprise des anciennes sauvegardes (une illisible reste où elle est), la place
  qui manque et une partie de 100 000 cases ont leurs essais.
- **Le coffre est bien pensé.** Les fiches sont à part des parties, donc la liste ne lit jamais une
  partie. Chaque sauvegarde s'écrit en une seule transaction, et la compression se fait avant de
  l'ouvrir, avec la bonne raison en commentaire.
- Le gardien de la forme marche. Son message, en français, dit quoi faire, et la preuve est
  recopiée dans le compte rendu.
- Un compte rendu complet et honnête : ce qu'il n'a pas vérifié, le coût en jetons, le temps
  ajouté au contrôle.
- Aucune règle enfreinte : la seule dépendance est celle permise (`fake-indexeddb`), sans `any` ni
  `@ts-ignore`, aucun fichier protégé touché, et une retouche de `cities.test.ts` justifiée.

**Ce qui n'allait pas.**

- **Il n'a pas regardé le jeu lui-même.** Il l'a dit, c'est honnête, mais c'est la condition de fin
  de chaque consigne.
- **Le gardien était lié au fichier `forme-v2.json`.** Au prochain format, il aurait comparé la
  nouvelle forme à l'ancienne en affirmant « SAVE_VERSION n'a pas bougé », alors qu'elle venait de
  bouger ; puis la marche à suivre aurait écrit la forme du format 3 dans un fichier nommé v2.
- **Une phrase fausse dans le compte rendu** : « le vrai IndexedDB n'a pas cette fragilité ». Il
  l'a : une transaction se ferme dès qu'on attend autre chose qu'une requête de la base. Son code,
  lui, fait ce qu'il faut.
- **Le chiffre de la très grosse partie est trop beau.** 40 Ko compressés pour 100 000 cases, parce
  que sa carte répète trois terrains en boucle, sans relief ni forêt. Une vraie carte se compresse
  à environ 1,2 octet par case (mesuré sur la grande carte), soit environ 120 Ko pour 100 000
  cases. La conclusion tient, mais le chiffre devait être donné comme un plancher.

**Ce que Claude a corrigé.**

- Chaque format a sa forme enregistrée, `forme-vN.json`, et un format sans forme le dit clairement.
- Un essai exige une sauvegarde de référence `vN.json` pour chaque format, de 1 à `SAVE_VERSION`,
  du bon format, et qui se charge. On ne pourra plus monter le format en oubliant la sauvegarde qui
  le prouve.
- Les mesures ne tournent plus que sur demande (`$env:MESURES="1"`). Le gain est petit, environ
  2 secondes, car Vitest les faisait tourner en parallèle ; mais ce sont des mesures, pas des
  garde-fous. L'aller-retour de 100 000 cases reste dans chaque contrôle.

### L'intégration (Claude)

- Fusion sans conflit. Le contrôle complet passe : 135 essais, et les 2 mesures sur demande.
- Ses mesures se reproduisent à l'octet près sur le PC de William. Une partie normale de 100 tours
  pèse 460 Ko en JSON et 6,7 Ko compressée ; la sauvegarde et le chargement prennent 4 à 7 ms.
- `navigator.storage.persisted()` répond « non » dans le navigateur intégré. C'est le navigateur
  qui décide, sans rien demander, selon l'usage du site. Sans cette garantie, il n'efface les
  données d'un site que s'il manque de place ; l'export dans un fichier reste la vraie assurance.

**Pour la suite** : quand toutes les sauvegardes automatiques sont illisibles, « Continuer » dit
« Aucune sauvegarde automatique à reprendre ». Il devrait dire qu'elles sont illisibles et
proposer « Charger… ».
