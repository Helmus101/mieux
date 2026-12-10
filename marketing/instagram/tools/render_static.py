"""Renders every static asset for days 1-5: day 2 carousel, day 4 stories, reel covers for days 1, 3, 5."""
import os
from PIL import Image, ImageDraw
from brand import (CREAM, FOREST, GREEN, ORANGE, WHITE, MUTED, ROOT, F, text_block, pill, price_tag, dots, wordmark)


def out(day, name):
    p = os.path.join(ROOT, day)
    os.makedirs(p, exist_ok=True)
    return os.path.join(p, name)


# ---------------- Day 2: carousel, 1080x1350 ----------------
CW, CH = 1080, 1350
M = 84


def frame(bg=CREAM, n=None, total=7, dark=False):
    img = Image.new("RGB", (CW, CH), bg)
    if bg == CREAM:
        dots(img)
    d = ImageDraw.Draw(img)
    wordmark(d, M, 70, 40, fill=WHITE if dark else FOREST, dot=ORANGE if bg == GREEN else GREEN)
    if n:
        f = F(28, 700, 100)
        t = f"{n}/{total}"
        d.text((CW - M - d.textlength(t, font=f), 78), t, font=f, fill=GREEN if dark else MUTED)
    return img, d


def slide_hook():
    img, d = frame()
    y = text_block(d, "Le prix sur l'étiquette ne dit pas *ce que vous payez.*", M, 330, F(104, 900, 108), FOREST, CW - 2 * M, lh=1.04)
    tag = price_tag("€ / kg", "le vrai prix", size=70, angle=-8)
    img.paste(tag, (CW - tag.width - 40, y + 30), tag)
    pill(d, "ENREGISTREZ  ·  SWIPE →", M, CH - 150, FOREST, WHITE, size=28)
    return img


def slide_point(n, kicker, title, body, sticker=None, ghost=None):
    img, d = frame(n=n)
    if ghost:
        fg = F(760, 900, 112)
        d.text((CW - d.textlength(ghost, font=fg) + 40, CH - 690), ghost, font=fg, fill=(229, 232, 223))
    pill(d, kicker, M, 230, ORANGE, WHITE, size=28)
    y = text_block(d, title, M, 340, F(84, 900, 104), FOREST, CW - 2 * M, lh=1.06)
    text_block(d, body, M, y + 40, F(40, 500, 100), (44, 62, 52), CW - 2 * M - 40, lh=1.34)
    if sticker:
        img.paste(sticker, (CW - sticker.width - 30, CH - sticker.height - 60), sticker)
    # ghost numeral for rhythm across the swipe
    return img


def slide_mieux():
    img, d = frame(bg=GREEN, n=6, dark=False)
    y = text_block(d, "Mieux fait le calcul.", M, 300, F(100, 900, 108), FOREST, CW - 2 * M, lh=1.04)
    steps = [("1", "Scannez le code-barres."), ("2", "Voyez le prix au kilo, quand il est connu."),
             ("3", "Prenez l'alternative la moins chère du même rayon.")]
    y += 50
    for num, txt in steps:
        d.ellipse([M, y, M + 72, y + 72], fill=FOREST)
        fn = F(40, 900, 100)
        d.text((M + 36 - d.textlength(num, font=fn) / 2, y + 12), num, font=fn, fill=GREEN)
        y = max(text_block(d, txt, M + 104, y + 8, F(44, 700, 100), FOREST, CW - 2 * M - 104, lh=1.2), y + 90) + 28
    text_block(d, "Prix inconnu ? Mieux le dit, au lieu d'en inventer un.", M, CH - 200, F(34, 600, 100), FOREST, CW - 2 * M, lh=1.3)
    return img


def slide_cta():
    img, d = frame(bg=FOREST, n=7, dark=True)
    y = text_block(d, "Chaque euro *compte.*", M, 380, F(120, 900, 110), WHITE, CW - 2 * M, lh=1.0, hl_fill=GREEN, hl_text=FOREST)
    y = text_block(d, "Gratuit. Sans compte. Sans installation.", M, y + 40, F(44, 600, 100), (200, 230, 215), CW - 2 * M)
    pill(d, "LIEN EN BIO", M, y + 50, GREEN, FOREST, size=36)
    text_block(d, "Enregistrez ce post pour vos prochaines courses.", M, CH - 170, F(32, 500, 100), (170, 205, 190), CW - 2 * M)
    return img


def day2():
    slides = [
        slide_hook(),
        slide_point(2, "LA RÈGLE", "Le seul chiffre qui compte : le *prix au kilo.*",
                    "Ou au litre. Il est écrit en petit sur l'étiquette du rayon, sous le grand prix. C'est lui qu'on compare.",
                    price_tag("€ / kg", None, bg=FOREST, size=60, angle=5)),
        slide_point(3, "PIÈGE N°1", "Le grand format n'est *pas toujours* moins cher.",
                    "Comparez au kilo, pas au paquet. Parfois, c'est le petit qui gagne.", ghost="1"),
        slide_point(4, "PIÈGE N°2", "La promo qui *change le format.*",
                    "Un lot ou un « +20 % offert » se vérifie au kilo, comme tout le reste.", ghost="2"),
        slide_point(5, "PIÈGE N°3", "Les conserves.",
                    "Comparez au poids net égoutté : c'est ce que vous mangez, pas le jus.", ghost="3"),
        slide_mieux(),
        slide_cta(),
    ]
    for i, s in enumerate(slides, 1):
        s.save(out("day-02", f"slide-{i}.png"))


# ---------------- Day 4: story sequence, 1080x1920 (safe zone y 250..1580) ----------------
SW, SH = 1080, 1920


def story(bg, kicker, title, foot=None, dark=True, title_y=470):
    img = Image.new("RGB", (SW, SH), bg)
    if bg == CREAM:
        dots(img)
    d = ImageDraw.Draw(img)
    fg = WHITE if dark else FOREST
    pill(d, kicker, 90, 300, ORANGE, WHITE, size=32)
    text_block(d, title, 90, title_y, F(92, 900, 106), fg, SW - 180, lh=1.05, hl_fill=GREEN, hl_text=FOREST)
    if foot:
        text_block(d, foot, 90, 1450, F(36, 600, 100), (190, 225, 210) if dark else (FOREST if bg == GREEN else MUTED), SW - 180)
    wordmark(d, 90, SH - 300, 48, fill=WHITE if dark else FOREST, dot=ORANGE if bg == GREEN else GREEN)
    return img


def day4():
    story(FOREST, "SONDAGE", "Au supermarché, vous regardez le *prix au kilo* ?").save(out("day-04", "story-1-sondage.png"))
    story(CREAM, "QUIZ", "Pour comparer deux paquets, quel prix faut-il regarder ?", dark=False).save(out("day-04", "story-2-quiz.png"))
    story(GREEN, "ESSAYEZ", "Scannez votre prochain produit.", foot="Gratuit · sans compte · prix au kilo et alternative la moins chère.",
          dark=False).save(out("day-04", "story-3-lien.png"))


# ---------------- Reel covers, 1080x1920 (grid crop keeps the middle 1080x1440) ----------------

def cover(day, kicker, title, tag=None, bg=CREAM):
    img = Image.new("RGB", (SW, SH), bg)
    if bg == CREAM:
        dots(img)
    d = ImageDraw.Draw(img)
    dark = bg == FOREST
    pill(d, kicker, 90, 420, ORANGE, WHITE, size=34)
    y = text_block(d, title, 90, 540, F(118, 900, 108), WHITE if dark else FOREST, SW - 180, lh=1.02,
                   hl_fill=GREEN, hl_text=FOREST)
    if tag:
        img.paste(tag, (SW - tag.width - 60, min(y + 30, 1300)), tag)
    wordmark(d, 90, 1530, 50, fill=WHITE if dark else FOREST)
    img.save(out(day, "cover.png"))


def covers():
    cover("day-01", "ON VÉRIFIE", "Le grand format est-il *vraiment* moins cher ?", price_tag("€ / kg ?", None, size=74, angle=-7))
    cover("day-03", "MES COURSES", "J'ai rescanné *mon panier.*", price_tag("moins cher ?", None, bg=FOREST, size=62, angle=6))
    cover("day-05", "MANIFESTE", "3 règles qu'on ne *contourne pas.*", bg=FOREST)


if __name__ == "__main__":
    day2()
    day4()
    covers()
    print("static assets rendered")
