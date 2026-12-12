"""Put a phone screen recording on a branded 1080x1920 canvas: cut segments (optionally sped up), rounded phone on cream, caption band above.

    python3 phone_layout.py ../day-01/raw/screenrec.mp4 ../day-01/raw/phone.mp4 "8.4-10.4" "11.6-13.4" "13.4-16.0x2.5" ...

Each segment is START-END in source seconds, with an optional xSPEED. Output has no audio (screen recordings have none worth keeping).
"""
import re
import subprocess
import sys
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFilter
from brand import CREAM

FF = imageio_ffmpeg.get_ffmpeg_exe()
W, H = 1080, 1920
PH = 1560                       # phone height; the band above it (about 330 px) carries the captions
PW = round(PH * 1170 / 2532)    # iPhone recording ratio
X, Y = (W - PW) // 2, 330


def main(src, out, *segs):
    tmp = out + ".assets"
    import os
    os.makedirs(tmp, exist_ok=True)
    bg = Image.new("RGB", (W, H), CREAM)
    sh = Image.new("L", (W, H), 0)
    ImageDraw.Draw(sh).rounded_rectangle([X, Y + 14, X + PW, Y + PH + 14], radius=64, fill=70)
    bg.paste((20, 40, 30), mask=sh.filter(ImageFilter.GaussianBlur(26)))
    bg.save(f"{tmp}/bg.png")
    m = Image.new("L", (PW, PH), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, PW - 1, PH - 1], radius=60, fill=255)
    m.save(f"{tmp}/mask.png")

    parts, total = [], 0.0
    for i, s in enumerate(segs):
        a, b, sp = re.fullmatch(r"([\d.]+)-([\d.]+)(?:x([\d.]+))?", s).groups()
        a, b, sp = float(a), float(b), float(sp or 1)
        total += (b - a) / sp
        parts.append(f"[0:v]trim=start={a}:end={b},setpts=(PTS-STARTPTS)/{sp},fps=30[s{i}]")
    n = len(segs)
    fc = ";".join(parts) + ";" + "".join(f"[s{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0,scale={PW}:{PH}:flags=lanczos,format=yuva420p[p];"
    fc += "[1:v]format=gray[m];[p][m]alphamerge[pa];[2:v][pa]overlay=%d:%d:shortest=1,format=yuv420p[v]" % (X, Y)
    subprocess.run([FF, "-y", "-loglevel", "error", "-i", src, "-framerate", "30", "-loop", "1", "-i", f"{tmp}/mask.png", "-framerate", "30", "-loop", "1", "-i", f"{tmp}/bg.png",
                    "-filter_complex", fc, "-map", "[v]", "-t", f"{total:.3f}", "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "17", out], check=True)
    print(out, f"{total:.2f}s")


if __name__ == "__main__":
    main(*sys.argv[1:])
