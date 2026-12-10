# Jour 3 · Reel · « J'ai rescanné mon panier »

Format « haul » de courses : le plus naturel à reproduire pour quelqu'un d'autre, donc celui qui se reprend le mieux.
Durée cible 16 s + carte de fin.

## À filmer (15 min, après de vraies courses)
Un vrai sac, de vrais produits. Voix spontanée, pas de texte lu : l'authenticité fait la rétention.

| Fichier dans `raw/` | Durée | Plan |
|---|---|---|
| `1-panier.mov` | 2–3 s | Le sac posé sur le plan de travail, on sort les produits. Première image = les courses. |
| `2-produit1.mov` | 3–4 s | Scan du produit 1 dans Mieux, puis l'écran des alternatives avec l'écart au kilo. |
| `3-produit2.mov` | 3–4 s | Idem, produit 2. |
| `4-produit3.mov` | 3–4 s | Idem, produit 3. Gardez le plus surprenant pour la fin. |
| `5-question.mov` | 3 s | Vous, face caméra : « Et vous, vous scannez quoi ? » |

Ne gardez que des produits où Mieux affiche un prix. Un produit sans prix : coupez-le, ne le complétez pas.

## Monter
1. Dans `timeline.json`, remplacez `{PRODUIT_n}` (nom court) et `{ECART_n}` par l'écart affiché dans l'app
   (ex. « −18 % »). Ajustez `t0`/`t1` à vos plans.
2. `cd marketing/instagram/tools && python3 compose.py ../day-03/timeline.json` → `day-03/reel-day03.mp4`.

## Publier
- Vidéo : `reel-day03.mp4` · Couverture : `cover.png` · Légende : `caption.txt` (remplir `{RESULTAT}`).
- Musique : son tendance, 10 % sous la voix.
- Variante B en Reel d'essai : premier sous-titre « 3 produits. Combien j'aurais économisé ? ».
- Heure : jeudi 18 h 45.
- Commentaires : épinglez la meilleure suggestion de produit et faites-en le Reel de la semaine suivante.
