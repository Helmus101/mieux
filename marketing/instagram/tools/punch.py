"""Camera moves on a finished 1080x1920 clip: eased push-ins and punch-ins on what matters, like a hand-made edit.

    python3 punch.py <in.mp4> <out.mp4> '[[t, zoom, cx, cy], ...]'
Keyframes: time (s), zoom (1 = none), centre of the view in output pixels. Between keyframes the move is eased (smoothstep).
"""
import json
import subprocess
import sys
import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()


def ease(k, key):
    """Piecewise smoothstep through the keyframes, as an ffmpeg expression of T (seconds)."""
    expr = str(k[-1][key])
    for (t0, *a), (t1, *b) in reversed(list(zip(k, k[1:]))):
        v0, v1 = a[key - 1], b[key - 1]
        u = f"((T-{t0})/{t1 - t0})"
        expr = f"if(lt(T,{t1}),{v0}+({v1 - v0})*{u}*{u}*(3-2*{u}),{expr})"
    return expr


def main(src, out, keys):
    k = json.loads(keys)
    z, cx, cy = (ease(k, i).replace("T", "(in/30)") for i in (1, 2, 3))
    # upscale x2 first so the zoom stays sharp and smooth
    vf = (f"scale=2160:3840:flags=lanczos,zoompan=z='{z}':x='2*({cx})-iw/zoom/2':y='2*({cy})-ih/zoom/2':d=1:s=1080x1920:fps=30,format=yuv420p")
    subprocess.run([FF, "-y", "-loglevel", "error", "-i", src, "-vf", vf, "-an", "-c:v", "libx264", "-crf", "17", "-preset", "medium", out], check=True)
    print(out)


if __name__ == "__main__":
    main(*sys.argv[1:])
