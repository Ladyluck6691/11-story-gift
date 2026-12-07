# -*- coding: utf-8 -*-
import io, re, pathlib
p = pathlib.Path('js/screens.js')
s = io.open(p, encoding='utf-8', newline='').read()
start = s.index('SG.screens.details = function () {')
end = s.index('  /* ================= S5.')
new = '''SG.screens.details = function () {
    const el = SG.h(
      '<section>' +
        topbar(stepLabel(2)).outerHTML +
        '<h1>т кого поздравление?</h1>' +
        '<p class="muted">ама, папа, бабушка, дедушка — как подписать подарок.</p>' +
        '<div class="spacer"></div>' +
        '<label class="field">' +
          '<span>одпись под подарком</span>' +
          '<input id="sender" type="text" placeholder="ама и папа" maxlength="24" ' +
            'autocomplete="off" value="' + esc(SG.state.sender) + '">' +
        '</label>' +
        '<button class="btn" type="button" data-next>' + nextLabel('альше') + '</button>' +
      '</section>'
    );

    const senderInput = el.querySelector('#sender');
    senderInput.addEventListener('input', function () {
      SG.state.sender = senderInput.value.trim();
    });

    function next() {
      SG.state.sender = senderInput.value.trim();
      SG.state.traits = [];
      if (saveAndReturn()) return;
      SG.app.go('photo');
    }

    el.querySelector('[data-next]').addEventListener('click', next);

    return { el: el, back: true };
  };

'''
io.open(p.with_suffix('.js.bak'), 'w', encoding='utf-8', newline='').write(s)
io.open(p, 'w', encoding='utf-8', newline='').write(s[:start] + new + s[end:])
print('patched, chars', len(s), '->', len(s[:start] + new + s[end:]))
for f in ['screens.js', 'app.js', 'data.js', 'platform.js']:
    t = io.open('js/' + f, encoding='utf-8').read()
    for m in re.finditer(r'traits', t):
        print(f, 'L' + str(t.count(chr(10), 0, m.start()) + 1))
