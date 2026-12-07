import io, os, re
print('=== files ===')
for r, d, f in os.walk('.'):
    if r.count(os.sep) > 1 or 'node_modules' in r: continue
    for n in sorted(f):
        if n.lower().endswith(('.html', '.py')):
            p = os.path.join(r, n)
            print('%-42s %8d' % (p, os.path.getsize(p)))
print('=== assets/scenes ===')
sc = 'assets/scenes'
if os.path.isdir(sc):
    ws = sorted(x for x in os.listdir(sc) if x.lower().endswith('.webp'))
    print('webp count:', len(ws))
    for w in ws: print('  ', w)
else:
    print('NO assets/scenes FOLDER')
print('=== data.js scene images ===')
d = io.open('js/data.js', encoding='utf-8').read()
imgs = re.findall(r"img:\s*'([^']+)'", d)
print('img refs:', len(imgs), '| unique:', len(set(imgs)))
print(sorted(set(imgs)))
print('=== paths in data.js ===')
for i, l in enumerate(d.split('\n')):
    if re.search(r"^\s*(paths?|branch|route)\s*[:(]", l, re.I):
        print('  L%d %s' % (i + 1, l.strip()[:90]))
print('=== ../assets inside standalone html ===')
h = io.open('storygift.html', encoding='utf-8').read()
print('storygift.html ../assets refs:', h.count('../assets'))
print('storygift.html assets refs   :', h.count("'assets/"))
print('css inlined:', '<style>' in h)
