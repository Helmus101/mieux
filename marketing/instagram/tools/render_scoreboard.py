"""Day 3 closing card: the scanned product against the one found in the same aisle. Numbers are those shown by the app on 12/12/2026."""
import subprocess
import sys
import imageio_ffmpeg
from PIL import Image, ImageDraw
from brand import F, WHITE, ORANGE, GREEN, dark_bg, wordmark, text_block

FF = imageio_ffmpeg.get_ffmpeg_exe()
W, H = 1080, 1920


def main(out_png, out_mp4):
    img = dark_bg().convert("RGBA")
    d = ImageDraw.Draw(img)
    text_block(d, "Même rayon.", 60, 250, F(112, 900, 100), WHITE, W - 120, align="center")
    f0 = F(46, 700, 105)
    t0 = "le houmous scanné, le houmous trouvé"
    d.text(((W - d.textlength(t0, font=f0)) / 2, 430), t0, font=f0, fill=(190, 205, 196))
    soft = (190, 205, 196)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    for cx in (290, 790):
        ld.rounded_rectangle([cx - 230, 600, cx + 230, 1330], radius=44, fill=(255, 255, 255, 26), outline=(255, 255, 255, 90), width=3)
    img = Image.alpha_composite(img, layer)
    d = ImageDraw.Draw(img)
    for cx, label, q, price, sub, col in ((290, "SCANNÉ", "49", "16,61 € / kg", "prix estimé", ORANGE), (790, "TROUVÉ", "76", "10,15 € / kg", "vu chez Monoprix", GREEN)):
        for f, t, y, fill in ((F(34, 800, 115), label, 650, soft), (F(36, 700, 105), "qualité sur 100", 1000, soft), (F(64, 900, 105), price, 1090, WHITE), (F(34, 700, 105), sub, 1180, soft)):
            w = d.textlength(t, font=f)
            d.text((cx - w / 2, y), t, font=f, fill=fill)
    text_block(d, "Quel produit je scanne ensuite ?", 60, 1420, F(56, 900, 100), WHITE, W - 120, align="center")
    f1 = F(40, 700, 105)
    t1 = "Dis-le en commentaire. Envoie ce reel à qui achète du houmous."
    for i, line in enumerate(("Dis-le en commentaire.", "Envoie ce reel à qui achète du houmous.")):
        d.text(((W - d.textlength(line, font=f1)) / 2, 1560 + i * 54), line, font=f1, fill=(190, 205, 196))
    f = F(30, 700, 105)
    t = "Données Mieux du 12/12/2026 · prix de départ estimé"
    d.text(((W - d.textlength(t, font=f)) / 2, 1700), t, font=f, fill=(150, 168, 158))
    wordmark(d, 60, 1780, size=60, fill=WHITE)
    g = F(30, 800, 110)
    t2 = "Gratuit · sans compte · lien en bio"
    d.text((W - 60 - d.textlength(t2, font=g), 1805), t2, font=g, fill=GREEN)
    import os, tempfile
    frames = tempfile.mkdtemp(prefix="sb-")
    fq = F(250, 900, 95)
    for i in range(96):  # 3.2 s at 30 fps
        t = i / 30
        u = min(1, max(0, (t - 0.15) / 0.7))
        e = 1 - (1 - u) ** 3  # ease-out: fast then settles, the number "lands"
        fr = img.copy()
        fd = ImageDraw.Draw(fr)
        for cx, q, col in ((290, 49, ORANGE), (790, 76, GREEN)):
            v = str(round(q * e))
            fd.text((cx - fd.textlength(v, font=fq) / 2, 720), v, font=fq, fill=col)
        if i == 95:
            fr.convert("RGB").save(out_png)
        fr.convert("RGB").save(os.path.join(frames, f"{i:03d}.png"))
    subprocess.run([FF, "-y", "-loglevel", "error", "-framerate", "30", "-i", os.path.join(frames, "%03d.png"), "-vf", "fade=in:0:5,format=yuv420p", "-c:v", "libx264", "-crf", "17", "-an", out_mp4], check=True)
    print(out_mp4)


if __name__ == "__main__":
    main(*sys.argv[1:])
