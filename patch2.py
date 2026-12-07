import io, pathlib
p = pathlib.Path('js/screens.js')
lines = io.open(p, encoding='utf-8', newline='').read().split('\n')
out = [l for l in lines if not ('traitLabels' in l and 'label:' in l)]
print('removed', len(lines) - len(out))
io.open(p, 'w', encoding='utf-8', newline='').write('\n'.join(out))

s = io.open(p, encoding='utf-8').read()
frag = s[s.index('SG.screens.details'):s.index('SG.screens.photo')]
print('--- details ---')
print(frag)
print('--- integrity ---')
print('title ok:', '\u041e\u0442 \u043a\u043e\u0433\u043e' in frag)
print('replacement chars:', frag.count('\ufffd'))
print('interest word left:', '\u0418\u043d\u0442\u0435\u0440\u0435\u0441\u044b' in s)
print('rows:', len([l for l in s.split('\n') if 'label:' in l and 'value:' in l]))
