# Jour 3 · Reel · « Houmous : 16,61 €/kg estimé… et une alternative mieux notée, moins chère »

**Prêt à publier.** Montage fait à partir de votre enregistrement d'écran du 12/12/2026 (`raw/screenrec.mp4`), un vrai scan. 

## Ce que montre le reel (tout est lu à l'écran de l'app)
Style propre à ce reel (différent du Jour 1) : fond vert sombre, l'app en gros plan, sous-titres blancs avec accents orange, et une carte « 49 → 76 » en conclusion. Ouverture « à froid » : l'accroche est à l'image dès la 1re image.
| Temps | Écran | Sous-titre |
|---|---|---|
| 0–1,6 s | Fiche du houmous (scores 49 et 32, « Additif à risque · E202 »), puis flash du scan | « Ce houmous a un additif à risque » |
| 1,6–3,0 s | Prix et valeur | « 16,61 € / kg (estimé), valeur 32 » |
| 3,0–4,4 s | Alternatives, petit budget : houmous vu chez Monoprix | « Même rayon : 10,15 € / kg » |
| 4,4–5,8 s | Même écran | « Qualité 76 au lieu de 49 » |
| 5,8–8,2 s | Carte de conclusion : scanné 49 / trouvé 76, 16,61 € (estimé) / 10,15 € | « Même rayon. » |

Bandeau « Données Mieux du 12/12/2026 · prix de départ estimé » pendant tout l'écran. Les sous-titres entrent en glissant (fondu de 0,14 s). Durée 10,6 s : 8,2 s + carte de fin.
Refaire le montage : `tools/phone_crop.py` (cadrage serré), `tools/render_scoreboard.py` (carte de conclusion), `tools/compose.py day-03/timeline.json`.

## À savoir avant de publier
- **Le prix de départ (16,61 €/kg) est un prix estimé**, l'app l'écrit (« Prix estimé : 2,99 € le paquet »). Le reel le dit dans le bandeau du haut pendant toute la vidéo et dans le sous-titre du prix. L'écart « −6,46 €/kg » visible à l'écran est calculé à partir de cette estimation : on ne le répète pas dans les sous-titres ni dans la légende comme une économie certaine.
- Le point rouge « 22:09 » en haut du téléphone est l'indicateur d'enregistrement d'iOS.
- Ce n'est plus le format « panier » (3 produits) prévu au départ : c'est un seul produit, avec l'additif en plus, ce qui est un meilleur crochet pour ce sujet. La version « panier » reste possible : enregistrez l'écran pour 2 autres produits (prix observés, estimations désactivées dans Profil) et dites-le-moi, je les ajoute.

## Publier
- Vidéo : `reel-day03.mp4` · Couverture : `cover.png`.
- Musique : dans Instagram, un son tendance, volume bas (10-15 %).
- Légende : `caption.txt`. YouTube Shorts : titre et description dans `youtube.txt`.
- Réglages : partager aussi dans le fil, autoriser les remix, texte alternatif : « Enregistrement d'écran de l'app Mieux : un houmous Monoprix à 16,61 € le kilo (prix estimé), un additif à risque, et un houmous du même rayon à 10,15 € le kilo. »
- Heure : jeudi 18 h 45.
- Commentaires : épinglez la meilleure suggestion de produit et faites-en le Reel de la semaine suivante.
