import io
P = 'js/screens.js'
s = io.open(P, encoding='utf-8', newline='').read()

NEW = {
  "'<h1>": "'<h1>\u041e\u0442 \u043a\u043e\u0433\u043e \u043f\u043e\u0437\u0434\u0440\u0430\u0432\u043b\u0435\u043d\u0438\u0435?</h1>' +",
  "'<p class=\"muted\">": "'<p class=\"muted\">\u041c\u0430\u043c\u0430, \u043f\u0430\u043f\u0430, \u0431\u0430\u0431\u0443\u0448\u043a\u0430, \u0434\u0435\u0434\u0443\u0448\u043a\u0430 \u2014 \u043a\u0430\u043a \u043f\u043e\u0434\u043f\u0438\u0441\u0430\u0442\u044c \u043f\u043e\u0434\u0430\u0440\u043e\u043a.</p>' +",
  "'<span>": "'<span>\u041f\u043e\u0434\u043f\u0438\u0441\u044c \u043f\u043e\u0434 \u043f\u043e\u0434\u0430\u0440\u043a\u043e\u043c</span>' +",
  "placeholder=": "'<input id=\"sender\" type=\"text\" placeholder=\"\u041c\u0430\u043c\u0430 \u0438 \u043f\u0430\u043f\u0430\" maxlength=\"24\" ' +",
  "nextLabel(": "'<button class=\"btn\" type=\"button\" data-next>' + nextLabel('\u0414\u0430\u043b\u044c\u0448\u0435') + '</button>' +",
}

lines = s.split('\n')
a = next(i for i, l in enumerate(lines) if 'SG.screens.details' in l)
b = next(i for i, l in enumerate(lines) if i > a and 'SG.screens.photo' in l)
fixed = 0
for i in range(a, b):
    for key, new in NEW.items():
        if key in lines[i]:
            lines[i] = new
            fixed += 1
            break
print('fixed', fixed)
s2 = '\n'.join(lines)
io.open(P, 'w', encoding='utf-8', newline='').write(s2)

frag = s2[s2.index('SG.screens.details'):s2.index('SG.screens.photo')]
print(frag)
print('title ok:', '\u041e\u0442 \u043a\u043e\u0433\u043e' in frag)
print('bad chars:', s2.count('\ufffd'))
import build_standalone
html = build_standalone.build()
io.open('storygift.html', 'w', encoding='utf-8', newline='').write(html)
print('html', len(html))
