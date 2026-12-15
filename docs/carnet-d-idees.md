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

## Repères

- Un prototype jouable : de l'ordre de 10 000 lignes et d'une dizaine de longues sessions.
- Un jeu complet : la taille d'ELPIS (plus de 90 000 lignes sans les essais, écrites depuis le
  11/06/2026), plus des mois de réglages.
- Le plus dur dans un 4X : l'IA des adversaires (voir l'idée 1).
