"""Day 3 style: the app zoomed in tight on a dark canvas. Like phone_layout.py, but each segment picks which band of the screen to show.

    python3 phone_crop.py <recording.mp4> <out.mp4> "START-END[xSPEED]@Y" ...
Y is the top of the shown band in source pixels (the recording is 1170x2532); the band is 1499 px tall.
"""
import os
import re
import subprocess
import sys
import imageio_ffmpeg
from PIL import Image, ImageDraw
from brand import dark_bg, wordmark, WHITE, GREEN

FF = imageio_ffmpeg.get_ffmpeg_exe()
W, H = 1080, 1920
PW, PH = 960, 1230
X, Y0 = (W - PW) // 2, 420
BAND = round(1170 * PH / PW)


def main(src, out, *segs):
    tmp = out + ".assets"
    os.makedirs(tmp, exist_ok=True)
    bg = dark_bg().convert("RGBA")
    d = ImageDraw.Draw(bg)
    d.rounded_rectangle([X - 6, Y0 - 6, X + PW + 6, Y0 + PH + 6], radius=52, fill=(255, 255, 255, 255))
    wordmark(d, 470, 1740, size=56, fill=WHITE, dot=GREEN)
    bg.convert("RGB").save(f"{tmp}/bg.png")
    m = Image.new("L", (PW, PH), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, PW - 1, PH - 1], radius=46, fill=255)
    m.save(f"{tmp}/mask.png")
    parts, total, ins = [], 0.0, []
    for i, s in enumerate(segs):
        a, b, sp, y = re.fullmatch(r"([\d.]+)-([\d.]+)(?:x([\d.]+))?@(\d+)", s).groups()
        a, b, sp, y = float(a), float(b), float(sp or 1), int(y)
        total += (b - a) / sp
        # one input per segment (seeked on its own): segments out of time order would otherwise drop frames
        ins += ["-ss", f"{a}", "-to", f"{b}", "-i", src]
        parts.append(f"[{i}:v]setpts=(PTS-STARTPTS)/{sp},fps=30,crop=1170:{BAND}:0:{y}[s{i}]")
    n = len(segs)
    fc = ";".join(parts) + ";" + "".join(f"[s{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0,scale={PW}:{PH}:flags=lanczos,format=yuva420p[p];"
    fc += "[%d:v]format=gray[m];[p][m]alphamerge[pa];[%d:v][pa]overlay=%d:%d:shortest=1,format=yuv420p[v]" % (n, n + 1, X, Y0)
    subprocess.run([FF, "-y", "-loglevel", "error", *ins, "-framerate", "30", "-loop", "1", "-i", f"{tmp}/mask.png", "-framerate", "30", "-loop", "1", "-i", f"{tmp}/bg.png",
                    "-filter_complex", fc, "-map", "[v]", "-t", f"{total:.3f}", "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "17", out], check=True)
    print(out, f"{total:.2f}s")


if __name__ == "__main__":
    main(*sys.argv[1:])
