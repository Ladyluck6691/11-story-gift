#!/usr/bin/env python3
"""Собирает storygift.html из index.html + css/styles.css + js/*.js.

Один файл без внешних зависимостей: его можно открыть двойным кликом,
положить на любой статический хостинг или отправить заказчику в мессенджер.
Единственный внешний ресурс — SDK Telegram (грузится с CDN, при его отсутствии
platform.js уходит в браузерный режим).

Запуск:  python3 build_standalone.py
"""
import base64
import pathlib

ROOT = pathlib.Path(__file__).parent
OUT = ROOT / "storygift.html"
JS_ORDER = ["platform.js", "data.js", "screens.js", "app.js"]

HEAD = """<!doctype html>
<html lang="ru" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1, user-scalable=no">
<meta name="theme-color" content="#0B1220">
<meta name="description" content="Подарок с сюжетом — персональная новогодняя сказка, где получатель сам выбирает путь и получает свой финал.">
<title>Подарок с сюжетом — StoryGift</title>

<!-- SDK Telegram Mini Apps. Если скрипт не загрузится (офлайн, двойной клик
     по файлу), platform.js уйдёт в браузерный режим. -->
<script src="https://telegram.org/js/telegram-web-app.js"></script>
"""

BODY = """</head>
<body>
<main id="app" class="app" aria-live="polite"></main>
<div id="sheet-root"></div>
<div id="toast" class="toast" role="status" hidden></div>

"""


def _inline_assets(text):
    for f in sorted((ROOT / 'assets').rglob('*')):
        if not f.is_file() or f.stat().st_size > 1500000:
            continue
        rel = f.relative_to(ROOT).as_posix()
        if rel not in text:
            continue
        e = f.suffix.lower()
        m = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml'}.get(e, 'application/octet-stream')
        text = text.replace(rel, 'data:' + m + ';base64,' + base64.b64encode(f.read_bytes()).decode())
    return text

def build() -> str:
    css = (ROOT / "css" / "styles.css").read_text(encoding="utf-8").rstrip("\n")
    parts = [HEAD, "<style>\n", css, "\n\n</style>\n", BODY]
    for name in JS_ORDER:
        js = (ROOT / "js" / name).read_text(encoding="utf-8").rstrip("\n")
        parts += ["<script>\n", js, "\n\n</script>\n"]
    parts.append("</body>\n</html>\n")
    return _inline_assets("".join(parts))


if __name__ == "__main__":
    html = build()
    OUT.write_text(html, encoding="utf-8")
    print("written:", OUT, len(html), "bytes")
