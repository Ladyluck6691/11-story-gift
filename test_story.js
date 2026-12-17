// Проверка сценария: все переходы ведут в существующие узлы, все три финала достижимы,
// матрица финалов полная. Данные — из js/data.js, браузер и jsdom не нужны.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

/* js/data.js — обычный скрипт: const QUEST и const DEMO. Выполняем его в пустом контексте
   и забираем наружу. window нужен, если data.js на что-то его повесит. */
const ctx = { window: {}, console: console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'js/data.js'), 'utf8') +
  '\nthis.QUEST = QUEST; this.DEMO = DEMO;', ctx);
const QUEST = ctx.QUEST;
const DEMO = ctx.DEMO;

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) fails++; };

/* ---- Узлы сценария: сцены и точки выбора ---- */
function buildNodes(story) {
  const nodes = {};
  Object.keys(story.scenes || {}).forEach(function (k) {
    nodes[k] = { type: 'scene', edges: [story.scenes[k].next] };
  });
  Object.keys(story.choices || {}).forEach(function (k) {
    nodes[k] = { type: 'choice', edges: story.choices[k].options.map(function (o) { return o.to; }) };
  });
  return nodes;
}

/* Проходим сценарий как игрок: сцена → next, выбор → option.to. FINALE — конец. */
function walk(story, picks) {
  const path = [];
  let id = story.intro;
  let steps = 0;
  while (id) {
    if (++steps > 500) return { error: 'зациклился на ' + id };
    if (id === 'FINALE') return { path: path };
    if (story.choices && story.choices[id]) {
      const c = story.choices[id];
      const opt = c.options.filter(function (o) { return o.id === picks[id]; })[0] ||
                  c.options.filter(function (o) { return o.id === c.default; })[0] || c.options[0];
      path.push({ choice: id, option: opt.id });
      id = opt.to;
      continue;
    }
    const sc = story.scenes[id];
    if (!sc) return { error: 'нет узла ' + id };
    id = sc.next;
  }
  return { path: path };
}

/* Ключ финала так же, как в app.js: выбор в c2 + «|» + выбор в c3. */
function finaleKey(p) {
  const c2 = p.filter(function (x) { return x.choice === 'c2'; })[0];
  const c3 = p.filter(function (x) { return x.choice === 'c3'; })[0];
  return (c2 ? c2.option : 'help') + '|' + (c3 ? c3.option : 'star');
}

/* Куда из узла можно дойти (по всем веткам сразу). */
function reachableFrom(nodes, start) {
  const seen = new Set([start]);
  const stack = [start];
  while (stack.length) {
    const cur = nodes[stack.pop()];
    if (!cur) continue;
    cur.edges.forEach(function (e) {
      if (e && e !== 'FINALE' && nodes[e] && !seen.has(e)) { seen.add(e); stack.push(e); }
    });
  }
  return seen;
}

/* ---- 1. Граф QUEST ---- */
const N = buildNodes(QUEST);

ok(!!N[QUEST.intro] && N[QUEST.intro].type === 'scene', 'стартовая сцена «' + QUEST.intro + '» есть');

const badTargets = [];
Object.keys(N).forEach(function (k) {
  N[k].edges.forEach(function (e) {
    if (e === 'FINALE' || e == null) return;
    if (!N[e]) badTargets.push(k + ' → ' + e);
  });
});
ok(badTargets.length === 0, 'все next и to ведут в существующие узлы' +
  (badTargets.length ? ': ' + badTargets.join(', ') : ''));

const badChoices = [];
Object.keys(QUEST.choices || {}).forEach(function (k) {
  const c = QUEST.choices[k];
  if (!c.options || !c.options.length) { badChoices.push(k + ': нет вариантов'); return; }
  const ids = c.options.map(function (o) { return o.id; });
  if (new Set(ids).size !== ids.length) badChoices.push(k + ': повтор id');
  if (ids.indexOf(c.default) === -1) badChoices.push(k + ': default «' + c.default + '» не из вариантов');
  c.options.forEach(function (o) {
    if (!o.id || !o.to || !o.label) badChoices.push(k + ': вариант без id/to/label');
  });
});
ok(badChoices.length === 0, 'у каждой точки выбора есть варианты, default среди них' +
  (badChoices.length ? ': ' + badChoices.join(', ') : ''));

/* Из достижимых узлов всегда можно дойти до FINALE — тупиков у игрока нет. */
const R = reachableFrom(N, QUEST.intro);
const canFinish = new Set();
let grew = true;
while (grew) {
  grew = false;
  Object.keys(N).forEach(function (k) {
    if (canFinish.has(k)) return;
    if (N[k].edges.some(function (e) { return e === 'FINALE' || canFinish.has(e); })) {
      canFinish.add(k); grew = true;
    }
  });
}
const deadEnds = [...R].filter(function (k) { return !canFinish.has(k); });
ok(deadEnds.length === 0, 'из любого достижимого узла есть путь до финала' +
  (deadEnds.length ? ', тупики: ' + deadEnds.join(', ') : ''));

/* ---- 2. Все три финала достижимы и матрица полная ---- */
ok(!!QUEST.choices.c2 && !!QUEST.choices.c3, 'есть точки выбора c2 и c3');

const c2 = QUEST.choices.c2.options.map(function (o) { return o.id; });
const c3 = QUEST.choices.c3.options.map(function (o) { return o.id; });
const combos = [];
c2.forEach(function (a) { c3.forEach(function (b) { combos.push(a + '|' + b); }); });

const mKeys = Object.keys(QUEST.finaleMatrix || {});
ok(combos.every(function (k) { return mKeys.indexOf(k) !== -1; }),
  'в матрице есть все ' + combos.length + ' пар c2×c3');
ok(mKeys.every(function (k) { return combos.indexOf(k) !== -1; }),
  'в матрице нет лишних пар');
ok(mKeys.every(function (k) { return !!QUEST.finales[QUEST.finaleMatrix[k]]; }),
  'каждое значение матрицы — существующий финал');

const gotFinales = {};
combos.forEach(function (k) {
  const parts = k.split('|');
  const r = walk(QUEST, { c2: parts[0], c3: parts[1] });
  const fid = r.error ? '' : (QUEST.finaleMatrix[finaleKey(r.path)] || '');
  if (fid) gotFinales[fid] = (gotFinales[fid] || 0) + 1;
  ok(!!fid && !!QUEST.finales[fid], 'путь «' + parts[0] + ' → ' + parts[1] + '» доходит до финала: ' + (fid || r.error || 'нет'));
});

const allFinales = Object.keys(QUEST.finales);
ok(allFinales.every(function (f) { return gotFinales[f] > 0; }),
  'все финалы достижимы: ' + allFinales.map(function (f) { return f + '×' + (gotFinales[f] || 0); }).join(', '));

const badFinales = allFinales.filter(function (f) {
  const x = QUEST.finales[f];
  return !x.title || !x.text || !x.wish || !x.art || !x.img;
});
ok(badFinales.length === 0, 'у каждого финала есть заголовок, текст, пожелание, картинка' +
  (badFinales.length ? ': ' + badFinales.join(', ') : ''));

/* Узлы вне маршрута игрока — не ошибка, но пусть будет видно. */
const orphans = Object.keys(N).filter(function (k) { return !R.has(k); });
console.log('     (вне маршрута игрока: ' + (orphans.length ? orphans.join(', ') : '—') + ')');

/* ---- 3. Демо: все переходы на месте, всегда доходит до конца ---- */
const D = buildNodes(DEMO);
const badDemo = [];
Object.keys(D).forEach(function (k) {
  D[k].edges.forEach(function (e) { if (e && !D[e]) badDemo.push(k + ' → ' + e); });
});
ok(badDemo.length === 0, 'демо: все переходы ведут в существующие узлы' +
  (badDemo.length ? ': ' + badDemo.join(', ') : ''));
const demoEnds = ['help', 'hello', 'skip'].every(function (a) {
  const r = walk(DEMO, { d_c1: a });
  return !r.error && r.path && r.path.some(function (x) { return x.choice === 'd_c2'; });
});
ok(demoEnds, 'демо: каждая из трёх первых развилок доходит до конца');

console.log(fails ? '\nПРОВАЛОВ: ' + fails : '\nвсё зелено');
process.exit(fails ? 1 : 0);
