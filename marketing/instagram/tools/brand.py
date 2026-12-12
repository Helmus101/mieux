"""Mieux Instagram brand kit: palette and type from the web app (web/src/index.css, Archivo), drawing helpers."""
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)  # marketing/instagram
FONT = os.path.join(HERE, "fonts", "Archivo.ttf")  # OFL, same family the app loads

CREAM = (246, 246, 242)
FOREST = (31, 77, 58)
GREEN = (52, 211, 153)
ORANGE = (242, 107, 58)
WHITE = (255, 255, 255)
MUTED = (94, 110, 100)

_cache = {}


def F(size, wght=800, wdth=100):
    key = (size, wght, wdth)
    if key not in _cache:
        f = ImageFont.truetype(FONT, size)
        f.set_variation_by_axes([wght, wdth])  # axes: Weight, Width
        _cache[key] = f
    return _cache[key]


def wrap(draw, text, font, max_w):
    out = []
    for para in text.split("\n"):
        cur = ""
        for w in para.split(" "):
            t = (cur + " " + w).strip()
            if draw.textlength(t, font=font) <= max_w or not cur:
                cur = t
            else:
                out.append(cur)
                cur = w
        out.append(cur)
    return out


def text_block(draw, text, x, y, font, fill, max_w, lh=1.12, align="left", hl=None, hl_fill=GREEN, hl_text=None):
    """Draws wrapped text. Words wrapped in *stars* get a marker highlight. Returns the y after the block."""
    lines = wrap(draw, text, font, max_w)
    step = int(font.size * lh)
    for i, line in enumerate(lines):
        plain = line.replace("*", "")
        w = draw.textlength(plain, font=font)
        lx = x + (max_w - w) / 2 if align == "center" else x
        ly = y + i * step
        # marker highlight behind *starred* spans
        cx, on = lx, False
        for part in line.split("*"):
            pw = draw.textlength(part, font=font)
            if on and part:
                pad = font.size * 0.12
                draw.rectangle([cx - pad, ly + font.size * 0.08, cx + pw + pad, ly + font.size * 1.02], fill=hl_fill)
            cx += pw
            on = not on
        cx, on = lx, False
        for part in line.split("*"):
            draw.text((cx, ly), part, font=font, fill=(hl_text or fill) if on else fill)
            cx += draw.textlength(part, font=font)
            on = not on
    return y + len(lines) * step


def pill(draw, text, x, y, bg, fg, size=30, wght=800):
    f = F(size, wght, 110)
    w = draw.textlength(text, font=f)
    px, py = size * 0.75, size * 0.42
    h = size * 1.2 + 2 * py
    draw.rounded_rectangle([x, y, x + w + 2 * px, y + h], radius=int(h / 2), fill=bg)
    draw.text((x + px, y + py), text, font=f, fill=fg)
    return x + w + 2 * px


def price_tag(label, sub=None, bg=ORANGE, fg=WHITE, size=64, angle=-6):
    """A shelf-price-tag sticker (RGBA), rotated slightly. Text only: never a made-up price."""
    f, fs = F(size, 900, 112), F(int(size * 0.42), 700, 105)
    probe = ImageDraw.Draw(Image.new("RGBA", (10, 10)))
    w = max(probe.textlength(label, font=f), probe.textlength(sub or "", font=fs))
    h = size * 1.25 + (size * 0.6 if sub else 0)
    pad = size * 0.55
    W, H = int(w + pad * 2 + size * 0.7), int(h + pad * 1.4)
    img = Image.new("RGBA", (W + 40, H + 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    notch = size * 0.7
    d.polygon([(20 + notch, 20), (20 + W, 20), (20 + W, 20 + H), (20 + notch, 20 + H), (20, 20 + H / 2)], fill=bg)
    r = size * 0.13
    d.ellipse([20 + notch * 0.55 - r, 20 + H / 2 - r, 20 + notch * 0.55 + r, 20 + H / 2 + r], fill=CREAM)
    tx = 20 + notch + pad * 0.6
    d.text((tx, 20 + pad * 0.55), label, font=f, fill=fg)
    if sub:
        d.text((tx, 20 + pad * 0.55 + size * 1.2), sub, font=fs, fill=fg)
    return img.rotate(angle, expand=True, resample=Image.BICUBIC)


def dots(img, step=44, r=2, fill=(226, 229, 220)):
    d = ImageDraw.Draw(img)
    for yy in range(step // 2, img.size[1], step):
        for xx in range(step // 2, img.size[0], step):
            d.ellipse([xx - r, yy - r, xx + r, yy + r], fill=fill)


def wordmark(draw, x, y, size=44, fill=FOREST, dot=GREEN):
    f = F(size, 900, 112)
    draw.text((x, y), "Mieux", font=f, fill=fill)
    w = draw.textlength("Mieux", font=f)
    r = size * 0.13
    draw.ellipse([x + w + r * 0.8, y + size * 0.78 - r, x + w + r * 2.8, y + size * 0.78 + r], fill=dot)
    return x + w + r * 3


def caption_png(text, out, W=1080, H=1920, y_center=0.70, size=68):
    """Reel caption: bold white on a forest band, inside Instagram's safe zone (clear of the bottom UI)."""
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    f = F(size, 850, 100)
    lines = wrap(d, text, f, W - 200)
    step = int(size * 1.22)
    y = int(H * y_center) - step * len(lines) // 2
    for i, line in enumerate(lines):
        plain = line.replace("*", "")
        w = d.textlength(plain, font=f)
        x = (W - w) / 2
        ly = y + i * step
        d.rounded_rectangle([x - 26, ly - 10, x + w + 26, ly + size * 1.1], radius=16, fill=(31, 77, 58, 235))
        cx, on = x, False
        for part in line.split("*"):
            d.text((cx, ly), part, font=f, fill=GREEN if on else WHITE)
            cx += d.textlength(part, font=f)
            on = not on
    img.save(out)
    return out


# ---------------- "Verdict" style (day 3): dark canvas, plain bold type, orange highlights, no pills ----------------
DARK = (12, 30, 23)


def dark_bg(W=1080, H=1920):
    """Deep green gradient with a soft glow behind the phone."""
    img = Image.new("RGB", (W, H), DARK)
    px = img.load()
    for y in range(H):
        t = y / H
        c = (int(12 + 22 * t), int(30 + 50 * t), int(23 + 38 * t))
        for x in range(W):
            px[x, y] = c
    glow = Image.new("RGB", (W, H), (0, 0, 0))
    ImageDraw.Draw(glow).ellipse([W * 0.05, H * 0.28, W * 0.95, H * 0.80], fill=(20, 70, 50))
    from PIL import ImageFilter
    glow = glow.filter(ImageFilter.GaussianBlur(160))
    from PIL import ImageChops
    return ImageChops.add(img, glow)


def caption_verdict_png(text, out, W=1080, H=1920, y_center=0.115, size=88, note=False):
    """Plain white caption with a dark outline; *starred* words in orange. note=True: small muted line instead."""
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    f = F(size, 900 if not note else 700, 100)
    lines = wrap(d, text, f, W - 120)
    step = int(size * 1.1)
    y = int(H * y_center) - step * len(lines) // 2
    for i, line in enumerate(lines):
        plain = line.replace("*", "")
        w = d.textlength(plain, font=f)
        cx, ly = (W - w) / 2, y + i * step
        on, parts = False, line.split("*")
        for part in parts:
            col = (ORANGE if on else WHITE) if not note else (190, 205, 196)
            if not note:
                for dx, dy in ((-4, 4), (4, 4), (0, 6), (-3, 0), (3, 0)):
                    d.text((cx + dx, ly + dy), part, font=f, fill=(0, 0, 0, 170))
            d.text((cx, ly), part, font=f, fill=col)
            cx += d.textlength(part, font=f)
            on = not on
    img.save(out)
    return out
