# Projet 4X — carnet d'idées

> Ouvert le 14 décembre 2026 sur ton bureau, « à rouvrir à l'été 2027 ». Le 15 décembre, tu as
> décidé de lancer le projet : le carnet vit désormais dans le dossier du jeu. Les décisions qui
> en sortent sont dans `vision.md`.

## La règle du carnet

- Une idée te vient (une règle, un concept, ce qui t'agace dans Civ 6) : tu l'envoies à Claude, ou
  tu l'écris ici, en une ligne. Claude la range et te dit franchement ce qu'il en pense.
- Le jeu sera le nôtre. On s'inspire des mécaniques du genre (les hexagones, les villes, les
  technologies), même de près. On ne recopie pas Civ 6 lui-même : son nom, ses dirigeants, ses
  images, sa musique, son allure.

## Ce qui t'agace dans Civ 6

- Trop de bugs.
- Pas assez personnalisable à ton goût.

## Les idées

### 1. Des adversaires pensés par Claude (14/12/2026)

**Ton idée** : brancher l'intelligence des adversaires sur une clé API, pour combler le point faible
des 4X.

**L'avis de Claude** : bonne intuition, à condition de ne pas tout confier au modèle.
- Un modèle de langage raisonne bien en mots, moins bien sur une carte. Déplacer des dizaines
  d'unités sur des hexagones à chaque tour reste le travail d'un algorithme classique : instantané
  et gratuit.
- Ce que le modèle fait mieux que tout : donner à chaque dirigeant adverse une personnalité, une
  stratégie d'ensemble revue tous les dix tours environ, et surtout une diplomatie en vraies
  phrases. Tu négocies, il ment, il se souvient de tes trahisons.
- C'est la recette de CICERO, l'IA de Meta qui a joué au niveau humain à Diplomacy : un modèle de
  langage pour parler, un moteur de planification pour les coups (*Science*, 2022).

**Le coût**, à vue de nez, pour une partie de 300 tours contre 5 adversaires (tarifs de l'API
Anthropic relevés début novembre 2026) :

| La façon de faire | Claude Haiku 5.5 | Claude Sonnet 5.5 |
| :--- | :--- | :--- |
| Tout par l'API : chaque adversaire, à chaque tour | ≈ 3 $ par partie, et 10 à 20 s d'attente à chaque tour | ≈ 60 $ par partie |
| Le mélange : la stratégie tous les 10 tours, la diplomatie quand tu parles | ≈ 0,30 $ par partie, sans attente entre les tours | ≈ 6 $ par partie |

Hypothèses :
- tout par l'API : 1 500 appels de 10 000 jetons lus et 2 000 écrits ;
- le mélange : 150 appels de stratégie (8 000 jetons lus, 1 500 écrits) et 60 échanges de
  diplomatie (6 000 lus, 500 écrits).

À garder :
- une clé et un budget à part, jamais ceux d'ELPIS (10 € par mois) ;
- rien de personnel dans ce que le jeu envoie : la partie seulement.

**Mise à jour (16/12/2026)** : remplacée par la voix IA de l'idée 6, un modèle de langue installé
sur ton PC, gratuit et hors ligne. Une clé API pourra encore s'y brancher plus tard.

### 2. Civilization 6 et Geopolitical Simulator, en un seul jeu (15/12/2026)

**Ton idée** : « ce sera un mélange de Civilization 6 et de Geopolitical Simulator 2026 ».

**Ce qu'on en a fait** : tes quatre choix du 15/12 (toute l'histoire ; des mondes générés, puis la
Terre ; un peuple, puis un État ; un nom de code en attendant) sont dans `vision.md`, avec la
feuille de route de F0 à F7.

### 3. Une carte gigantesque, et des hexagones découpés en sous-cases (15/12/2026)

**Ton idée** : une carte la plus grande possible, « obscène » en taille. Et pour que ça ait du sens,
chaque hexagone se découpe en sous-cases (par exemple des sous-hexagones) : sur une carte aussi
grande, une unité ne devrait pas traverser un hexagone entier en un tour. **Pour plus tard** :
d'abord les phases principales.

**L'avis de Claude** : c'est une vraie idée neuve, et elle vise un vrai défaut du genre, l'échelle.
- Aujourd'hui, si la grande carte (106 × 66, environ 7 000 cases) était la Terre, une case ferait
  environ 290 km de large : la France tiendrait en trois cases et demie.
- Découper chaque hexagone en 7 (un au centre, six autour) multiplie les cases par 7 à chaque
  niveau : 49 000 cases de 110 km, puis 343 000 cases de 41 km. Une Terre en cases de 25 km en
  compterait près d'un million : là, on est dans l'obscène.
- **Le plus intéressant n'est pas la taille, c'est ce qu'on fait à chaque échelle.** Ma
  proposition : les grands hexagones deviennent des provinces (les frontières, l'administration,
  et plus tard leur population, leurs impôts, leur opinion, ce qui sert le côté géopolitique) ; les
  petits servent aux déplacements et aux batailles. Deux échelles qui ont chacune un rôle, plutôt
  qu'une carte simplement plus grande.

**Ce que ça coûte** (pour décider en connaissance de cause) :
- **La sauvegarde.** Le moteur range chaque case comme un petit objet : la grande carte pèse déjà
  545 Ko. À 343 000 cases, ce serait environ 27 Mo, trop pour le navigateur et trop lent à écrire à
  chaque tour. Il faudra un format compact pour la carte. C'est la seule décision qu'il vaut mieux
  prendre tôt, au plus tard avec la vraie Terre (F7), qui en aura besoin aussi.
- **L'affichage.** Personne ne dessine 343 000 hexagones à la fois sur l'Iris Xe. Vue de loin, la
  carte doit se simplifier (les provinces), et le détail n'apparaître qu'en zoomant. Le découpage
  en blocs qu'Antigravity a fait en F1 est une bonne base.
- **Les trajets et l'IA.** Chercher un chemin sur des centaines de milliers de cases, pour chaque
  unité, à chaque tour, devient lent. Les sous-cases aident justement : on planifie sur les grands
  hexagones, puis on affine sur les petits.
- La vitesse des unités se règle aussi avec la durée des tours, qui raccourcit au fil des ères.

**Quand** : après les phases principales, comme tu le dis ; on en reparle au plus tard avant F7.

**Mise à jour (16/12/2026)** : avec Gemini, les sous-hexagones deviennent le niveau du terrain et
des trajets, entre les provinces et les lieux d'une ville (idée 6).

### 4. Plus tard, la 3D (15/12/2026)

**Ton idée** : le jeu est en 2D pour l'instant ; plus tard, on pourra passer à la 3D.

**L'avis de Claude** : c'est possible sans toucher aux règles.
- Le moteur ne sait rien de l'affichage. Seul `src/render/` serait refait, avec une bibliothèque
  3D (three.js ou Babylon.js) à la place de PixiJS.
- Mais la 3D va contre un pilier que tu as choisi (« en 2D, fluide sur ta puce Iris Xe ») et contre
  l'idée 3 : une carte gigantesque en 3D sur l'Iris Xe serait la combinaison la plus lourde. Il
  faudra choisir où mettre la puissance.
- Un bon entre-deux, faisable à tout moment : une « 2,5D » dans PixiJS, avec le relief dessiné en
  lumière et en ombre et des hexagones légèrement en relief. Beaucoup de profondeur pour peu de
  calcul : un bon travail pour Antigravity.

**Quand** : après les phases principales, et sur ta décision, puisque ça change un pilier.

### 5. Des personnages qui vivent, meurent et font l'histoire (15/12/2026)

**Ton idée** :
- Pas d'arbre des technologies où l'on accumule des points de science pour lancer la suivante.
- Dans la population, un nombre défini de **personnes marquantes**, venues de la politique, des
  sciences, de l'armée, de l'économie, de la santé et d'autres domaines, avec un système
  d'attributs vraiment poussé.
- Ce sont elles, par leurs idées et leurs compétences, qui font avancer les technologies, comme
  dans la vraie vie. Des gens cherchent toute leur vie, d'autres reprennent leurs travaux.
- **La vie et la mort dès le départ, même pour toi** : tu incarnes un personnage, qui fonde une
  famille. On prend aux jeux de dynasties (Crusader Kings 3) tout ce qui est pertinent dans leurs
  mécaniques.

**L'avis de Claude** : c'est ton idée la plus forte jusqu'ici, celle qui donnera au jeu son
caractère. Chez nous, l'histoire est faite par des gens.
- **Elle relie tout le reste.** Les généraux font la guerre, les savants le savoir, les ministres
  et les candidats l'État moderne, les dirigeants la diplomatie. L'idée 1 (des adversaires pensés
  par Claude) y trouve sa place : chaque dirigeant rival serait un personnage, avec ses traits.
- **C'est faisable sur ton PC**, à une condition : la foule reste un nombre, et seules les
  personnes marquantes sont des individus. À une pour 20 000 habitants, un pays d'un million en
  compte 50. Tous les peuples réunis, cela fait quelques centaines à quelques milliers de
  personnages vivants, mis à jour en quelques millisecondes par tour. Il faudra aussi que la
  population d'une ville devienne un vrai nombre d'habitants : aujourd'hui, « 3 habitants » est une
  unité abstraite.
- **Le savoir porté par des gens**, une première proposition :
  - chaque personnage a un domaine, des attributs qui grandissent avec l'éducation et l'âge, et
    des traits de caractère ;
  - un savant travaille sur une question de son domaine. Il avance selon son talent, les moyens
    qu'on lui donne (le budget, les écoles), ce qu'on sait déjà, les autres savants qu'il côtoie,
    et la chance ;
  - à sa mort, son travail n'est pas perdu : un élève ou un collègue le reprend, avec une partie
    de l'avance ;
  - toi, tu ne choisis pas une case dans un arbre. Tu formes, finances, protèges et attires des
    gens, et les découvertes viennent d'eux, parfois là où tu ne les attendais pas. La chronique
    garde le nom de leur auteur.
- **Ce qu'on prend aux jeux de dynasties, et ce qu'on ne prend pas.** On prend les mécaniques :
  des attributs et des traits, la naissance, l'éducation, le mariage, les enfants, l'héritage, la
  succession, la mort, et un dirigeant qu'on incarne puis qu'on continue par son héritier. Elles
  appartiennent au genre. Comme pour Civilization, on ne prend ni leurs noms de traits, ni leurs
  textes, ni leurs événements, ni leurs images, ni l'allure de leur interface. Les attributs et les
  mots seront les nôtres.

**La vraie difficulté : le temps.** La vision prévoit des tours de plusieurs dizaines d'années au
début. Un personnage qui vit 60 ans n'y durerait que deux ou trois tours : un dirigeant par tour,
des familles qui défilent sans qu'on les voie. Trois façons d'en sortir :
1. **Un tour vaut un an, dès le départ**, et une partie commence à l'époque de ton choix (les
   premières cités, l'Antiquité, le Moyen Âge, l'ère moderne). Les vies sont complètes et
   crédibles. Une partie qui traverse toute l'histoire devient très longue, d'où une avance rapide
   (« passer dix ans »). Un 4X l'a déjà fait, Old World (2021) : un tour par an, des dirigeants qui
   vieillissent et meurent.
2. **Garder les tours longs au début**, avec des vies résumées, puis des vies détaillées quand les
   tours raccourcissent. Mais ta vie et ta mort « dès le départ » y perdraient.
3. **Compter les vies en tours, pas en années** : un personnage vit une quarantaine de tours,
   quelle que soit l'époque. C'est simple, mais le calendrier mentirait, contre le pilier
   « crédible ».

Je penche pour la première. Note que tes idées 3 et 5 tirent toutes deux vers des tours courts.
Le cas extrême serait le temps continu des jeux de dynasties, où les jours défilent et où l'on met
en pause. Ce serait quitter le tour par tour, un de tes choix de départ : je ne le recommande pas.

**Où la placer** : avant les technologies, puisqu'elle les remplace. Ma proposition :
- F3 reste la guerre et une IA qui joue vraiment ;
- F4 devient les personnages : la vie, la mort, les familles, les personnes marquantes, et ton
  dirigeant ;
- F5 devient le savoir porté par les personnages, à la place de l'arbre des technologies ;
- puis l'État moderne, la diplomatie et la Terre, décalés d'un cran.

Avant F4, Claude écrira avec toi le dessin des personnages : la durée d'un tour, les domaines, les
attributs, et la façon dont naît une découverte.

**Quand** : le dessin pendant F3, et la décision sur la durée d'un tour d'abord, puisqu'elle
touche à tout.

**Mise à jour (16/12/2026)** : tu as tranché avec Gemini. Un tour vaut un jour, tu incarnes un
personnage ordinaire, et l'ordre ci-dessus ne tient plus (idée 6).

### 6. Le monde imaginé avec Gemini (16/12/2026)

**D'où ça vient** : ta conversation avec Gemini, la nuit du 15 au 16/12 (17 pages), recopiée telle
quelle dans `docs/sources/2026-12-16-conversation-gemini.md`. Le rapport de recherche qui l'a
suivie est arrivé le même jour : voir l'idée 7.

**Ce que tu as décidé** (tu as tout validé, sauf un point, et tu as ajouté les tiens) :
- **Le jeu change de nature.** Tu n'es plus l'esprit immortel d'un peuple, mais **un personnage
  ordinaire et mortel** qui cherche à s'élever : en politique, mais aussi comme entrepreneur,
  savant, ingénieur, médecin, économiste, chef de tribu, chef culturel ou simple chef de famille.
  Perdre une élection ne met pas fin à la partie : ta vie continue autrement, puis ta lignée.
- **Un tour vaut un jour.** Tu ne joues pas chaque journée : tu donnes un cap à ton personnage
  (« étudier six mois », « bâtir ma fonderie »), tu avances d'une semaine, d'un mois, d'une saison
  ou jusqu'au prochain événement, et le jeu s'arrête tout seul quand quelque chose te concerne. Tu
  choisis ce qui a le droit de t'arrêter. Pour traverser toute l'histoire dans une même partie, des
  ellipses de plusieurs siècles entre deux générations restent possibles, en option.
- **Peu de briques, qui s'emboîtent**, plutôt qu'un mini-jeu par métier : la personne ;
  l'organisation (une famille, une entreprise, un parti, une armée et un État sont la même chose à
  des échelles différentes : une charte, des postes, un trésor, une légitimité) ; le savoir et la
  culture ; le monde matériel.
- **L'espace sur trois niveaux** : les provinces (l'impôt, les marchés, l'opinion) ; les
  sous-hexagones de l'idée 3 (le terrain, les trajets comptés en jours de voyage) ; les lieux d'une
  ville (le marché, le port, l'académie, le palais), où les gens se croisent. Les nouvelles vont à
  la vitesse des messagers, jusqu'au télégraphe.
- **Des ressources cachées** : un gisement ne se voit pas et ne vaut rien tant que personne ne sait
  s'en servir. L'inégalité entre les peuples est assumée (« c'est la vie »), mais elle vient de la
  géographie, pas d'un dé.
- **La population en deux couches** : la foule en groupes sociaux chiffrés (paysans, artisans,
  marchands, soldats, lettrés, élites…), et les personnages marquants, qui en sortent : une société
  nourrie et instruite en fait naître davantage.
- **La propriété privée**, distincte de la souveraineté : l'État fait la loi sur une mine qui
  appartient à une famille, une entreprise ou une commune.
- **Une IA sans scripts et sans API payante** : chaque action se note selon l'urgence, le caractère
  et les liens de celui qui choisit ; des ambitions durables donnent une ligne sur des années ; une
  inertie évite de changer d'avis pour un rien. **Ton seul désaccord** : pas question de faire
  penser les gens moins souvent pour gagner du calcul. Le plus de monde possible doit réfléchir le
  plus souvent possible.
- **La voix IA, obligatoire** : un petit modèle de langue installé sur ton PC, gratuit et hors
  ligne, traduit ce que tu écris (une lettre, un discours, une menace) en un ordre que le moteur
  juge, puis écrit la réponse du personnage dans son style. Il ne décide jamais de rien et
  n'invente ni or ni armée.
- **La santé, la vie et la mort**, pour chaque personnage (une vitalité qui suit l'âge, l'immunité,
  les blessures, les maladies) et pour chaque population (la pyramide des âges, la natalité, la
  salubrité). Les épidémies voyagent avec les marchands.
- **Un caractère qui contraint** : des axes de tempérament, des traits forgés par la vie, et une
  tension qui monte quand tu agis contre la nature de ton personnage. Tes enfants se forment par
  l'éducation que tu leur donnes, pas par un menu.
- **Le savoir vit dans des têtes et des livres** : il peut se perdre (le dernier maître forgeron
  meurt sans élève), il se diffuse, et des groupes le combattent (les copistes contre
  l'imprimerie). Plus d'arbre ni de points de science.
- **Une économie réelle** : 25 à 35 biens, des prix par province, des marchands qui profitent des
  écarts ; une route ne donne pas « +1 or », elle fait baisser le coût du transport. La monnaie
  passe du troc aux banques centrales.
- **Des régimes qui émergent** de sept leviers (qui choisit le chef, qui vote les lois, la justice,
  la force armée, la propriété et l'impôt, l'information, le territoire), au lieu d'une liste de
  régimes à choisir.
- **Trois lois pour tout le jeu** :
  1. rien n'apparaît par magie : une arme vient d'une mine, d'un transport et d'une usine ;
  2. tu diriges des gens, pas des pions : tes ministres et tes généraux exécutent tes ordres selon
     leur talent et leurs intérêts, et tu ne commandes une armée que si ton personnage est sur
     place ;
  3. personne ne sait tout : chaque chiffre vient d'une institution (un recensement, la presse,
     les services secrets), avec ses retards et ses mensonges. **Celle-ci est de toi** : quand
     Gemini proposait un dossier qui dit d'office où un chantier coince, tu as répondu que ce
     dossier devait venir des services secrets.
- **Des sauvegardes éternelles** : une partie doit se recharger après chaque mise à jour, même
  quand un nouveau système arrive.
- **Et aussi** : les langues qui dérivent, et les interprètes ; les religions et leurs schismes ;
  des idéologies nées des conditions de vie ; des médias qui appartiennent à quelqu'un ; le marché
  noir, le crime organisé, les secrets et le chantage ; une interface qui ne montre que ce que ton
  personnage peut savoir ; la presse et le courrier du matin ; la Terre comme un autre point de
  départ, avec des personnages inventés.
- Les noms actuels des peuples et des villes sont provisoires : tu veux un monde original, pas une
  copie du nôtre.

**L'avis de Claude** : c'est un autre jeu que celui de la vision, et il est plus original. Ce qui
me plaît le plus :
- **Les briques universelles.** C'est le bon choix d'architecture, celui qui rend un projet pareil
  codable. Et elles collent à notre moteur : chacune deviendra un tiroir de l'état de la partie.
- **Tes trois lois**, surtout la tienne : l'information devient une chose qu'on produit. Financer
  un recensement ou un réseau d'informateurs rend ton écran plus net : c'est une vraie mécanique,
  pas un décor. Et comme l'écran ne montre que ce que ton personnage sait, un débutant commence
  avec peu de choses à lire : la complexité arrive avec sa carrière.
- **La voix IA entre dans notre architecture sans rien casser.** Le modèle de langue ne fait que
  traduire des phrases en ordres, que le moteur valide comme ceux d'un adversaire. La partie garde
  l'ordre, pas la conversation : rejouée, elle reste identique.
- **Gemini a eu raison contre moi, deux fois.** Je déconseillais le temps qui défile ; sa solution
  garde ce qui comptait pour moi, puisque rien ne bouge sans ta décision. Et mon « un personnage
  pour 20 000 habitants » laisserait une ville de 2 000 habitants sans personne.

Ce qu'il faut corriger, chiffres à l'appui :
- **Sa formule du nombre de personnages ne tient pas telle quelle.** D'après ses propres chiffres,
  une ville de 50 000 habitants en compte 35, et un pays de 60 millions, 150 à 200. Mais si ce pays
  est fait de villes de 50 000 habitants, la même formule, appliquée ville par ville, en donne
  1 200 × 35 = 42 000. Le résultat dépend de l'endroit où on l'applique. Ma proposition : c'est ton
  PC qui fixe le nombre, le plus grand qui reste fluide, et on le répartit entre les lieux.
- **La réflexion quotidienne, mesurée sur ton PC** (16/12, sur secteur, un seul cœur, rien d'autre
  que la réflexion des personnages, deux passages) :

  | 5 000 personnages | Par jour simulé | Une année |
  | :--- | :--- | :--- |
  | Pensée simple : 40 choix à peser | 9 à 15 ms | 3 à 5 s |
  | Avec des cibles : 10 de ces choix visent l'une de leurs 30 connaissances | 40 ms | 15 s |
  | La même, avec 10 000 personnages | 50 à 80 ms | 20 à 30 s |

  Gemini annonçait « quelques millisecondes » : c'est le bon ordre de grandeur pour la pensée
  simple. Mais choisir *qui* (épouser, embaucher, trahir) multiplie le coût par trois ou quatre, et
  c'est avant l'économie, la santé et tout le reste. C'est faisable, à condition de surveiller la
  vitesse à chaque étape, comme les 100 ms par tour de F1 et F2. Je propose une limite : **une
  année d'avance rapide en 10 secondes au plus, tout compris**, soit 27 ms par jour simulé. Les
  leviers : répartir le calcul sur plusieurs cœurs (ton processeur en a 10), comme le propose
  Gemini, et ne peser que les connaissances qui comptent.
- **La voix IA** : ta mémoire (40 Go) suffit largement, même pour un modèle de 8 milliards de
  paramètres. La vitesse est une autre affaire. Gemini annonce 3 à 5 secondes par réponse ; sans
  carte graphique dédiée, j'estime plutôt de 10 secondes à une minute pour une réponse complète,
  selon la taille du modèle. C'est une estimation, pas une mesure. Les mots peuvent s'afficher au
  fur et à mesure, à peu près à la vitesse où on lit, mais le premier se fera attendre. Pour une
  voix obligatoire, ça mérite une vraie mesure avant de bâtir dessus.
- **La taille.** C'est le monde de plusieurs grands jeux réunis. Tu as dit à Gemini que le
  découpage serait mon travail : je le prends. Chaque étape devra te donner un jeu que tu as envie
  d'ouvrir, pas seulement une brique de plus.

**Ce que ça change** :
- **La vision.** Trois de tes décisions du 15/12 sont remplacées : ton rôle (un personnage, et plus
  un peuple), le temps (un jour par tour, et plus des dizaines d'années) et les adversaires (un
  modèle de langue local, et plus l'API de Claude). Je réécrirai la vision avec toi, en une fois,
  quand le rapport sera là.
- **La feuille de route.** F3, la guerre telle que prévue, n'a plus de sens : dans ce monde, une
  armée vient de mines, d'usines et de recrues. Je n'en écris pas les consignes.
- **Le code de F1 et F2.** À vue de nez, les trois quarts des 7 000 lignes restent : la carte et son
  générateur, son affichage fluide, le moteur déterministe, la sauvegarde, l'interface de base. Le
  quart qui fait le jeu de F2 (des villes qui produisent des colons et des ouvriers, l'IA qui
  s'étend) sera remplacé petit à petit.
- **Les sauvegardes éternelles** : d'accord, et c'est commencé (une partie de F1 se recharge en
  F2). La règle que je proposerai : on garde une vraie sauvegarde de chaque étape, et un essai
  vérifie qu'elles se rechargent toutes. La promesse commencerait avec la première partie du
  nouveau jeu : les parties de F1 et F2 sont des essais d'un jeu qui change de nature, et les
  adapter coûterait cher pour rien.

**Mon idée de l'ordre**, à confirmer avec le rapport : commencer à hauteur d'homme, par le cœur du
nouveau jeu, puis élargir.
1. **Le temps au jour et une vie** : le calendrier, l'avance rapide et les arrêts ; naître,
   vieillir, tomber malade, se marier, avoir des enfants, mourir, continuer par son héritier ; les
   personnages marquants autour de toi. La vitesse se mesure dès cette étape.
2. **Des gens qui pensent** : l'IA par utilité, le caractère, les relations, la journée partagée
   entre le travail, l'étude, la vie sociale et le repos.
3. **La matière** : la foule en groupes, les biens, les marchés, la propriété, le travail.
4. **Les organisations** : les familles, les entreprises, les partis, et l'État avec ses leviers.
5. **Le savoir porté par les gens.**
6. **La voix IA.**
7. **Le pouvoir et la guerre** : les ordres, la logistique, la diplomatie, le renseignement.

Puis le reste : les épidémies, les langues, les religions, les médias, la zone grise, les
sous-hexagones, la Terre.

**Quand** : la vision réécrite et le nouveau découpage, à l'arrivée du rapport. Fait le 16/12 :
voir l'idée 7.

### 7. Le rapport d'architecture de Gemini (16/12/2026)

**D'où ça vient** : le « rapport final » que tu as fait écrire à Gemini après votre conversation,
76 pages rangées telles quelles dans `docs/sources/2026-12-16-rapport-architecture-gemini.pdf`.
Gemini y a lu tout le projet et ta conversation. Il décrit comment bâtir ton monde en dix axes : le
temps, l'espace, l'IA des personnages, la voix, la population et la santé, le caractère et les
familles, le savoir et la culture, l'économie, les organisations et la guerre, l'interface et les
sauvegardes. Pour chaque axe, il donne des modèles tirés des sciences, les types de données, un
budget de calcul et les pièges avec leur parade. J'ai tout lu, graphiques et formules compris.

**L'avis de Claude** : c'est un très bon document de travail. Il respecte tes trois lois et tes
décisions, il ne copie aucun jeu, et ses grands choix sont ceux que j'aurais faits :
- **l'état de la partie reste en données simples**, mais chaque jour se calcule dans des tableaux
  compacts, sur plusieurs cœurs, puis se recopie dans l'état une fois par bloc d'avance rapide. Le
  hasard y est tiré « à compteur » : le résultat ne dépend pas du nombre de cœurs ;
- **une seule porte entre le moteur et l'écran**, qui ne laisse passer que ce que ton personnage
  sait : ta troisième loi, imposée par le code lui-même ;
- **la voix en trois temps** (l'interprète, l'arbitre, la voix), où seul l'ordre entre dans la
  partie ;
- **les sauvegardes éternelles** par tiroirs versionnés, migrations en chaîne et vraies sauvegardes
  rejouées par les essais ;
- **des parades connues à de vrais pièges** : huit groupes sociaux fixes par province, pour que le
  calcul ne se noie pas sous les sous-groupes ; des épidémies qui ne renaissent pas d'un « dixième
  de malade » resté dans les équations ; des soldats retirés de la pyramide des âges ;
- **il a vu juste sur ta mémoire** : 8 Go soudés et une barrette de 32 Go, donc seuls 16 Go
  travaillent en double canal. Je l'ai vérifié sur ton PC.

**Ce qu'il faut corriger avant de coder**, chiffres à l'appui :
- **Ses chiffres sont des estimations, pas des mesures.** Ses graphiques sur les sauvegardes, la
  démographie, les épidémies et l'économie viennent de ses propres calculs (sa source n° 5 n'a pas
  d'adresse). Ceux sur la puce Iris Xe viennent d'un autre portable et d'un autre modèle de langue,
  et sa troisième série est une projection. Ce sont des ordres de grandeur ; chaque étape mesurera
  sur ton PC, comme pour la voix ci-dessous.
- **Des formules à revérifier.** Celle de la page 18 (le score d'une action) donne 0,85 pour
  quatre critères à 0,8, alors que son texte annonce 0,59 : il lui manque un facteur. Celle de
  l'hérédité (page 39) fait rétrécir la variété des caractères au fil des générations, jusqu'à
  86 % de celle de départ ; pour qu'elle reste stable, le hasard ajouté doit valoir
  σ²(1 − h⁴/2), pas σ²(1 − h²/2). Rien de grave, mais un stagiaire recopierait l'erreur : je
  vérifierai chaque formule en écrivant les consignes, et chacune aura son essai.
- **Le coût de la réflexion.** Il compte 5,7 ms par jour pour 5 000 personnages qui pèsent
  16 actions sans cible : c'est cohérent avec ma mesure de la pensée simple (idée 6). Mais dès
  qu'un personnage choisit *avec qui* agir, ma mesure donne 40 ms par jour sur un cœur, plus que
  tout son budget quotidien (21,7 ms). Le calcul sur plusieurs cœurs sera indispensable dès que
  les gens penseront.
- **Le nombre de personnages.** Sa nouvelle formule (25 pour une tribu de 300 âmes, 70 pour une
  ville de 50 000 habitants, 166 pour un pays de 60 millions) ne dit toujours pas où elle
  s'applique. Appliquée à chaque province, elle donne entre 10 000 et 78 000 personnages selon la
  taille du monde ; ses budgets en comptent 3 000 à 5 000. Ma proposition ne change pas : ton PC
  fixe le nombre, le plus grand qui reste fluide, et on le répartit entre les lieux.
- **Ta mémoire tourne à 2 667 MT/s**, pas à 3 200 comme il le suppose. Et personne ne choisit où
  Windows range le modèle de langue : une partie peut tomber dans les 24 Go en simple canal. Seule
  la mesure dit la vraie vitesse.
- **Les sauvegardes de F1 et F2** : il veut les migrer. Je maintiens que la promesse commence avec
  la première partie du nouveau jeu.

**La voix, mesurée sur ton PC** (16/12, sur secteur, llama.cpp b12977, modèles Qwen3 officiels en
Q4_K_M ; en jetons par seconde, un mot français coûtant un peu moins de deux jetons) :

| Modèle | Où | Lire la consigne | Écrire la réponse |
| :--- | :--- | :--- | :--- |
| Qwen3 4B (2,5 Go) | processeur, 8 fils | 41 | 7,3 |
| Qwen3 4B | puce Iris Xe | 168 à 174 | 7,0 à 7,1 |
| Qwen3 8B (5 Go) | processeur, 8 fils | 23 | 4,2 |
| Qwen3 8B | puce Iris Xe | 98 à 101 | 3,8 |

- La puce graphique lit la consigne quatre fois plus vite que le processeur (le rapport disait
  4,6 fois). Pour écrire, les deux se valent.
- **L'écriture va deux fois moins vite que prévu** : le rapport projetait 10,9 à 15,7 jetons par
  seconde pour le 4B, et 5,5 à 7,6 pour le 8B. Son réglage « Flash Attention désactivé » ne change
  presque rien ici (moins de 4 %, et plutôt en moins). Et sa combinaison « Flash Attention
  désactivé, cache compressé en q8_0 » est refusée par llama.cpp : le cache compressé exige Flash
  Attention.
- **La scène du prêt** : Maître Carrel, négociant en grain, refuse puis accepte un prêt à Elias,
  selon la décision du moteur ; puis l'interprète traduit une autre demande d'Elias en ordre. Deux
  versions de la consigne, sur la puce Iris Xe :

  | | 4B | 8B |
  | :--- | :--- | :--- |
  | Premier mot, à la première réplique | 4,6 à 7,3 s | 8,8 à 9,6 s |
  | Premier mot ensuite (le début de la conversation reste en mémoire) | 2,0 à 3,3 s | 3,5 s |
  | Une réplique entière (45 à 65 mots) | 15 à 25 s | 31 à 37 s |
  | L'interprète (ton texte devient un ordre) | 10 à 15 s | 23 à 28 s |
  | Vitesse d'écriture | 3,5 à 4 mots par seconde, à peu près celle de la lecture | 2 mots par seconde |

- **La qualité.** Avec ma première consigne, le 4B a recopié la réplique du joueur et glissé un mot
  anglais (« Cent-twenty pièces ») ; et les deux modèles ont pris la demande de prêt pour une
  demande en mariage. Avec une consigne mieux construite (la décision du moteur présentée comme
  secrète, des étiquettes courtes et définies pour l'interprète), les deux restent dans leur
  personnage, dans un français correct et d'époque, et l'interprète du 8B a tout juste. **Mais les
  deux contredisent encore le moteur** : le 8B a écrit deux fois « soixante-dix pièces » au lieu
  de 80, et le 4B « je prends cent vingt pièces » au lieu de les prêter. Le filtre que prévoit le
  rapport, qui vérifie les montants avant d'afficher la réponse, est donc indispensable.
- **Mon verdict** : la voix marche sur ton PC, hors ligne et gratuite, mais elle est lente. Entre ton
  texte et le premier mot du personnage, compte 12 à 15 s avec le 4B et 26 à 31 s avec le 8B ; puis
  la réplique se déroule à la vitesse de lecture (4B) ou deux fois plus lentement (8B). C'est
  jouable pour une lettre, une négociation ou un discours, pas pour un bavardage rapide. Les pistes
  à mesurer en F5 : un ordre plus court (sans espaces ni retours à la ligne, deux fois moins de
  jetons), le début de la conversation préparé pendant que tu écris, et un tout petit modèle qui
  devine les mots du 8B pour l'accélérer (le « décodage spéculatif » de llama.cpp).

**Ce que ça change** :
- **La vision est réécrite**, à valider par toi : ton rôle, le temps, les trois lois, le monde, les
  choix techniques et la nouvelle feuille de route.
- **La feuille de route** devient : F3 une vie ; F4 des gens qui pensent ; F5 la parole (la voix
  IA) ; F6 le grand monde (les provinces, la carte géante, les sous-hexagones) ; F7 la matière ;
  F8 les organisations et l'État ; F9 le savoir ; F10 le pouvoir et la guerre. Puis les épidémies,
  les langues, les religions, les médias, la zone grise, la Terre et la 3D.
- **Le rapport devient la référence des consignes**, formule par formule, après vérification.

## Repères

- Un prototype jouable : de l'ordre de 10 000 lignes et d'une dizaine de longues sessions.
- Un jeu complet : la taille d'ELPIS (plus de 90 000 lignes sans les essais, écrites depuis le
  11/06/2026), plus des mois de réglages.
- Le plus dur dans un 4X : l'IA des adversaires (voir l'idée 1).
