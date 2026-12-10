# Jour 5 · Reel · « 3 règles qu'on ne contourne pas »

Prêt à publier, rien à filmer. Typographie animée, 15 s, le manifeste de l'app (mêmes trois règles que la page
d'accueil, la 3e reformulée en « Pas de compte » : voir la note en bas).

## Publier
- Vidéo : `reel-day05.mp4` (1080 × 1920, 30 i/s, sans son) · Couverture : `cover.png` · Légende : `caption.txt`.
- Musique : indispensable ici. Un son tendance énergique ; les changements d'écran tombent toutes les 3,2 s,
  donc un tempo de 75 ou 150 BPM tombe juste. Calez le début du son sur la 1re image.
- Heure : samedi 11 h.
- Épinglez ce Reel en haut du profil : c'est la présentation de l'app pour chaque nouveau visiteur.

## Note sur la règle 3
La page d'accueil promet « Pas de pistage » et « vos scans restent sur votre téléphone ». Le serveur garde pourtant
les scans par session, et un journal par personne (identifiant haché) part vers Supabase. Le Reel dit donc
« Pas de compte » (ni inscription ni mot de passe), vérifiable dans le code. Pas « ni e-mail » : après 20 scans,
l'app demande une adresse pour continuer (`web/src/NewsSignup.tsx`). À régler côté produit avant de promettre « pas de pistage » en public.
