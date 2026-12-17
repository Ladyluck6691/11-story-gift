// Функциональная проверка правок: счётчик, падеж в превью, выбор тарифа.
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
const dom = new JSDOM(pageHtml(), {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  url: 'https://example.local/',
  virtualConsole: new VirtualConsole()
});
const { window } = dom;
const doc = window.document;
window.scrollTo = function () {};
window.HTMLElement.prototype.scrollIntoView = function () {};
/* jsdom не умеет проигрывать звук: заглушка, иначе сыпятся ошибки среды. */
window.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
window.HTMLMediaElement.prototype.pause = function () {};

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* Предыдущий экран гаснет 260 мс — ищем только в активном. */
const cur = () => doc.querySelector('#app').lastElementChild;
const nav = async (id, params) => { window.SG.app.restart(id, params); await sleep(320); return cur(); };

(async () => {
  await sleep(1000); /* ждём загрузку приложения */
  const SG = window.SG;
  SG.state.name = 'Маша';
  SG.state.gender = 'f';

  // ---- Превью-подпись и падеж ----
  await nav('greeting');
  const label = cur().querySelector('.greet-card__label');
  ok(label && label.textContent.trim() === 'Так это увидит Маша',
     'подпись превью в именительном: ' + (label && label.textContent.trim()));
  const wish = cur().querySelector('.greet-card__wish');
  ok(wish && /который выберет Маша/.test(wish.textContent),
     'в строке про путь — «выберет Маша», не «Машу»');

  // ---- Имя строчными не должно протекать в тексты ----
  await nav('name');
  const nameInput = cur().querySelector('#name-input');
  ok(!!nameInput, 'на экране имени есть поле #name-input');
  nameInput.value = 'маша';
  cur().querySelector('[data-next]').click();
  await sleep(320);
  ok(SG.state.name === 'Маша', 'имя на входе нормализуется: «маша» → «' + SG.state.name + '»');
  await nav('preview');
  ok(!/Вот что откроет/i.test(cur().textContent),
     'на превью нет заголовка «Вот что откроет…» — родитель видит только сказку');
  ok(!/Крупные кнопки/i.test(cur().textContent), 'и нет пояснения про кнопки и таймер');
  const pvCard = cur().querySelector('.greet-card__title');
  ok(pvCard && pvCard.textContent.trim() === 'С Новым годом, Маша!',
     'карточка поздравления: "' + (pvCard && pvCard.textContent.trim()) + '"');

  // ---- Счётчик ----
  await nav('greeting'); /* возвращаемся с превью на экран поздравления */
  const area = cur().querySelector('#greet');
  const counter = cur().querySelector('#counter');
  const setText = (v) => {
    area.value = v;
    area.dispatchEvent(new window.Event('input', { bubbles: true }));
  };

  ok(counter.textContent === '', 'по умолчанию счётчик пуст (нет «161 / 280»): "' + counter.textContent + '"');

  setText('а'.repeat(200));
  ok(counter.textContent === '', 'на 200 знаках — по-прежнему молчит: "' + counter.textContent + '"');

  setText('а'.repeat(220));
  ok(counter.textContent === 'Осталось 60 знаков', 'на 220 — «Осталось 60 знаков»: "' + counter.textContent + '"');
  ok(counter.className.indexOf('is-near') !== -1, 'класс is-near выставляет цвет');

  setText('а'.repeat(228));
  ok(counter.textContent === 'Осталось 52 знака', 'множественное: «52 знака»');

  setText('а'.repeat(279));
  ok(counter.textContent === 'Осталось 1 знак', 'единственное: «1 знак»');

  setText('а'.repeat(280));
  ok(counter.textContent === 'Дальше не влезет', 'на пределе — «Дальше не влезет»');
  ok(counter.className.indexOf('is-full') !== -1, 'класс is-full выставляет акцент');

  // счётчик считает и пробелы (раньше trim() давал расхождение с maxlength)
  setText('а'.repeat(279) + ' ');
  ok(counter.textContent === 'Дальше не влезет', 'крайние пробелы тоже считаются, как maxlength');

  // ---- Тариф ----
  SG.state.name = 'Маша';
  await nav('tariffs');
  const prevBtn = cur().querySelector('[data-preview]');
  ok(prevBtn && prevBtn.textContent.trim() === 'Как это увидит Маша',
     'кнопка превью: "' + (prevBtn && prevBtn.textContent.trim()) + '"');

  ok(cur().querySelectorAll('[data-tariff]').length === 0, 'тариф один — переключать нечего');
  ok(/990/.test(cur().textContent), 'цена 990 ₽ на экране');
  ok(/подпись/i.test(cur().textContent) && /3 финала/i.test(cur().textContent),
     'в списке «что входит» есть подпись и 3 финала');

  const cta = cur().querySelector('[data-next]');
  ok(cta && /990/.test(cta.textContent), 'цена в кнопке: "' + (cta && cta.textContent.trim()) + '"');
  cta.click();
  await sleep(320);
  ok(/Итого/.test(cur().textContent) && /990/.test(cur().textContent),
     'после тарифа — сводка с той же ценой');
  ok(cur().querySelectorAll('.row-line').length === 4,
     'в сводке 3 правимые строки + «Итого», сейчас ' + cur().querySelectorAll('.row-line').length);

  // ---- Согласие законного представителя (17.12.2026) ----
  const pdBox = cur().querySelector('#pd-consent');
  const payBtn = cur().querySelector('[data-pay]');
  ok(pdBox && payBtn && payBtn.disabled === true, 'кнопка «Оплатить» неактивна без галочки согласия');
  pdBox.checked = true;
  pdBox.dispatchEvent(new window.Event('change', { bubbles: true }));
  ok(payBtn.disabled === false, 'галочка согласия включает кнопку «Оплатить»');

  // ---- Финальная кнопка ----
  SG.state.name = 'Маша';
  SG.state.tariff = 'single';
  await nav('success');
  const open = cur().querySelector('[data-open]');
  ok(open && open.textContent.trim() === 'Открыть сказку',
     'финальная кнопка: "' + (open && open.textContent.trim()) + '"');

  console.log(fails ? '\nПРОВАЛОВ: ' + fails : '\nвсё зелено');
  process.exit(fails ? 1 : 0);
})();
