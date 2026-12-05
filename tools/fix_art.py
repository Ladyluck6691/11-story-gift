import os

APP = os.path.join("js", "app.js")
PATCHER = os.path.join("tools", "patch_images.py")

START = "        player.dataset.palette = s.palette || 'aurora';\n"
END = "        pillEl.textContent = s.pill || '';"

CLEAN = (
    "        if (s.img) {\n"
    "          artEl.textContent = '';\n"
    "          artEl.style.backgroundImage = \"url('assets/scenes/\" + s.img + \".webp')\";\n"
    "          artEl.classList.add('has-photo');\n"
    "        } else {\n"
    "          artEl.textContent = artFor(s);\n"
    "          artEl.style.backgroundImage = '';\n"
    "          artEl.classList.remove('has-photo');\n"
    "        }\n"
)

OLD_GUARD = '''    print("--- js/app.js ---")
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
'''

NEW_GUARD = '''    print("--- js/app.js ---")
    if "artEl.classList.add('has-photo')" in src:
        print("  already patched, nothing to do")
        return
    n = src.count(old)
    if n == 0:
        print("  WARN: anchor line not found, app.js untouched")
        return
    if n > 1:
        print("  WARN: anchor found", n, "times, app.js untouched")
        return
'''


def read(path):
    with open(path, "r", encoding="utf-8", newline="") as f:
        return f.read()


def write(path, text):
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(text)


def fix_app():
    print("--- js/app.js ---")
    src = read(APP)
    depth = src.count("if (s.img) {")
    if depth == 0:
        print("  WARN: img branch not found, app.js untouched")
        return
    if not (src.count(START) == 1 and src.count(END) == 1):
        print("  WARN: anchors not unique (start=%d, end=%d), app.js untouched"
              % (src.count(START), src.count(END)))
        return
    start = src.index(START) + len(START)
    end = src.index(END, start)
    src = src[:start] + CLEAN + src[end:]
    write(APP, src)
    before = depth
    after = read(APP).count("if (s.img) {")
    print("  img branches before: %d, after: %d" % (before, after))
    if after == 1:
        print("  OK: block is clean now")


def fix_patcher():
    print("--- tools/patch_images.py ---")
    if not os.path.exists(PATCHER):
        print("  WARN: patcher not found, skipped")
        return
    src = read(PATCHER)
    if OLD_GUARD not in src:
        if "if \"artEl.classList.add('has-photo')\" in src:\n        print(\"  already patched, nothing to do\")" in src:
            print("  already fixed, nothing to do")
        else:
            print("  WARN: guard block not recognised, skipped")
        return
    src = src.replace(OLD_GUARD, NEW_GUARD, 1)
    write(PATCHER, src)
    print("  OK: guard moved before the anchor search")


def main():
    if not os.path.exists(APP):
        print("ERROR: js/app.js not found. Run this from the project root.")
        return
    fix_app()
    fix_patcher()
    print("")
    print("Done.")


if __name__ == "__main__":
    main()
