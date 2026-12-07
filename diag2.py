import io, os, re, glob
print('=== what stray scripts touch ===')
for f in glob.glob('*.py') + glob.glob('tools/*.py'):
    if f in ('diag.py',): continue
    try: t = io.open(f, encoding='utf-8').read()
    except Exception: continue
    tgt = sorted(set(re.findall(r"['\"]([\w\-/]+\.(?:js|css|html))['\"]", t)))
    hits = len(re.findall(r'b3|finale|paths|branch|img:', t))
    if tgt: print('%-26s targets=%s  scene-refs=%d' % (f, tgt, hits))
print()
print('=== choice graph from data.js ===')
d = io.open('js/data.js', encoding='utf-8').read()
for m in re.finditer(r"^\s{2,6}([A-Za-z0-9_]+)\s*:\s*\{", d, re.M):
    pass
scenes = re.findall(r"(\b[A-Z][A-Z0-9_]{1,12}\b|'\w+')\s*:\s*\{\s*(?:[^}]{0,80})?art:", d)
print('scene-ish keys:', scenes[:40])
print()
nxt = re.findall(r"next:\s*'([^']+)'", d)
print('next targets:', nxt)
opts = re.findall(r"\{\s*(?:icon:\s*'[^']*'[, ]*)?(?:next|to)\s*:\s*'([^']+)'", d)
print('option targets:', opts)
print()
print('=== lines mentioning both branches ===')
for i, l in enumerate(d.split('\n')):
    if re.search(r'b2[abc]|b3[abc]|C1|C2|C3|branch', l):
        print('L%-4d %s' % (i + 1, l.strip()[:120]))
