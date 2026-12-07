import io
s = io.open('js/screens.js', encoding='utf-8').read()
a = s.index('SG.screens.home')
b = s.index('SG.screens.name', a)
print('===== home =====')
print(s[a:b])
print('===== final refs =====')
for f in ['js/data.js', 'index.html', 'js/app.js']:
    try:
        t = io.open(f, encoding='utf-8').read()
    except Exception as e:
        print(f, 'skip'); continue
    for i, l in enumerate(t.split('\n')):
        if 'final' in l.lower():
            print(f, 'L' + str(i + 1), l.strip()[:120])
