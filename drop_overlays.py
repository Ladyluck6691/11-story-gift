import io
p = 'js/app.js'
t = io.open(p, encoding='utf-8', newline='').read()
lines = t.split('\n')
drop_keys = [
    'class="name-card"',
    'class="hud__pill"',
    "const pillEl =",
    "const nameCard =",
    "pillEl.textContent",
    "nameCard.querySelector",
    "nameCard.hidden = !s.nameCard",
    "nameCard.hidden = elapsed",
]
out, removed = [], []
for l in lines:
    if any(k in l for k in drop_keys):
        removed.append(l.strip()[:100])
        if 'nameCard.hidden = elapsed' in l:
            pass
        continue
    out.append(l)
print('removed', len(removed), 'line(s)')
for r in removed: print('  -', r)

t2 = '\n'.join(out)
# ?????? ??????????? ??? ??????, ???? ????????
C = '\u0421\u0432\u0438\u0442\u043e\u043a'   # "??????"
t2 = '\n'.join([l for l in t2.split('\n') if not (C in l and 'nameCard' not in l and '6' in l and l.strip().startswith('//'))])

io.open(p, 'w', encoding='utf-8', newline='').write(t2)
print('--- left refs ---')
for k in ['nameCard', 'pillEl', 'hud__pill']:
    print(k, t2.count(k))
print('--- hud block ---')
a = t2.index("'<div class=\"hud\">")
print(t2[a - 120:a + 320])
import build_standalone
html = build_standalone.build()
io.open('storygift.html', 'w', encoding='utf-8', newline='').write(html)
print('html', len(html))
