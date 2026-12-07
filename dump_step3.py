import io, re
d = io.open('js/data.js', encoding='utf-8').read()
dec = lambda s: re.sub(r'\\u([0-9A-Fa-f]{4})', lambda x: chr(int(x.group(1), 16)), s)

def blk(k):
    m = re.search(r'^\s*' + k + r'\s*:\s*\{', d, re.M)
    if not m:
        return None, None
    i, depth = m.end(), 1
    while i < len(d) and depth:
        depth += (d[i] == '{') - (d[i] == '}'); i += 1
    return d[m.end():i], d[:m.start()].count('\n') + 1

for k in ['merge2', 'b1b', 'c2', 'c3', 'merge3', 'GIFT_TREE', 'b3a', 'tree_star']:
    b, ln = blk(k)
    print('===== %s   (line %s) =====' % (k, ln))
    print(dec(b).strip()[:1000] if b else 'NET BLOKA')
    print()

print('===== values used in file =====')
for key in ['palette', 'slot', 'pill']:
    print(key, ':', sorted(set(re.findall(key + r":\s*'([^']+)'", d))))
print()
print('===== finales =====')
for k in ['FINALE', 'F1', 'F2', 'F3']:
    b, ln = blk(k)
    print('--- %s (line %s)' % (k, ln))
    print(dec(b).strip()[:700] if b else 'NET BLOKA')
print()
m = re.search(r'finaleMatrix', d)
print('--- finaleMatrix ---')
print(dec(d[m.start() - 120:m.start() + 900]) if m else 'NET')
