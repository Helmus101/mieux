# Mieux · plan de lancement Instagram, 30 jours

## 1. Positionnement
**Yuka vous dit si c'est sain. Mieux vous dit si c'est le bon prix, et quoi prendre à la place.**

Ce n'est pas un slogan inventé : c'est ce que l'app fait et ce que dit sa page d'accueil (« Chaque euro compte au
supermarché », prix au kilo, alternative la moins chère, gratuit, sans compte). Yuka occupe la santé ; personne
n'occupe le prix au rayon avec la même simplicité. On ne dénigre jamais Yuka : « Yuka note, et le fait bien. Mieux va
un cran plus loin » (texte de l'app).

Cible : ceux qui font les courses avec un budget serré. Familles, étudiants, retraités, et ceux qui les accompagnent
(centres sociaux, associations).

Trois preuves à répéter dans chaque contenu : le **prix au kilo**, l'**alternative la moins chère du même rayon**,
**pas de prix inventé** (inconnu = dit).

## 2. Ce qui fait vraiment grandir une app comme celle-ci
Yuka n'a pas grandi par son propre compte mais par des gens qui filmaient leurs scans, la presse et le
bouche-à-oreille, sans publicité ([US Chamber](https://www.uschamber.com/co/good-company/the-leap/yuka-app-organic-growth),
[Systemaic](https://www.systemaic.com/teardowns/yuka)). Le compte Instagram sert donc à deux choses : fournir des
formats que d'autres copient, et être la vitrine quand on vient voir. Le plan a quatre moteurs, par ordre d'impact
attendu :

1. **Créateurs** qui scannent leurs propres courses (section 6).
2. **Presse conso et pouvoir d'achat** (section 7).
3. **Relais de terrain** : centres sociaux, épiceries solidaires, associations ; l'app a déjà une rubrique pour eux.
4. **Le compte** : 4 Reels, 1 carrousel, des stories chaque semaine.

## 3. Profil
Voir `profile.md`. Le Reel du jour 5 (manifeste) est épinglé en premier.

## 4. Piliers et séries
Des séries récurrentes : le public sait ce qui revient, et chaque épisode se tourne en 15 minutes.

| Série | Format | Fréquence | Part |
|---|---|---|---|
| **Le match au kilo** : deux formats ou deux marques, verdict au kilo | Reel filmé | mardi | 35 % |
| **Panier rescanné** : de vraies courses, l'alternative de chaque produit | Reel filmé | jeudi | 25 % |
| **Mode d'emploi** : lire une étiquette, les pièges de prix | Carrousel | week-end | 20 % |
| **Vous l'avez demandé** : le produit le plus demandé en commentaire | Reel filmé | dimanche | 10 % |
| **Coulisses et règles** : manifeste, nouveautés réelles de l'app | Reel animé / story | ponctuel | 10 % |

Stories quasi quotidiennes : sondage, quiz, coulisses de tournage, repartage des posts.

## 5. Les 30 jours
Jours 1 à 5 : prêts dans `day-01` à `day-05`. Ensuite, la même mécanique.

| Sem. | Lun | Mar | Mer | Jeu | Ven | Sam | Dim |
|---|---|---|---|---|---|---|---|
| 1 | — | **J1** Reel : match au kilo, grand vs petit format | **J2** Carrousel : le prix au kilo | **J3** Reel : panier rescanné | **J4** Stories : sondage, quiz, lien | **J5** Reel : manifeste (épinglé) | — |
| 2 | Stories coulisses | Match : marque vs distributeur | Story quiz | Panier rescanné : petit-déj | Story sondage | Carrousel : 5 rayons où le kilo surprend | Vous l'avez demandé #1 |
| 3 | Stories | Match : bio vs non bio, au kilo | Story « prix inconnu ? » : pourquoi on le dit | Panier rescanné : étudiant à 30 € | Match : premier prix vs marque | Carrousel : lire une promo | Vous l'avez demandé #2 |
| 4 | Stories | Match : surgelé vs frais | Story bilan | Panier rescanné : famille | Reel : le meilleur moment du mois | Carrousel : récap des matchs du mois | Vous l'avez demandé #3 |

Règles du calendrier : un Reel au plus toutes les 24 h ; Reels filmés à 18 h 45 ; carrousels à 9 h 30 ; stories
à 12 h 30. En semaine 1 le carrousel passe en milieu de semaine pour lancer le compte sans trou. Le contenu de la semaine 2 s'ajuste aux commentaires de la semaine 1.

## 6. Créateurs : le moteur principal
- **Qui** : 20 micro-créateurs français, de 2 000 à 50 000 abonnés, sur les budgets courses, les familles, les
  étudiants, l'anti-gaspi. Le taux d'engagement compte plus que la taille.
- **Offre** : rien de payé au départ. « Scannez vos vraies courses avec Mieux et dites ce que vous en pensez,
  même si c'est négatif. » Aucun script, aucun texte imposé : c'est ce qui rend la vidéo crédible.
- **Kit** : le lien, trois idées de formats (les séries ci-dessus), les règles (pas de prix inventé, montrer l'écran).
- **Suivi** : un tableau créateur / date / lien de la vidéo / vues. Repartagez chaque vidéo en story.
- **Manque côté produit** : le suivi d'audience ne retient que direct, interne ou externe (`backend/app/main.py`,
  `_referrer`). Pour savoir quel créateur amène des scans, il faut un paramètre `?src=` enregistré avec la visite.
  Petit changement backend, à faire avant d'envoyer les premiers liens.

## 7. Presse
- **Angle** : « Une appli gratuite qui compare les prix au kilo au supermarché, et le dit quand elle ne sait pas. »
  Pouvoir d'achat + transparence : un sujet que la presse conso traite toute l'année.
- **Cibles** : rubriques conso et pouvoir d'achat des quotidiens nationaux et régionaux, magazines conso, radios
  locales, newsletters budget. 15 à 20 journalistes qui ont déjà écrit sur les prix en rayon.
- **Méthode** (celle de Yuka) : un e-mail court et personnel par journaliste, qui cite un de ses articles ; un
  exemple réel et daté de comparaison au kilo ; une démo en 10 secondes.

## 8. Relais de terrain
La page d'accueil a déjà « Mairies, centres sociaux, associations : Mieux est gratuit et peut accompagner vos
ateliers budget ». En faire une action : 10 structures par semaine (centres sociaux, épiceries solidaires, CCAS,
missions locales), un e-mail, une proposition d'atelier « courses au kilo ». Chaque atelier, c'est un groupe de
personnes qui scannent ensemble, et un contenu « coulisses » pour le compte (avec l'accord des participants).

## 9. Mesure
Une seule question : **est-ce qu'Instagram fait scanner des gens nouveaux ?**

| Indicateur | Où | Cible de lecture |
|---|---|---|
| Nouvelles personnes qui scannent | `GET /v1/admin/scan-counts` : `person` dont `first_scan` tombe dans la semaine | le chiffre principal |
| Clics « Get started » | `GET /v1/admin/aggregate-totals` : delta hebdo | intérêt |
| Visites externes de la page d'accueil | stats d'usage (`/stats`) | trafic venu de l'extérieur |
| Partages et enregistrements pour 1 000 vues | Insights Instagram | qualité du contenu |
| Taux de réponse « C'est quoi ? » au sondage | Story J4 | besoin d'éducation |

Relevé chaque lundi, dans un tableau à quatre colonnes : semaine, nouvelles personnes, partages/1 000 vues, ce qu'on
a changé. On ne change qu'une variable à la fois (hook, heure ou format) entre deux contenus comparables. Une
référence de départ se prend la semaine 1 : pas d'objectif chiffré inventé avant d'avoir la première mesure.

Les deux endpoints admin demandent `SUPABASE_SECRET_KEY` sur Fly et le SQL de `backend/app/supabase_sync.py`
exécuté une fois dans Supabase.

## 10. Hooks : la banque
Les deux premières secondes décident de tout. Le produit ou la question à l'écran dès la première image, jamais un
logo. Chaque Reel filmé sort en deux versions : A publiée, B en Reel d'essai (montré d'abord aux non-abonnés).

- « Le grand format est-il vraiment moins cher ? On vérifie au kilo. »
- « Le gros paquet, une arnaque ? »
- « Même produit, deux prix au kilo. Lequel vous prenez ? »
- « J'ai rescanné mes courses. »
- « 3 produits. Combien j'aurais économisé ? »
- « Marque ou distributeur : le kilo tranche. »
- « Ce prix est inconnu. Et c'est une bonne nouvelle. » (pour expliquer « pas de prix inventé »)

## 11. Ce qui bloque une publication
- Un prix ou un chiffre qui ne vient pas du scan ou de l'étiquette du rayon (`compose.py` refuse les `{…}` vides).
- Une personne filmée ou citée sans son accord ; un tournage en magasin sans autorisation.
- Une phrase qui attaque Yuka ou une marque.
- Une promesse que le code ne tient pas. Aujourd'hui : « pas de pistage » et « vos scans restent sur votre
  téléphone » (le serveur garde les scans par session et un journal haché part vers Supabase) ; « sans e-mail »
  (l'app en demande un après 20 scans). Le jour 5 dit donc « Pas de compte ».

## 12. Outils
`tools/` : `render_static.py` (carrousels, stories, couvertures), `render_reel5.py` (Reel animé et carte de fin),
`compose.py` (monte les rushes filmés). Police Archivo (licence OFL, celle de l'app), couleurs de
`web/src/index.css`.
