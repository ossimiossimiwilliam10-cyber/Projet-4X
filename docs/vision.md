# Projet 4X — la vision

> Tenue par Claude, chef de projet. Les décisions de William y font foi : lui seul les change.
> Ouverte le 15 décembre 2026, réécrite le 16 décembre avec William, d'après sa conversation avec
> Gemini et le rapport d'architecture qui l'a suivie (les deux sont dans `docs/sources/`).
> Projet 4X est un nom de code, en attendant le vrai nom.

## En une phrase

Un jeu de vie et de stratégie où tu incarnes une personne ordinaire et mortelle, dans un monde qui
vit jour après jour, de la première ville à aujourd'hui et au-delà : tu cherches à t'élever (par la
politique, les affaires, les sciences, l'armée ou ta famille), puis ta lignée continue après toi.

## Les décisions de William

| Question | Sa réponse |
| :--- | :--- |
| Le projet (15/12) | Un projet à lui, indépendant d'ELPIS, dans son propre dossier. Au départ, « un mélange de Civilization 6 et de Geopolitical Simulator 2026 » ; le 16/12, un jeu de vie autant que de stratégie. |
| Son rôle (16/12) | **Un personnage ordinaire et mortel**, qui cherche à s'élever : chef de famille, entrepreneur, savant, ingénieur, médecin, économiste, chef de tribu, chef culturel, et jusqu'à chef d'État. Perdre une élection ne finit pas la partie ; à sa mort, son héritier continue. |
| Le temps (16/12) | **Un jour par tour.** Il fixe un cap à son personnage, avance d'un jour, d'une semaine, d'un mois, d'une saison ou jusqu'au prochain événement, et le jeu s'arrête de lui-même quand quelque chose le concerne. Des ellipses de plusieurs siècles entre deux générations, en option. |
| L'époque (15/12) | **Toute l'histoire**, de la première ville à aujourd'hui et au-delà. |
| La carte (15/12, 16/12) | **Des mondes générés**, aussi grands que son PC le permet, sur trois niveaux ; **la vraie Terre** plus tard, avec des personnages inventés. |
| Les autres personnages (16/12) | **Une IA sans scripts** : chacun choisit selon ses besoins, son caractère et ses liens. Le plus de monde possible pense le plus souvent possible : on ne les fait pas penser moins souvent pour gagner du calcul. |
| La voix (16/12) | **Obligatoire** : un modèle de langue installé sur son PC, gratuit et hors ligne, traduit ce qu'il écrit en ordres et fait parler les personnages. Il ne décide jamais de rien. |
| Les sauvegardes (16/12) | **Éternelles** : une partie se recharge après chaque mise à jour, même quand un nouveau système arrive. |
| Le nom | Un nom de code en attendant ; il choisira. Les noms des peuples et des villes sont provisoires. |

Remplacé le 16/12 : « un peuple, puis un État » (devenu un personnage), des tours de plusieurs
dizaines d'années (devenus un jour), et des dirigeants joués par l'API de Claude (devenus un modèle
local).

## Les trois lois

1. **Rien n'apparaît par magie.** Une arme vient d'une mine, d'un transport et d'une usine ; un
   soldat vient d'une famille ; une route ne donne pas « +1 or », elle fait baisser le coût du
   transport.
2. **Tu diriges des gens, pas des pions.** Tes ministres, tes contremaîtres et tes généraux
   exécutent tes ordres selon leur talent et leurs intérêts. Tu ne commandes une armée que si ton
   personnage est sur place.
3. **Personne ne sait tout** (la loi de William). Chaque chiffre vient d'une institution (un
   recensement, la presse, les services secrets), avec ses retards et ses mensonges. L'écran ne
   montre que ce que ton personnage peut savoir.

## Ce qu'on prend aux modèles : les mécaniques, jamais le reste

- **Civilization** : les hexagones, le brouillard, l'exploration, toute l'histoire en une partie.
- **Les simulateurs géopolitiques** : le budget, l'impôt, la dette, les lois, les partis, les
  élections, la diplomatie.
- **Les jeux de dynasties** (Crusader Kings 3 en tête) : les personnages, leurs traits, les
  mariages, les héritiers, la succession, le prix d'agir contre sa nature.
- **Les simulateurs d'économie et de logistique** : les groupes sociaux, les marchés, le
  ravitaillement, les rapports biaisés.

**La règle** : on s'inspire des mécaniques, même de près. On ne reprend ni les noms propres de ces
jeux, ni leurs dirigeants, ni leurs images, sons, musiques ou textes, ni l'allure de leur
interface. Les noms du jeu sont les nôtres. Aucune personne réelle comme dirigeant.

## Les piliers

1. **Lisible avant tout** : une carte claire, une interface sobre, en français. Un débutant voit
   peu de choses ; la complexité arrive avec sa carrière (devenir ministre ouvre les dossiers d'un
   ministre).
2. **Crédible** : des systèmes tirés des sciences (démographie, économie, épidémies), qui tiennent
   debout sans tricher.
3. **Un monde vivant** : des gens qui pensent, se souviennent, s'aiment et se trahissent, sans
   scripts.
4. **À ton goût** : les règles et les chiffres vivent dans des tables, réglables sans toucher au
   reste du code.
5. **Fait pour ton PC** : en 2D, fluide sur ta puce Intel Iris Xe en 1080p. Une année d'avance
   rapide en 10 secondes au plus. La voix tourne sur ta machine, sans connexion.
6. **Éternel** : chaque mise à jour recharge tes parties. La promesse commence avec la première
   partie du nouveau jeu (F3) ; celles de F1 et F2 étaient des essais.

## Le monde

- **Trois niveaux** : les provinces (l'impôt, les marchés, l'opinion) ; les sous-hexagones (le
  terrain et les trajets, comptés en jours de voyage) ; les lieux d'une ville (le marché, le port,
  l'académie, le palais), où les gens se croisent. Les nouvelles vont à la vitesse des messagers,
  jusqu'au télégraphe.
- **Des ressources cachées** : un gisement ne vaut rien tant que personne ne sait s'en servir.
  L'inégalité entre les peuples vient de la géographie, pas d'un dé.
- **La population en deux couches** : la foule en groupes sociaux chiffrés, et les personnages
  marquants qui en sortent. Une société nourrie et instruite en fait naître davantage.
- **La propriété n'est pas la souveraineté** : l'État fait la loi sur une mine qui appartient à une
  famille, une entreprise ou une commune.
- **Peu de briques, qui s'emboîtent** : la personne ; l'organisation (une famille, une entreprise,
  un parti, une armée et un État sont la même chose à des échelles différentes) ; le savoir et la
  culture ; le monde matériel.

## Les choix techniques (Claude)

- **TypeScript** strict, **Vite**, le jeu dans le navigateur.
- **Le moteur** (`src/engine/`) : les règles seules, pures et déterministes. Même graine et mêmes
  ordres donnent la même partie. L'état d'une partie est une donnée simple, rangée en tiroirs
  versionnés (le temps, le monde, les personnages, les organisations…).
- **Le calcul de chaque jour** travaille dans des tableaux compacts, réparti sur plusieurs cœurs,
  puis recopié dans l'état une fois par bloc d'avance rapide. Le hasard y est tiré à compteur : le
  résultat ne dépend pas du nombre de cœurs.
- **L'interface ne lit que ce que ton personnage perçoit** : une seule porte, `PerceivedState`, et
  ESLint refuse les autres.
- **La carte** (`src/render/`) : PixiJS 8, en WebGL et en 2D. **Les panneaux** (`src/ui/`) : React.
- **La voix** : llama.cpp sur ton PC, joint seulement depuis ta machine (127.0.0.1). Trois temps :
  l'interprète traduit ton texte en ordre, le moteur juge comme pour n'importe quel ordre, puis la
  voix écrit la réponse du personnage. Seul l'ordre entre dans la partie : rejouée, elle reste
  identique.
- **Les sauvegardes éternelles** : chaque tiroir a sa version et sa migration ; une vraie
  sauvegarde de chaque étape est gardée, et les essais vérifient qu'elles se rechargent toutes.
  Quand elles dépasseront la place du navigateur, elles passeront dans son système de fichiers
  privé.
- **Les essais** : Vitest. `npm run check` (types, ESLint, essais) passe avant chaque commit.
- Les personnages de l'IA agissent par les mêmes ordres que toi : ils ne trichent pas.

## La feuille de route

| Étape | Ce qu'elle apporte | Qui |
| :--- | :--- | :--- |
| **F0** | Le socle : ce dossier, l'outillage, cette vision, les règles des agents | Claude, le 15/12/2026 |
| **F1** | Les fondations : la carte en hexagones, les unités, les villes, les tours, le brouillard, la sauvegarde, un adversaire simple | Codex et Antigravity, réunies par Claude le 15/12/2026 |
| **F2** | Les villes vivent : nourriture, production, croissance, territoire, aménagements | Codex et Antigravity, réunies par Claude le 15/12/2026 |
| F3 | **Une vie** : le jour par tour, l'avance rapide et ses arrêts ; ton personnage naît, grandit, tombe malade, se marie, a des enfants, meurt, et ton héritier continue ; les personnages marquants de ta ville ; la chronique du matin ; les sauvegardes éternelles commencent. Le monde de F2 sert de décor. | à deux |
| F4 | **Des gens qui pensent** : l'IA par utilité pour tous les personnages, la journée de 24 heures, le caractère et la tension, les liens, les ambitions ; le calcul réparti sur plusieurs cœurs | à deux |
| F5 | **La parole** : la voix IA. Tu écris, le moteur juge, le personnage répond dans son style et s'en souvient | à deux |
| F6 | **Le grand monde** : les provinces, une carte géante, les sous-hexagones, les trajets en jours, un nouvel affichage de la carte | à deux |
| F7 | **La matière** : la foule en groupes sociaux, les naissances et les morts, les biens, les marchés, la propriété, la monnaie | à deux |
| F8 | **Les organisations et l'État** : familles, entreprises, partis ; l'État et ses sept leviers, l'impôt, les lois, les élections | à deux |
| F9 | **Le savoir** : les découvertes faites par des gens, le savoir dans les têtes et dans les livres, l'oubli, la diffusion | à deux |
| F10 | **Le pouvoir et la guerre** : la délégation, des armées faites de gens et de matériel, la logistique, la diplomatie, le renseignement | à deux |
| Ensuite | Les épidémies, les langues, les religions, les idéologies, les médias, la zone grise, la Terre, la 3D | |

L'ordre peut bouger selon tes envies. Chaque étape doit te donner un jeu que tu as envie d'ouvrir,
pas seulement une brique de plus, et chacune commence par ta partie d'essai : tu joues, tu dis ce
qui te plaît et ce qui t'agace, et l'étape suivante en tient compte. La vitesse se mesure à chaque
étape.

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
- **Rien ne sort de ton PC** : la voix tourne en local et ne parle qu'à ta machine ; aucune API
  payante, aucun envoi.
- **Le code reste sur ton PC** tant que tu ne demandes pas de sauvegarde en ligne.
