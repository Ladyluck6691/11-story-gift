/* app.js — состояние, роутер и плеер квеста с ветвлением. */

(function (global) {
  'use strict';
  const SG = global.SG = global.SG || {};

  /* ---------------- Общее состояние приложения ---------------- */
  SG.state = {
    name: '',
    gender: '',          // 'm' | 'f' — влияет на окончания в сказке («шагнул» / «шагнула»)
    sender: '',
    photo: false,
    photoSrc: '',
    greeting: '',
    greetingTone: 'warm',
    greetingCustom: false,
    tariff: 'single',
    token: '',
    opened: [],
    // режим «правки» из сводки заказа: экраны не сбрасывают путь и не гоняют демо
    editing: false,
    editReturn: ''
  };

  /* ---------------- Утилиты ---------------- */
  SG.h = function (html) {
    const box = document.createElement('div');
    box.innerHTML = String(html).trim();
    return box.firstElementChild;
  };

  /* Экранирование пользовательского текста перед вставкой в разметку (innerHTML). */
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* Имя и подпись из ссылки или старого снимка: убираем лишние пробелы, режем до 24 символов
     (считаем по code points — эмодзи за один) и поднимаем первую букву.
     Раньше ?name= попадал в состояние как есть: 200 символов и без заглавной. */
  function cleanName(v) {
    var chars = Array.from(String(v == null ? '' : v).replace(/\s+/g, ' ').trim());
    if (chars.length > 24) chars = chars.slice(0, 24);
    for (var i = 0; i < chars.length; i++) {
      if (chars[i].toLowerCase() !== chars[i].toUpperCase()) {
        chars[i] = chars[i].toUpperCase();
        break;
      }
    }
    return chars.join('').trim();
  }

  SG.newToken = function () {
    return Math.random().toString(36).slice(2, 8);
  };

  /* ---------------- Память заказа (localStorage) ----------------
     Раньше перезагрузка страницы теряла всё: имя, пожелание, ссылку, открытые финалы.
     Теперь после каждого экрана кладём в localStorage снимок заказа и запоминаем,
     где человек был. Два ключа: свой заказ и открытый по ссылке подарок — чтобы
     пример чужого подарка не затёр заказ в работе.
     Всё в try/catch: в приватном режиме localStorage может быть недоступен —
     тогда просто работаем как раньше, без памяти. */
  var STORE_KEY_SITE = 'storygift_order_v1';
  var STORE_KEY_GIFT = 'storygift_gift_v1';
  /* Разные хранилища — намеренно (правка 16.12.2026):
     - свой заказ — в sessionStorage: это память одной вкладки. Перезагрузка (F5)
       возвращает туда же, где человек был; но обычное открытие сайта (новая вкладка,
       новое окно) её не видит и всегда показывает витрину. Так и должно быть:
       главная — это главная, а не «Кого поздравляем?» после чужого заказа.
     - подарок по ссылке — в localStorage: она переживает закрытие вкладки, чтобы
       получатель вернулся в свою сказку. Другому ребёнку (другое имя в ссылке)
       этот снимок не подходит — это проверяет restoreSaved в boot(). */
  var STORE_FIELDS = ['token', 'name', 'sender', 'gender', 'greeting', 'greetingTone',
    'greetingCustom', 'opened', 'tariff', 'rare', 'editing', 'editReturn'];
  var lastScreen = '';
  var lastParams = {};

  function storeKey() { return SG.__gift ? STORE_KEY_GIFT : STORE_KEY_SITE; }

  function storeArea() { return SG.__gift ? localStorage : sessionStorage; }

  SG.store = {
    load: function () {
      try {
        var raw = storeArea().getItem(storeKey());
        if (!raw) return null;
        var d = JSON.parse(raw);
        return (d && typeof d === 'object' && d.state) ? d : null;
      } catch (e) { return null; }
    },
    save: function () {
      try {
        if (!lastScreen) return;
        var st = {};
        STORE_FIELDS.forEach(function (k) {
          st[k] = (k === 'opened') ? (SG.state.opened || []).slice() : SG.state[k];
        });
        storeArea().setItem(storeKey(), JSON.stringify({
          v: 1, screen: lastScreen, params: lastParams || {},
          previewRun: !!SG.previewRun, state: st
        }));
      } catch (e) {}
    },
    clear: function () { try { storeArea().removeItem(storeKey()); } catch (e) {} }
  };

  /* ---------------- Пожелание в ссылке ----------------
     Свои слова мамы и выбранный тон едут в адресе одним параметром g:
     JSON → UTF-8 → base64url без «=». Иначе у получателя всегда был «тёплый» шаблон,
     даже если мама выбрала другой тон или написала своими словами.
     Всё в try/catch: битая строка не должна ломать загрузку сказки — просто останется шаблон. */
  SG.packWish = function (data) {
    try {
      var json = JSON.stringify(data);
      var bytes = new TextEncoder().encode(json);
      var bin = '';
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch (e) { return ''; }
  };
  SG.unpackWish = function (s) {
    try {
      var b64 = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      var bin = atob(b64);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var obj = JSON.parse(new TextDecoder().decode(bytes));
      return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : null;
    } catch (e) { return null; }
  };

  SG.finalesOpened = function (id) {
    if (SG.state.opened.indexOf(id) === -1) SG.state.opened.push(id);
    SG.store.save();
  };

  /* ---------------- Поздравление ----------------
     Если пользователь написал своё — берём его. Иначе — готовый шаблон
     выбранного тона. Текст шаблона не зависит от концовки: концовку
     ребёнок выберет только в финале, и там добавится finales[F].wish. */
  SG.greeting = {
    preset: function (tone) {
      const g = window.GREETING || { presets: {}, defaultTone: 'warm' };
      return g.presets[tone || SG.state.greetingTone] || g.presets[g.defaultTone] || '';
    },
    current: function () {
      return (SG.state.greeting || '').trim() || SG.greeting.preset();
    },
    toneLabel: function () {
      const g = window.GREETING || { tones: [] };
      const t = g.tones.filter(function (x) { return x.id === SG.state.greetingTone; })[0];
      return t ? t.label : 'Тёплый';
    },
    /* Итоговый текст для финального экрана: приветствие + wish концовки */
    full: function (finaleId, vars) {
      const body = tpl(SG.greeting.current(), vars);
      return body;
    }
  };

  let toastTimer = null;
  SG.toast = function (msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2200);
  };

  /* ---------------- Роутер экранов ---------------- */
  const stack = [];
  let current = null;

  function render(screenId, params, push) {
    const factory = SG.screens[screenId];
    if (!factory) { console.warn('Нет экрана:', screenId); return; }

    // Убираем предыдущий экран и его подписки
    if (current && current.destroy) current.destroy();
    SG.platform.hideMainButton();
    SG.platform.setBackButton(null);

    const inst = factory(params || {});
    const node = inst.el;
    node.classList.add('screen');
    /* Сказку показываем во весь экран: стили в css/styles.css ищут этот класс
       на body. На всех остальных экранах он снимается. */
    /* Демо тоже во весь экран: is-play растягивает кадр, is-demo добавляет
       правила шапки и кнопки «Пропустить». На прочих экранах оба снимаются. */
    const isDemo = screenId === 'demo';
    document.body.classList.toggle('is-play', screenId === 'play' || isDemo);
    document.body.classList.toggle('is-demo', isDemo);

    const appEl = document.getElementById('app');
    const olds = Array.prototype.slice.call(appEl.children);
    appEl.appendChild(node);

    /* Стрелка «назад» в шапке: topbar() собирается строкой через outerHTML,
       поэтому подписка, сделанная на отдельном узле, терялась. Вешаем на живой. */
    node.querySelectorAll('[data-back]').forEach(function (b) {
      b.addEventListener('click', function () { SG.app.back(); });
    });

    olds.forEach(function (o) {
      o.classList.add('leaving');
      setTimeout(function () {
        if (o.parentNode) o.parentNode.removeChild(o);
      }, 260);
    });

    current = inst;
    if (push !== false) stack.push({ id: screenId, params: params || {} });
    lastScreen = screenId;
    lastParams = params || {};
    SG.store.save();

    // Новый экран всегда открывается сверху: иначе после длинной формы
    // пользователь видит середину следующего шага и пропускает заголовок.
    document.getElementById('app').scrollTop = 0;
    window.scrollTo(0, 0);

    if (inst.after) inst.after();
    if (inst.back) SG.platform.setBackButton(function () { SG.app.back(); });
  }

  SG.app = {
    go: function (id, params) { render(id, params, true); },
    back: function () {
      if (stack.length < 2) return;
      stack.pop();
      const prev = stack[stack.length - 1];
      render(prev.id, prev.params, false);
    },
    /* Замена текущего экрана без роста истории (правка 16.12.2026).
       Нужна оплате: после успешного платежа экран «Готовим оплату…»
       не должен оставаться в истории. Иначе стрелка «назад» с экрана
       «Подарок готов» вернула бы на оплату и запустила её повторно. */
    replace: function (id, params) {
      if (stack.length) stack.pop();
      render(id, params, true);
    },
    restart: function (id, params) {
      stack.length = 0;
      render(id, params || {}, true);
    },
    /* Возврат к уже открытому экрану без повторного прохождения шагов.
       Нужен для правки из сводки заказа: «править» на шаге «Пожелание»
       должно вернуть в сводку, а не запускать демо заново. */
    backTo: function (id) {
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].id === id) {
          stack.length = i + 1;
          render(id, stack[i].params, false);
          return true;
        }
      }
      return false;
    },
    get current() { return current; }
  };

  /* ---------------- Плеер ---------------- */
  SG.player = {
    create: function (root, opts) {
      const st = {
        path: []
      };
      let nodeId = opts.startScene || opts.story.intro;
      let scene = null;
      let elapsed = 0;
      let raf = null;
      let last = 0;
      let paused = false;
      let finished = false;
      let choice = null;
      let currentFinale = null;

      const story = opts.story;
      const vars = opts.vars || {};
      if (!vars.gender && SG.state.gender) vars.gender = SG.state.gender;
      const onFinish = opts.onFinish || function () {};
      const timeout = opts.choiceTimeout || story.choiceTimeout || 8;

      root.innerHTML =
        '<div class="player" data-palette="aurora">' +
          '<div class="stage">' +
            '<div class="stage__sky"></div>' +
            '<div class="stage__orb"></div>' +
            '<div class="stage__hills"></div>' +
            '<div class="stage__art">✨</div>' +
            '<div class="stage__snow"></div>' +
            '<div class="stage__vignette"></div>' +
            '<div class="hud">' +
              '<button class="hud__btn" type="button" data-act="pause">❚❚</button>' +
            '</div>' +
            '<div class="progress"><i></i></div>' +
            '<p class="subtitle"></p>' +
          '</div>' +
          '<div class="choices">' +
            '<div class="choices__head">' +
              '<p class="choices__prompt"></p>' +
              '<div class="choices__timer"><span>8</span></div>' +
            '</div>' +
            '<div class="choices__list"></div>' +
          '</div>' +
        '</div>';

      const $ = function (sel) { return root.querySelector(sel); };
      const player = $('.player');
      const artEl = $('.stage__art');
      const subEl = $('.subtitle');
      const barEl = $('.progress i');
      const choicesEl = $('.choices');
      const promptEl = $('.choices__prompt');
      const listEl = $('.choices__list');
      const timerEl = $('.choices__timer');
      const timerText = timerEl.querySelector('span');
      const pauseBtn = $('[data-act="pause"]');

      /* ---- Отрисовка сцены ---- */
      function artFor(s) {
        return s.art || '✨';
      }

      function setScene(src) {
        const s = Object.assign({}, src);
        scene = s;
        elapsed = 0;
        player.dataset.palette = s.palette || 'aurora';
        if (s.img) {
          artEl.textContent = '';
          artEl.style.backgroundImage = "url('assets/scenes/" + s.img + ".webp')";
          if (!artEl.classList.contains('has-photo') || artEl.dataset.curImg !== s.img) { artEl.dataset.curImg = s.img; artEl.classList.remove('has-photo'); void artEl.offsetWidth; artEl.classList.add('has-photo'); }
        } else {
          artEl.textContent = artFor(s);
          artEl.style.backgroundImage = '';
          artEl.classList.remove('has-photo');
        }
        subEl.textContent = '';
        barEl.style.width = '0%';
      }

      /* ---- Озвучка ---- */
      var AU = { el: null, sub: "", cache: {} };
      function finDur(id) {
        var m = window.AUDIO_LEN || {};
        return m[id] || 7;
      }
      function auStop() {
        if (AU.el) {
          try { AU.el.pause(); } catch (e) {}
          AU.el = null;
        }
        AU.sub = "";
      }
      function auPick(entry) {
        if (!entry) return "";
        if (typeof entry === "string") return entry;
        var g = String((vars && (vars.gender || vars.sex || vars.who)) || "");
        var female = /^(f|\u0436|female|\u0434\u0435\u0432\u043e\u0447\u043a\u0430|\u0434)$/i.test(g);
        return (entry.m || entry.f || "");
      }
      /* Один адрес на весь файл. */
      function auUrl(name) { return "assets/audio/" + name + "?v=8"; }

      /* Скачать файл заранее, пока звучит предыдущая реплика.
         Обрыв был не из-за длины кадра: файл создавался в момент, когда
         реплика должна зазвучать, и первые полсекунды уходили на загрузку. */
      function auPreload(name) {
        if (!name) return;
        if (AU.cache[name]) return;
        try {
          var a = new Audio(auUrl(name));
          a.preload = "auto";
          AU.cache[name] = a;
        } catch (e) {}
      }

      /* Прогрев всего кадра: 1-4 файла, 50-250 КБ. */
      function auWarm(id) {
        if (!id) return;
        var list = (window.AUDIO_MAP || {})[id];
        if (!list && window.DEMO_AUDIO && window.AUDIO_MAP && window.DEMO_AUDIO[id]) list = window.AUDIO_MAP[window.DEMO_AUDIO[id]];
        if (!list) return;
        for (var i = 0; i < list.length; i++) auPreload(auPick(list[i]));
      }

      function auPlay(name) {
        if (!name) return;
        try {
          try { if (AU.el) { AU.el.pause(); AU.el.currentTime = 0; } } catch (e0) {}
          var a = AU.cache[name];
          if (!a) { a = new Audio(auUrl(name)); a.preload = "auto"; AU.cache[name] = a; }
          try { a.currentTime = 0; } catch (e1) {}
          console.log("[audio] file=" + name + " caller=" + ((new Error().stack.split("\n")[2] || "").trim()));
          a.preload = "auto";
          AU.el = a;
          var p = a.play();
          if (p && p.catch) p.catch(function () {});
        } catch (e) {}
      }
      function auUnlock() { AU.sub = ""; }
      document.addEventListener("pointerdown", auUnlock);
      document.addEventListener("keydown", auUnlock);

      /* ---- Имя в прологе (п. 5) ----
         Запись Деда Мороза кончается словами «Эта сказка будет про тебя!» — без имени.
         Имя говорит синтезатор речи браузера (speechSynthesis): сначала пауза после
         записи, потом имя, потом короткий хвост — и только тогда сцена листается дальше.
         Отмечено «редкое имя» или имя не кириллицей — ничего не произносим, сцена идёт как раньше.
         Нет синтезатора или русского голоса — молчим, сцена идёт как раньше. */
      var NAME_PAUSE = 0.9;   /* пауза после записи, с — чтобы имя не приклеивалось к фразе */
      var NAME_TAIL  = 0.7;   /* пауза после имени, с */
      var NAME_EST   = 1.2;   /* сколько примерно звучит имя, с — запас для полосы прогресса */
      var NAME_AUDIO = 9.9;   /* длительность реплики L0145-1.mp3, с — если браузер не отдал duration */
      var TTS = { hold: false, timer: 0, guard: 0, voices: [] };

      function ttsLoadVoices() {
        try { TTS.voices = window.speechSynthesis.getVoices() || []; } catch (e) { TTS.voices = []; }
      }
      try {
        if (window.speechSynthesis) {
          ttsLoadVoices();
          /* голоса приходят асинхронно: к прологу (10.9 с) они уже будут */
          window.speechSynthesis.onvoiceschanged = ttsLoadVoices;
        }
      } catch (e) {}

      /* Русский голос: сначала ru-RU, потом любой с языком ru. Нет такого — null. */
      function ttsVoice() {
        if (!TTS.voices.length) ttsLoadVoices();
        var ru = null;
        for (var i = 0; i < TTS.voices.length; i++) {
          var l = String(TTS.voices[i].lang || '').toLowerCase().replace('_', '-');
          if (l === 'ru-ru') return TTS.voices[i];
          if (!ru && l.indexOf('ru') === 0) ru = TTS.voices[i];
        }
        return ru;
      }

      /* Что сказать после записи: только имя. Редкое имя (галочка) или имя
         не кириллицей — пусто: ничего не говорим и сцену не задерживаем.
         Общее приветствие (FALLBACK_GREETING) не берём: с голосом Деда Мороза оно режет. */
      function ttsText() {
        var name = String((vars && vars.name) || '').trim();
        var cyr = /^[А-Яа-яЁё]+$/.test(name.replace(/-/g, ''));
        var rare = !!(SG.state && SG.state.rare);
        if (!name || !cyr || rare) return '';
        return name + '!';
      }

      function ttsCancel() {
        if (TTS.timer) { clearTimeout(TTS.timer); TTS.timer = 0; }
        if (TTS.guard) { clearTimeout(TTS.guard); TTS.guard = 0; }
        TTS.hold = false;
        try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
      }

      /* Синтезатор закончил (или не смог) — отпускаем сцену и даём короткий хвост. */
      function ttsDone() {
        if (!TTS.hold) return;
        TTS.hold = false;
        if (TTS.guard) { clearTimeout(TTS.guard); TTS.guard = 0; }
        if (scene) scene.duration = Math.max(scene.duration || 0, elapsed + NAME_TAIL);
      }

      function ttsSpeak(text) {
        if (!text) { ttsDone(); return; }
        try {
          var u = new window.SpeechSynthesisUtterance(text);
          var v = ttsVoice();
          if (v) u.voice = v;
          u.lang = (v && v.lang) || 'ru-RU';
          u.rate = 0.95;   /* чуть медленнее — чтобы не скомкать имя */
          u.pitch = 0.9;   /* чуть ниже — ближе к голосу Деда Мороза */
          u.onend = ttsDone;
          u.onerror = ttsDone;
          window.speechSynthesis.speak(u);
          /* страховка: если onend не придёт (бывает в WebView) — отпускаем сцену сами */
          TTS.guard = setTimeout(ttsDone, 6000);
        } catch (e) { ttsDone(); }
      }

      /* Имя звучит после записи текущей реплики: ждём её конец, пауза, потом имя. */
      function nameSay() {
        ttsCancel();
        if (!(window.speechSynthesis && window.SpeechSynthesisUtterance)) return;
        var text = ttsText();
        if (!text || !ttsVoice()) return;   /* озвучки нет — сцена идёт как раньше */
        TTS.hold = true;
        var a = AU.el;
        var d = 0;
        try { d = (a && isFinite(a.duration) && a.duration > 0) ? a.duration : 0; } catch (e) {}
        if (!d) d = NAME_AUDIO;
        /* продлеваем сцену, чтобы полоса прогресса не замирала на 100% */
        scene.duration = Math.max(scene.duration || 0, elapsed + d + NAME_PAUSE + NAME_EST + NAME_TAIL);
        var fired = false;
        function fire() {
          if (fired) return;
          /* ещё играет запись или стоит пауза — ждём */
          if (paused || (a && !a.ended && !a.paused)) { TTS.timer = setTimeout(fire, 300); return; }
          fired = true;
          if (TTS.timer) { clearTimeout(TTS.timer); TTS.timer = 0; }
          TTS.timer = setTimeout(function () {
            TTS.timer = 0;
            if (TTS.hold) ttsSpeak(text);
          }, NAME_PAUSE * 1000);
        }
        if (a && a.addEventListener) a.addEventListener('ended', fire);
        /* страховка: запись не доиграла (автозапуск запрещён и т. п.) — всё равно говорим */
        TTS.timer = setTimeout(fire, (d + 0.3) * 1000);
      }

      function updateSubs() {
        muSync(nodeId);
        if (!scene || !scene.subs) { auStop(); return; }
        let txt = '', idx = -1;
        for (let i = 0; i < scene.subs.length; i++) {
          if (elapsed >= scene.subs[i].t) { txt = scene.subs[i].text; idx = i; }
        }
        subEl.textContent = tpl(txt, vars);
        var sk = nodeId + '#' + idx;
        if (sk !== AU.sub) {
          AU.sub = sk;
          if (AU.el) { try { AU.el.pause(); } catch (e) {} AU.el = null; }
          var list = (window.AUDIO_MAP || {})[nodeId];
          if (!list && window.DEMO_AUDIO && window.DEMO_AUDIO[nodeId]) { list = window.AUDIO_MAP[window.DEMO_AUDIO[nodeId]]; }
          if (idx >= 0 && list && list[idx]) {
            auPlay(auPick(list[idx]));
            if (list[idx + 1]) auPreload(auPick(list[idx + 1]));
          }
          /* Реплика с {name}: после неё звучит имя (п. 5). */
          if (idx >= 0 && scene.subs && scene.subs[idx] && /\{name\}/.test(scene.subs[idx].text)) nameSay();
        }
      }

      /* ---- Точка выбора ---- */
      function openChoice(c) {
        choice = { node: c, remain: timeout, total: timeout };
        promptEl.textContent = tpl(c.prompt, vars);
        listEl.innerHTML = '';
        c.options.forEach(function (o) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'choices__btn';
          b.innerHTML = '<span class="choices__ico">' + (o.icon || '▸') + '</span>' +
                        '<span class="choices__label">' + esc(tpl(o.label, vars)) + '</span>';
          b.addEventListener('click', function () { pick(o.id, false); });
          listEl.appendChild(b);
        });
        choicesEl.classList.add('is-open');
        player.classList.add('is-choosing');
        subEl.classList.add('is-hidden');
        updateTimer();
        SG.platform.haptic('light');
      }

      function updateTimer() {
        const p = choice ? (choice.remain / choice.total) * 100 : 0;
        timerEl.style.setProperty('--p', p.toFixed(1));
        timerText.textContent = Math.max(0, Math.ceil(choice ? choice.remain : 0));
      }

      function pick(optId, byTimeout) {
        if (!choice) return;
        const opt = choice.node.options.filter(function (o) { return o.id === optId; })[0] ||
                    choice.node.options[0];
        st.path.push({ choice: choice.node.id, option: opt.id, timeout: !!byTimeout });
        choice = null;
        choicesEl.classList.remove('is-open');
        player.classList.remove('is-choosing');
        subEl.classList.remove('is-hidden');
        if (!byTimeout) SG.platform.haptic('medium');
        enter(opt.to);
      }

      /* ---- Выбор финала по матрице ---- */
      function resolveFinale() {
        const c2 = st.path.filter(function (p) { return p.choice === 'c2'; })[0];
        const c3 = st.path.filter(function (p) { return p.choice === 'c3'; })[0];
        const key = (c2 ? c2.option : 'help') + '|' + (c3 ? c3.option : 'star');
        return (story.finaleMatrix && story.finaleMatrix[key]) || 'F2';
      }

      /* ---- Переход между узлами ---- */
      function enter(id) {
        ttsCancel();
        if (!id) return finish(null);
        if (id === 'FINALE') {
          const fid = resolveFinale();
          const f = story.finales[fid];
          currentFinale = fid;
          setScene({
            art: f.art, img: 'finale', palette: 'gold', pill: 'Финал',
            duration: finDur(fid), nameCard: true,
            subs: [{ t: 0, text: f.text }],
            kind: 'finale'
          });
          nodeId = fid;
          auWarm(fid);
          return;
        }
        if (story.choices && story.choices[id]) {
          // Гасим предыдущую сцену: иначе tick продолжит вызывать advance()
          // и будет переоткрывать выбор на каждом кадре.
          scene = null;
          elapsed = 0;
          barEl.style.width = '100%';
          openChoice(story.choices[id]);
          nodeId = id;
          return;
        }
        if (!story.scenes[id]) return finish(null);
        setScene(story.scenes[id]);
        nodeId = id;
        auWarm(id);
      }

      function finish(finaleId) {
        /* Музыка на финале не гаснет (правка 17.12.2026): она продолжает играть
           на экране с ёлкой, пока ребёнок смотрит финал. Гасим её только когда
           закрывают экран сказки — это делает destroy(). */
        finished = true;
        onFinish({ finale: finaleId || currentFinale, path: st.path.slice() });
      }

      function advance() {
        if (!scene) return;
        if (scene.kind === 'finale') return finish(currentFinale);
        if (!scene.next) return finish(null);
        enter(scene.next);
      }

      /* ---- Цикл ---- */
      function tick(ts) {
        raf = requestAnimationFrame(tick);
        if (!last) { last = ts; return; }
        const dt = Math.min(0.12, (ts - last) / 1000);
        last = ts;
        if (paused || finished) return;

        if (choice) {
          choice.remain -= dt;
          updateTimer();
          if (choice.remain <= 0) {
            const def = choice.node.options.filter(function (o) { return o.id === choice.node.default; })[0] ||
                        choice.node.options[choice.node.options.length - 1];
            pick(def.id, true);
          }
          return;
        }
        if (!scene) return;

        elapsed += dt;
        const dur = scene.duration || 8;
        barEl.style.width = Math.min(100, (elapsed / dur) * 100) + '%';
        updateSubs();
        if (elapsed >= dur && !TTS.hold) advance();
      }

      pauseBtn.addEventListener('click', function () {
        paused = !paused;
        muPause(paused);
        if (AU.el) {
          if (paused) { try { AU.el.pause(); } catch (e) {} }
          else { var pr = AU.el.play(); if (pr && pr.catch) pr.catch(function () {}); }
        }
        pauseBtn.textContent = paused ? '▶' : '❚❚';
        player.classList.toggle('is-paused', paused);
      });
      var sgNext = document.createElement('button');
      sgNext.type = 'button';
      sgNext.className = pauseBtn.className;
      sgNext.textContent = '\u203A';
      sgNext.setAttribute('aria-label', 'Следующая сцена');
      sgNext.classList.add('sg-next');
      sgNext.addEventListener('click', function (e) { e.stopPropagation(); advance(); });
      pauseBtn.parentNode.insertBefore(sgNext, pauseBtn.nextSibling);

      return {
        advance: advance,
        start: function () { muStart(); enter(nodeId); raf = requestAnimationFrame(tick); },
        /* Выход из сказки или демо любым путём. Гасим и озвучку, и музыку:
           раньше при досрочном выходе музыка продолжала играть. */
        /* keepMusic — не гасить музыку: плеер уступает место финальному экрану
           с ёлкой, и музыка там играет дальше (правка 17.12.2026). */
        destroy: function (opts) {
          if (raf) cancelAnimationFrame(raf);
          ttsCancel();
          auStop();
          if (!(opts && opts.keepMusic) && window.muStop) window.muStop();
        },
        isPaused: function () { return paused; }
      };
    }
  };
  /* ---------------- Мост к platform.js ----------------
     platform.js объявляет глобальный Platform; здесь приводим его к единому
     интерфейсу SG.platform, чтобы экраны не зависели от конкретной платформы.
     Если файла нет — работаем на безопасных заглушках. */
  SG.platform = global.Platform || {
    isTelegram: false,
    init: function () { return { isTelegram: false }; },
    getUser: function () { return null; },
    setMainButton: function () {},
    hideMainButton: function () {},
    setBackButton: function () {},
    haptic: function () {},
    pay: function () { return Promise.resolve({ status: 'paid' }); },
    openLink: function (u) { window.open(u, '_blank', 'noopener'); },
    copy: function () { return Promise.resolve(false); }
  };

  /* ---------------- Старт ---------------- */
  function boot() {
    SG.platform.init();
    /* Тон, текст пожелания, подпись меняются прямо на экране — сохраняем и их,
       чтобы F5 не откатывал введённое. render() сохраняет при каждом переходе. */
    document.addEventListener('click', function () { SG.store.save(); });
    document.addEventListener('change', function () { SG.store.save(); });
    document.addEventListener('input', function () { SG.store.save(); });
    var q = {};
    try {
      (location.search || '').replace(/^\?/, '').split('&').forEach(function (p) {
        if (!p) return;
        var i = p.indexOf('=');
        q[decodeURIComponent(i < 0 ? p : p.slice(0, i))] =
          i < 0 ? '' : decodeURIComponent(p.slice(i + 1).replace(/\+/g, ' '));
      });
    } catch (e) {}
    SG.__gift = !!q.gift; if (SG.__gift) { document.body.classList.add("is-gift"); }
    /* Версия v=36 клала снимок заказа в localStorage — он и возвращал витрину на
       «Кого поздравляем?». Убираем его: заказ теперь живёт только в sessionStorage. */
    try { localStorage.removeItem('storygift_order_v1'); } catch (e) {}
    var saved = SG.store.load();
    /* Возврат со страницы оплаты ЮKassa: /?paid=<id заказа>.
       Ссылку на сказку не показываем, пока сервер не подтвердит платёж — этим занимается экран paycheck. */
    if (q.paid) {
      SG.__paidOrder = String(q.paid);
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
      SG.app.go('paycheck', { order: SG.__paidOrder });
      return;
    }
    if (q.gift) {
      /* Что задаёт сама ссылка: имя, подпись, пол, пожелание и тон. Вынесено в функцию,
         потому что после возврата из снимка ссылка применяется ещё раз — она свежее. */
      var applyGiftParams = function () {
        if (q.name) SG.state.name = cleanName(q.name);
        if (q.from) SG.state.sender = cleanName(q.from);
        if (q.gender) SG.state.gender = q.gender;
        /* Пожелание и тон из ссылки — параметр g (см. SG.packWish выше).
           Тон принимаем только из списка известных, иначе остаётся значение по умолчанию. */
        if (q.g) {
          var wish = SG.unpackWish(q.g);
          if (wish) {
            if (typeof wish.t === 'string' && wish.t.trim()) {
              SG.state.greeting = wish.t;
              SG.state.greetingCustom = true;
            } else {
              SG.state.greeting = '';
              SG.state.greetingCustom = false;
            }
            var tones = (window.GREETING && GREETING.tones) || [];
            for (var ti = 0; ti < tones.length; ti++) {
              if (tones[ti].id === wish.n) { SG.state.greetingTone = wish.n; break; }
            }
          }
        }
      };
      /* Данные сказки из сервера по токену id (с 17.12.2026): имя, подпись, пол,
         пожелание и тон лежат в заказе и приходят через api/gift.php. */
      var giftData = null;
      var applyGiftData = function () {
        if (!giftData) return;
        if (giftData.name) SG.state.name = cleanName(giftData.name);
        if (giftData.from) SG.state.sender = cleanName(giftData.from);
        if (giftData.gender === 'm' || giftData.gender === 'f') SG.state.gender = giftData.gender;
        if (typeof giftData.greeting === 'string' && giftData.greeting.trim()) {
          SG.state.greeting = giftData.greeting;
          SG.state.greetingCustom = true;
        } else {
          SG.state.greeting = '';
          SG.state.greetingCustom = false;
        }
        var tones = (window.GREETING && GREETING.tones) || [];
        for (var ti = 0; ti < tones.length; ti++) {
          if (tones[ti].id === giftData.tone) { SG.state.greetingTone = giftData.tone; break; }
        }
      };
      var applyAllGift = function () { applyGiftParams(); applyGiftData(); };
      var finishGift = function () {
        applyAllGift();
        /* Получатель уже был в сказке (открыл, прошёл, смотрел финалы) — возвращаем его
           туда же. Если имя в ссылке другое (другой подарок на этом телефоне) — не
           подмешиваем чужой прогресс, показываем обложку. */
        if (saved && saved.screen && saved.state &&
            (saved.state.name || '') === (SG.state.name || '')) {
          restoreSaved(saved, applyAllGift);
          return;
        }
        SG.app.go('gift');
      };
      if (q.id) {
        fetch(SG.platform.apiBase + '/gift.php?token=' + encodeURIComponent(q.id))
          .then(function (r) { return r.json(); })
          .then(function (res) { if (res && res.gift) giftData = res.gift; })
          .catch(function () {})
          .then(finishGift);
      } else {
        finishGift();
      }
      return;
    }
    /* Свой заказ: перезагрузка возвращает туда же, где человек был (сводка, «Подарок
       готов», сказка, «Все финалы»), а не на витрину. */
    if (saved && saved.screen) {
      restoreSaved(saved);
      return;
    }
    SG.app.go('home');
  }

  /* Возврат на сохранённый экран после перезагрузки. Экран оплаты не восстанавливаем:
     он сам запускает платёж — возвращаем на сводку, чтобы человек сам нажал «Оплатить». */
  function restoreSaved(saved, applyFresh) {
    var st = saved.state || {};
    STORE_FIELDS.forEach(function (k) { if (st[k] !== undefined) SG.state[k] = st[k]; });
    /* Снимок мог остаться от старой версии — длинные имя и подпись режем и здесь. */
    if (SG.state.name) SG.state.name = cleanName(SG.state.name);
    if (SG.state.sender) SG.state.sender = cleanName(SG.state.sender);
    SG.previewRun = !!saved.previewRun;
    if (applyFresh) applyFresh();
    var id = saved.screen === 'pay' ? 'summary' : saved.screen;
    if (id === 'home' || !SG.screens[id]) { SG.app.go('home'); return; }
    if (id === 'success' && !SG.state.token) { id = 'summary'; }
    SG.app.go(id, saved.params || {});
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
