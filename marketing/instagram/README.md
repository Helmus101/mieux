# Instagram · Mieux

- `campaign.md` : le plan des 30 jours (positionnement, séries, créateurs, presse, mesure).
- `profile.md` : nom, bio, lien, stories à la une.
- `day-01` … `day-05` : chaque dossier a un `POST.md` (quoi publier, quand, avec quels réglages) et un `caption.txt`.

| Jour | Format | État |
|---|---|---|
| 1 | Reel « grand format vs petit » | à filmer (10 min), puis `compose.py` |
| 2 | Carrousel 7 images | prêt |
| 3 | Reel « panier rescanné » | à filmer (15 min), puis `compose.py` |
| 4 | 3 stories | prêtes (stickers à poser dans Instagram) |
| 5 | Reel animé « 3 règles » | prêt (`reel-day05.mp4`) |

## Outils (`tools/`)
```bash
cd marketing/instagram/tools
python3 render_static.py                 # carrousel, stories, couvertures
python3 render_reel5.py                  # Reel du jour 5 + carte de fin
python3 compose.py ../day-01/timeline.json   # monte vos rushes (dans day-01/raw/)
```
Dépendances, pour cet outillage seulement (rien dans l'app) : **Pillow** (dessin des images ; déjà présent dans le
Python système) et **imageio-ffmpeg** (`pip3 install --user imageio-ffmpeg`, licence BSD, ~30 Mo) qui fournit un
binaire ffmpeg sans Homebrew, absent de cette machine. Police : Archivo, licence OFL (`tools/fonts/OFL.txt`), la même
que l'app. Les rushes (`day-*/raw/`) ne vont pas dans git.
