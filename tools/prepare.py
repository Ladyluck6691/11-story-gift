import os
import json
import base64
from io import BytesIO
from PIL import Image

try:
    RESAMPLE = Image.Resampling.LANCZOS
except AttributeError:
    RESAMPLE = Image.LANCZOS

SRC = os.path.join("assets", "scenes", "src")
OUT = os.path.join("assets", "scenes")
LQIP_PATH = os.path.join("assets", "lqip.json")
TW, TH = 1080, 1920
SKIP = {"char-sheet"}
LIMIT_KB = 250


def cover(im, tw, th):
    sw, sh = im.size
    scale = max(tw / float(sw), th / float(sh))
    nw = max(tw, int(round(sw * scale)))
    nh = max(th, int(round(sh * scale)))
    im = im.resize((nw, nh), RESAMPLE)
    left = (nw - tw) // 2
    top = (nh - th) // 2
    return im.crop((left, top, left + tw, top + th))


def main():
    if not os.path.isdir(SRC):
        print("ERROR: folder not found:", SRC)
        return

    files = sorted(os.listdir(SRC))
    lqip = {}
    warn = []
    done = 0

    print("%-20s %-12s %8s" % ("file", "size", "KB"))
    print("-" * 44)

    for name in files:
        stem, ext = os.path.splitext(name)
        if ext.lower() not in (".jpg", ".jpeg", ".png", ".webp"):
            continue
        if stem.lower() in SKIP:
            continue

        src_path = os.path.join(SRC, name)
        try:
            im = Image.open(src_path)
            im = im.convert("RGB")
        except Exception as e:
            print("ERROR opening", name, ":", e)
            continue

        im = cover(im, TW, TH)
        key = stem.lower()
        out_path = os.path.join(OUT, key + ".webp")
        im.save(out_path, "WEBP", quality=72, method=6)

        kb = os.path.getsize(out_path) / 1024.0
        print("%-20s %-12s %8.1f" % (key + ".webp", "%dx%d" % (TW, TH), kb))

        if kb > LIMIT_KB:
            warn.append("%s  %.0f KB" % (key + ".webp", kb))

        small = im.resize((20, 36), RESAMPLE)
        buf = BytesIO()
        small.save(buf, "WEBP", quality=40)
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        lqip[key] = "data:image/webp;base64," + b64
        done += 1

    with open(LQIP_PATH, "w", encoding="utf-8") as f:
        json.dump(lqip, f, ensure_ascii=False, indent=1)

    print("-" * 44)
    if warn:
        print("WARN: too heavy (over %d KB):" % LIMIT_KB)
        for w in warn:
            print("   ", w)
    else:
        print("OK: all files under %d KB" % LIMIT_KB)
    print("Done. files processed:", done)
    print("lqip:", os.path.abspath(LQIP_PATH))


if __name__ == "__main__":
    main()

