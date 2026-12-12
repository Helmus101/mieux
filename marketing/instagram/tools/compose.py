"""Edit filmed clips into a postable reel: 1080x1920, 30 fps, branded captions, original audio kept, end card appended.

    python3 compose.py ../day-01/timeline.json

timeline.json: {"clips": ["raw/1.mov", ...], "captions": [{"t0": 0, "t1": 2.5, "text": "..."}], "endcard": true}
Paths are relative to the timeline's folder. Caption times are on the joined clips, before the end card.
A caption still holding a {PLACEHOLDER} stops the render: every number shown must come from the real scan.
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import imageio_ffmpeg
from brand import HERE, GREEN, ORANGE, caption_png, caption_verdict_png

FF = imageio_ffmpeg.get_ffmpeg_exe()


def has_audio(path):
    r = subprocess.run([FF, "-hide_banner", "-i", path], capture_output=True, text=True)
    return "Audio:" in r.stderr


def duration(path):
    r = subprocess.run([FF, "-hide_banner", "-i", path], capture_output=True, text=True)
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r.stderr)
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


def main(timeline_path):
    base = os.path.dirname(os.path.abspath(timeline_path))
    tl = json.load(open(timeline_path))
    left = [c["text"] for c in tl.get("captions", []) if re.search(r"\{[A-Z_]+\}", c["text"])]
    if left:
        sys.exit("Fill these captions with the real values from the scan first:\n  " + "\n  ".join(left))
    clips = [os.path.join(base, c) for c in tl["clips"]]
    missing = [c for c in clips if not os.path.exists(c)]
    if missing:
        sys.exit("Missing clips: " + ", ".join(missing))
    if tl.get("endcard", True):
        clips.append(os.path.join(HERE, "endcard.mp4"))

    tmp = tempfile.mkdtemp(prefix="mieux-reel-")
    args, chains, n = [FF, "-y", "-loglevel", "error"], [], len(clips)
    for c in clips:
        args += ["-i", c]
    for i, c in enumerate(clips):
        chains.append(f"[{i}:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1,format=yuv420p[v{i}]")
        if has_audio(c):
            chains.append(f"[{i}:a]aresample=44100,aformat=channel_layouts=stereo[a{i}]")
        else:
            chains.append(f"anullsrc=r=44100:cl=stereo,atrim=0:{duration(c):.3f}[a{i}]")
    chains.append("".join(f"[v{i}][a{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=1[vc][ac]")

    last, k = "vc", n
    total = sum(duration(c) for c in clips)
    for j, cap in enumerate(tl.get("captions", [])):
        if cap.get("style") in ("verdict", "note"):
            png = caption_verdict_png(cap["text"], os.path.join(tmp, f"cap{j}.png"), y_center=cap.get("y", 0.115), size=cap.get("size", 88), note=cap["style"] == "note", accent=GREEN if cap.get("accent") == "green" else ORANGE)
        else:
            png = caption_png(cap["text"], os.path.join(tmp, f"cap{j}.png"), y_center=cap.get("y", 0.70), size=cap.get("size", 68))
        args += ["-loop", "1", "-t", f"{total:.2f}", "-i", png]
        t0, t1, d = cap["t0"], cap["t1"], 0.14
        if cap.get("pop", True) and t0 > 0.05 or cap.get("pop") is True:
            # fade in and slide up into place over 0.14 s: a caption that moves holds the eye better than one that just appears
            chains.append(f"[{k}:v]format=rgba,fade=t=in:st={t0}:d={d}:alpha=1[cp{j}]")
            chains.append(f"[{last}][cp{j}]overlay=0:'if(lt(t,{t0 + d}),({t0 + d}-t)*160,0)':enable='between(t,{t0},{t1})'[o{j}]")
        else:
            chains.append(f"[{last}][{k}:v]overlay=0:0:enable='between(t,{t0},{t1})'[o{j}]")
        last, k = f"o{j}", k + 1

    out = os.path.join(base, tl.get("out", "reel.mp4"))
    args += ["-filter_complex", ";".join(chains), "-map", f"[{last}]", "-map", "[ac]",
             "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-c:a", "aac", "-b:a", "160k",
             "-movflags", "+faststart", out]
    subprocess.run(args, check=True)
    print(out, f"{duration(out):.1f}s")


if __name__ == "__main__":
    main(sys.argv[1])
