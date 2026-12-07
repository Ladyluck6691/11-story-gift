import io
p = 'js/data.js'
s = io.open(p, encoding='utf-8', newline='').read()
FIN = '\u0444\u0438\u043d\u0430\u043b'          # ?????
TEN = '\u0447\u0435\u0442\u044b\u0440\u0435'    # ??????
TRN = '\u0442\u0440\u0438'                      # ???
out, n = [], 0
for l in s.split('\n'):
    if FIN in l.lower() and TEN in l:
        l = l.replace(TEN, TRN); n += 1
        print('fixed:', l.strip()[:100])
    out.append(l)
io.open(p, 'w', encoding='utf-8', newline='').write('\n'.join(out))
print('changed', n)

import build_standalone
html = build_standalone.build()
io.open('storygift.html', 'w', encoding='utf-8', newline='').write(html)
print('html', len(html))

s2 = io.open('js/data.js', encoding='utf-8').read()
bad = [l.strip()[:90] for l in s2.split('\n') if FIN in l.lower() and TEN in l]
print('left:', len(bad))
for b in bad: print(' ', b)
