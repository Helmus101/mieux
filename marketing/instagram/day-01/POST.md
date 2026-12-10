# Jour 1 · Reel · « Le grand format est-il vraiment moins cher ? »

Le format le plus repris dans la catégorie (deux produits côte à côte), sur l'angle que Yuka n'a pas : le prix au kilo.
Durée cible 12 s + carte de fin 2,4 s.

## À filmer (10 min, en rayon ou dans la cuisine)
Un même produit en deux formats (ex. pâtes 500 g et 1 kg, même marque). Téléphone vertical, 4K ou 1080p, lumière du jour.

| Fichier dans `raw/` | Durée | Plan |
|---|---|---|
| `1-hook.mov` | 2 s | Les deux paquets tenus face caméra, léger mouvement vers l'objectif. Aucun logo d'intro : le produit dès la 1re image. |
| `2-scan-petit.mov` | 3 s | Scan du petit format dans Mieux, écran lisible (filmé par-dessus l'épaule, ou enregistrement d'écran). |
| `3-scan-grand.mov` | 3 s | Scan du grand format, même cadrage. |
| `4-verdict.mov` | 3–4 s | Votre réaction, puis l'écran des alternatives (« la moins chère du rayon »). |

Plan de secours qui vaut preuve : un gros plan sur l'étiquette du rayon, où le prix au kilo est imprimé.

**Si Mieux affiche « prix inconnu » pour l'un des deux : changez de produit.** On ne complète jamais un chiffre de tête.

## Monter
1. Remplacez dans `timeline.json` : `{PRIX_PETIT}`, `{PRIX_GRAND}` (lus dans l'app ou sur l'étiquette), `{VERDICT}`
   (ex. « Le petit gagne. » ou « Le grand gagne, de peu. »). Ajustez `t0`/`t1` si vos plans sont plus longs.
2. `cd marketing/instagram/tools && python3 compose.py ../day-01/timeline.json` → `day-01/reel-day01.mp4`.
   Le montage refuse de sortir tant qu'un `{…}` reste vide.

## Publier
- Vidéo : `reel-day01.mp4` · Couverture : `cover.png` (titre dans le carré central, lisible dans la grille).
- Musique : dans Instagram, un son tendance du moment, volume 10–15 % sous votre voix.
- Légende : `caption.txt` (remplir `{RESULTAT}`).
- Réglages : partager aussi dans le fil, autoriser les remix, texte alternatif rempli.
- Test : publiez la variante de hook B en **Reel d'essai** (montré d'abord aux non-abonnés) : même vidéo, premier
  sous-titre remplacé par « Le gros paquet, une arnaque ? On vérifie au kilo. ». Gardez le gagnant à 48 h.
- Heure : mardi 18 h 45.
