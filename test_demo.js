// Смоук-тест: главная → демо без имени → финал демо → «Создать полную сказку».
// Запуск: node test_demo.js  (нужен установленный jsdom)
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const html = fs.readFileSync(path.join(__dirname, 'storygift.html'), 'utf8');
const errors = [];

const dom = new JSDOM(html, {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  url: 'https://example.local/',
  virtualConsole: new (require('jsdom').VirtualConsole)()
    .on('jsdomError', (e) => errors.push('jsdomError: ' + e.message))
    .on('error', (...a) => errors.push('console.error: ' + a.join(' ')))
});

const { window } = dom;
const doc = window.document;
/* jsdom не реализует scrollTo/scrollIntoView — это шум среды, не ошибка приложения. */
window.scrollTo = function () {};
window.HTMLElement.prototype.scrollIntoView = function () {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) { console.log('FAIL: ' + msg); process.exitCode = 1; }
  else console.log('ok   ' + msg);
}

(async () => {
  await sleep(400);

  const demoCard = doc.querySelector('[data-demo]');
  assert(!!demoCard, 'на главной есть карточка демо');

  demoCard.click();
  await sleep(300);

  assert(!doc.querySelector('#demo-name'), 'экрана с полем имени нет');
  assert(!doc.querySelector('input[type="text"]'), 'в демо нет ни одного текстового поля');
  assert(!!doc.querySelector('#demo-stage'), 'плеер запустился сразу');
  assert(/Здравствуй, друг/.test(doc.body.textContent), 'обращение «Здравствуй, друг»');

  // ждём развилку и жмём «В лес»
  let opt = null;
  for (let i = 0; i < 80 && !opt; i++) {
    await sleep(150);
    const btns = [...doc.querySelectorAll('.choices__btn')];
    opt = btns.find((b) => /лес/i.test(b.textContent));
  }
  assert(!!opt, 'появилась развилка «В лес»');
  if (opt) opt.click();

  // ждём финальный экран демо
  let end = null;
  for (let i = 0; i < 120 && !end; i++) {
    await sleep(200);
    const e = doc.querySelector('#demo-end');
    if (e && e.textContent.trim()) end = e;
  }
  assert(!!end, 'демо доходит до финального экрана');

  if (end) {
    const txt = end.textContent;
    assert(/Настоящая сказка длиннее/.test(txt), 'написано, что настоящая сказка длиннее');
    const create = end.querySelector('[data-continue]');
    assert(!!create && /Создать полную сказку/.test(create.textContent), 'кнопка «Создать полную сказку»');
    const prev = end.querySelector('[data-preview]');
    assert(!!prev && /^Как это увидит /.test(prev.textContent.trim()), 'кнопка «Как это увидит …»');

    /* Порядок сверяем по узлам, а не по подписям: тексты кнопок меняются,
       а требование «главное действие выше превью» — нет. */
    const btns = [...end.querySelectorAll('button')];
    const iCreate = btns.indexOf(create);
    const iPrev = btns.indexOf(prev);
    assert(iCreate !== -1 && iPrev !== -1 && iCreate < iPrev,
      'порядок: полная сказка выше превью');

    create.click();
    await sleep(300);
    assert(!!doc.querySelector('#name-input') || /Кого поздравляем/.test(doc.body.textContent),
      'кнопка ведёт на шаг с именем');
    assert(/Шаг 1 из 4/.test(doc.body.textContent), 'это шаг 1 из 4 полного заказа');
  }

  assert(errors.length === 0, 'нет ошибок исполнения' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('\nготово');
  window.close();
})();
