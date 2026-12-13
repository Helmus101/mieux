"""Day 4 reel: minimalist type, made for mute viewing and for looping. Every number is from the scan of 11/12/2026
(Connétable sardines 115 g: 3,08 € the pack, 26,78 €/kg; same-aisle alternative 6,48 €/kg, sunflower oil, seen at E.Leclerc)."""
import os
import subprocess
import tempfile
import imageio_ffmpeg
from PIL import Image, ImageDraw
from brand import F, CREAM, FOREST, GREEN, ORANGE, MUTED, wordmark

FF = imageio_ffmpeg.get_ffmpeg_exe()
W, H, FPS = 1080, 1920, 30
INK = (17, 24, 20)
NB = " "
# (start, end, [(text, size, colour, y)], highlight band colour or None)
BEATS = [
    (0.0, 1.7, [("3,08" + NB + "€", 280, INK, 700), ("des sardines.", 76, MUTED, 1010), ("Pas cher ?", 96, INK, 1120)]),
    (1.7, 3.5, [("Au kilo :", 84, MUTED, 640), ("26,78" + NB + "€", 215, ORANGE, 770), ("le kilo.", 96, INK, 1040)]),
    (3.5, 5.6, [("Même rayon :", 84, MUTED, 640), ("6,48" + NB + "€", 260, FOREST, 740), ("le kilo.", 96, INK, 1040), ("sardines à l'huile de tournesol, vues chez E.Leclerc", 36, MUTED, 1170)]),
    (5.6, 7.8, [("Regardez", 120, INK, 660), ("le kilo,", 120, FOREST, 800), ("pas le paquet.", 120, INK, 940)]),
]
TOTAL = BEATS[-1][1]


def base():
    img = Image.new("RGB", (W, H), CREAM)
    d = ImageDraw.Draw(img)
    f = F(30, 700, 105)
    t = "Connétable 115 g · prix relevés par Mieux le 11/12/2026"
    d.text(((W - d.textlength(t, font=f)) / 2, 1560), t, font=f, fill=MUTED)
    wordmark(d, (W - 190) / 2, 1640, size=64, fill=FOREST, dot=GREEN)
    return img


def beat_layer(lines):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for text, size, col, y in lines:
        f = F(size, 900 if size >= 84 else 700, 100)
        d.text(((W - d.textlength(text, font=f)) / 2, y), text, font=f, fill=col)
    return layer


def main(out):
    bg = base()
    layers = [(a, b, beat_layer(ls)) for a, b, ls in BEATS]
    tmp = tempfile.mkdtemp(prefix="r4-")
    for i in range(int(TOTAL * FPS)):
        t = i / FPS
        a, b, layer = next(x for x in layers if x[0] <= t < x[1])
        u = min(1, (t - a) / 0.18) if a > 0 else 1  # the first frame is already the hook: no fade-in at 0 s
        e = 1 - (1 - u) ** 3
        s = 0.94 + 0.06 * e                          # a small "land": the number settles into place
        lw, lh = int(W * s), int(H * s)
        l2 = layer.resize((lw, lh), Image.LANCZOS)
        if e < 1:
            l2.putalpha(l2.getchannel("A").point(lambda v: int(v * e)))
        fr = bg.copy().convert("RGBA")
        fr.alpha_composite(l2, ((W - lw) // 2, (H - lh) // 2))
        fr.convert("RGB").save(os.path.join(tmp, f"{i:04d}.png"))
    subprocess.run([FF, "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(tmp, "%04d.png"), "-f", "lavfi", "-t", f"{TOTAL}",
                    "-i", "anullsrc=r=44100:cl=stereo", "-shortest", "-c:v", "libx264", "-crf", "17", "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", out], check=True)
    print(out, TOTAL, "s")


if __name__ == "__main__":
    main(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "day-04", "reel-day04.mp4"))
