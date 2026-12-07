import io, os, re, glob, time
def ts(p): return time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(os.path.getmtime(p)))
print('=== mtimes (oldest first) ===')
fs = ['storygift.html','index.html','js/data.js','js/app.js','js/screens.js','css/styles.css'] + sorted(glob.glob('assets/scenes/*.webp'))
for m,p in sorted((os.path.getmtime(p), p) for p in fs if os.path.exists(p)):
    print(ts(p), '%9d' % os.path.getsize(p), p)
print()
print('=== story graph ===')
d = io.open('js/data.js', encoding='utf-8').read()
dec = lambda s: re.sub(r'\\u([0-9A-Fa-f]{4})', lambda x: chr(int(x.group(1),16)), s)
for m in re.finditer(r"^\s*([A-Za-z_]\w*)\s*:\s*\{", d, re.M):
    key, i, depth = m.group(1), m.end(), 1
    while i < len(d) and depth:
        depth += (d[i] == '{') - (d[i] == '}'); i += 1
    body = d[m.end():i]
    if not re.search(r'subs|art|img|options', body): continue
    img = re.search(r"img:\s*'([^']+)'", body)
    nx  = re.search(r"next:\s*'([^']+)'", body)
    to  = [dec(x) for x in re.findall(r"to:\s*'([^']+)'", body)]
    print('%-10s img=%-13s next=%-9s to=%s' % (key, img.group(1) if img else '-', nx.group(1) if nx else '-', to))
