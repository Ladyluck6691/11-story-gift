import io
s = io.open('js/screens.js', encoding='utf-8').read()
a = s.index('SG.screens.photo')
b = s.index('SG.screens.greeting', a)
print(s[a:b])
