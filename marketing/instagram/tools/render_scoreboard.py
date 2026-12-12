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
        for f, t, y, fill in ((F(34, 800, 115), label, 650, soft), (F(250, 900, 95), q, 720, col), (F(36, 700, 105), "qualité sur 100", 1000, soft), (F(64, 900, 105), price, 1090, WHITE), (F(34, 700, 105), sub, 1180, soft)):
            w = d.textlength(t, font=f)
            d.text((cx - w / 2, y), t, font=f, fill=fill)
    f = F(34, 700, 105)
    t = "Données Mieux du 12/12/2026 · prix de départ estimé"
    d.text(((W - d.textlength(t, font=f)) / 2, 1500), t, font=f, fill=soft)
    wordmark(d, 60, 1680, size=64, fill=WHITE)
    img.convert("RGB").save(out_png)
    subprocess.run([FF, "-y", "-loglevel", "error", "-loop", "1", "-i", out_png, "-t", "2.4", "-vf", "fps=30,fade=in:0:6,format=yuv420p", "-c:v", "libx264", "-crf", "17", "-an", out_mp4], check=True)
    print(out_mp4)


if __name__ == "__main__":
    main(*sys.argv[1:])
