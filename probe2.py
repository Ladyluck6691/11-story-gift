import io
def show(path, a, b):
    lines = io.open(path, encoding='utf-8', errors='replace').read().split('\n')
    print('=== %s  lines %d-%d ===' % (path, a, b))
    for i in range(a - 1, min(b, len(lines))):
        s = lines[i].rstrip()[:150].encode('ascii', 'replace').decode()
        print('%-5d %s' % (i + 1, s))
    print()

show('js/app.js', 315, 355)
show('js/screens.js', 880, 930)
show('js/screens.js', 930, 975)
