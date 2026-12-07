import io, re, pathlib
FIN = '\u0444\u0438\u043d\u0430\u043b'   # "?????"
p = pathlib.Path('js/screens.js')
s = io.open(p, encoding='utf-8', newline='').read()
old = "'<li><b>4</b><span>"
new = "'<li><b>3</b><span>"
print('found', s.count(old))
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='').write(s)

print('--- stats now ---')
a = s.index('SG.screens.home'); b = s.index('SG.screens.name', a)
for l in s[a:b].split('\n'):
    if '<b>' in l:
        print(' ', l.strip())
print('--- other mentions ---')
for f in ['js/screens.js', 'js/data.js', 'js/app.js', 'index.html']:
    t = io.open(f, encoding='utf-8').read()
    for i, l in enumerate(t.split('\n')):
        if FIN in l.lower() and re.search(r'\d', l):
            print(f, 'L' + str(i + 1), l.strip()[:110])
print('--- declared finales ---')
d = io.open('js/data.js', encoding='utf-8').read()
print('count', len(re.findall(r"\bF\d:\s*\{", d)))
