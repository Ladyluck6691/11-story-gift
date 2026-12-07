import os, sys, time, glob, subprocess

try:
    from PIL import Image
except ImportError:
    print('installing pillow...')
    subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', 'pillow'])
    from PIL import Image

dl = os.path.join(os.path.expanduser('~'), 'Downloads')
print('Downloads:', dl, os.path.isdir(dl))

exts = ('.jpg', '.jpeg', '.png', '.webp')
cands = []
for e in exts:
    for p in glob.glob(os.path.join(dl, '*' + e)) + glob.glob(os.path.join(dl, '*' + e.upper())):
        try:
            st = os.stat(p)
        except OSError:
            continue
        if st.st_size < 40000:
            continue
        cands.append((st.st_mtime, p, st.st_size))

cands.sort(reverse=True)
print()
print('--- fresh images in Downloads ---')
for m, p, s in cands[:12]:
    print('  %s  %7d KB  %s' % (time.strftime('%m-%d %H:%M', time.localtime(m)), s // 1024, os.path.basename(p)))

if not cands:
    print('NOTHING FOUND. Copy the image path manually and rerun with its name.')
    sys.exit()

src = cands[0][1]
print()
print('picked:', os.path.basename(src))

im = Image.open(src).convert('RGB')
print('size  :', im.size, 'ratio %.3f' % (im.size[0] / im.size[1]))

dst = os.path.join('assets', 'scenes', 'ride.webp')
im.save(dst, 'WEBP', quality=85, method=6)
print('saved :', dst, os.path.getsize(dst) // 1024, 'KB')
os.startfile(dst)
