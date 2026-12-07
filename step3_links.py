# -*- coding: utf-8 -*-
# Step 3: rebuild the chain
#   merge2 (tower) -> b1b (porch) -> hall (Ded Moroz with the bag) -> c3 (gift)
#   -> b3a/b3b/b3c -> merge3 (troika) -> ride (sleigh ride) -> FINALE
# Console output is ASCII only. The script aborts without touching anything
# if the file does not look the way it expects.

import io
import os
import re
import sys
import shutil
import time

DP = 'js/data.js'
SP = 'js/screens.js'

def fail(msg):
    print('')
    print('ABORT: ' + msg)
    print('Nothing was changed. js/data.js is intact.')
    sys.exit(1)

if not os.path.exists(DP):
    fail('js/data.js not found. Run this from the project folder.')
if not os.path.exists(SP):
    fail('js/screens.js not found. Run this from the project folder.')

d = io.open(DP, encoding='utf-8').read()

def span(k):
    m = re.search(r'^\s*' + k + r'\s*:\s*\{', d, re.M)
    if not m:
        return None
    i, depth = m.end(), 1
    while i < len(d) and depth:
        c = d[i]
        if c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
        i += 1
    return (m.start(), i)

def esc(s):
    out = []
    for ch in s:
        o = ord(ch)
        if o < 128:
            out.append(ch)
        elif o <= 0xFFFF:
            out.append('\\u%04X' % o)
        else:
            o -= 0x10000
            out.append('\\u%04X\\u%04X' % (0xD800 + (o >> 10), 0xDC00 + (o & 0x3FF)))
    return ''.join(out)

def hexpat(h):
    out = ''
    for c in h:
        if c.isalpha():
            out += '[' + c.upper() + c.lower() + ']'
        else:
            out += c
    return out

def pattern_of(s):
    parts = []
    for ch in s:
        o = ord(ch)
        if o < 128:
            parts.append(re.escape(ch))
        elif o <= 0xFFFF:
            parts.append(r'\\u' + hexpat('%04x' % o))
        else:
            o -= 0x10000
            parts.append(r'\\u' + hexpat('%04x' % (0xD800 + (o >> 10)))
                         + r'\\u' + hexpat('%04x' % (0xDC00 + (o & 0x3FF))))
    return ''.join(parts)

# ---------------- 1. sanity check ----------------
s, e = span('c3') or (None, None)
if s is None:
    fail("choice block 'c3' not found")
seg = d[s:e]

def array_after(text, key):
    m = re.search(key + r'\s*:\s*\[', text)
    if not m:
        return ''
    i, depth = m.end(), 1
    while i < len(text) and depth:
        if text[i] == '[':
            depth += 1
        elif text[i] == ']':
            depth -= 1
        i += 1
    return text[m.end():i]

opts = array_after(seg, 'options')
ids = re.findall(r"id:\s*'([^']+)'", opts)
tos = re.findall(r"to:\s*'([^']+)'", opts)
print('c3 ids :', ids)
print('c3 to  :', tos)
if ids != ['star', 'bell', 'ginger'] or tos != ['b3a', 'b3b', 'b3c']:
    fail('c3 options are not star/bell/ginger -> b3a/b3b/b3c')

for k in ('merge2', 'b1b', 'merge3'):
    if span(k) is None:
        fail("scene block '%s' not found" % k)

# ---------------- 2. backup ----------------
bk = 'backup_before_step3_' + time.strftime('%Y%m%d-%H%M%S')
os.makedirs(bk, exist_ok=True)
shutil.copy2(DP, os.path.join(bk, 'data.js'))
shutil.copy2(SP, os.path.join(bk, 'screens.js'))
print('backup :', bk)

# ---------------- 3. edits ----------------
report = []

def sub_block(k, target, repl, required=True, label=''):
    global d
    s, e = span(k)
    if s is None:
        fail("scene block '%s' disappeared" % k)
    body = d[s:e]
    pat = pattern_of(target)
    hits = list(re.finditer(pat, body))
    if len(hits) != 1:
        if required:
            fail('%s: %d matches for target (expected 1)' % (k, len(hits)))
        print('SKIP  : %-34s not found, left as is' % (label or k))
        return False
    m = hits[0]
    body = body[:m.start()] + repl + body[m.end():]
    d = d[:s] + body + d[e:]
    print('OK    : %-34s %s' % (label or k, k))
    return True

def plain_sub(old, new, label, required=True):
    global d
    n = d.count(old)
    if n != 1:
        if required:
            fail('%s: %d matches (expected 1)' % (label, n))
        print('SKIP  : %-34s %d matches' % (label, n))
        return False
    d = d.replace(old, new, 1)
    print('OK    : %-34s global' % label)
    return True

# tower -> porch
sub_block('merge2', "next: 'c3'", "next: 'b1b'", True, 'tower goes to porch')
# tower subtitle no longer invites to pick a gift
sub_block('merge2',
          '\u041e\u0441\u0442\u0430\u043b\u043e\u0441\u044c \u0432\u044b\u0431\u0440\u0430\u0442\u044c \u043f\u043e\u0434\u0430\u0440\u043e\u043a, {name}. \u0422\u043e\u043b\u044c\u043a\u043e \u043e\u0434\u0438\u043d.',
          esc('\u0417\u0430\u0445\u043e\u0434\u0438, {name}. \u0422\u0435\u0431\u044f \u0443\u0436\u0435 \u0436\u0434\u0443\u0442.'),
          False, 'tower subtitle')
# porch -> hall, not back to the forest
sub_block('b1b', "next: 'merge1'", "next: 'hall'", True, 'porch goes to hall')
# porch phrase: no longer "you stayed"
sub_block('b1b',
          '\u0422\u044b \u043e\u0441\u0442\u0430\u043b[\u0441\u044f|\u0430\u0441\u044c] \u043d\u0430 \u043a\u0440\u044b\u043b\u044c\u0446\u0435',
          esc('\u0422\u044b \u0441\u0442\u043e\u0438\u0448\u044c \u043d\u0430 \u043a\u0440\u044b\u043b\u044c\u0446\u0435'),
          False, 'porch phrase')
# troika -> sleigh ride
plain_sub("next: 'GIFT_TREE'", "next: 'ride'", 'troika goes to ride', True)

# ---------------- 4. new scene: hall ----------------
hall = (
    "\n    hall: { img: 'hall', art: '" + esc('\U0001F381') + "', slot: 'home', palette: 'castle', "
    "pill: '" + esc('\u041c\u0435\u0448\u043e\u043a') + "', duration: 8,\n"
    "      subs: [\n"
    "        { t: 0, text: '" + esc('\u0412 \u0441\u0435\u043d\u044f\u0445 \u0442\u0435\u043f\u043b\u043e, \u0438 \u0414\u0435\u0434 \u041c\u043e\u0440\u043e\u0437 \u0443\u0436\u0435 \u0440\u0430\u0437\u0432\u044f\u0437\u044b\u0432\u0430\u0435\u0442 \u043c\u0435\u0448\u043e\u043a.') + "' },\n"
    "        { t: 4, text: '" + esc('\u00ab\u041d\u0443 \u0447\u0442\u043e, {name}, \u0432\u044b\u0431\u0438\u0440\u0430\u0439, \u0447\u0435\u043c \u0451\u043b\u043a\u0443 \u043d\u0430\u0440\u044f\u0436\u0430\u0442\u044c. \u0422\u043e\u043b\u044c\u043a\u043e \u043e\u0434\u0438\u043d \u043f\u043e\u0434\u0430\u0440\u043e\u043a.\u00bb') + "' }\n"
    "      ],\n"
    "      next: 'c3'\n"
    "    },"
)

# ---------------- 5. new scene: ride ----------------
ride = (
    "\n    ride: { img: 'ride', art: '" + esc('\U0001F6F7') + "', palette: 'aurora', "
    "pill: '" + esc('\u0422\u0440\u043e\u0439\u043a\u0430') + "', duration: 9,\n"
    "      subs: [\n"
    "        { t: 0, text: '" + esc('\u0422\u0440\u043e\u0439\u043a\u0430 \u0431\u0435\u043b\u044b\u0445 \u043b\u043e\u0448\u0430\u0434\u0435\u0439 \u043d\u0435\u0441\u0451\u0442 \u0441\u0430\u043d\u0438 \u0441\u043a\u0432\u043e\u0437\u044c \u043d\u043e\u0447\u043d\u043e\u0439 \u043b\u0435\u0441.') + "' },\n"
    "        { t: 4, text: '" + esc('\u041a\u043e\u043b\u043e\u043a\u043e\u043b\u044c\u0447\u0438\u043a\u0438 \u0437\u0432\u0435\u043d\u044f\u0442, \u0438 \u0432\u043f\u0435\u0440\u0435\u0434\u0438 \u0443\u0436\u0435 \u0432\u0438\u0434\u043d\u0430 \u043f\u043e\u043b\u044f\u043d\u0430 \u0441 \u0451\u043b\u043a\u043e\u0439.') + "' }\n"
    "      ],\n"
    "      next: 'FINALE'\n"
    "    },"
)

def insert_after(k, block):
    global d
    s, e = span(k)
    if s is None:
        fail("cannot insert after '%s': block not found" % k)
    j = e
    while j < len(d) and d[j] in ' \t\r\n':
        j += 1
    if j >= len(d):
        fail("cannot insert after '%s': unexpected end of file" % k)
    if d[j] == ',':
        d = d[:j + 1] + block + d[j + 1:]
    elif d[j] == '}':
        tail = d[e:j]
        d = d[:e] + block[:-1] + tail + d[j:]
    else:
        fail("cannot insert after '%s': found %r" % (k, d[j]))
    print('OK    : insert new scene after %-14s' % k)

insert_after('b1b', hall)
insert_after('merge3', ride)

io.open(DP, 'w', encoding='utf-8', newline='').write(d)

# ---------------- 6. report ----------------
def nxt(k):
    sp = span(k)
    if sp is None:
        return None
    s, e = sp
    m = re.search(r"next:\s*'([^']+)'", d[s:e])
    return m.group(1) if m else '-'

print('')
print('CHAIN after patch:')
for k in ['intro', 'b1a', 'merge1', 'b2', 'b2a', 'merge2', 'b1b', 'hall', 'c3',
          'b3a', 'b3b', 'b3c', 'merge3', 'ride']:
    v = nxt(k)
    print('   %-8s -> %s' % (k, v if v else 'MISSING'))

print('')
print('hall block :', span('hall') is not None)
print('ride block :', span('ride') is not None)
print('data.js    :', len(d), 'chars')

try:
    import build_standalone
    html = build_standalone.build()
    io.open('storygift.html', 'w', encoding='utf-8', newline='').write(html)
    print('rebuilt    : storygift.html', len(html), 'chars')
except Exception as ex:
    print('WARNING: html rebuild failed:', ex)
    print('data.js is saved. Rebuild later with your usual command.')

print('')
print('DONE. Open storygift.html with Ctrl+Shift+R.')
