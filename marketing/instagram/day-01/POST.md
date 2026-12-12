# Jour 1 · Reel · « Sardines : 26,78 €/kg… et moins cher dans le même rayon »

**Prêt à publier.** Montage fait à partir de votre enregistrement d'écran du 11/12/2026 (`raw/screenrec.mp4`), un vrai scan, aucun chiffre ajouté.
Durée 11,2 s (8,8 s d'écran + carte de fin).

## Ce que montre le reel (tout est lu à l'écran de l'app)
| Temps | Écran | Sous-titre |
|---|---|---|
| 0–2 s | Scan des sardines Connétable | « Sardines à 26,78 € / kg… » |
| 2–3,8 s | Fiche : qualité 82, valeur 42 | « Qualité 82, valeur 42 sur 100 » |
| 3,8–4,8 s | Bouton « Trouver mieux ou moins cher » (accéléré) | « Moins cher dans le même rayon ? » |
| 4,8–6,4 s | Alternatives : Sardines Huile Tournesol, E.Leclerc | « Des sardines à 6,48 € / kg » |
| 6,4–8,8 s | Mode petit budget | « Mode petit budget : −20,30 € / kg » |

Bandeau « Prix relevés par Mieux le 11/12/2026 » sur tout le reel (un prix sans date ne se montre pas).
**À savoir :** l'alternative est à l'huile de tournesol, la sardine scannée à l'huile d'olive. La légende le dit : ne l'enlevez pas.
Le point rouge « 22:08 » en haut du téléphone est l'indicateur d'enregistrement d'iOS ; la prochaine fois, enregistrez depuis le centre de contrôle puis rognez, ou laissez-le.

## Publier
- Vidéo : `reel-day01.mp4` · Couverture : `cover.png`.
- Musique : dans Instagram, un son tendance, volume bas (10-15 %).
- Légende : `caption.txt`, prête.
- Réglages : partager aussi dans le fil, autoriser les remix, texte alternatif : « Enregistrement d'écran de l'app Mieux : des sardines à 26,78 € le kilo, l'alternative du même rayon à 6,48 € le kilo. »
- Heure : mardi 18 h 45.
- YouTube Shorts : titre, description et réglages dans `youtube.txt` (même vidéo `reel-day01.mp4`).

## Refaire un montage pareil
`python3 tools/phone_layout.py <enregistrement.mp4> <sortie.mp4> "8.4-10.4" "11.6-13.4" "13.4-16.0x2.5" ...` (début-fin en secondes, `xN` pour accélérer),
puis `python3 tools/compose.py day-0X/timeline.json`.
L'idée « Le grand format est-il vraiment moins cher ? » (pâtes 500 g / 1 kg) reste valable comme épisode de « Le match au kilo » en semaine 2.
