import os
base = os.path.abspath('.')
sc = os.path.join(base, 'assets', 'scenes')
files = sorted(f for f in os.listdir(sc) if f.lower().endswith('.webp'))

cards = []
for f in files:
    p = os.path.join(sc, f).replace('\\', '/')
    kb = os.path.getsize(os.path.join(sc, f)) // 1024
    cards.append('<figure><img src="file:///' + p + '" loading="lazy">'
                 '<figcaption><b>' + f + '</b><span>' + str(kb) + ' KB</span></figcaption></figure>')

head = ('<!doctype html><html><meta charset="utf-8"><title>Scenes</title><style>'
        'body{background:#0e0e12;color:#f3e6c8;font:16px/1.4 system-ui;margin:0;padding:24px}'
        'h1{font-size:19px;margin:0 0 6px}'
        'p{color:#9a8f7a;margin:0 0 18px;font-size:14px}'
        '.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px}'
        'figure{margin:0;background:#1a1a22;border-radius:14px;overflow:hidden}'
        'img{width:100%;aspect-ratio:3/4;object-fit:cover;display:block;background:#000}'
        'figcaption{padding:8px 10px;display:flex;justify-content:space-between;gap:8px;font-size:13px}'
        'figcaption span{color:#9a8f7a}'
        '</style><h1>Scenes: ' + str(len(files)) + ' files</h1>'
        '<p>Click an image to open it full size</p><div class="g">')

html = head + '\n'.join(cards) + '</div></html>'
out = os.path.join(base, 'scenes-preview.html')
open(out, 'w', encoding='utf-8').write(html)
print('created:', out, os.path.getsize(out), 'bytes')
os.startfile(out)
os.startfile(sc)
