import io, glob, os
print('--- js files ---')
for p in sorted(glob.glob('js/*.js')):
    print('  %-24s %7d B' % (p, os.path.getsize(p)))
pats = ['GIFT_TREE', 'finaleMatrix', 'FINALE', 'giftTree', 'tree_', 'choices']
for p in sorted(glob.glob('js/*.js')):
    txt = io.open(p, encoding='utf-8', errors='replace').read()
    lines = txt.split('\n')
    for k in pats:
        hits = [(i + 1, l.strip()) for i, l in enumerate(lines) if k in l]
        if not hits:
            continue
        print()
        print('=== %s  [%s]  %d hits (showing 12) ===' % (p, k, len(hits)))
        for n, l in hits[:12]:
            safe = l[:160].encode('ascii', 'replace').decode()
            print('  %-5d %s' % (n, safe))
