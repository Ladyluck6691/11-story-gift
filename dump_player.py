import io
t = io.open('js/app.js', encoding='utf-8').read().split('\n')
print('=== app.js 195-300 ===')
for i in range(194, 300):
    print(i + 1, t[i][:165])
