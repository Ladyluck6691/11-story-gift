import io, re
d = io.open('js/data.js', encoding='utf-8').read()

def blk(k):
    m = re.search(r'^\s*' + k + r'\s*:\s*\{', d, re.M)
    if not m:
        return None, None
    i, depth = m.end(), 1
    while i < len(d) and depth:
        depth += (d[i] == '{') - (d[i] == '}'); i += 1
    return d[m.end():i], d[:m.start()].count('\n') + 1

keys = []
for m in re.finditer(r'^[ \t]{2,8}([A-Za-z_][A-Za-z0-9_]*)\s*:\s*\{', d, re.M):
    k = m.group(1)
    if k not in keys:
        keys.append(k)

rows = []
for k in keys:
    b, ln = blk(k)
    if b is None:
        continue
    img = re.search(r"img:\s*'([^']+)'", b)
    nxt = re.search(r"next:\s*'([^']+)'", b)
    to  = re.findall(r"to:\s*'([^']+)'", b)
    subs = len(re.findall(r"\{\s*t:\s*\d", b))
    rows.append((ln, k, img.group(1) if img else '-', nxt.group(1) if nxt else '-',
                 ','.join(to) if to else '-', subs))

rows.sort()
print('%-5s %-14s %-14s %-12s %-24s %s' % ('line', 'key', 'img', 'next', 'to', 'subs'))
print('-' * 88)
for r in rows:
    print('%-5d %-14s %-14s %-12s %-24s %d' % r)

print()
m = re.search(r'finaleMatrix', d)
if m:
    seg = d[m.start():m.start() + 400]
    print('finaleMatrix keys:', re.findall(r'([A-Za-z_]+)\s*:\s*[\[{]', seg))
print('total keys:', len(rows))
