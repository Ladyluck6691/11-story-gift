import io, re, os
d = io.open('js/data.js', encoding='utf-8').read()
dec = lambda s: re.sub(r'\\u([0-9A-Fa-f]{4})', lambda x: chr(int(x.group(1),16)), s)
def block(k):
    m = re.search(r"^\s*"+k+r"\s*:\s*\{", d, re.M)
    if not m: return ''
    i, depth = m.end(), 1
    while i < len(d) and depth:
        depth += (d[i]=='{') - (d[i]=='}'); i += 1
    return d[m.end():i]
for k in ['c1','b1a','b1b']:
    print('=====', k, '=====')
    print(dec(block(k))[:650])
    print()
used = set(re.findall(r"img:\s*'([^']+)'", d))
print('===== ????? ??? ????? =====')
for f in sorted(os.listdir('assets/scenes')):
    if f.endswith('.webp') and f[:-5] not in used:
        print(' ', f, os.path.getsize('assets/scenes/'+f))
