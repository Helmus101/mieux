# Jour 3 · Reel · « Houmous : 16,61 €/kg estimé… et une alternative mieux notée, moins chère »

**Prêt à publier.** Montage fait à partir de votre enregistrement d'écran du 12/12/2026 (`raw/screenrec.mp4`), un vrai scan. 

## Ce que montre le reel (tout est lu à l'écran de l'app)
Style propre à ce reel (différent du Jour 1), dans l'identité de l'app : fond vert forêt uni (la couleur des boutons de Mieux), cartes blanches comme dans l'app, Archivo, orange pour ce qui est mauvais et vert pour ce qui est bon (comme les notes de l'app), logo Mieux sous le téléphone, et une carte « 49 → 76 » en conclusion. Ouverture « à froid » : l'accroche est à l'image dès la 1re image. Pas de carte de fin : le reel se termine sur une question, puis reboucle sur l'accroche (la boucle compte pour la durée de visionnage).
| Temps | Écran | Sous-titre |
|---|---|---|
| 0–1,6 s | Fiche du houmous (scores 49 et 32, « Additif à risque · E202 »), puis flash du scan | « Mieux a repéré un additif à risque » |
| 1,6–3,0 s | Prix et valeur | « 16,61 € / kg (estimé), valeur 32 » |
| 3,0–4,4 s | Alternatives, petit budget : houmous vu chez Monoprix | « Même rayon : 10,15 € / kg » |
| 4,4–5,8 s | Même écran | « Qualité 76 au lieu de 49 » |
| 5,8–9,0 s | Carte : scanné 49 / trouvé 76, puis « Quel produit je scanne ensuite ? » | (texte intégré) |

Durée 9 s. Bandeau « Données Mieux du 12/12/2026 · prix de départ estimé » pendant tout l'écran.
Effets : mouvements de caméra adoucis (poussée sur les scores, zoom sur l'alternative à 10,15 €/kg), scores de la carte finale qui montent de 0 à 49 et 76, sous-titres qui glissent. 30 images/s.
Refaire le montage : `tools/phone_crop.py`, `tools/punch.py` (mouvements), `tools/render_scoreboard.py`, `tools/compose.py day-03/timeline.json`.

## Pourquoi cette formulation (important si le reel circule)
Le E202 (sorbate de potassium) est autorisé dans l'UE. Mieux le note « à risque » en mode strict (note D, contre B en mode standard : irritations possibles, sécurité à long terme encore débattue). Le reel dit donc « **Mieux a repéré** un additif à risque », jamais « ce houmous est dangereux ». Un produit réel et une marque réelle sont nommés : gardez cette nuance dans la légende, et si on vous la reproche en commentaire, répondez avec la note de l'app, sans surenchérir.

## Pour maximiser ses chances (personne ne peut promettre un reel viral)
1. **Publier en Reel d'essai** (montré d'abord aux non-abonnés), puis le garder s'il passe ces seuils après 24 h : plus de 65 % des vues dépassent les 3 premières secondes ; durée moyenne de visionnage supérieure à la durée de la vidéo (la boucle) ; partages par personne atteinte supérieurs à 1 %.
2. **Son** : choisissez dans Instagram un son tendance, volume 10-15 %. C'est le seul levier que je ne peux pas régler ici.
3. **La première heure** : répondez à chaque commentaire dans les 10 minutes, épinglez la meilleure suggestion de produit (« Quel produit je scanne ensuite ? ») et faites-en le reel suivant, avec une réponse vidéo au commentaire.
4. **Partage** : envoyez-le vous-même en message à 5 personnes qui achètent du houmous ; les partages en message privé pèsent plus que les « j'aime ».
5. **Variante B** à tester une semaine plus tard, même vidéo : premier sous-titre « Ton houmous contient peut-être ça. » (n'est vrai que pour ce produit : à ne pas généraliser).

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
