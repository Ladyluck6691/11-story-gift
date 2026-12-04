import os
import re

DATA = os.path.join("js", "data.js")
APP = os.path.join("js", "app.js")
CSS = os.path.join("css", "styles.css")
SCENES = os.path.join("assets", "scenes")

CSS_MARKER = "/* --- scene illustrations --- */"

CSS_BLOCK = """

/* --- scene illustrations --- */
.stage__art.has-photo {
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  animation: none;
  filter: none;
  font-size: 0;
}
"""


def read(path):
    with open(path, "r", encoding="utf-8", newline="") as f:
        return f.read()


def write(path, text):
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(text)


def patch_data(keys):
    src = read(DATA)
    added = []
    skipped = []
    missing = []
    for key in keys:
        pat = re.compile(
            r"(\n[ \t]{2,8}" + re.escape(key) + r"[ \t]*:[ \t]*\{)",
            re.IGNORECASE,
        )
        m = pat.search(src)
        if not m:
            missing.append(key)
            continue
        tail = src[m.end():m.end() + 220]
        if re.search(r"\bimg\s*:", tail):
            skipped.append(key)
            continue
        src = src[:m.end()] + " img: '" + key.lower() + "'," + src[m.end():]
        added.append(key)
    write(DATA, src)
    print("--- js/data.js ---")
    print("  added img field:", ", ".join(added) if added else "none")
    if skipped:
        print("  already had img:", ", ".join(skipped))
    if missing:
        print("  WARN scene not found:", ", ".join(missing))


def patch_app():
    src = read(APP)
    old = "artEl.textContent = artFor(s);"
    new = (
        "if (s.img) {\n"
        "          artEl.textContent = '';\n"
        "          artEl.style.backgroundImage = \"url('assets/scenes/\" + s.img + \".webp')\";\n"
        "          artEl.classList.add('has-photo');\n"
        "        } else {\n"
        "          artEl.textContent = artFor(s);\n"
        "          artEl.style.backgroundImage = '';\n"
        "          artEl.classList.remove('has-photo');\n"
        "        }"
    )
    print("--- js/app.js ---")
    n = src.count(old)
    if n == 0:
        if "artEl.classList.add('has-photo')" in src:
            print("  already patched, nothing to do")
        else:
            print("  WARN: anchor line not found, app.js untouched")
        return
    if n > 1:
        print("  WARN: anchor found", n, "times, app.js untouched")
        return
    src = src.replace(old, new, 1)
    write(APP, src)
    print("  patched line 254 -> img branch")


def patch_css():
    src = read(CSS)
    print("--- css/styles.css ---")
    if CSS_MARKER in src:
        print("  already patched, nothing to do")
        return
    write(CSS, src.rstrip() + "\n" + CSS_BLOCK)
    print("  appended .stage__art.has-photo rules")


def main():
    if not os.path.isdir(SCENES):
        print("ERROR: folder not found:", SCENES)
        return
    keys = sorted(
        os.path.splitext(f)[0]
        for f in os.listdir(SCENES)
        if f.lower().endswith(".webp")
    )
    print("found illustrations:", ", ".join(keys) if keys else "none")
    print("")
    if keys:
        patch_data(keys)
    patch_app()
    patch_css()
    print("")
    print("Done.")


if __name__ == "__main__":
    main()
