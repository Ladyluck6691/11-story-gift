import io
p = 'css/styles.css'
s = io.open(p, encoding='utf-8', newline='').read()
MARK = 'greet photo: keep proportions'
RULE = """

/* """ + MARK + """ */
.greet-card__frame img{
  display:block!important;
  width:auto!important;
  max-width:100%!important;
  height:auto!important;
  max-height:70vh!important;
  object-fit:contain!important;
  object-position:center!important;
  margin:0 auto!important;
}
"""
if MARK in s:
    print('already patched')
else:
    io.open(p, 'w', encoding='utf-8', newline='').write(s + RULE)
    print('appended: css', len(s), '->', len(s) + len(RULE))
import build_standalone
html = build_standalone.build()
io.open('storygift.html', 'w', encoding='utf-8', newline='').write(html)
print('html', len(html))
