# -*- coding: utf-8 -*-
import io, pathlib
p = pathlib.Path('js/screens.js')
lines = io.open(p, encoding='utf-8', newline='').read().split('\n')
out = [l for l in lines if "{ label: 'нтересы'" not in l]
print('removed', len(lines) - len(out), 'line(s)')
io.open(p, 'w', encoding='utf-8', newline='').write('\n'.join(out))
import build_standalone
html = build_standalone.build()
io.open('storygift.html', 'w', encoding='utf-8', newline='').write(html)
print('html', len(html))
for l in out:
    if 'label:' in l and 'value:' in l:
        print('  row:', l.strip()[:90])
