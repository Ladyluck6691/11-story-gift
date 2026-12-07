import io, re, os
p = 'assets/scenes/hall.webp'
print('1) FILE on disk')
print('   exists:', os.path.exists(p), ' size:', os.path.getsize(p) // 1024, 'KB')
print()
d = io.open('js/data.js', encoding='utf-8').read()
print('2) SCENE in js/data.js')
print("   block 'hall : {' ...", bool(re.search(r'^\s*hall\s*:\s*\{', d, re.M)))
print("   any img: 'hall' ...", bool(re.search(r"img:\s*'hall'", d)))
print()
print('3) what points to hall')
for m in re.finditer(r"hall", d):
    ln = d[:m.start()].count('\n') + 1
    line = d.split('\n')[ln - 1].strip()[:100]
    print('   line %-5d %s' % (ln, line))
print()
print('4) every img: in file')
for m in re.finditer(r"img:\s*'([^']+)'", d):
    print('   ', m.group(1))
