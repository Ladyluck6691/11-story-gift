/* data.js — весь контент: сценарий, тарифы, тексты.
   Менять сценарий нужно только здесь — плеер читает структуру, а не хардкод. */

/* Подстановка переменных вида {name} в текст.
   Плюс род: [|а] — женское окончание, [ся|ась] — вариант слова целиком.
   Если gender не задан, берём мужской вариант (нейтральное поведение по умолчанию). */
function tpl(str, vars) {
  const v = vars || {};
  const fem = v.gender === 'f';
  return String(str == null ? '' : str)
    .replace(/\[([^\[\]|]*)\|([^\[\]|]*)\]/g, function (m, m1, f1) {
      return fem ? f1 : m1;
    })
    .replace(/\{(\w+)\}/g, function (m, k) {
      return v[k] != null ? v[k] : '';
    });
}

/* ------------------------------------------------------------------
   Склонение имени. Заголовки вида «Пожелание для Поли» и подпись
   «Так это увидит Полю» требуют родительного и винительного падежа,
   иначе получается «для Поля», «увидит Поля».
   Прототип: словарь частотных исключений + правила по окончанию.
   Правила работают для подавляющего большинства русских имён
   (Поля → Поли/Полю, Маша → Маши/Машу, Иван → Ивана, Андрей → Андрея).
   ------------------------------------------------------------------ */

/* Имена, которые правила ломают. Ключ — в нижнем регистре. */
const NAME_CASES = {
  'лев':    { gen: 'Льва',    acc: 'Льва' },
  'пётр':   { gen: 'Петра',   acc: 'Петра' },
  'петр':   { gen: 'Петра',   acc: 'Петра' },
  'павел':  { gen: 'Павла',   acc: 'Павла' },
  'илья':   { gen: 'Ильи',    acc: 'Илью' },
  'никита': { gen: 'Никиты',  acc: 'Никиту' },
  'фома':   { gen: 'Фомы',    acc: 'Фому' },
  'кузьма': { gen: 'Кузьмы',  acc: 'Кузьму' },
  'любовь': { gen: 'Любови',  acc: 'Любовь' },
  'нинель': { gen: 'Нинели',  acc: 'Нинель' },
  'ребёнок': { gen: 'ребёнка', acc: 'ребёнка' },
  'ребенок': { gen: 'ребенка', acc: 'ребенка' }
};

/* kase: 'gen' (для кого) | 'acc' (увидит кого) */
function nameCase(name, kase) {
  const src = String(name == null ? '' : name).trim();
  if (!src) return '';
  /* Латиница и прочее не склоняем — правило «+а» только испортит. */
  if (!/[а-яё]/i.test(src)) return src;

  const hit = NAME_CASES[src.toLowerCase()];
  if (hit) return hit[kase || 'gen'];

  const low = src.toLowerCase();
  const prev = low.slice(-2, -1);
  const stem = src.slice(0, -1);
  const soft = kase === 'acc' ? 'ю' : 'и';   /* -я → -и / -ю */
  const hard = kase === 'acc' ? 'у' : 'ы';   /* -а → -ы / -у */

  if (low.endsWith('ия')) return src.slice(0, -1) + (kase === 'acc' ? 'ю' : 'и');
  if (low.endsWith('я'))  return stem + soft;
  if (low.endsWith('а'))  return stem + ('гкхжшчщц'.indexOf(prev) !== -1 ? (kase === 'acc' ? 'у' : 'и') : hard);
  if (low.endsWith('й'))  return stem + 'я';
  if (low.endsWith('ь'))  return stem + 'я';
  if (/[бвгджзклмнпрстфхцчшщ]$/.test(low)) return src + 'а';
  return src; /* Данило, Мари и прочие несклоняемые */
}

/* Обёртки для читаемости в шаблонах. */
function genName(name) { return nameCase(name, 'gen'); }
function accName(name) { return nameCase(name, 'acc'); }

/* Тариф. Один — фиксированная цена в рублях, без кредитов и подписки.
   Раньше было два: «Сказка» 690 и «Сказка+» 990. Разница сводилась к фото в рамке
   и подписи отправителя, причём фото код рисовал и на дешёвом тарифе (screens.js,
   greetCard), то есть «+» не продавал ничего. Решение продукта: один тариф. */
const PRICING = {
  single: {
    id: 'single',
    title: 'Сказка',
    price: 990,
    features: [
      'Имя на волшебном свитке, 3 точки выбора, 3 финала',
      'Фото в волшебной рамке и подпись от отправителя',
      'Ссылка работает всегда, без подписки'
    ]
  }
};

/* ------------------------------------------------------------------
   Счётчик шагов воронки заказа. Одно число на весь проект: подписи
   «Шаг N из M» в screens.js берут M отсюда, а не пишут 4 руками.
   В ТЗ v1.0 шагов три (имя → интересы → фото); четвёртый — «Пожелание»,
   добавлен решением продукта как отдельный экран (см. AGENTS.md,
   «Отличия от ТЗ v1.0»). Чтобы вернуться к трём, поменяйте число и
   уберите экран `greeting` из цепочки `photo` — больше ничего не завязано.
   ------------------------------------------------------------------ */
const FUNNEL = {
  stepsTotal: 4
};

/* Резервная реплика, если имя не озвучивается (редкое имя или нет TTS) */
const FALLBACK_GREETING = 'Здравствуй, мой юный друг!';

/* ------------------------------------------------------------------
   Интересы ребёнка = тема оформления.
   Слоты (slot) есть только у тех сцен, где подмена картинки не ломает
   сюжет: лес, дом, терем. Снеговик, Дед Мороз и подарки не трогаем —
   «Снеговик замёрз» нельзя нарисовать вулканом.
   about — винительный падеж для фразы «в сказке будет и про …».
   ------------------------------------------------------------------ */
const TRAITS = [
  { id: 'dino',     label: 'Динозавры',  icon: '🦖', about: 'динозавров',
    palette: 'forest', art: { forest: '🌴', home: '🛖', tower: '🏟' } },
  { id: 'space',    label: 'Космос',     icon: '🚀', about: 'космос',
    palette: 'aurora', art: { forest: '🌌', home: '🛸', tower: '🛰️' } },
  { id: 'robots',   label: 'Роботы',     icon: '🤖', about: 'роботов',
    palette: 'castle', art: { forest: '🏭', home: '🏠', tower: '🏙️' } },
  { id: 'princess', label: 'Принцессы',  icon: '👑', about: 'принцесс',
    palette: 'castle', art: { forest: '🌳', home: '🏰', tower: '🏯' } },
  { id: 'cars',     label: 'Машинки',    icon: '🚗', about: 'машинки',
    palette: 'snow',   art: { forest: '🌲', home: '🏠', tower: '🏙️' } },
  { id: 'animals',  label: 'Животные',   icon: '🐶', about: 'зверей',
    palette: 'forest', art: { forest: '🌲', home: '🏡', tower: '🌳' } }
];

/* ------------------------------------------------------------------
   Основной квест: intro → C1 → ветки → merge → C2 → ветки → merge
   → C3 → ветки → 3 финала по матрице C2×C3.
   ------------------------------------------------------------------ */
const QUEST = {
  id: 'newyear-2027',
  version: '1.0',
  title: 'Ночь, когда зажглась ёлка',
  intro: 'intro',
  choiceTimeout: 8,

  scenes: {
    intro: { img: 'intro',
      art: '❄️', palette: 'aurora', pill: 'Пролог', duration: 11, nameCard: true,
      themedSub: '«И ещё: сказка знает, что {name} любит {about}. Так что будет и про это.»',
      subs: [
        { t: 0, text: 'Снежная ночь опустилась на сказочный лес.' },
        { t: 3.2, text: 'Дед Мороз листает волшебную книгу и ищет одно имя…' },
        { t: 6.5, text: '«{name}! Вот оно. Сегодня сказка будет про тебя.»' }
      ],
      next: 'b1a'
    },

    b1a: { img: 'b1a',
      art: '🌲', slot: 'forest', palette: 'forest', pill: 'Тропа', duration: 8,
      subs: [
        { t: 0, text: 'Ты шагнул[|а] на тропу — и деревья расступились.' },
        { t: 4, text: 'Где-то впереди тихо звенит колокольчик.' }
      ],
      next: 'merge1'
    },
    b1b: { img: 'b1b',
      art: '🏠', slot: 'home', palette: 'house', pill: 'Крыльцо', duration: 8,
      subs: [
        { t: 0, text: 'Ты остал[ся|ась] на крыльце — и дверь распахнулась сама.' },
        { t: 4, text: 'В сенях пахнет мандаринами и хвоей.' }
      ],
      next: 'hall'
    },
    hall: { img: 'hall', art: '\uD83C\uDF81', slot: 'home', palette: 'castle', pill: '\u041C\u0435\u0448\u043E\u043A', duration: 8,
      subs: [
        { t: 0, text: '\u0412 \u0441\u0435\u043D\u044F\u0445 \u0442\u0435\u043F\u043B\u043E, \u0438 \u0414\u0435\u0434 \u041C\u043E\u0440\u043E\u0437 \u0443\u0436\u0435 \u0440\u0430\u0437\u0432\u044F\u0437\u044B\u0432\u0430\u0435\u0442 \u043C\u0435\u0448\u043E\u043A.' },
        { t: 4, text: '\u00AB\u041D\u0443 \u0447\u0442\u043E, {name}, \u0432\u044B\u0431\u0438\u0440\u0430\u0439, \u0447\u0435\u043C \u0451\u043B\u043A\u0443 \u043D\u0430\u0440\u044F\u0436\u0430\u0442\u044C. \u0422\u043E\u043B\u044C\u043A\u043E \u043E\u0434\u0438\u043D \u043F\u043E\u0434\u0430\u0440\u043E\u043A.\u00BB' }
      ],
      next: 'c3'
    },

    merge1: { img: 'merge1',
      art: '🎅', palette: 'aurora', pill: 'Встреча', duration: 9, nameCard: true,
      subs: [
        { t: 0, text: '«Вот ты где, {name}!» — Дед Мороз улыбается в бороду.' },
        { t: 4.5, text: '«По дороге встретишь Снеговика. Он замёрз и очень ждёт помощи.»' }
      ],
      next: 'b2'
    },

    b2: { img: 'b2',
      art: '⛄', palette: 'snow', pill: 'Поляна', duration: 8,
      subs: [
        { t: 0, text: 'На поляне — Снеговик. Стоит один, морковка набок.' },
        { t: 4, text: 'Он смотрит на тебя и будто ждёт чего-то.' }
      ],
      next: 'c2'
    },
    b2a: { img: 'b2a',
      art: '⛄', palette: 'snow', pill: 'Помощь', duration: 7,
      subs: [
        { t: 0, text: 'Ты поправил[|а] Снеговику морковку и завязал[|а] шарф.' },
        { t: 3.5, text: 'Он засиял и протянул тебе тёплую искру.' }
      ],
      next: 'merge2'
    },
    b2b: { img: 'b2b',
      art: '⛄', palette: 'snow', pill: 'Мимо', duration: 7,
      subs: [
        { t: 0, text: 'Ты [прошёл|прошла] мимо — очень спешил[|а].' },
        { t: 3.5, text: 'Снеговик вздохнул, но не обиделся.' }
      ],
      next: 'merge2'
    },
    b2c: { img: 'b2c',
      art: '\u26C4', palette: 'snow', pill: '\u041F\u0440\u0438\u0432\u0435\u0442', duration: 7,
      subs: [
        { t: 0, text: '\u0422\u044B [\u043F\u043E\u0437\u0434\u043E\u0440\u043E\u0432\u0430\u043B\u0441\u044F|\u043F\u043E\u0437\u0434\u043E\u0440\u043E\u0432\u0430\u043B\u0430\u0441\u044C] \u2014 \u043F\u0440\u043E\u0441\u0442\u043E \u0442\u0430\u043A, \u043D\u0438 \u0437\u0430 \u0447\u0435\u043C.' },
        { t: 3.5, text: '\u0421\u043D\u0435\u0433\u043E\u0432\u0438\u043A \u043C\u043E\u0440\u0433\u043D\u0443\u043B. \u0415\u043C\u0443 \u0434\u0430\u0432\u043D\u043E \u043D\u0438\u043A\u0442\u043E \u043D\u0435 \u0433\u043E\u0432\u043E\u0440\u0438\u043B \u00AB\u043F\u0440\u0438\u0432\u0435\u0442\u00BB.' }
      ],
      next: 'merge2'
    },

    merge2: { img: 'merge2',
      art: '🏰', slot: 'tower', palette: 'castle', pill: 'Терем', duration: 8, nameCard: true,
      subs: [
        { t: 0, text: 'Впереди — терем, и в окнах уже горит свет.' },
        { t: 4, text: '«Осталось выбрать подарок, {name}. Только один.»' }
      ],
      next: 'b1b'
    },

    b3a: { img: 'b3a',
      art: '⭐', palette: 'gold', pill: 'Звезда', duration: 6,
      subs: [{ t: 0, text: 'Ты выбрал[|а] звезду — она тёплая, как ладонь.' }],
      next: 'merge3'
    },
    merge3: { img: 'merge3', palette: 'gold', pill: '\u041f\u043e\u0434\u0430\u0440\u043e\u043a', duration: 7, subs: [{ t: 0, text: '{name}, \u0442\u0440\u043e\u0439\u043a\u0430 \u0443\u0436\u0435 \u0436\u0434\u0451\u0442. {likeLine}' }], next: 'ride' },
    ride: { img: 'ride', art: '\uD83D\uDEF7', palette: 'aurora', pill: '\u0422\u0440\u043E\u0439\u043A\u0430', duration: 9,
      subs: [
        { t: 0, text: '\u0422\u0440\u043E\u0439\u043A\u0430 \u0431\u0435\u043B\u044B\u0445 \u043B\u043E\u0448\u0430\u0434\u0435\u0439 \u043D\u0435\u0441\u0451\u0442 \u0441\u0430\u043D\u0438 \u0441\u043A\u0432\u043E\u0437\u044C \u043D\u043E\u0447\u043D\u043E\u0439 \u043B\u0435\u0441.' },
        { t: 4, text: '\u041A\u043E\u043B\u043E\u043A\u043E\u043B\u044C\u0447\u0438\u043A\u0438 \u0437\u0432\u0435\u043D\u044F\u0442, \u0438 \u0432\u043F\u0435\u0440\u0435\u0434\u0438 \u0443\u0436\u0435 \u0432\u0438\u0434\u043D\u0430 \u043F\u043E\u043B\u044F\u043D\u0430 \u0441 \u0451\u043B\u043A\u043E\u0439.' }
      ],
      next: 'FINALE'
    },
    tree_star: { img: 'tree_star', palette: 'gold', pill: '\u0401\u043b\u043a\u0430', duration: 7,
      subs: [{ t: 0, text: '\u0417\u0432\u0435\u0437\u0434\u0430 \u0432\u0441\u043f\u044b\u0445\u043d\u0443\u043b\u0430 \u2014 \u0438 \u0451\u043b\u043a\u0430 \u0437\u0430\u0441\u0438\u044f\u043b\u0430.' }],
      next: 'FINALE' },
    tree_bell: { img: 'tree_bell', palette: 'gold', pill: '\u0401\u043b\u043a\u0430', duration: 7,
      subs: [{ t: 0, text: '\u041a\u043e\u043b\u043e\u043a\u043e\u043b\u044c\u0447\u0438\u043a \u0437\u0430\u0437\u0432\u0435\u043d\u0435\u043b \u2014 \u0438 \u0451\u043b\u043a\u0430 \u043e\u0442\u0432\u0435\u0442\u0438\u043b\u0430.' }],
      next: 'FINALE' },
    tree_ginger: { img: 'tree_ginger', palette: 'gold', pill: '\u0401\u043b\u043a\u0430', duration: 7,
      subs: [{ t: 0, text: '\u041f\u0440\u044f\u043d\u0438\u043a \u043b\u0451\u0433 \u043d\u0430 \u0432\u0435\u0442\u043a\u0443 \u2014 \u0438 \u0437\u0430\u043f\u0430\u0445\u043b\u043e \u0434\u043e\u043c\u043e\u043c.' }],
      next: 'FINALE' },

    b3b: { img: 'b3b',
      art: '🔔', palette: 'gold', pill: 'Колокольчик', duration: 6,
      subs: [{ t: 0, text: 'Ты выбрал[|а] колокольчик — он звенит тихо-тихо.' }],
      next: 'merge3'
    },
    b3c: { img: 'b3c',
      art: '🍪', palette: 'gold', pill: 'Пряник', duration: 6,
      subs: [{ t: 0, text: 'Ты выбрал[|а] пряник — самый большой на свете.' }],
      next: 'merge3'
    }
  },

  choices: {
    c1: {
      id: 'c1', prompt: 'Куда пойдём?', default: 'home',
      options: [
        { id: 'forest', label: 'В лес', icon: '🌲', to: 'b1a' },
        { id: 'home', label: 'К дому', icon: '🏠', to: 'b1b' }
      ]
    },
    c2: {
      id: 'c2', prompt: 'Снеговик стоит и смотрит', default: 'help',
      options: [
        { id: 'help',  label: '\u041F\u043E\u043C\u043E\u0447\u044C',        icon: '\uD83E\uDD1D', to: 'b2a' },
        { id: 'hello', label: '\u041F\u043E\u0437\u0434\u043E\u0440\u043E\u0432\u0430\u0442\u044C\u0441\u044F', icon: '\uD83D\uDC4B', to: 'b2c' },
        { id: 'skip',  label: '\u041F\u0440\u043E\u0439\u0442\u0438 \u043C\u0438\u043C\u043E',   icon: '\uD83D\uDC63', to: 'b2b' }
      ]
    },
    c3: {
      id: 'c3', prompt: 'Что возьмёшь с собой?', default: 'star',
      options: [
        { id: 'star', label: 'Звезду', icon: '⭐', to: 'b3a' },
        { id: 'bell', label: 'Колокольчик', icon: '🔔', to: 'b3b' },
        { id: 'ginger', label: 'Пряник', icon: '🍪', to: 'b3c' }
      ]
    },
    GIFT_TREE: {
      id: 'GIFT_TREE', prompt: 'Чем украсим ёлку?', default: 'star',
      options: [
        { id: 'star', label: 'Звездой', icon: '⭐', to: 'tree_star' },
        { id: 'bell', label: 'Колокольчиком', icon: '🔔', to: 'tree_bell' },
        { id: 'ginger', label: 'Пряником', icon: '🍪', to: 'tree_ginger' }
      ]
    }
  },

  finales: {
    F1: { art: '\uD83E\uDDE3', img: 'finale_help', title: '\u0414\u043E\u0431\u0440\u043E\u0435 \u0441\u0435\u0440\u0434\u0446\u0435',
         text: '\u0422\u044B [\u043E\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u043B\u0441\u044F|\u043E\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u043B\u0430\u0441\u044C] \u0438 [\u0437\u0430\u0432\u044F\u0437\u0430\u043B|\u0437\u0430\u0432\u044F\u0437\u0430\u043B\u0430] \u0448\u0430\u0440\u0444\u0438\u043A \u2014 \u0430 \u043E\u043D \u0431\u044B\u043B \u0441\u043E\u0432\u0441\u0435\u043C \u0445\u043E\u043B\u043E\u0434\u043D\u044B\u0439.',
         wish: '\u0414\u043E\u0431\u0440\u043E\u0442\u0430 \u2014 \u043D\u0435 \u043F\u043E\u0434\u0432\u0438\u0433. \u042D\u0442\u043E \u043F\u0440\u043E\u0441\u0442\u043E \u043E\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C\u0441\u044F, \u043A\u043E\u0433\u0434\u0430 \u043C\u043E\u0433 \u043F\u0440\u043E\u0439\u0442\u0438. {likeWish}' },
    F2: { art: '\uD83D\uDCAC', img: 'finale_hello', title: '\u0422\u0451\u043F\u043B\u043E\u0435 \u0441\u043B\u043E\u0432\u043E',
         text: '\u0422\u044B \u043D\u0435 [\u043F\u0440\u043E\u0448\u0451\u043B|\u043F\u0440\u043E\u0448\u043B\u0430] \u043C\u043E\u043B\u0447\u0430 \u2014 \u0438 \u0421\u043D\u0435\u0433\u043E\u0432\u0438\u043A\u0443 \u0441\u0442\u0430\u043B\u043E \u0442\u0435\u043F\u043B\u0435\u0435.',
         wish: '\u0418\u043D\u043E\u0433\u0434\u0430 \u0434\u043E\u0441\u0442\u0430\u0442\u043E\u0447\u043D\u043E \u043E\u0434\u043D\u043E\u0433\u043E \u0441\u043B\u043E\u0432\u0430. \u041D\u0435 \u0431\u043E\u043B\u044C\u0448\u043E\u0433\u043E, \u0430 \u0442\u0451\u043F\u043B\u043E\u0433\u043E. {likeWish}' },
    F3: { art: '\uD83D\uDC63', img: 'finale_past', title: '\u041F\u0443\u0442\u044C \u0442\u043E\u0440\u043E\u043F\u044B\u0448\u043A\u0438',
         text: '\u041C\u043E\u0436\u0435\u0442, \u0442\u044B [\u0441\u043F\u0435\u0448\u0438\u043B|\u0441\u043F\u0435\u0448\u0438\u043B\u0430], \u0430 \u043C\u043E\u0436\u0435\u0442, \u043F\u0440\u043E\u0441\u0442\u043E \u043D\u0435 [\u0437\u043D\u0430\u043B|\u0437\u043D\u0430\u043B\u0430], \u0447\u0442\u043E \u0441\u043A\u0430\u0437\u0430\u0442\u044C.',
         wish: '\u0422\u043E\u0440\u043E\u043F\u044B\u0436\u043A\u0430\u043C \u0442\u043E\u0436\u0435 \u0434\u043E\u0441\u0442\u0430\u0451\u0442\u0441\u044F \u043F\u043E\u0434\u0430\u0440\u043E\u043A. \u0413\u043B\u0430\u0432\u043D\u043E\u0435 \u2014 \u0438\u043D\u043E\u0433\u0434\u0430 \u043E\u0433\u043B\u044F\u0434\u044B\u0432\u0430\u0442\u044C\u0441\u044F. {likeWish}' },
  },

  /* finaleMatrix: key = C2 choice + "|" + C3 choice */
  finaleMatrix: {
    'help|star': 'F1',  'help|bell': 'F1',  'help|ginger': 'F1',
    'hello|star': 'F2', 'hello|bell': 'F2', 'hello|ginger': 'F2',
    'skip|star': 'F3',  'skip|bell': 'F3',  'skip|ginger': 'F3'
  }
};

/* ------------------------------------------------------------------
   Демо-сцена: бесплатный фрагмент с одной работающей точкой выбора.
   ------------------------------------------------------------------ */
const DEMO = {
  id: 'demo',
  intro: 'd_intro',
  choiceTimeout: 8,
  scenes: {
    d_intro: {
      art: '🎅', palette: 'aurora', pill: 'Демо', duration: 6, nameCard: true,
      subs: [
        { t: 0, text: '«Здравствуй, {name}!» — Дед Мороз поднимает посох.' },
        { t: 3, text: 'Сейчас ты сам[|а] выберешь, куда пойти.' }
      ],
      next: 'd_c1'
    },
    d_forest: {
      art: '🌲', palette: 'forest', pill: 'Демо', duration: 5,
      subs: [{ t: 0, text: 'Ты шагнул[|а] в лес — и снег под ногами засветился.' }],
      next: 'd_outro'
    },
    d_home: {
      art: '🏠', palette: 'house', pill: 'Демо', duration: 5,
      subs: [{ t: 0, text: 'Ты открыл[|а] дверь — и в сени влетел морозный ветер.' }],
      next: 'd_outro'
    },
    d_outro: {
      art: '🎁', palette: 'gold', pill: 'Демо', duration: 6,
      subs: [
        { t: 0, text: 'Вот так работает сказка: ты выбираешь — она меняется.' },
        { t: 3, text: 'Дальше — целая история и три разных финала.' }
      ],
      next: null
    }
  },
  choices: {
    d_c1: {
      id: 'd_c1', prompt: 'Куда пойдём?', default: 'home',
      options: [
        { id: 'forest', label: 'В лес', icon: '🌲', to: 'd_forest' },
        { id: 'home', label: 'К дому', icon: '🏠', to: 'd_home' }
      ]
    }
  },
  finales: {}
};

/* ------------------------------------------------------------------
   Поздравление. Текст пишет тот, кто дарит, — до того, как ребёнок
   прошёл сказку. Поэтому тело поздравления не зависит от пути,
   а привязанная к концовке строчка (finales[F].wish) добавляется
   уже в финале. Итоговый текст = поздравление + wish.
   ------------------------------------------------------------------ */
const GREETING = {
  maxLen: 280,
  defaultTone: 'warm',
  tones: [
    { id: 'warm',  label: 'Тёплое',    icon: '🤍' },
    { id: 'magic', label: 'Волшебное', icon: '✨' },
    { id: 'joke',  label: 'С шуткой',  icon: '😄' }
  ],
  presets: {
    warm: 'Пусть в новом году будет много поводов смеяться, мало поводов грустить и ровно столько приключений, сколько захочется. {name}, мы рядом — не только в праздник.',
    magic: '{name}, в этой сказке ты сам[|а] выбрал[|а] дорогу — и она тебя не подвела. Пусть и в новом году у тебя всегда будет выбор, а рядом — те, кто пойдёт с тобой.',
    joke: 'Официально разрешаю: спать до обеда, выбирать десерт первым и не доедать суп. Взамен прошу только одно — не расти слишком быстро.'
  }
};

/* Тексты интерфейса — одной таблицей, чтобы править в одном месте */
const TEXT = {
  appTitle: 'Подарок с сюжетом',
  tagline: 'Сказка, в которой {name} выбирает путь сам',
  demoBtn: 'Посмотреть демо',
  createBtn: 'Создать поздравление',
  shareText: '{name} прошёл новогодний квест. Попробуй и ты!'
};

/* Публикуем контент в window: const-объявления не попадают в window сами. */
if (typeof window !== 'undefined') {
  window.PRICING = PRICING;
  window.FUNNEL = FUNNEL;
  window.QUEST = QUEST;
  window.DEMO = DEMO;
  window.TRAITS = TRAITS;
  window.GREETING = GREETING;
  window.TEXT = TEXT;
  window.tpl = tpl;
}
