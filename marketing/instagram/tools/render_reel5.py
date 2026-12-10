"""Day 5 reel (kinetic type, no filming) and the end card appended to filmed reels. Silent: music is added in Instagram."""
import os
import subprocess
import imageio_ffmpeg
from PIL import Image, ImageDraw
from brand import CREAM, FOREST, GREEN, ORANGE, WHITE, ROOT, HERE, F, text_block, pill, wordmark, dots

W, H, FPS = 1080, 1920, 30
X = 96


def layer():
    return Image.new("RGBA", (W, H), (0, 0, 0, 0))


def crop(img):
    box = img.getbbox()
    return (img.crop(box), box[:2]) if box else None


def el_pill(text, y, bg=ORANGE, fg=WHITE, size=34):
    img = layer()
    pill(ImageDraw.Draw(img), text, X, y, bg, fg, size=size)
    return crop(img)


def el_text(text, y, size, color, wght=900, wdth=106, lh=1.04, hl_text=FOREST):
    img = layer()
    text_block(ImageDraw.Draw(img), text, X, y, F(size, wght, wdth), color, W - 2 * X, lh=lh, hl_fill=GREEN, hl_text=hl_text)
    return crop(img)


def el_num(n, color):
    img = layer()
    d = ImageDraw.Draw(img)
    d.text((X - 10, 230), n, font=F(420, 900, 112), fill=color)
    return crop(img)


def el_mark(dark, y=1480, on_green=False):
    img = layer()
    wordmark(ImageDraw.Draw(img), X, y, 52, fill=WHITE if dark else FOREST, dot=ORANGE if on_green else GREEN)
    return crop(img)


def rule(n, title, sub, bg):
    dark = bg == FOREST
    fg = WHITE if dark else FOREST
    sub_c = (200, 230, 215) if dark else (FOREST if bg == GREEN else (52, 72, 62))
    return bg, [el_num(n, ORANGE if bg != ORANGE else WHITE),
                el_text(title, 760, 112, fg),
                el_text(sub, 1040, 46, sub_c, wght=600, wdth=100, lh=1.3),
                el_mark(dark, on_green=bg == GREEN)]


SCENES = [
    (2.2, (FOREST, [el_pill("MANIFESTE", 560), el_text("3 règles qu'on ne *contourne pas.*", 680, 128, WHITE), el_mark(True)])),
    (3.2, rule("1", "Pas de note cachée.", "Chaque point de la note sur 100 dit d'où il vient : nutrition, additifs ou bio.", CREAM)),
    (3.2, rule("2", "Pas de prix inventé.", "Prix relevés en rayon et sur vos tickets. Prix inconnu ? On vous le dit.", GREEN)),
    (3.2, rule("3", "Pas de compte.", "Ni inscription ni mot de passe. Vous ouvrez, vous scannez.", CREAM)),
    (3.4, (FOREST, [el_text("Chaque euro *compte.*", 600, 120, WHITE, wdth=110, lh=1.02),
                    el_text("Prix au kilo et alternative la moins chère, en un scan.", 900, 48, (200, 230, 215), wght=600, wdth=100, lh=1.3),
                    el_pill("GRATUIT · SANS COMPTE · LIEN EN BIO", 1110, GREEN, FOREST, size=32),
                    el_mark(True)])),
]


def ease(t):
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 3


def background(bg):
    img = Image.new("RGB", (W, H), bg)
    if bg == CREAM:
        dots(img, step=48)
    return img


def frames(scenes):
    for dur, (bg, els) in scenes:
        base = background(bg)
        n = int(round(dur * FPS))
        for i in range(n):
            t = i / FPS
            fr = base.copy()
            for k, el in enumerate(els):
                if not el:
                    continue
                im, (x, y) = el
                p = ease((t - 0.07 * k) / 0.38)
                if p <= 0:
                    continue
                if p < 1:
                    a = im.getchannel("A").point(lambda v, p=p: int(v * p))
                    im = im.copy()
                    im.putalpha(a)
                fr.paste(im, (x, int(y + (1 - p) * 70)), im)
            yield fr


def encode(scenes, path):
    cmd = [imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
           "-pix_fmt", "yuv420p", "-movflags", "+faststart", path]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for fr in frames(scenes):
        p.stdin.write(fr.tobytes())
    p.stdin.close()
    if p.wait() != 0:
        raise SystemExit("ffmpeg failed for " + path)
    print(path)


if __name__ == "__main__":
    os.makedirs(os.path.join(ROOT, "day-05"), exist_ok=True)
    encode(SCENES, os.path.join(ROOT, "day-05", "reel-day05.mp4"))
    encode([(2.4, SCENES[-1][1])], os.path.join(HERE, "endcard.mp4"))
