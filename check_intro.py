import io, re
d = io.open('js/data.js', encoding='utf-8').read()
dec = lambda s: re.sub(r'\\u([0-9A-Fa-f]{4})', lambda x: chr(int(x.group(1), 16)), s)

def blk(k):
    m = re.search(r'^\s*' + k + r'\s*:\s*\{', d, re.M)
    if not m:
        return None
    i, depth = m.end(), 1
    while i < len(d) and depth:
        depth += (d[i] == '{') - (d[i] == '}'); i += 1
    return d[m.end():i]

b = blk('intro')
print('intro block found:', b is not None)
print('--- intro, decoded ---')
print('\n'.join(l[:120] for l in dec(b).strip().split('\n')))
print()
print('intro.next =', re.search(r"next:\s*'([^']+)'", b).group(1) if re.search(r"next:\s*'([^']+)'", b) else 'NO NEXT')
print('c1 exists  :', bool(re.search(r'^\s*c1\s*:\s*\{', d, re.M)))
print('b1b exists :', bool(re.search(r'^\s*b1b\s*:\s*\{', d, re.M)))
print()
print('--- chain from intro ---')
cur, seen = 'intro', []
while cur and cur not in seen and len(seen) < 20:
    seen.append(cur)
    body = blk(cur)
    if body is None:
        print('  no block:', cur); break
    img = re.search(r"img:\s*'([^']+)'", body)
    nx  = re.search(r"next:\s*'([^']+)'", body)
    to  = [dec(x) for x in re.findall(r"to:\s*'([^']+)'", body)]
    print('  %-10s img=%-13s next=%-10s to=%s' % (cur, img.group(1) if img else '-',
          nx.group(1) if nx else '-', to))
    cur = nx.group(1) if nx else None
print()
print('blocks in file:', len(re.findall(r'^\s{2,6}[A-Za-z_][A-Za-z0-9_]*\s*:\s*\{', d, re.M)))
