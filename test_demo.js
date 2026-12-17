// Смоук-тест: главная → демо без имени → финал демо → «Создать полную сказку».
// Запуск: node test_demo.js  (нужен установленный jsdom)
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

/* Страница берётся из index.html: внешние js/* подставляем инлайном — так же,
   как их грузит браузер. Старая сборка storygift.html больше не используется. */
function pageHtml() {
  return fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8').replace(
    /<script src="(js\/[^"?]+)(?:\?[^"]*)?"><\/script>/g,
    function (m, src) {
      const code = fs.readFileSync(path.join(__dirname, src), 'utf8').replace(/<\/script>/g, '<\\/script>');
      return '<script>\n' + code + '\n</script>';
    }
  );
}
const errors = [];

const dom = new JSDOM(pageHtml(), {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  url: 'https://example.local/',
  virtualConsole: new VirtualConsole()
    .on('jsdomError', (e) => errors.push('jsdomError: ' + e.message))
    .on('error', (...a) => errors.push('console.error: ' + a.join(' ')))
});

const { window } = dom;
const doc = window.document;
/* jsdom не реализует scrollTo/scrollIntoView — это шум среды, не ошибка приложения. */
window.scrollTo = function () {};
window.HTMLElement.prototype.scrollIntoView = function () {};
/* jsdom не умеет проигрывать звук: заглушка, чтобы шум среды не считался ошибкой приложения. */
window.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
window.HTMLMediaElement.prototype.pause = function () {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* Ждём появления условия: опрос раз в 100 мс, не дольше timeoutMs. */
async function until(fn, timeoutMs) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const v = fn();
    if (v) return v;
    await sleep(100);
  }
  return null;
}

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

  /* Сначала постер: без нажатия «Смотреть демо» плеер не стартует. */
  const watch = [...doc.querySelectorAll('#demo-stage button')].find((b) => /Смотреть демо/i.test(b.textContent));
  assert(!!watch, 'на постере есть кнопка «Смотреть демо»');
  if (watch) watch.click();

  /* Ждём первую реплику пролога. */
  const sub = await until(() => {
    const s = doc.querySelector('.subtitle');
    return s && s.textContent.trim() ? s.textContent.trim() : null;
  }, 4000);
  assert(!!sub && /Снежная ночь|сказочный лес/i.test(sub), 'плеер показывает вступление: «' + (sub || '') + '»');

  /* Первая развилка — Снеговик. */
  const first = await until(() => [...doc.querySelectorAll('.choices__btn')].find((b) => /Помочь/i.test(b.textContent)), 15000);
  assert(!!first, 'появилась первая развилка — «Помочь»');
  if (first) first.click();

  /* Вторая развилка — подарок. */
  const second = await until(() => [...doc.querySelectorAll('.choices__btn')].find((b) => /Звезду/i.test(b.textContent)), 20000);
  assert(!!second, 'появилась вторая развилка — «Звезду»');
  if (second) second.click();

  /* Финальный экран демо. */
  const end = await until(() => {
    const e = doc.querySelector('#demo-end');
    return e && e.textContent.trim() ? e : null;
  }, 40000);
  assert(!!end, 'демо доходит до финального экрана');

  if (end) {
    const txt = end.textContent;
    assert(/Настоящая сказка длиннее/.test(txt), 'написано, что настоящая сказка длиннее');
    const create = end.querySelector('[data-continue]');
    assert(!!create && /Создать полную сказку/.test(create.textContent), 'кнопка «Создать полную сказку»');
    const again = end.querySelector('[data-again]');
    assert(!!again && /Посмотреть ещё раз/.test(again.textContent), 'кнопка «Посмотреть ещё раз»');

    /* Порядок сверяем по узлам, а не по подписям: подписи кнопок могут меняться. */
    const btns = [...end.querySelectorAll('button')];
    const iCreate = btns.indexOf(create);
    const iAgain = btns.indexOf(again);
    assert(iCreate !== -1 && iAgain !== -1 && iCreate < iAgain,
      'порядок: «Создать полную сказку» выше «Посмотреть ещё раз»');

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
