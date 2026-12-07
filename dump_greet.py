import io, re
css = io.open('css/styles.css', encoding='utf-8').read()
print('--- rules with greet ---')
for m in re.finditer(r'[^{}@]+\{[^{}]*\}', css):
    if 'greet' in m.group(0).split('{')[0]:
        print(' '.join(m.group(0).split())[:200]); print(' -')
print('--- generic img rules ---')
for m in re.finditer(r'[^{}@]+\{[^{}]*\}', css):
    sel = m.group(0).split('{')[0]
    if re.search(r'\bimg\b', sel):
        print(' '.join(m.group(0).split())[:200]); print(' -')
print('--- success markup ---')
s = io.open('js/screens.js', encoding='utf-8').read().split('\n')
for i in range(68, 100):
    print(i + 1, s[i][:150])
