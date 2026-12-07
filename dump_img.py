import io, re, glob
css = io.open('css/styles.css', encoding='utf-8').read()
print('===== css =====')
for m in re.finditer(r'[^{}]*\{[^{}]*\}', css):
    blk = m.group(0).strip()
    if re.search(r'object-fit|aspect-ratio|\.shot|photo|card__pic|\.frame', blk):
        print(' '.join(blk.split())[:240])
        print(' -')
print('===== img markup =====')
for f in sorted(glob.glob('js/*.js')):
    t = io.open(f, encoding='utf-8').read()
    for i, l in enumerate(t.split('\n')):
        if '<img' in l or 'photoSrc' in l:
            print(f, 'L' + str(i + 1), l.strip()[:140])
