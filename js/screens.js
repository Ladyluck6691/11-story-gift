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
    if (!t) return '';
    /* По code points, а не по UTF-16: иначе эмодзи в начале («🎄маша») не поднимет букву,
       а наивная нарезка может разорвать суррогатную пару. Берём первую букву в строке. */
    const chars = Array.from(t);
    for (let i = 0; i < chars.length; i++) {
      if (chars[i].toLowerCase() !== chars[i].toUpperCase()) {
        chars[i] = chars[i].toUpperCase();
        break;
      }
    }
    return chars.join('');
  }

  /* Лимит имени/подписи — 24 символа по code points: эмодзи считаем за один, а не за два. */
  function clampChars(str, max) {
    const chars = Array.from(String(str == null ? '' : str));
    return chars.length > max ? chars.slice(0, max).join('') : chars.join('');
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
  /* Толстая стрелка «назад» (правка 16.12.2026).

     Раньше здесь стоял текстовый символ-стрелка. Он всегда тонкий:
     толщина штриха задана в самом шрифте, и font-weight её почти не
     меняет — поэтому стрелка выглядела бледной при любом размере.
     Рисуем SVG, где толщину задаём сами. currentColor — чтобы цвет
     брался из CSS. */
  function backIcon() {
    return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" ' +
      'stroke="currentColor" stroke-width="2.6" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/></svg>';
  }

  function topbar(title, mod) {
    const el = SG.h(
      '<header class="topbar' + (mod ? ' topbar--' + mod : '') + '">' +
        '<button class="icon-btn" type="button" data-back aria-label="Назад">' + backIcon() + '</button>' +
        '<span class="topbar__title">' + title + '</span>' +
      '</header>'
    );
    el.querySelector('[data-back]').addEventListener('click', function () { SG.app.back(); });
    var sm = /^\u0428\u0430\u0433 (\d+) \u0438\u0437 (\d+)$/.exec(title);
    if (sm) {
      el.classList.add('topbar--step');
      var pbar = document.createElement('div');
      pbar.className = 'topbar__progress';
      var pfill = document.createElement('i');
      pfill.style.width = Math.round(sm[1] / sm[2] * 100) + '%';
      pbar.appendChild(pfill);
      el.appendChild(pbar);
    }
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
          '<li><b>Введите имя</b><span>Имя появится на волшебном свитке и в сказке.</span></li>' +
          '<li><b>Ребёнок выбирает</b><span>В двух местах сказка останавливается и ждёт решения.</span></li>' +
          '<li><b>Вы получаете ссылку</b><span>Отправьте её в мессенджер — работает в любом браузере.</span></li>' +
        '</ol>' +
        '<p class="muted">около 3 минут · 2 выбора · 3 финала · без подписки</p>' +
        '<button class="btn gold" data-close>Понятно</button>' +
      '</div>';

    const close = function () { root.innerHTML = ''; };
    root.querySelectorAll('[data-close]').forEach(function (b) {
      b.addEventListener('click', close);
    });
  }

  /* \u0428\u0442\u043e\u0440\u043a\u0430 \u00ab\u041f\u0443\u0431\u043b\u0438\u0447\u043d\u0430\u044f \u043e\u0444\u0435\u0440\u0442\u0430\u00bb (\u043f\u0440\u0430\u0432\u043a\u0430 17.12.2026).
     \u041d\u0443\u0436\u043d\u0430 \u0434\u043b\u044f \u043c\u043e\u0434\u0435\u0440\u0430\u0446\u0438\u0438 \u042eKassa: \u0441 \u0433\u043b\u0430\u0432\u043d\u043e\u0439 \u0441\u0442\u0440\u0430\u043d\u0438\u0446\u044b \u043e\u0442\u043a\u0440\u044b\u0432\u0430\u0435\u0442\u0441\u044f
     \u0434\u043e\u0433\u043e\u0432\u043e\u0440-\u043e\u0444\u0435\u0440\u0442\u0430: \u0443\u0441\u043b\u0443\u0433\u0430, \u0446\u0435\u043d\u0430 990 \u20bd, \u043c\u043e\u043c\u0435\u043d\u0442 \u0438\u0441\u043f\u043e\u043b\u043d\u0435\u043d\u0438\u044f, \u043a\u043e\u043d\u0442\u0430\u043a\u0442\u044b. */
  function openOfferSheet() {
    const root = document.getElementById('sheet-root');
    root.innerHTML =
      '<div class="sheet-backdrop" data-close></div>' +
      '<div class="sheet sheet--offer" role="dialog" aria-label="\u041f\u0443\u0431\u043b\u0438\u0447\u043d\u0430\u044f \u043e\u0444\u0435\u0440\u0442\u0430">' +
        '<h2>\u041f\u0443\u0431\u043b\u0438\u0447\u043d\u0430\u044f \u043e\u0444\u0435\u0440\u0442\u0430</h2>' +
        '<div class="offer-text">' +
          '<p class="offer-lead">\u0414\u043e\u0433\u043e\u0432\u043e\u0440-\u043e\u0444\u0435\u0440\u0442\u0430 \u043d\u0430 \u043e\u043a\u0430\u0437\u0430\u043d\u0438\u0435 \u0443\u0441\u043b\u0443\u0433\u0438 \u043f\u043e \u0441\u043e\u0437\u0434\u0430\u043d\u0438\u044e \u043f\u0435\u0440\u0441\u043e\u043d\u0430\u043b\u044c\u043d\u043e\u0439 \u0438\u043d\u0442\u0435\u0440\u0430\u043a\u0442\u0438\u0432\u043d\u043e\u0439 \u0432\u0438\u0434\u0435\u043e-\u0441\u043a\u0430\u0437\u043a\u0438.</p>' +
          '<p><b>1. \u041e\u0431\u0449\u0438\u0435 \u043f\u043e\u043b\u043e\u0436\u0435\u043d\u0438\u044f.</b> \u041d\u0430\u0441\u0442\u043e\u044f\u0449\u0438\u0439 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442 \u2014 \u043f\u0443\u0431\u043b\u0438\u0447\u043d\u0430\u044f \u043e\u0444\u0435\u0440\u0442\u0430 Овчаренко Наталья Геннадьевна, \u0441\u0430\u043c\u043e\u0437\u0430\u043d\u044f\u0442\u043e\u0433\u043e (\u043f\u043b\u0430\u0442\u0435\u043b\u044c\u0449\u0438\u043a \u043d\u0430\u043b\u043e\u0433\u0430 \u043d\u0430 \u043f\u0440\u043e\u0444\u0435\u0441\u0441\u0438\u043e\u043d\u0430\u043b\u044c\u043d\u044b\u0439 \u0434\u043e\u0445\u043e\u0434, \u0418\u041d\u041d 745205950350, \u0434\u0430\u043b\u0435\u0435 \u2014 \u0418\u0441\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c), \u0430\u0434\u0440\u0435\u0441\u043e\u0432\u0430\u043d\u043d\u0430\u044f \u043b\u044e\u0431\u043e\u043c\u0443 \u0444\u0438\u0437\u0438\u0447\u0435\u0441\u043a\u043e\u043c\u0443 \u043b\u0438\u0446\u0443 (\u0434\u0430\u043b\u0435\u0435 \u2014 \u0417\u0430\u043a\u0430\u0437\u0447\u0438\u043a). \u041e\u043f\u043b\u0430\u0442\u0430 \u0443\u0441\u043b\u0443\u0433\u0438 \u043e\u0437\u043d\u0430\u0447\u0430\u0435\u0442 \u043f\u043e\u043b\u043d\u043e\u0435 \u0441\u043e\u0433\u043b\u0430\u0441\u0438\u0435 \u0441 \u0443\u0441\u043b\u043e\u0432\u0438\u044f\u043c\u0438 \u043e\u0444\u0435\u0440\u0442\u044b (\u0441\u0442. 437 \u0413\u041a \u0420\u0424).</p>' +
          '<p><b>2. \u041f\u0440\u0435\u0434\u043c\u0435\u0442 \u0434\u043e\u0433\u043e\u0432\u043e\u0440\u0430.</b> \u0418\u0441\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c \u043e\u043a\u0430\u0437\u044b\u0432\u0430\u0435\u0442 \u0443\u0441\u043b\u0443\u0433\u0443 \u043f\u043e \u0441\u043e\u0437\u0434\u0430\u043d\u0438\u044e \u0438 \u043f\u0440\u0435\u0434\u043e\u0441\u0442\u0430\u0432\u043b\u0435\u043d\u0438\u044e \u0434\u043e\u0441\u0442\u0443\u043f\u0430 \u043a \u043f\u0435\u0440\u0441\u043e\u043d\u0430\u043b\u044c\u043d\u043e\u0439 \u0438\u043d\u0442\u0435\u0440\u0430\u043a\u0442\u0438\u0432\u043d\u043e\u0439 \u0432\u0438\u0434\u0435\u043e-\u0441\u043a\u0430\u0437\u043a\u0435 \u0441 \u0438\u043c\u0435\u043d\u0435\u043c \u043f\u043e\u043b\u0443\u0447\u0430\u0442\u0435\u043b\u044f, \u0443\u043a\u0430\u0437\u0430\u043d\u043d\u044b\u043c \u0417\u0430\u043a\u0430\u0437\u0447\u0438\u043a\u043e\u043c. \u0423\u0441\u043b\u0443\u0433\u0430 \u043e\u043a\u0430\u0437\u044b\u0432\u0430\u0435\u0442\u0441\u044f \u0432 \u044d\u043b\u0435\u043a\u0442\u0440\u043e\u043d\u043d\u043e\u0439 \u0444\u043e\u0440\u043c\u0435, \u0431\u0435\u0437 \u043f\u0435\u0440\u0435\u0434\u0430\u0447\u0438 \u043c\u0430\u0442\u0435\u0440\u0438\u0430\u043b\u044c\u043d\u043e\u0433\u043e \u043d\u043e\u0441\u0438\u0442\u0435\u043b\u044f.</p>' +
          '<p><b>3. \u0421\u0442\u043e\u0438\u043c\u043e\u0441\u0442\u044c \u0443\u0441\u043b\u0443\u0433\u0438.</b> 990 (\u0434\u0435\u0432\u044f\u0442\u044c\u0441\u043e\u0442 \u0434\u0435\u0432\u044f\u043d\u043e\u0441\u0442\u043e) \u0440\u0443\u0431\u043b\u0435\u0439 00 \u043a\u043e\u043f\u0435\u0435\u043a. \u041e\u043f\u043b\u0430\u0442\u0430 \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0438\u0442\u0441\u044f \u0432 \u043f\u043e\u043b\u043d\u043e\u043c \u043e\u0431\u044a\u0451\u043c\u0435 \u0447\u0435\u0440\u0435\u0437 \u043f\u043b\u0430\u0442\u0451\u0436\u043d\u044b\u0439 \u0441\u0435\u0440\u0432\u0438\u0441 \u042eKassa.</p>' +
          '<p><b>4. \u041c\u043e\u043c\u0435\u043d\u0442 \u0438\u0441\u043f\u043e\u043b\u043d\u0435\u043d\u0438\u044f \u0443\u0441\u043b\u0443\u0433\u0438.</b> \u0423\u0441\u043b\u0443\u0433\u0430 \u0441\u0447\u0438\u0442\u0430\u0435\u0442\u0441\u044f \u043e\u043a\u0430\u0437\u0430\u043d\u043d\u043e\u0439 \u0432 \u043c\u043e\u043c\u0435\u043d\u0442 \u043f\u0440\u0435\u0434\u043e\u0441\u0442\u0430\u0432\u043b\u0435\u043d\u0438\u044f \u0417\u0430\u043a\u0430\u0437\u0447\u0438\u043a\u0443 \u0434\u043e\u0441\u0442\u0443\u043f\u0430 \u043a \u0441\u043a\u0430\u0437\u043a\u0435 \u0432 \u0432\u0438\u0434\u0435 \u0443\u043d\u0438\u043a\u0430\u043b\u044c\u043d\u043e\u0439 \u0441\u0441\u044b\u043b\u043a\u0438: \u0441\u0441\u044b\u043b\u043a\u0430 \u043f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u0435\u0442\u0441\u044f \u043d\u0430 \u044d\u043a\u0440\u0430\u043d\u0435 \u0441\u0440\u0430\u0437\u0443 \u043f\u043e\u0441\u043b\u0435 \u0443\u0441\u043f\u0435\u0448\u043d\u043e\u0439 \u043e\u043f\u043b\u0430\u0442\u044b \u0438 \u043e\u0442\u043f\u0440\u0430\u0432\u043b\u044f\u0435\u0442\u0441\u044f \u043d\u0430 \u0443\u043a\u0430\u0437\u0430\u043d\u043d\u044b\u0439 \u043f\u0440\u0438 \u0437\u0430\u043a\u0430\u0437\u0435 \u043a\u043e\u043d\u0442\u0430\u043a\u0442. \u0421 \u044d\u0442\u043e\u0433\u043e \u043c\u043e\u043c\u0435\u043d\u0442\u0430 \u0443\u0441\u043b\u0443\u0433\u0430 \u0441\u0447\u0438\u0442\u0430\u0435\u0442\u0441\u044f \u0438\u0441\u043f\u043e\u043b\u043d\u0435\u043d\u043d\u043e\u0439.</p>' +
          '<p><b>5. \u041f\u043e\u0440\u044f\u0434\u043e\u043a \u043f\u043e\u043b\u0443\u0447\u0435\u043d\u0438\u044f.</b> \u0421\u043a\u0430\u0437\u043a\u0430 \u043e\u0442\u043a\u0440\u044b\u0432\u0430\u0435\u0442\u0441\u044f \u043f\u043e \u0441\u0441\u044b\u043b\u043a\u0435 \u0432 \u043b\u044e\u0431\u043e\u043c \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435, \u0431\u0435\u0437 \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438 \u043f\u0440\u0438\u043b\u043e\u0436\u0435\u043d\u0438\u0439 \u0438 \u0431\u0435\u0437 \u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0438. \u0414\u043e\u0441\u0442\u0443\u043f \u043f\u043e \u0441\u0441\u044b\u043b\u043a\u0435 \u0441\u043e\u0445\u0440\u0430\u043d\u044f\u0435\u0442\u0441\u044f.</p>' +
          '<p><b>6. \u0412\u043e\u0437\u0432\u0440\u0430\u0442.</b> \u0423\u0441\u043b\u0443\u0433\u0430 \u043d\u0430\u0434\u043b\u0435\u0436\u0430\u0449\u0435\u0433\u043e \u043a\u0430\u0447\u0435\u0441\u0442\u0432\u0430 \u0438 \u043e\u043a\u0430\u0437\u0430\u043d\u043d\u0430\u044f \u0432 \u043f\u043e\u043b\u043d\u043e\u043c \u043e\u0431\u044a\u0451\u043c\u0435 \u0432\u043e\u0437\u0432\u0440\u0430\u0442\u0443 \u043d\u0435 \u043f\u043e\u0434\u043b\u0435\u0436\u0438\u0442, \u0435\u0441\u043b\u0438 \u0438\u043d\u043e\u0435 \u043d\u0435 \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043b\u0435\u043d\u043e \u0437\u0430\u043a\u043e\u043d\u043e\u0434\u0430\u0442\u0435\u043b\u044c\u0441\u0442\u0432\u043e\u043c \u0420\u0424.</p>' +
          '<p><b>7. \u041f\u0435\u0440\u0441\u043e\u043d\u0430\u043b\u044c\u043d\u044b\u0435 \u0434\u0430\u043d\u043d\u044b\u0435.</b> \u0418\u043c\u044f \u043f\u043e\u043b\u0443\u0447\u0430\u0442\u0435\u043b\u044f \u0438 \u043a\u043e\u043d\u0442\u0430\u043a\u0442, \u0443\u043a\u0430\u0437\u0430\u043d\u043d\u044b\u0435 \u0417\u0430\u043a\u0430\u0437\u0447\u0438\u043a\u043e\u043c, \u0438\u0441\u043f\u043e\u043b\u044c\u0437\u0443\u044e\u0442\u0441\u044f \u0442\u043e\u043b\u044c\u043a\u043e \u0434\u043b\u044f \u043e\u043a\u0430\u0437\u0430\u043d\u0438\u044f \u0443\u0441\u043b\u0443\u0433\u0438.</p>' +
          '<p><b>8. \u041a\u043e\u043d\u0442\u0430\u043a\u0442\u044b.</b> Овчаренко Наталья Геннадьевна, \u0441\u0430\u043c\u043e\u0437\u0430\u043d\u044f\u0442\u044b\u0439 (\u043f\u043b\u0430\u0442\u0435\u043b\u044c\u0449\u0438\u043a \u041d\u041f\u0414), \u0418\u041d\u041d 745205950350, \u044d\u043b. \u043f\u043e\u0447\u0442\u0430: opal_6@mail.ru</p>' +
          '<p><b>9. \u041f\u0440\u043e\u0447\u0435\u0435.</b> \u041e\u0444\u0435\u0440\u0442\u0430 \u0434\u0435\u0439\u0441\u0442\u0432\u0443\u0435\u0442 \u0441 \u043c\u043e\u043c\u0435\u043d\u0442\u0430 \u0440\u0430\u0437\u043c\u0435\u0449\u0435\u043d\u0438\u044f \u043d\u0430 \u0441\u0430\u0439\u0442\u0435 storygift.ru. \u0418\u0441\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c \u0432\u043f\u0440\u0430\u0432\u0435 \u0438\u0437\u043c\u0435\u043d\u0438\u0442\u044c \u0443\u0441\u043b\u043e\u0432\u0438\u044f, \u0440\u0430\u0437\u043c\u0435\u0441\u0442\u0438\u0432 \u043d\u043e\u0432\u0443\u044e \u0440\u0435\u0434\u0430\u043a\u0446\u0438\u044e \u043d\u0430 \u044d\u0442\u043e\u0439 \u0441\u0442\u0440\u0430\u043d\u0438\u0446\u0435.</p>' +
        '</div>' +
        '<button class="btn gold" data-close>\u041f\u043e\u043d\u044f\u0442\u043d\u043e</button>' +
      '</div>';

    const close = function () { root.innerHTML = ''; };
    root.querySelectorAll('[data-close]').forEach(function (b) {
      b.addEventListener('click', close);
    });
  }

  /* Замок для взрослых (правка 16.12.2026).

     Стоит на кнопке «Заказать такую же сказку» в финале. Задача — чтобы малыш,
     который тыкает по экрану, не выкинул себя из только что пройденной сказки.

     Это скорость, а не пароль: двузначный пример останавливает дошкольника,
     но не школьника. Три неверных ответа — шторка молча закрывается, сказка
     остаётся на месте. Кнопки «Отмена», уводящей с экрана, нет намеренно.

     Важно: у получателя подарка CSS прячет [data-exit] (правило
     body.is-gift [data-exit]{display:none}). Поэтому кнопка заказа живёт
     под своим атрибутом data-gift-order и под то правило не попадает. */
  function adultLock(onPass) {
    const root = document.getElementById('sheet-root');
    const a = 7, b = 5;
    let tries = 0;

    root.innerHTML =
      '<div class="sheet-backdrop" data-close></div>' +
      '<div class="sheet" role="dialog" aria-label="Проверка для взрослых">' +
        '<h2>Проверка для взрослых</h2>' +
        '<p class="muted">Решите пример, чтобы продолжить.</p>' +
        '<p style="text-align:center;font-size:30px;font-weight:700;letter-spacing:.5px;margin:10px 0 16px">' + a + ' + ' + b + ' = ?</p>' +
        '<input type="text" inputmode="numeric" autocomplete="off" maxlength="2" aria-label="Ответ" ' +
          'style="width:100%;height:52px;text-align:center;font-size:24px;border-radius:14px;' +
          'border:1px solid var(--border);background:var(--surface);color:var(--text);margin-bottom:12px">' +
        '<button class="btn gold" type="button" data-lock-check>Продолжить</button>' +
        '<div class="spacer"></div>' +
        '<button class="linkbtn" type="button" data-close>Закрыть</button>' +
      '</div>';

    const close = function () { root.innerHTML = ''; };
    const input = root.querySelector('input');

    function check() {
      if (String(input.value).trim() === String(a + b)) {
        close();
        SG.platform.haptic('light');
        onPass();
        return;
      }
      tries++;
      if (tries >= 3) { close(); return; }
      input.value = '';
      input.focus();
      SG.toast('Неверно. Осталось попыток: ' + (3 - tries));
    }

    root.querySelectorAll('[data-close]').forEach(function (el) {
      el.addEventListener('click', close);
    });
    root.querySelector('[data-lock-check]').addEventListener('click', check);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') check(); });
    setTimeout(function () { input.focus(); }, 80);
  }

  /* ================= S1. Витрина ================= */
  SG.screens.home = function () {
    const el = SG.h(
      '<section>' +
        '<div class="hero">' +
          '<div class="snow">' + makeSnow(16) + '</div>' +
          '<span class="badge">Новогодняя сказка</span>' +
          '<h1>Подарок с сюжетом</h1>' +
          '<p>Сказка, где {name} сам выбирает путь — и получает свой финал.</p>' +
          '<ul class="facts">' +
            '<li><b>30 сек</b><span>попробовать</span></li>' +
            '<li><b>3 мин</b><span>вся сказка</span></li>' +
            '<li><b>3</b><span>финала</span></li>' +
          '</ul>' +
        '</div>' +

        '<button class="btn btn--dock" type="button" data-create>Создать поздравление</button>' +
        '<div class="spacer"></div>' +
        '<button class="btn secondary" type="button" data-how>Как это работает</button>' +
        '<div class="spacer"></div>' +

        '<button class="card demo-card" type="button" data-demo>' +
          '<span class="demo-card__art">🎬</span>' +
          '<span class="demo-card__body">' +
            '<b>Демо за 30 секунд</b>' +
            '<span class="muted small">Две развилки — и сразу сюжет. Без имени, без оплаты</span>' +
          '</span>' +
          '<span class="demo-card__arrow">→</span>' +
        '</button>' +

        '<footer class="site-footer" aria-label="Сведения о продавце">' +
          '<p class="site-footer__title">StoryGift — подарок с сюжетом</p>' +
          '<p class="muted small">Исполнитель: Овчаренко Наталья Геннадьевна, самозанятый (плательщик НПД), ИНН 745205950350</p>' +
          '<p class="muted small">Почта: <a href="mailto:opal_6@mail.ru">opal_6@mail.ru</a></p>' +
          '<p class="muted small"><b>Порядок получения заказа:</b> цифровой товар — персональная интерактивная видео-сказка. Доступ в виде уникальной ссылки предоставляется мгновенно на экране и отправляется на указанный при заказе контакт сразу после успешной оплаты.</p>' +
          '<button class="linkbtn site-footer__offer" type="button" data-offer>Публичная оферта</button>' +
        '</footer>' +
      '</section>'
    );

    /* Пришёл с финала — подпись говорит про заказ такой же. Остальным
       (случайный заход, реклама) остаётся обычный текст: иначе вопрос
       «Понравилась сказка?» был бы про то, чего человек не видел. */
    el.querySelector('.hero p').textContent = SG.__fromFinale
      ? 'Понравилась сказка? Такую же можно заказать — с другим именем и своим финалом.'
      : 'Сказка, где ' + (cap(SG.state.name) || 'ребёнок') + ' сам выбирает путь — и получает свой финал.';

    el.querySelector('[data-create]').addEventListener('click', function () { SG.app.go('name'); });
    el.querySelector('[data-how]').addEventListener('click', openHowSheet);
    el.querySelector('[data-demo]').addEventListener('click', function () { SG.app.go('demo', { mode: 'intro' }); });
    el.querySelector('[data-offer]').addEventListener('click', openOfferSheet);

    return { el: el };
  };

  /* ================= S3. Имя получателя ================= */
  SG.screens.name = function () {
    const el = SG.h(
      '<section>' +
        topbar(stepLabel(1)).outerHTML +
        '<h1>Кого поздравляем?</h1>' +
        '<p class="muted">Имя появится на волшебном свитке и в сказке.</p>' +
        '<div class="spacer"></div>' +
        '<label class="field">' +
          '<span>Имя получателя</span>' +
          '<input id="name-input" type="text" inputmode="text" autocomplete="off" ' +
                 'placeholder="Например, Маша" value="">' +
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
        '<button class="btn btn--dock" type="button" data-next>' + nextLabel('Дальше') + '</button>' +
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

    input.value = clampChars(SG.state.name || '', 24);
    rare.checked = !!SG.state.rare;
    preview.textContent = input.value.trim() || '—';

    input.addEventListener('input', function () {
      const clamped = clampChars(input.value, 24);
      if (clamped !== input.value) input.value = clamped;
      preview.textContent = input.value.trim() || '—';
      err.hidden = true;
      input.classList.remove('is-error');
    });

    el.querySelector('[data-next]').addEventListener('click', function () {
      const value = clampChars(input.value.trim(), 24);
      if (Array.from(value).length < 2) {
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
    const el = SG.h(
      '<section>' +
        topbar(stepLabel(2)).outerHTML +
'<h1>От кого поздравление?</h1>' +
'<p class="muted">Мама, папа, бабушка, дедушка — как подписать подарок.</p>' +
        '<div class="spacer"></div>' +
        '<label class="field">' +
'<span>Подпись под подарком</span>' +
'<input id="sender" type="text" placeholder="Мама и папа" ' +
            'autocomplete="off" value="' + esc(clampChars(SG.state.sender, 24)) + '">' +
        '</label>' +
'<button class="btn btn--dock" type="button" data-next>' + nextLabel('Дальше') + '</button>' +
      '</section>'
    );

    const senderInput = el.querySelector('#sender');
    senderInput.addEventListener('input', function () {
      const clamped = clampChars(senderInput.value, 24);
      if (clamped !== senderInput.value) senderInput.value = clamped;
      SG.state.sender = senderInput.value.trim();
    });

    function next() {
      SG.state.sender = senderInput.value.trim();
      if (saveAndReturn()) return;
      SG.app.go('greeting');
    }

    el.querySelector('[data-next]').addEventListener('click', next);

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
        topbar(stepLabel(3)).outerHTML +
        '<h1>Пожелание для ' + esc(genName(name)) + '</h1>' +
        '<p class="muted">Это появится в самом конце, когда сказка закончится. Можно оставить готовый текст, можно написать своими словами.</p>' +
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
        '<button class="btn btn--dock" type="button" data-next>' + nextLabel('Дальше') + '</button>' +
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
          '<p class="muted small">Две развилки, как в настоящей сказке. Она длиннее — и заканчивается своим финалом.</p>' +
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
      /* Демо доиграло: кадр сжимается, снизу карточка с кнопками. */
      el.classList.add('is-ended');

      const name = (SG.state.name || '').trim();

      /* Карточка одна и та же на обоих экранах. Отличается только последняя
         фраза — она про тариф и нужна лишь в заказе — и кнопка внизу. */
      const endText = 'Это фрагмент сказки. Здесь было два выбора. ' +
        'В настоящей сказке столько же развилок, но она идёт дольше и заканчивается своим финалом — ' +
        'тем, который выберет ребёнок.';
      const endTail = ' Дальше — тариф и оплата, ссылка придёт сразу после неё.';

      end.innerHTML =
        '<div class="card note">' +
          '<b>Настоящая сказка длиннее</b>' +
          '<p class="muted small">' + esc(endText + (mode === 'order' ? endTail : '')) + '</p>' +
        '</div>' +
        '<button class="btn" type="button" data-continue>' +
          (mode === 'order' ? 'Продолжить — оформить' : 'Создать полную сказку') +
        '</button>' +
        '<div class="spacer"></div>' +
        '<button class="linkbtn" type="button" data-again>Посмотреть ещё раз</button>';

      end.querySelector('[data-continue]').addEventListener('click', continueOrder);
      end.querySelector('[data-again]').addEventListener('click', function () {
        end.innerHTML = '';
        startDemo();
      });
    }

    function startDemo() {
      stage.innerHTML = '';
      /* Снимаем «постер»: иначе класс is-idle остаётся и «Пропустить демо»
         висит на всех кадрах поверх кнопок плеера. */
      el.classList.remove('is-idle');
      player = SG.player.create(stage, {
        story: DEMO,
        vars: { name: cap(SG.state.name || 'друг') },
        onFinish: showEnd
      });
      player.start();
    }

    (function(){var hint=el.querySelector("#demo-hint");if(!hint){startDemo();return;}el.classList.add("is-idle");stage.appendChild(hint);stage.classList.add("has-poster");stage.style.backgroundImage="url('assets/scenes/intro.webp')";var b=document.createElement("button");b.className="btn";b.type="button";b.textContent="\u0421\u043c\u043e\u0442\u0440\u0435\u0442\u044c \u0434\u0435\u043c\u043e";b.addEventListener("click",function(){stage.classList.remove("has-poster");stage.style.backgroundImage="";stage.innerHTML="";startDemo();});hint.appendChild(b);})();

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
        greetCard({ name: cap(SG.state.name || 'друг'), sender: SG.state.sender || '', gender: SG.state.gender || '', cls: 'is-compact' }) +
        '<button class="btn btn--dock" type="button" data-next>Дальше</button>' +
      '</section>'
    );

    const screen = el.querySelector('#phone-stage');
    let player = null;

    function startPhone() {
      screen.innerHTML = '';
      player = SG.player.create(screen, {
        story: DEMO,
        vars: { name: cap(SG.state.name || 'друг') },
        onFinish: function () { }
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
        topbar(stepLabel(4)).outerHTML +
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
        '<button class="btn btn--dock" type="button" data-next>Продолжить — ' + t.price + ' ₽</button>' +
        '<div class="spacer"></div>' +
        '<button class="btn secondary" type="button" data-preview>' + previewLabel + '</button>' +
      '</section>'
    );

    el.querySelector('[data-next]').addEventListener('click', function () {
      if (!(SG.state.name || '').trim()) { SG.app.go('name'); return; }
      if (saveAndReturn()) return;
      SG.app.go('summary');
    });
    el.querySelector('[data-preview]').addEventListener('click', function () {
      SG.previewRun = true;
      SG.app.go('gift');
    });

    return { el: el, back: true };
  };

  /* ================= S9. Проверка заказа ================= */
  SG.screens.summary = function () {
    const tariff = PRICING[SG.state.tariff];
    /* Пожелание целиком — до оплаты, чтобы мама прочитала, что именно получит ребёнок.
       Собираем так же, как на экране «Пожелание»: шаблон тона или свои слова + имя. */
    const greetText = tpl(SG.greeting.current(), {
      name: SG.state.name || 'ребёнок',
      gender: SG.state.gender || '',
      sender: SG.state.sender || ''
    });
    const rows = [
      { label: 'Получатель', value: (SG.state.name || '—') +
          (SG.state.gender ? (SG.state.gender === 'f' ? ' · девочка' : ' · мальчик') : ''), go: 'name' },
      { label: 'От кого', value: SG.state.sender || 'Не указано', go: 'details' },
      { label: 'Поздравление', value: SG.state.greetingCustom ? 'Свои слова' : 'Готовый текст — ' + SG.greeting.toneLabel().toLowerCase(), go: 'greeting' }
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
              '<span class="row-line__value">' + esc(r.value) + '</span>' +
              '<span class="row-line__edit">✎</span>' +
            '</button>';
          }).join('') +
          '<div class="row-line row-line--total">' +
            '<span class="row-line__label">Итого</span>' +
            '<span class="row-line__value">' + tariff.price + ' ₽</span>' +
          '</div>' +
        '</div>' +
        (greetText
          ? '<div class="card greet-preview">' +
              '<span class="muted small">Текст поздравления</span>' +
              '<p class="greet-preview__text" style="margin:8px 0 0;white-space:pre-wrap">' + esc(greetText) + '</p>' +
            '</div>'
          : '') +
        '<p class="muted small">Без подписки. Оплата один раз. Ссылка выдаётся сразу после оплаты.</p>' +
        '<button class="btn btn--dock" type="button" data-pay>Оплатить ' + tariff.price + ' ₽</button>' +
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

  /* ================= S10. Оплата: уходим на страницу ЮKassa ================= */
  SG.screens.pay = function () {
    const tariff = PRICING[SG.state.tariff];
    const el = SG.h(
      '<section class="center pay-screen">' +
        '<div class="spinner"></div>' +
        '<h2>Переходим к оплате…</h2>' +
        '<p class="muted">' + tariff.title + ' · ' + tariff.price + ' ₽</p>' +
        '<p class="muted small">Откроется страница оплаты ЮKassa.</p>' +
      '</section>'
    );

    SG.platform.pay({
      tariff: SG.state.tariff,
      name: SG.state.name,
      gender: SG.state.gender,
      from: SG.state.sender,
      greeting: SG.state.greeting || '',
      tone: SG.state.greetingTone || 'warm'
    }).then(function (res) {
      if (res && res.status === 'failed') {
        SG.toast('Не удалось перейти к оплате. Попробуйте ещё раз');
        SG.app.back();
      }
      /* status === 'redirect' — страница уже уходит на ЮKassa */
    });

    return { el: el };
  };

  /* ================= S11. Возврат из ЮKassa: ждём подтверждения =================
     Ссылка на сказку выдаётся только после того, как сервер увидит платёж
     оплаченным (status.php сам переспрашивает ЮKassa). */
  SG.screens.paycheck = function (params) {
    const order = (params && params.order) || SG.__paidOrder || '';
    const el = SG.h(
      '<section class="center pay-screen">' +
        '<div class="spinner"></div>' +
        '<h2>Проверяем оплату…</h2>' +
        '<p class="muted small">Обычно это занимает несколько секунд</p>' +
      '</section>'
    );

    let stopped = false;
    let tries = 0;

    function poll() {
      if (stopped) return;
      fetch(SG.platform.apiBase + '/status.php?order=' + encodeURIComponent(order))
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (stopped) return;
          if (res && res.status === 'paid' && res.token) {
            stopped = true;
            SG.state.token = res.token;
            SG.app.replace('success');
            return;
          }
          if (res && res.status === 'canceled') {
            stopped = true;
            SG.toast('Оплата не прошла. Попробуйте ещё раз');
            SG.app.replace('summary');
            return;
          }
          tries++;
          if (tries > 40) {
            stopped = true;
            SG.toast('Оплата ещё не подтверждена. Загляните позже');
            return;
          }
          setTimeout(poll, 2000);
        })
        .catch(function () {
          if (stopped) return;
          tries++;
          if (tries > 40) { stopped = true; return; }
          setTimeout(poll, 3000);
        });
    }

    poll();
    return { el: el, destroy: function () { stopped = true; } };
  };

  /* ================= S12. Готово: ссылка ================= */
  SG.screens.success = function () {
    /* Ссылка на подарок (правка 16.12.2026).

       Раньше здесь стоял выдуманный домен и токен: ссылка вела в никуда.

       Теперь адрес собирается из текущего location. На GitHub Pages это
       ladyluck6691.github.io/11-story-gift/, на своём домене — он же.
       При переезде на красивый адрес менять код не нужно: ссылка сама
       станет вида skazka.ru/?gift=1&name=Оля.

       Параметры те же, что читает boot() в app.js: gift, name, from,
       gender. Пол важен — от него зависят окончания в сказке
       («шагнул» / «шагнула»). Токен уходит параметром id: сейчас он не
       используется, но пригодится, когда появится учёт заказов.
       Пожелание мамы (свои слова) и тон упакованы в параметр g
       (SG.packWish в app.js) — с 16.12.2026 они доезжают до получателя. */
    /* Ссылка на подарок (с 17.12.2026). В адресе только gift=1 и id —
       токен оплаченного заказа. Имя, подпись, пол, пожелание и тон
       лежат на сервере (таблица orders) и приходят по токену через api/gift.php.
       Дописать в адрес другое имя руками больше нельзя: данные берутся из базы. */
    function giftLink() {
      var base = location.protocol + '//' + location.host +
        location.pathname.replace(/index\.html?$/i, '');
      var q = ['gift=1'];
      if (SG.state.token) q.push('id=' + encodeURIComponent(SG.state.token));
      return base + '?' + q.join('&');
    }

    const link = giftLink();
    const el = SG.h(
      '<section>' +
        topbar('Заказ').outerHTML +
        '<div class="hero hero--small"><div class="snow">' + makeSnow(10) + '</div>' +
          '<h1>Подарок готов</h1>' +
          '<p>Ссылка работает в любом браузере — Telegram не обязателен.</p>' +
        '</div>' +
        greetCard({ name: cap(SG.state.name || 'друг'), sender: SG.state.sender || '', gender: SG.state.gender || '', cls: 'is-compact' }) +
        /* Плашка со ссылкой (правка 16.12.2026).

           Была декоративной: показывала все сто символов адреса, занять
           четыре строки, и ничего не делала при нажатии. Теперь это
           кнопка: одна строка с многоточием, нажатие копирует. Нужна как
           запасной путь — если браузер заблокирует буфер обмена, ссылку
           можно взять отсюда. */
        '<button class="link-box link-box--tap" type="button" data-copy-link ' +
          'aria-label="Скопировать ссылку">' + esc(link) + '</button>' +
        /* Кнопки в столбик, а не в ряд: «Скопировать ссылку» в половину
           ширины не влезает — 167px против 154 доступных. */
        '<div class="done-actions">' +
          '<button class="btn secondary compact" type="button" data-copy>Скопировать ссылку</button>' +
          '<button class="btn secondary compact" type="button" data-open>Открыть сказку</button>' +
        '</div>' +
        '<button class="linkbtn" type="button" data-again>Создать ещё одну сказку</button>' +
        '<div class="done-tail"></div>' +
        '<button class="btn btn--dock" type="button" data-share>Поделиться</button>' +
      '</section>'
    );

    function copyLink() {
      SG.platform.copy(link).then(function (ok) {
        SG.toast(ok ? 'Ссылка скопирована' : 'Скопируйте вручную: ' + link);
      });
    }

    el.querySelector('[data-copy]').addEventListener('click', copyLink);
    /* Плашка со ссылкой тоже копирует — иначе она была бы просто украшением */
    el.querySelector('[data-copy-link]').addEventListener('click', copyLink);

    el.querySelector('[data-share]').addEventListener('click', function () {
      /* Текст для пересылки. Раньше стоял шаблон про квест —
         «прошёл новогодний квест, попробуй и ты». Для подарка неверно:
         мама не зовёт ребёнка в квест, она дарит сказку. */
      const text = (SG.state.sender ? SG.state.sender + ' дарит' : 'Тебе подарок') +
        (SG.state.name ? ' — ' + cap(SG.state.name) + '!' : '!') +
        ' Новогодняя сказка, где всё зависит от твоего выбора.';
      if (navigator.share) {
        navigator.share({ title: 'Подарок с сюжетом', text: text, url: link }).catch(function () {});
      } else {
        SG.platform.copy(text + ' ' + link).then(function () {
          SG.toast('Текст и ссылка скопированы');
        });
      }
    });

    el.querySelector('[data-open]').addEventListener('click', function () { SG.app.go('gift'); });
    el.querySelector('[data-again]').addEventListener('click', function () {
      SG.state.token = '';
      SG.app.restart('name');
    });

    return { el: el, back: true };
  };

  /* ================= R0. Открытие подарка ================= */
  SG.screens.gift = function () {
    const sender = SG.state.sender || '';
    /* В предпросмотре с тарифа кнопка не работает: оплата ещё не прошла.
       Имя берём из того же поля, что и поздравление (SG.state.name),
       поэтому «Оля откроет подарок…» совпадает с «С Новым годом, Оля!». */
    const preview = !!SG.previewRun;
    const childName = cap(SG.state.name) || 'Ребёнок';
    const el = SG.h(
      '<section class="gift-open">' +
        '<div class="snow">' + makeSnow(20) + '</div>' +
        '<div class="gift-open__art" style="background-image:url(assets/scenes/cover.jpg)"></div>' +
        '<h1>' + esc(cap(SG.state.name) || 'Друг') + ', тебе подарок</h1>' +
        (sender ? '<p class="muted">' + esc(sender) + '</p>' : '') +
        '<p class="muted small">около 3 мин · 2 выбора · 3 финала</p>' +
        (preview ? '<p class="preview-note">' + esc(childName) +
          ' откроет подарок и попадёт в сказку. Кнопка заработает после оплаты.</p>' : '') +
        /* Вариант D. Работающая кнопка закреплена внизу, как на всех
           остальных экранах. «Открыть» с замком стоит в тексте выше и
           притушена: она ничего не открывает, поэтому не должна тянуть
           палец на себя. Обычный путь ребёнка не меняется. */
        (preview
          ? '<button class="btn gold is-quiet" type="button" data-open>' +
              '\uD83D\uDD12 Открыть</button>' +
            '<div class="spacer"></div>' +
            '<button class="btn btn--dock" type="button" data-finale-preview>' +
              'Посмотреть финал</button>'
          : '<div class="spacer"></div>' +
            '<button class="btn btn--dock gold" type="button" data-open>Открыть</button>') +
      '</section>'
    );

    el.querySelector('[data-open]').addEventListener('click', function () {
      if (preview) { SG.toast('Откроется после оплаты'); return; }
      SG.platform.haptic('medium');
      SG.app.go('play');
    });
    if (preview) {
      el.classList.add('is-preview');
      el.querySelector('[data-finale-preview]').addEventListener('click', function () {
        SG.app.go('finalePreview');
      });
    }

    if (SG.previewRun) {
      el.insertAdjacentHTML('afterbegin',
        '<button class="linkbtn" type="button" data-to-tariffs style="margin:0 0 12px">\u2190 \u041A \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u0438\u044E</button>');
      el.querySelector('[data-to-tariffs]').addEventListener('click', function () {
        SG.previewRun = false;
        SG.app.go('tariffs');
      });
    }

    return { el: el };
  };

  /* ============ R1b. Финал для предпросмотра (до оплаты) ============
     Мама видит, чем заканчивается сказка и как выглядит её поздравление.
     Кнопок «пройти другой путь» нет: они доступны только после оплаты. */
  SG.screens.finalePreview = function () {
    const vars = {
      name: cap(SG.state.name || 'друг'),
      sender: SG.state.sender || '', gender: SG.state.gender || ''
    };
    const all = (window.QUEST && QUEST.finales) || {};
    const f = all.F1 || { title: '', text: '', wish: '' };
    const total = Object.keys(all).length || 3;

    const el = SG.h(
      '<section>' +
        '<button class="linkbtn" type="button" data-to-tariffs style="margin:0 0 12px">← К оформлению</button>' +
        '<div class="finale">' +
          '<div class="finale__art" style="background-image:url(\'assets/scenes/finale_help.webp\')!important"></div>' +
          '<span class="badge">Финал 1 из ' + total + '</span>' +
          '<h1>' + esc(tpl(f.title, vars)) + '</h1>' +
          '<p class="finale__lead">' + esc(tpl(f.text, vars)) + '</p>' +
          greetCard({ name: vars.name, sender: vars.sender, finaleId: 'F1', vars: vars, cls: 'is-finale' }) +
          '<p class="preview-note">Так сказка заканчивается. Целиком она откроется после оплаты.</p>' +
          '<div class="spacer"></div>' +
          '<button class="btn" type="button" data-to-tariffs>Оформить подарок</button>' +
        '</div>' +
      '</section>'
    );

    el.querySelectorAll('[data-to-tariffs]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        SG.previewRun = false;
        SG.app.go('tariffs');
      });
    });

    return { el: el, back: true };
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

    /* Голос про подарок на ёлке: звучит на финальном экране поверх музыки,
       только озвучка — текстом не показываем. Файлы — window.TREE_VOICE. */
    let treeVoice = null;
    let treeVoiceTimer = 0;
    function stopTreeVoice() {
      if (treeVoiceTimer) { clearTimeout(treeVoiceTimer); treeVoiceTimer = 0; }
      if (treeVoice) { try { treeVoice.pause(); } catch (e) {} treeVoice = null; }
    }

    const vars = {
      name: cap(SG.state.name || 'друг'),
      sender: SG.state.sender || '', gender: SG.state.gender || ''
    };

    /* Выход из подарка: если сказка куплена — на экран ссылки, иначе на витрину. */
    function exitGift() {
      SG.platform.haptic('light');
      if (SG.state.token) { SG.app.go('success'); return; }
      if (SG.previewRun) { SG.previewRun = false; SG.app.go('tariffs'); return; }
      SG.app.restart('home');
    }

    function start() {
      stopTreeVoice();
      if (player) player.destroy();   /* гасит остатки прошлого прохода: голос и музыку */
      stageRoot.hidden = false;
      finaleRoot.innerHTML = '';
      stageRoot.innerHTML = '';
      player = SG.player.create(stageRoot, {
        story: QUEST,
        vars: vars,
        onFinish: showFinale
      });
      player.start();
    }

    function showFinale(res) {
      if (player) player.destroy({ keepMusic: true });
      stageRoot.hidden = true;

      const fid = res.finale || 'F2';
      const f = QUEST.finales[fid];
      var treePick = '';
      (res.path || []).forEach(function (p) {
        if ((p.choice === 'GIFT_TREE' || p.choice === 'c3') && p.option) treePick = p.option;
      });
      const bgImg = treePick ? ('tree_' + treePick) : 'finale';
      SG.finalesOpened(fid);

      const idx = Object.keys(QUEST.finales).indexOf(fid) + 1;
      const total = Object.keys(QUEST.finales).length;
      const pips = Object.keys(QUEST.finales).map(function (k) {
        return '<i class="' + (SG.state.opened.indexOf(k) !== -1 ? 'on' : '') + '"></i>';
      }).join('');

      /* Получателю подарка (заказа нет) показываем кнопку заказа под своим
         атрибутом: [data-exit] в этом режиме скрыт правилом
         body.is-gift [data-exit]{display:none}. Покупателю она не нужна —
         у него уже есть готовая ссылка, её отдаёт экран «Подарок готов». */
      const isRecipient = !SG.state.token && !SG.previewRun;

      finaleRoot.innerHTML =
        '<div class="finale">' +
          '<div class="finale__art" style="background-image:url(\'assets/scenes/' + bgImg + '.webp\')!important"></div>' +
          '<span class="badge">Финал ' + idx + ' из ' + total + '</span>' +
          '<h1>' + esc(tpl(f.title, vars)) + '</h1>' +
          '<p class="finale__lead">' + esc(tpl(f.text, vars)) + '</p>' +
          greetCard({ name: vars.name, sender: vars.sender, finaleId: fid, vars: vars, cls: 'is-finale' }) +
          '<div class="pips">' + pips + '</div>' +
          '<button class="btn" type="button" data-again>Пройти другой путь</button>' +
          '<div class="spacer"></div>' +
          '<button class="btn secondary" type="button" data-collection>Все финалы</button>' +
          '<div class="spacer"></div>' +
          '<button class="btn secondary" type="button" data-exit>Выйти из сказки</button>' +
          (isRecipient
            ? '<button class="btn gold" type="button" data-gift-order style="margin-top:14px">' +
                'Заказать такую же сказку в подарок \uD83C\uDF81</button>'
            : '') +
        '</div>';

      finaleRoot.querySelector('[data-again]').addEventListener('click', start);
      finaleRoot.querySelector('[data-collection]').addEventListener('click', function () {
        SG.app.go('collection');
      });
      var sgBack = document.createElement('button');
      sgBack.type = 'button';
      sgBack.innerHTML = backIcon();
      /* Стрелка в углу больше не ведёт к оплате (правка 16.12.2026).

         Раньше она вызывала exitGift(), а тот у получателя подарка открывал
         витрину — то есть случайный тап малыша выбрасывал его с финала прямо
         на страницу заказа, откуда возврата к сказке нет.

         Теперь она делает то же, что «Пройти другой путь»: возвращает в начало
         сказки. Испортить этим нельзя — собранные финалы остаются в SG.state.opened,
         имя и отправитель тоже сохраняются. */
      sgBack.setAttribute('aria-label', 'Начать сказку сначала');
      sgBack.className = 'sg-back';
      sgBack.addEventListener('click', function () {
        SG.platform.haptic('light');
        start();
      });
      finaleRoot.insertBefore(sgBack, finaleRoot.firstChild);
      finaleRoot.querySelector('[data-exit]').addEventListener('click', exitGift);

      var ordBtn = finaleRoot.querySelector('[data-gift-order]');
      if (ordBtn) {
        ordBtn.addEventListener('click', function () {
          adultLock(function () {
            /* М5. «Заказать такую же» — это новый заказ, а не продолжение подарка.
               Стираем всё, что приехало из чужой ссылки: имя ребёнка, подпись,
               пожелание, открытые финалы и сам хвост ?gift=… в адресной строке.
               Иначе витрина и новый заказ унаследуют имя Маши. */
            try { localStorage.removeItem('storygift_gift_v1'); } catch (e) {}
            SG.state.name = ''; SG.state.sender = ''; SG.state.gender = '';
            SG.state.greeting = ''; SG.state.greetingCustom = false;
            SG.state.greetingTone = (window.GREETING && GREETING.defaultTone) || 'warm';
            SG.state.opened = []; SG.state.token = '';
            SG.state.photo = false; SG.state.photoSrc = '';
            SG.state.editing = false; SG.state.editReturn = '';
            SG.previewRun = false; SG.__gift = false;
            document.body.classList.remove('is-gift');
            try {
              if (window.history && history.replaceState) history.replaceState(null, '', location.pathname);
            } catch (e) {}
            SG.__fromFinale = true;
            SG.app.restart('home');
          });
        });
      }

      /* Озвучка подарка на ёлке. Играет поверх музыки через 0.6 с после показа
         экрана; текстом не показываем (просьба от 17.12.2026). */
      stopTreeVoice();
      var tvFile = (window.TREE_VOICE || {})[treePick] || '';
      if (tvFile) {
        treeVoiceTimer = setTimeout(function () {
          treeVoiceTimer = 0;
          try {
            treeVoice = new Audio('assets/audio/' + tvFile + '?v=9');
            treeVoice.preload = 'auto';
            var tvPlay = treeVoice.play();
            if (tvPlay && tvPlay.catch) tvPlay.catch(function () {});
          } catch (e) {}
        }, 600);
      }
    }

    start();

    return {
      el: el,
      destroy: function () { stopTreeVoice(); if (player) player.destroy(); }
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
              '<span class="finale-card__art">' + (isOpen ? '<img class="fin-img" src="assets/scenes/finale.webp" alt="">' : '🔒') + '</span>' +
              '<b>' + (isOpen ? esc(tpl(f.title, vars)) : 'Не открыт') + '</b>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<button class="btn btn--dock" type="button" data-again>Начать заново</button>' +
        '<div class="spacer"></div>' +
        '<button class="linkbtn" type="button" data-exit>Выйти</button>' +
        /* Тихая дверь назад к подарку (правка 16.12.2026).

           До этого на экране «Все финалы» у получателя подарка оставалась одна
           кнопка «Начать заново»: «Выйти» скрыта правилом body.is-gift [data-exit].
           Получался круг — сказка начиналась с начала, и выйти было некуда.
           Ведём не на витрину (это страница продажи), а на экран с коробкой:
           там знакомая кнопка «Открыть» и можно просто отдать телефон. */
        '<button class="btn secondary" type="button" data-to-gift style="margin-top:10px">\u2190 К подарку</button>' +
      '</section>'
    );

    el.querySelector('[data-again]').addEventListener('click', function () {
      SG.app.go('play');
    });
    el.querySelector('[data-exit]').addEventListener('click', function () {
      if (SG.state.token) { SG.app.go('success'); return; }
      SG.app.restart('home');
    });
    el.querySelector('[data-to-gift]').addEventListener('click', function () {
      SG.platform.haptic('light');
      SG.app.go('gift');
    });

    return { el: el, back: true };
  };
})(window);
