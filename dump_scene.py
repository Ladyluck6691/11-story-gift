import io, glob, re
TEREM = '\u0422\u0415\u0420\u0415\u041c'
ETO   = '\u042d\u0422\u041e \u0422\u0415\u0411\u0415'
print('=== markup ===')
for f in sorted(glob.glob('js/*.js')) + ['index.html']:
    try:
        t = io.open(f, encoding='utf-8').read()
    except Exception:
        continue
    for i, l in enumerate(t.split('\n')):
        if TEREM in l or ETO in l or ('stage' in l.lower() and 'class=' in l):
            print(f, 'L' + str(i + 1), l.strip()[:160])
print('=== css ===')
css = io.open('css/styles.css', encoding='utf-8').read()
for m in re.finditer(r'[^{}@]+\{[^{}]*\}', css):
    sel = m.group(0).split('{')[0]
    if re.search(r'stage|scene|badge|to-you|play|label', sel, re.I):
        print(' '.join(m.group(0).split())[:200]); print(' -')
