/* screens.js — рендер экранов. Каждый экран возвращает { el, after?, back?, destroy? }.
   Навигация вызывается через SG.app.go('имя', params). */

(function (global) {
  'use strict';
  const SG = global.SG = global.SG || {};
  SG.screens = {};

  /* ---------- Мелкие помощники ---------- */

  function makeSnow(count) {
    let html = '';
    for (let i = 0; i < count; i++) {
      const left = Math.round(Math.random() * 100);
      const delay = (Math.random() * 6).toFixed(2);
      const dur = (6 + Math.random() * 5).toFixed(2);
      const size = (6 + Math.random() * 8).toFixed(0);
      html += '<span class="snowflake" style="left:' + left + '%;animation-delay:' + delay +
              's;animation-duration:' + dur + 's;font-size:' + size + 'px">❄</span>';
    }
    return html;
  }

  /* Экранирование пользовательского текста перед вставкой в разметку */
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* Первая буква заглавной — для подписи отправителя («мама» → «Мама») */
  function cap(str) {
    const t = String(str || '').trim();
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
  }

  /* ---------- Режим правки из сводки заказа ----------
     Пользователь нажал «карандаш» у строки заказа — открывается нужный шаг,
     но после «Сохранить» он возвращается в сводку, а не идёт по кругу
     через демо и тарифы. */
  function isEditing() { return !!SG.state.editing; }

  function nextLabel(def) { return isEditing() ? 'Сохранить' : (def || 'Дальше'); }

  function startEdit(screenId) {
    SG.state.editing = true;
    SG.state.editReturn = 'summary';
    SG.app.go(screenId);
  }

  /* true — если вернулись в сводку. false — обычный сценарий, идём дальше. */
  function saveAndReturn(fallback) {
    if (!isEditing()) return false;
    const target = SG.state.editReturn || fallback || 'summary';
    SG.state.editing = false;
    SG.state.editReturn = '';
    if (SG.app.backTo(target)) return true;
    SG.app.go(target);
    return true;
  }

  /* Карточка поздравления — общая для превью, финала и экрана «готово».
     finaleId передаётся только в финале: до прохождения пути ещё нет,
     а строчка wish привязана именно к концовке. */
  function greetCard(opts) {
    opts = opts || {};
    const name = cap(opts.name || 'друг');
    const vars = { name: name, sender: opts.sender || '', gender: SG.state.gender };
    if (opts.vars) { vars.likeLine = opts.vars.likeLine; vars.likeWish = opts.vars.likeWish; vars.about = opts.vars.about; }
    /* Сначала подстановка, потом экранирование: иначе имя из {name}
       попадает в разметку неэкранированным. */
    const body = esc(tpl(SG.greeting.current(), vars));
    const f = opts.finaleId && window.QUEST && QUEST.finales[opts.finaleId];
    const withPhoto = SG.state.photo && SG.state.photoSrc && opts.frame !== false;

    return '<div class="greet-card' + (opts.cls ? ' ' + opts.cls : '') + '">' +
      (withPhoto ? '<div class="greet-card__frame"><img src="' + SG.state.photoSrc + '" alt=""></div>' : '') +
      '<div class="greet-card__inner">' +
        '<span class="greet-card__label">Поздравление</span>' +
        '<h2 class="greet-card__title">С Новым годом, ' + esc(cap(name)) + '!</h2>' +
        '<p class="greet-card__body">' + body + '</p>' +
        (f ? '<p class="greet-card__wish">' + esc(tpl(f.wish, vars)) + '</p>' : '') +
        (opts.sender ? '<p class="greet-card__from">' + esc(cap(opts.sender)) + '</p>' : '') +
      '</div>' +
    '</div>';
  }

  /* mod = 'quiet' — для экранов-«витрин», где шапка не должна спорить с содержимым:
     маленькая стрелка без плашки и подпись разреженным капсом по центру. */
  function topbar(title, mod) {
    const el = SG.h(
      '<header class="topbar' + (mod ? ' topbar--' + mod : '') + '">' +
        '<button class="icon-btn" type="button" data-back aria-label="Назад">←</button>' +
        '<span class="topbar__title">' + title + '</span>' +
      '</header>'
    );
    el.querySelector('[data-back]').addEventListener('click', function () { SG.app.back(); });
    return el;
  }

  /* Подпись шага воронки заказа. M берём из FUNNEL в data.js — чтобы
     «Шаг N из M» не пришлось искать по четырём экранам при смене числа шагов. */
  function stepLabel(n) {
    const total = (typeof FUNNEL !== 'undefined' && FUNNEL.stepsTotal) || 4;
    return 'Шаг ' + n + ' из ' + total;
  }

  /* Шторка «Как это работает» */
  function openHowSheet() {
    const root = document.getElementById('sheet-root');
    root.innerHTML =
      '<div class="sheet-backdrop" data-close></div>' +
      '<div class="sheet" role="dialog" aria-label="Как это работает">' +
        '<h2>Как это работает</h2>' +
        '<ol class="how-list">' +
          '<li><b>Введите имя</b><span>Имя появится на волшебном свитке и прозвучит в сказке.</span></li>' +
          '<li><b>Ребёнок выбирает</b><span>В трёх местах сказка останавливается и ждёт решения.</span></li>' +
          '<li><b>Вы получаете ссылку</b><span>Отправьте её в мессенджер — работает в любом браузере.</span></li>' +
        '</ol>' +
        '<p class="muted">3–5 минут · 3 выбора · 4 финала · без подписки</p>' +
        '<button class="btn gold" data-close>Понятно</button>' +
      '</div>';

    const close = function () { root.innerHTML = ''; };
    root.querySelectorAll('[data-close]').forEach(function (b) {
      b.addEventListener('click', close);
    });
  }

  /* ================= S1. Витрина ================= */
  SG.screens.home = function () {
    const el = SG.h(
      '<section>' +
        '<div class="hero">' +
          '<div class="snow">' + makeSnow(16) + '</div>' +
          '<span class="badge">Новогодний квест</span>' +
          '<h1>Подарок с сюжетом</h1>' +
          '<p>Сказка, где {name} сам выбирает путь — и получает свой финал.</p>' +
          '<ul class="facts">' +
            '<li><b>30 сек</b><span>попробовать</span></li>' +
            '<li><b>3 мин</b><span>вся сказка</span></li>' +
            '<li><b>4</b><span>финала</span></li>' +
          '</ul>' +
        '</div>' +

        '<button class="btn" type="button" data-create>Создать поздравление</button>' +
        '<div class="spacer"></div>' +
        '<button class="btn secondary" type="button" data-how>Как это работает</button>' +
        '<div class="spacer"></div>' +

        '<button class="card demo-card" type="button" data-demo>' +
          '<span class="demo-card__art">🎬</span>' +
          '<span class="demo-card__body">' +
            '<b>Демо за 30 секунд</b>' +
            '<span class="muted small">Одна развилка — и сразу сюжет. Без имени, без оплаты</span>' +
          '</span>' +
          '<span class="demo-card__arrow">→</span>' +
        '</button>' +
      '</section>'
    );

    el.querySelector('.hero p').textContent =
      'Сказка, где ' + (cap(SG.state.name) || 'ребёнок') + ' сам выбирает путь — и получает свой финал.';

    el.querySelector('[data-create]').addEventListener('click', function () { SG.app.go('name'); });
    el.querySelector('[data-how]').addEventListener('click', openHowSheet);
    el.querySelector('[data-demo]').addEventListener('click', function () { SG.app.go('demo', { mode: 'intro' }); });

    return { el: el };
  };

  /* ================= S3. Имя получателя ================= */
  SG.screens.name = function () {
    const el = SG.h(
      '<section>' +
        topbar(stepLabel(1)).outerHTML +
        '<h1>Кого поздравляем?</h1>' +
        '<p class="muted">Имя появится на волшебном свитке и прозвучит в сказке.</p>' +
        '<div class="spacer"></div>' +
        '<label class="field">' +
          '<span>Имя получателя</span>' +
          '<input id="name-input" type="text" inputmode="text" autocomplete="off" ' +
                 'placeholder="Например, Маша" maxlength="24" value="">' +
        '</label>' +
        '<p class="error" id="name-error" hidden>Введите имя — хотя бы 2 буквы</p>' +
        '<div class="field field--plain">' +
          '<div class="seg" id="gender-seg" role="group" aria-label="Кто это">' +
            '<button class="seg__btn" type="button" data-gender="m">Мальчик</button>' +
            '<button class="seg__btn" type="button" data-gender="f">Девочка</button>' +
          '</div>' +
        '</div>' +
        '<label class="switch-row">' +
          '<input type="checkbox" id="rare-input">' +
          '<span>Редкое имя — Дед Мороз скажет общее приветствие</span>' +
        '</label>' +
        '<div class="card preview-line">' +
          '<span class="muted small">На свитке будет</span>' +
          '<b id="scroll-preview">—</b>' +
        '</div>' +
        '<button class="btn" type="button" data-next>' + nextLabel('Дальше') + '</button>' +
      '</section>'
    );

    const input = el.querySelector('#name-input');
    const rare = el.querySelector('#rare-input');
    const segBtns = el.querySelectorAll('[data-gender]');

    /* Род влияет только на окончания в тексте сказки. По умолчанию — мужской,
       чтобы не было пустого состояния, но выбор виден и меняется одним тапом. */
    SG.state.gender = SG.state.gender || 'm';
    function paintGender() {
      segBtns.forEach(function (b) {
        b.classList.toggle('active', b.dataset.gender === SG.state.gender);
      });
    }
    segBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        SG.state.gender = b.dataset.gender;
        paintGender();
        SG.platform.haptic('light');
      });
    });
    paintGender();
    const preview = el.querySelector('#scroll-preview');
    const err = el.querySelector('#name-error');

    input.value = SG.state.name || '';
    rare.checked = !!SG.state.rare;
    preview.textContent = SG.state.name || '—';

    input.addEventListener('input', function () {
      preview.textContent = input.value.trim() || '—';
      err.hidden = true;
      input.classList.remove('is-error');
    });

    el.querySelector('[data-next]').addEventListener('click', function () {
      const value = input.value.trim();
      if (value.length < 2) {
        err.hidden = false;
        input.classList.add('is-error');
        input.focus();
        return;
      }
      /* Имя храним с заглавной: оно идёт и в заголовки («Вот что откроет Маша»,
         «С Новым годом, Маша!»), и в текст сказки — «маша» там читается как опечатка. */
      SG.state.name = cap(value);
      SG.state.rare = rare.checked;
      SG.platform.haptic('light');
      if (saveAndReturn()) return;
      SG.app.go('details');
    });

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') el.querySelector('[data-next]').click();
    });

    return { el: el, back: true, after: function () { setTimeout(function () { input.focus(); }, 260); } };
  };

  /* ================= S4. Детали ================= */
  SG.screens.details = function () {
    const traits = window.TRAITS || [];
    const el = SG.h(
      '<section>' +
        topbar(stepLabel(2)).outerHTML +
        '<h1>Что любит ' + (cap(SG.state.name) || 'ребёнок') + '?</h1>' +
        '<p class="muted">Можно выбрать до двух — Дед Мороз упомянет их в сказке.</p>' +
        '<div class="chips" id="chips">' +
          traits.map(function (t) {
            const on = SG.state.traits.indexOf(t.id) !== -1 ? ' active' : '';
            return '<button class="chip' + on + '" type="button" data-trait="' + t.id + '">' +
              '<span class="chip__ico">' + (t.icon || '') + '</span>' + t.label + '</button>';
          }).join('') +
        '</div>' +
        '<div class="spacer"></div>' +
        '<label class="field">' +
          '<span>От кого поздравление (необязательно)</span>' +
          '<input id="sender" type="text" placeholder="Мама и папа" maxlength="24" ' +
            'autocomplete="off" value="' + esc(SG.state.sender) + '">' +
        '</label>' +
        '<button class="btn" type="button" data-next>' + nextLabel('Дальше') + '</button>' +
        '<div class="spacer"></div>' +
        '<button class="btn secondary" type="button" data-skip>Пропустить интересы</button>' +
      '</section>'
    );

    const chips = el.querySelectorAll('[data-trait]');
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        const t = chip.dataset.trait;
        const i = SG.state.traits.indexOf(t);
        if (i === -1) {
          if (SG.state.traits.length >= 2) {
            SG.toast('Можно выбрать не больше двух');
            return;
          }
          SG.state.traits.push(t);
          chip.classList.add('active');
        } else {
          SG.state.traits.splice(i, 1);
          chip.classList.remove('active');
        }
      });
    });

    const senderInput = el.querySelector('#sender');
    /* Пишем в состояние сразу, а не только по кнопке: иначе «Пропустить»
       или уход назад по стрелке съедали уже введённое «от кого». */
    senderInput.addEventListener('input', function () {
      SG.state.sender = senderInput.value.trim();
    });

    function next() {
      SG.state.sender = senderInput.value.trim();
      if (saveAndReturn()) return;
      SG.app.go('photo');
    }

    el.querySelector('[data-next]').addEventListener('click', next);
    el.querySelector('[data-skip]').addEventListener('click', function () {
      SG.state.traits = [];
      SG.state.sender = senderInput.value.trim();
      if (saveAndReturn()) return;
      SG.app.go('photo');
    });

    return { el: el, back: true };
  };

  /* ================= S5. Фото ================= */
  SG.screens.photo = function () {
    const el = SG.h(
      '<section>' +
        topbar(stepLabel(3)).outerHTML +
        '<h1>Добавим фото?</h1>' +
        '<p class="muted">Необязательно. Фото появится в волшебной рамке в финале сказки.</p>' +
        '<input type="file" id="photo-input" accept="image/*" hidden>' +
        '<button class="photo-slot" type="button" data-slot>' +
          '<span id="slot-empty">' +
            '<span class="photo-slot__icon">📷</span>' +
            '<b>Добавить фото</b>' +
          '</span>' +
          '<img id="slot-img" alt="Фото получателя" hidden>' +
        '</button>' +
        '<div class="spacer"></div>' +
        '<div class="row" id="photo-actions" hidden>' +
          '<button class="btn secondary" type="button" data-change>Заменить</button>' +
          '<button class="btn secondary" type="button" data-remove>Удалить</button>' +
        '</div>' +
        '<div class="card note">' +
          '<b>Что будет с фото</b>' +
          '<p class="muted small">Файл удаляется автоматически через 30 дней или сразу — по кнопке «Удалить». ' +
          'Мы не публикуем фото и не передаём его третьим лицам.</p>' +
        '</div>' +
        '<button class="btn" type="button" data-next>' + (SG.state.photo ? 'Дальше' : 'Дальше без фото') + '</button>' +
      '</section>'
    );

    const input = el.querySelector('#photo-input');
    const img = el.querySelector('#slot-img');
    const empty = el.querySelector('#slot-empty');
    const actions = el.querySelector('#photo-actions');
    const nextBtn = el.querySelector('[data-next]');

    function showPhoto(src) {
      img.src = src;
      img.hidden = false;
      empty.hidden = true;
      actions.hidden = false;
      SG.state.photo = true;
      SG.state.photoSrc = src;
      nextBtn.textContent = 'Дальше';
    }

    el.querySelector('[data-slot]').addEventListener('click', function () { input.click(); });
    el.querySelector('[data-change]').addEventListener('click', function (e) {
      e.stopPropagation();
      input.click();
    });
    el.querySelector('[data-remove]').addEventListener('click', function (e) {
      e.stopPropagation();
      img.hidden = true;
      img.removeAttribute('src');
      empty.hidden = false;
      actions.hidden = true;
      SG.state.photo = false;
      SG.state.photoSrc = '';
      nextBtn.textContent = 'Дальше без фото';
    });

    input.addEventListener('change', function () {
      const file = input.files && input.files[0];
      if (!file) return;
      if (file.size > 15 * 1024 * 1024) {
        SG.toast('Файл больше 15 МБ');
        return;
      }
      const reader = new FileReader();
      reader.onload = function (ev) { showPhoto(ev.target.result); };
      reader.readAsDataURL(file);
    });

    nextBtn.addEventListener('click', function () {
      if (saveAndReturn()) return;
      SG.app.go('greeting');
    });

    return { el: el, back: true };
  };

  /* ================= S5b. Поздравление =================
     Текст пишется до прохождения сказки, поэтому от пути он не зависит.
     Зависимую от концовки строчку (finales[F].wish) добавляет финал. */
  SG.screens.greeting = function () {
    const G = window.GREETING;
    const name = SG.state.name || 'ребёнок';
    const sender = (SG.state.sender || '').trim();

    function esc(str) {
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    /* Пресеты хранятся шаблонами: {name} и род [|а]. Пользователю показываем
       уже подставленный текст — иначе в поле и в превью торчат фигурные скобки. */
    function filled(str) {
      return tpl(str, { name: name, gender: SG.state.gender, sender: sender });
    }
    function presetText(tone) {
      return filled(G.presets[tone || SG.state.greetingTone] || G.presets[G.defaultTone] || '');
    }

    const tones = G.tones.map(function (t) {
      const on = SG.state.greetingTone === t.id ? ' active' : '';
      return '<button class="chip chip--tone' + on + '" type="button" data-tone="' + t.id + '">' +
        '<span class="chip__ico">' + t.icon + '</span>' + t.label + '</button>';
    }).join('');

    const saved = (SG.state.greeting || '').trim();
    const initial = saved ? filled(saved) : presetText();

    const el = SG.h(
      '<section>' +
        topbar(stepLabel(4)).outerHTML +
        '<h1>Пожелание для ' + esc(genName(name)) + '</h1>' +
        '<p class="muted">Это появится в самом конце, когда сказка закончится. Можно оставить готовый текст, можно написать своими словами.</p>' +
        (SG.theme() ? '<p class="muted small">Оформление: ' + SG.theme().art.forest + ' ' + SG.theme().label +
          ' — лес, дом и терем в сказке будут в этой теме.</p>' : '') +
        '<div class="chips chips--tones" id="tones">' + tones + '</div>' +
        '<label class="field field--area">' +
          '<span>Поздравление</span>' +
          '<textarea id="greet" rows="5" maxlength="' + G.maxLen + '">' + esc(initial) + '</textarea>' +
        '</label>' +
        '<div class="row row--between greet-meta">' +
          '<span class="counter" id="counter"></span>' +
          '<button class="linkbtn" type="button" data-reset>Готовый текст</button>' +
        '</div>' +
        '<div class="greet-card greet-card--preview" id="preview-card">' +
          '<div class="greet-card__inner">' +
            '<span class="greet-card__label">Так это увидит ' + esc(cap(name)) + '</span>' +
            '<h2 class="greet-card__title">С Новым годом, ' + esc(cap(name)) + '!</h2>' +
            '<p class="greet-card__body" id="pv-body"></p>' +
            '<p class="greet-card__wish">…а эту строчку сказка допишет сама — по тому пути, который выберет ' + esc(cap(name)) + '.</p>' +
            (sender ? '<p class="greet-card__from">' + esc(cap(sender)) + '</p>' : '') +
          '</div>' +
        '</div>' +
        '<button class="btn" type="button" data-next>' + nextLabel('Дальше') + '</button>' +
      '</section>'
    );

    const area = el.querySelector('#greet');
    const counter = el.querySelector('#counter');
    const pvBody = el.querySelector('#pv-body');
    const resetBtn = el.querySelector('[data-reset]');

    /* Пресет распознаём и в подставленном виде, и в сыром шаблоне —
       иначе после подстановки текста выбор тона перестал бы «схватываться». */
    function isPreset(v) {
      const t = (v || '').trim();
      if (!t) return false;
      return Object.keys(G.presets).some(function (k) {
        return G.presets[k].trim() === t || filled(G.presets[k]).trim() === t;
      });
    }

    /* Остаток считаем, пока он полезен: до 220 знаков под полем пусто, дальше —
       «Осталось N знаков» (однозначно, в отличие от «161 / 280»). На пределе —
       объяснение, почему клавиатура перестала печатать (maxlength молчит). */
    function plural(n, forms) {
      const a = Math.abs(n) % 100;
      const b = a % 10;
      if (a > 10 && a < 20) return forms[2];
      if (b > 1 && b < 5) return forms[1];
      if (b === 1) return forms[0];
      return forms[2];
    }

    function sync() {
      const raw = area.value;
      const left = G.maxLen - raw.length;
      if (left <= 0) {
        counter.textContent = 'Дальше не влезет';
        counter.className = 'counter is-full';
      } else if (left <= 60) {
        counter.textContent = 'Осталось ' + left + ' ' + plural(left, ['знак', 'знака', 'знаков']);
        counter.className = 'counter is-near';
      } else {
        counter.textContent = '';
        counter.className = 'counter';
      }
      pvBody.textContent = filled(raw.trim()) || '—';
      resetBtn.classList.toggle('is-hot', !isPreset(raw));
    }

    el.querySelectorAll('[data-tone]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        SG.state.greetingTone = chip.dataset.tone;
        el.querySelectorAll('[data-tone]').forEach(function (c) {
          c.classList.toggle('active', c === chip);
        });
        if (!area.value.trim() || isPreset(area.value)) {
          area.value = presetText();
        } else {
          SG.toast('Ваш текст сохранён — нажмите «Готовый текст», чтобы заменить');
        }
        sync();
        SG.platform.haptic('light');
      });
    });

    area.addEventListener('input', sync);

    resetBtn.addEventListener('click', function () {
      area.value = presetText();
      sync();
      SG.platform.haptic('light');
    });

    el.querySelector('[data-next]').addEventListener('click', function () {
      const v = area.value.trim();
      SG.state.greeting = isPreset(v) ? '' : v;
      SG.state.greetingCustom = !isPreset(v) && v.length > 0;
      /* Из сводки заказа шаг «Пожелание» возвращает в сводку, а не запускает
         демо заново — иначе правка одного слова стоила бы полного круга. */
      if (saveAndReturn()) return;
      SG.app.go('demo', { mode: 'order' });
    });

    sync();

    return { el: el, back: true };
  };

  /* ================= S6. Демо-сцена =================
     Конец демо — не тупик, а продолжение заказа: имя уже введено,
     поэтому «продолжить» ведёт сразу на интересы (шаг 2 из 4). */
  SG.screens.demo = function (params) {
    /* mode: 'intro' — короткий путь с главной; 'order' — демо внутри заказа,
       после шага поздравления. От этого зависит, куда ведёт «продолжить». */
    const mode = (params && params.mode === 'order') ? 'order' : 'intro';
    /* Тот же ярлык, что и на тарифах: имя ребёнка вместо слова «получатель». */
    const demoChild = cap((SG.state.name || '').trim());
    const demoPreview = demoChild && demoChild.length <= 12
      ? 'Как это увидит ' + demoChild
      : 'Как это увидит ребёнок';

    const el = SG.h(
      '<section>' +
        topbar(mode === 'order' ? 'Проверка сказки' : 'Демо сказки').outerHTML +
        '<div class="stage-root" id="demo-stage"></div>' +
        '<div class="card demo-hint" id="demo-hint">' +
          '<b>Это демо</b>' +
          '<p class="muted small">Одна развилка вместо многих. Настоящая сказка длиннее — и заканчивается своим финалом.</p>' +
        '</div>' +
        '<div id="demo-end"></div>' +
        '<div class="demo-skip">' +
          '<button class="linkbtn" type="button" data-skip>Пропустить демо</button>' +
        '</div>' +
      '</section>'
    );

    const stage = el.querySelector('#demo-stage');
    const end = el.querySelector('#demo-end');
    const skipBtn = el.querySelector('[data-skip]');
    let player = null;

    function continueOrder() {
      if (isEditing() && saveAndReturn()) return;
      if (mode === 'order') { SG.app.go('tariffs'); return; }
      SG.app.go('name');
    }

    function showEnd() {
      const hint = el.querySelector('#demo-hint');
      if (hint) hint.classList.add('is-done');
      if (skipBtn) skipBtn.hidden = true;

      const name = (SG.state.name || '').trim();

      if (mode === 'order') {
        end.innerHTML =
          '<div class="card note">' +
            '<b>Сказка собрана</b>' +
            '<p class="muted small">' + (name ? esc(name) + ', ' : '') +
              'это фрагмент. Дальше — тариф и оплата, ссылка придёт сразу после неё.</p>' +
          '</div>' +
          '<button class="btn" type="button" data-continue>Продолжить — оформить</button>' +
          '<div class="spacer"></div>' +
          '<button class="btn secondary" type="button" data-preview>' + demoPreview + '</button>' +
          '<div class="spacer"></div>' +
          '<button class="linkbtn" type="button" data-again>Посмотреть ещё раз</button>';
      } else {
        end.innerHTML =
          '<div class="card note">' +
            '<b>Настоящая сказка длиннее</b>' +
            '<p class="muted small">Здесь ты сделал один выбор. В настоящей сказке развилок больше, ' +
              'она идёт дольше и заканчивается своим финалом — тем, который выберет ребёнок.</p>' +
          '</div>' +
          '<button class="btn" type="button" data-continue>Создать полную сказку</button>' +
          '<div class="spacer"></div>' +
          '<button class="btn secondary" type="button" data-preview>' + demoPreview + '</button>' +
          '<div class="spacer"></div>' +
          '<button class="linkbtn" type="button" data-again>Посмотреть ещё раз</button>';
      }

      end.querySelector('[data-continue]').addEventListener('click', continueOrder);
      end.querySelector('[data-again]').addEventListener('click', function () {
        end.innerHTML = '';
        startDemo();
      });
      end.querySelector('[data-preview]').addEventListener('click', function () {
        SG.app.go('preview');
      });
    }

    function startDemo() {
      stage.innerHTML = '';
      player = SG.player.create(stage, {
        story: DEMO,
        vars: { name: SG.state.name || 'друг' },
        theme: SG.theme(),
        onFinish: showEnd
      });
      player.start();
    }

    startDemo();

    skipBtn.addEventListener('click', continueOrder);

    return {
      el: el,
      back: true,
      destroy: function () { if (player) player.destroy(); }
    };
  };

  /* ================= S7. Как увидит получатель ================= */
  SG.screens.preview = function () {
    const el = SG.h(
      '<section>' +
        topbar('Глазами получателя', 'quiet').outerHTML +
        '<div class="phone">' +
          '<div class="phone__notch"></div>' +
          '<div class="phone__screen" id="phone-stage"></div>' +
        '</div>' +
        greetCard({ name: SG.state.name || 'друг', sender: SG.state.sender || '', cls: 'is-compact' }) +
        '<button class="btn" type="button" data-next>Дальше</button>' +
      '</section>'
    );

    const screen = el.querySelector('#phone-stage');
    let player = null;

    function startPhone() {
      screen.innerHTML = '';
      player = SG.player.create(screen, {
        story: DEMO,
        vars: { name: SG.state.name || 'друг' },
        theme: SG.theme(),
        onFinish: startPhone
      });
      player.start();
    }
    startPhone();

    el.querySelector('[data-next]').addEventListener('click', function () { SG.app.go('tariffs'); });

    return { el: el, back: true, destroy: function () { if (player) player.destroy(); } };
  };

  /* ================= S8. Тариф ================= */
  SG.screens.tariffs = function () {
    /* Тариф один, поэтому выбирать нечего — экран остался как шаг воронки:
       цена, что входит и что будет после оплаты. Прежние карточки-кнопки
       и переключение data-tariff убраны вместе со вторым тарифом. */
    const t = PRICING[SG.state.tariff] || PRICING.single;
    /* Кнопка превью говорит именем ребёнка, как и подпись на карточке
       поздравления. «Получатель» — слово из накладной, не из семьи. */
    const child = cap((SG.state.name || '').trim());
    const previewLabel = child && child.length <= 12
      ? 'Как это увидит ' + child
      : 'Как это увидит ребёнок';
    const el = SG.h(
      '<section>' +
        topbar('Тариф').outerHTML +
        '<h1>Что вы получаете</h1>' +
        '<p class="muted">Оплата один раз. Без подписки и скрытых доплат.</p>' +
        '<div class="tariff-list">' +
          '<div class="tariff is-single">' +
            '<b>' + t.title + '</b>' +
            '<span class="price">' + t.price + ' ₽</span>' +
            '<ul class="tariff__features">' +
              t.features.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') +
            '</ul>' +
          '</div>' +
        '</div>' +
        '<div class="card note">' +
          '<b>Гарантия</b>' +
          '<p class="muted small">Если сказка не понравится — переделаем сюжет бесплатно.</p>' +
        '</div>' +
        '<button class="btn" type="button" data-next>Продолжить — ' + t.price + ' ₽</button>' +
        '<div class="spacer"></div>' +
        '<button class="btn secondary" type="button" data-preview>' + previewLabel + '</button>' +
      '</section>'
    );

    el.querySelector('[data-next]').addEventListener('click', function () {
      if (!(SG.state.name || '').trim()) { SG.app.go('name'); return; }
      if (saveAndReturn()) return;
      SG.app.go('summary');
    });
    el.querySelector('[data-preview]').addEventListener('click', function () { SG.app.go('preview'); });

    return { el: el, back: true };
  };

  /* ================= S9. Проверка заказа ================= */
  SG.screens.summary = function () {
    const tariff = PRICING[SG.state.tariff];
    const rows = [
      { label: 'Получатель', value: (SG.state.name || '—') +
          (SG.state.gender ? (SG.state.gender === 'f' ? ' · девочка' : ' · мальчик') : ''), go: 'name' },
      { label: 'От кого', value: SG.state.sender || 'Не указано', go: 'details' },
      { label: 'Поздравление', value: SG.state.greetingCustom ? 'Свои слова' : 'Готовый текст — ' + SG.greeting.toneLabel().toLowerCase(), go: 'greeting' },
      { label: 'Интересы', value: SG.state.traits.length ? SG.traitLabels().join(', ') : 'Не выбрано', go: 'details' },
      { label: 'Фото', value: SG.state.photo ? 'Добавлено' : 'Без фото', go: 'photo' }
    ];

    const el = SG.h(
      '<section>' +
        topbar('Проверка').outerHTML +
        '<h1>Всё верно?</h1>' +
        '<div class="card">' +
          rows.map(function (r, i) {
            return '<button class="row-line" type="button" data-row="' + i + '" ' +
              'aria-label="Изменить: ' + r.label + '">' +
              '<span class="row-line__label">' + r.label + '</span>' +
              '<span class="row-line__value">' + r.value + '</span>' +
              '<span class="row-line__edit">✎</span>' +
            '</button>';
          }).join('') +
          '<div class="row-line row-line--total">' +
            '<span class="row-line__label">Итого</span>' +
            '<span class="row-line__value">' + tariff.price + ' ₽</span>' +
          '</div>' +
        '</div>' +
        '<p class="muted small">Без подписки. Оплата один раз. Ссылка выдаётся сразу после оплаты.</p>' +
        '<button class="btn" type="button" data-pay>Оплатить ' + tariff.price + ' ₽</button>' +
      '</section>'
    );

    el.querySelectorAll('[data-row]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const r = rows[Number(btn.dataset.row)];
        /* Правка одного поля не должна прогонять весь заказ заново:
           экран шага вернёт сюда по «Сохранить». */
        startEdit(r.go);
      });
    });

    el.querySelector('[data-pay]').addEventListener('click', function () { SG.app.go('pay'); });

    return {
      el: el,
      back: true,
      /* Страховка: в заказ нельзя попасть без имени (например, после демо,
         которое смотрели без имени). Молча подменять заказ на пустой — нельзя. */
      after: function () {
        if (!(SG.state.name || '').trim()) {
          SG.toast('Сначала укажите имя получателя');
          SG.app.go('name');
        }
      }
    };
  };

  /* ================= S10. Оплата (заглушка) ================= */
  SG.screens.pay = function () {
    const tariff = PRICING[SG.state.tariff];
    const el = SG.h(
      '<section class="center pay-screen">' +
        '<div class="spinner"></div>' +
        '<h2>Готовим оплату…</h2>' +
        '<p class="muted">' + tariff.title + ' · ' + tariff.price + ' ₽</p>' +
        '<p class="muted small">Сейчас откроется защищённая страница ЮKassa. ' +
        'В прототипе оплата проходит автоматически.</p>' +
      '</section>'
    );

    SG.platform.pay({ amount: tariff.price, title: tariff.title }).then(function (res) {
      if (res.status === 'paid') {
        SG.state.token = SG.state.token || SG.newToken();
        SG.app.go('success');
      } else {
        SG.toast('Оплата не прошла. Попробуйте ещё раз');
        SG.app.back();
      }
    });

    return { el: el };
  };

  /* ================= S12. Готово: ссылка ================= */
  SG.screens.success = function () {
    const link = 'storygift.ru/g/' + SG.state.token;
    const el = SG.h(
      '<section>' +
        '<div class="hero hero--small"><div class="snow">' + makeSnow(10) + '</div>' +
          '<h1>' + esc(cap(SG.state.name || 'друг')) + ', подарок готов</h1>' +
          '<p>Ссылка работает в любом браузере — Telegram не обязателен.</p>' +
        '</div>' +
        greetCard({ name: SG.state.name || 'друг', sender: SG.state.sender || '', cls: 'is-compact' }) +
        '<div class="link-box" id="link-box">' + link + '</div>' +
        '<div class="spacer"></div>' +
        '<button class="btn" type="button" data-share>Поделиться</button>' +
        '<div class="spacer"></div>' +
        '<button class="btn secondary" type="button" data-copy>Скопировать ссылку</button>' +
        '<div class="spacer"></div>' +
        '<button class="btn secondary" type="button" data-open>Открыть сказку</button>' +
        '<div class="spacer"></div>' +
        '<button class="btn gold" type="button" data-again>Создать ещё одну</button>' +
      '</section>'
    );

    el.querySelector('[data-copy]').addEventListener('click', function () {
      SG.platform.copy('https://' + link).then(function (ok) {
        SG.toast(ok ? 'Ссылка скопирована' : 'Скопируйте вручную: ' + link);
      });
    });

    el.querySelector('[data-share]').addEventListener('click', function () {
      const text = tpl(TEXT.shareText, { name: SG.state.name });
      if (navigator.share) {
        navigator.share({ title: 'Подарок с сюжетом', text: text, url: 'https://' + link }).catch(function () {});
      } else {
        SG.platform.copy(text + ' https://' + link).then(function () {
          SG.toast('Текст и ссылка скопированы');
        });
      }
    });

    el.querySelector('[data-open]').addEventListener('click', function () { SG.app.go('gift'); });
    el.querySelector('[data-again]').addEventListener('click', function () {
      SG.state.token = '';
      SG.app.restart('name');
    });

    return { el: el };
  };

  /* ================= R0. Открытие подарка ================= */
  SG.screens.gift = function () {
    const sender = SG.state.sender || '';
    const el = SG.h(
      '<section class="gift-open">' +
        '<div class="snow">' + makeSnow(20) + '</div>' +
        '<div class="gift-open__art">🎁</div>' +
        '<h1>' + esc(cap(SG.state.name) || 'Друг') + ', тебе подарок</h1>' +
        (sender ? '<p class="muted">' + sender + '</p>' : '') +
        '<p class="muted small">3 минуты · 3 выбора · 4 финала</p>' +
        '<div class="spacer"></div>' +
        '<button class="btn gold" type="button" data-open>Открыть</button>' +
      '</section>'
    );

    el.querySelector('[data-open]').addEventListener('click', function () {
      SG.platform.haptic('medium');
      SG.app.go('play');
    });

    return { el: el };
  };

  /* ================= R2–R5. Плеер квеста ================= */
  SG.screens.play = function () {
    const el = SG.h(
      '<section class="play-wrap">' +
        '<div class="stage-root" id="stage-root"></div>' +
        '<div id="finale-root"></div>' +
      '</section>'
    );

    const stageRoot = el.querySelector('#stage-root');
    const finaleRoot = el.querySelector('#finale-root');
    let player = null;

    const vars = {
      name: SG.state.name || 'друг',
      sender: SG.state.sender || ''
    };

    /* Выход из подарка: если сказка куплена — на экран ссылки, иначе на витрину. */
    function exitGift() {
      SG.platform.haptic('light');
      if (SG.state.token) { SG.app.go('success'); return; }
      SG.app.restart('home');
    }

    function start() {
      stageRoot.hidden = false;
      finaleRoot.innerHTML = '';
      stageRoot.innerHTML = '';
      player = SG.player.create(stageRoot, {
        story: QUEST,
        vars: vars,
        theme: SG.theme(),
        onFinish: showFinale
      });
      player.start();
    }

    function showFinale(res) {
      if (player) player.destroy();
      stageRoot.hidden = true;

      const fid = res.finale || 'F2';
      const f = QUEST.finales[fid];
      var treePick = '';
      (res.path || []).forEach(function (p) {
        if ((p.choice === 'GIFT_TREE' || p.choice === 'c3') && p.option) treePick = p.option;
      });
      const bgImg = treePick ? ('tree_' + treePick) : (f.img || 'finale1');
      SG.finalesOpened(fid);

      const idx = Object.keys(QUEST.finales).indexOf(fid) + 1;
      const total = Object.keys(QUEST.finales).length;
      const pips = Object.keys(QUEST.finales).map(function (k) {
        return '<i class="' + (SG.state.opened.indexOf(k) !== -1 ? 'on' : '') + '"></i>';
      }).join('');

      finaleRoot.innerHTML =
        '<div class="finale">' +
          '<div class="finale__art" style="background-image:url(\'assets/scenes/' + bgImg + '.webp\')!important">' + f.art + '</div>' +
          '<span class="badge">Финал ' + idx + ' из ' + total + '</span>' +
          '<h1>' + esc(tpl(f.title, vars)) + '</h1>' +
          '<p class="finale__lead">' + tpl(f.text, vars) + '</p>' +
          greetCard({ name: vars.name, sender: vars.sender, finaleId: fid, vars: vars, cls: 'is-finale' }) +
          '<div class="pips">' + pips + '</div>' +
          '<button class="btn" type="button" data-again>Пройти другой путь</button>' +
          '<div class="spacer"></div>' +
          '<button class="btn secondary" type="button" data-share>Поделиться</button>' +
          '<div class="spacer"></div>' +
          '<button class="btn secondary" type="button" data-collection>Все финалы</button>' +
          '<div class="spacer"></div>' +
          '<button class="btn gold" type="button" data-make>Сделать такое же</button>' +
          '<div class="spacer"></div>' +
          '<button class="linkbtn" type="button" data-exit>Выйти из сказки</button>' +
        '</div>';

      finaleRoot.querySelector('[data-again]').addEventListener('click', start);
      finaleRoot.querySelector('[data-collection]').addEventListener('click', function () {
        SG.app.go('collection');
      });
      finaleRoot.querySelector('[data-make]').addEventListener('click', function () {
        SG.app.restart('home');
      });
      finaleRoot.querySelector('[data-exit]').addEventListener('click', exitGift);
      finaleRoot.querySelector('[data-share]').addEventListener('click', function () {
        const text = tpl(TEXT.shareText, { name: vars.name });
        if (navigator.share) {
          navigator.share({ title: 'Подарок с сюжетом', text: text }).catch(function () {});
        } else {
          SG.toast('Ссылка скопирована');
        }
      });
    }

    start();

    return {
      el: el,
      destroy: function () { if (player) player.destroy(); }
    };
  };

  /* ================= R6. Коллекция финалов ================= */
  SG.screens.collection = function () {
    const keys = Object.keys(QUEST.finales);
    const opened = SG.state.opened.length;
    /* Заголовки финалов хранят варианты рода ([Герой|Героиня]),
       поэтому tpl() нужен и здесь, а не только на самом финале. */
    const vars = { name: SG.state.name, gender: SG.state.gender };

    const el = SG.h(
      '<section>' +
        topbar('Твои финалы').outerHTML +
        '<h1>Открыто ' + opened + ' из ' + keys.length + '</h1>' +
        '<p class="muted">Пройдите сказку другим путём, чтобы увидеть остальные.</p>' +
        '<div class="finale-grid">' +
          keys.map(function (k) {
            const f = QUEST.finales[k];
            const isOpen = SG.state.opened.indexOf(k) !== -1;
            return '<div class="finale-card ' + (isOpen ? 'is-open' : '') + '">' +
              '<span class="finale-card__art">' + (isOpen ? f.art : '🔒') + '</span>' +
              '<b>' + (isOpen ? esc(tpl(f.title, vars)) : 'Не открыт') + '</b>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<button class="btn" type="button" data-again>Начать заново</button>' +
        '<div class="spacer"></div>' +
        '<button class="linkbtn" type="button" data-exit>Выйти</button>' +
      '</section>'
    );

    el.querySelector('[data-again]').addEventListener('click', function () {
      SG.app.go('play');
    });
    el.querySelector('[data-exit]').addEventListener('click', function () {
      if (SG.state.token) { SG.app.go('success'); return; }
      SG.app.restart('home');
    });

    return { el: el, back: true };
  };
})(window);
