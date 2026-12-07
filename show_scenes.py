import os
sc = 'assets/scenes'
files = sorted(f for f in os.listdir(sc) if f.endswith('.webp'))
cards = []
for f in files:
    kb = os.path.getsize(os.path.join(sc, f)) // 1024
    cards.append(
        '<figure><img src="assets/scenes/%s" loading="lazy">'
        '<figcaption><b>%s</b><span>%d </span></figcaption></figure>' % (f, f, kb))
html = """<!doctype html><html lang="ru"><meta charset="utf-8">
<title>???? ??????</title>
<style>
 body{background:#0e0e12;color:#f3e6c8;font:16px/1.4 system-ui;margin:0;padding:24px}
 h1{font-size:20px;margin:0 0 18px}
 .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:16px}
 figure{margin:0;background:#1a1a22;border-radius:14px;overflow:hidden}
 img{width:100%;aspect-ratio:3/4;object-fit:cover;display:block;background:#000}
 figcaption{padding:8px 10px;display:flex;justify-content:space-between;gap:8px;font-size:14px}
 figcaption span{color:#9a8f7a;flex:0 0 auto}
</style>
<h1>?? ?????: %d ??????</h1><div class="g">%s</div></html>""" % (len(files), '\n'.join(cards))
open('scenes-preview.html', 'w', encoding='utf-8').write(html)
print('created scenes-preview.html', len(files), 'images')
os.startfile('scenes-preview.html')
