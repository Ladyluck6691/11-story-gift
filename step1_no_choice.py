import io, re, os, shutil, time

bk = os.path.join(os.path.expanduser('~'), 'Desktop', '11-story-gift-' + time.strftime('%Y%m%d-%H%M'))
shutil.copytree('.', bk, ignore=shutil.ignore_patterns('.git', '__pycache__', '_trash_*'))
print('BACKUP:', bk)

p = 'js/data.js'
t = io.open(p, encoding='utf-8', newline='').read()

m = re.search(r"intro:\s*\{.{0,300}?next:\s*'([^']+)'", t, re.S)
print('intro.next BYLO:', m.group(1) if m else '?')

n = t.count("next: 'c1'")
t2 = t.replace("next: 'c1'", "next: 'b1a'")
print('zamenu c1->b1a:', n)

print("c1 ostalsya v fayle:", "id: 'c1'" in t2)
print("b1b ostalsya:", "id: 'b1b'" in t2 or "b1b:" in t2)

io.open(p, 'w', encoding='utf-8', newline='').write(t2)

m = re.search(r"intro:\s*\{.{0,300}?next:\s*'([^']+)'", t2, re.S)
print('intro.next POSLE:', m.group(1) if m else '?')

import build_standalone
html = build_standalone.build()
io.open('storygift.html', 'w', encoding='utf-8', newline='').write(html)
print('html:', len(html))
