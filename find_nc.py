import io
t = io.open('js/app.js', encoding='utf-8').read().split('\n')
print('=== lines with nameCard / name-card ===')
for i, l in enumerate(t):
    if 'nameCard' in l or 'name-card' in l:
        print('L' + str(i + 1), l.strip()[:160])
print('=== context 275-300 ===')
for i in range(274, 300):
    print(i + 1, t[i][:160])
