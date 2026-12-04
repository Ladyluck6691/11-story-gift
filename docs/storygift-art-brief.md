# Ночь, когда зажглась ёлка
## Иллюстративный бриф · пакет для генерации картинок

Версия 1.0 · дополнение к сценарию `newyear-2027` · 14 кадров

---

## 0. Зачем этот файл

Сценарий (`storygift-scenario.md`) — это текст. Картиночная модель по нему картинку не нарисует: ей нужны не реплики, а описание кадра — кто в кадре, где стоит камера, какой свет.

Здесь для каждого эпизода сценария заведена **карточка кадра**. В карточке:

- **Кадр** — что видно, по-русски, простыми словами (это же уходит в описание сказки);
- **Промпт** — то же самое по-английски, готово к вставке в Midjourney / SDXL / Flux / DALL·E;
- **Параметры** — соотношение, стиль, отрицания.

Правило одно: **один эпизод сценария = один кадр**. ID кадров совпадают с ID сцен, чтобы в коде картинка и реплика склеивались без ручной сверки.

---

## 1. Технические параметры

| Параметр | Значение |
|---|---|
| Соотношение | **9:16** вертикально (мобильный экран) |
| Размер | 1080 × 1920 px (запас — 1620 × 2880) |
| Формат | PNG, без текста и логотипов внутри картинки |
| Безопасные зоны | сверху 220 px и снизу 420 px не занимать смыслом: там интерфейс и кнопки |
| Свет | всегда «снизу-сбоку» от тёплого источника: лампа, окно, свеча, звезда |
| Повторы | один и тот же seed на все кадры одной сказки |

Ключевая композиция: **герой в нижней трети кадра, свет и событие — в средней**, верх — небо и снег. Так картинка читается на телефоне и не спорит с кнопками.

---

## 2. Стиль-библия

Гуашь с цветным карандашом, мягкая живопись, лёгкая зернистость бумаги. Никакого фотореализма, никакого 3D-рендера, никаких «мультяшных» глянцевых глаз.

**Палитра** (взята из интерфейса приложения):

- ночь — `#2F2F4A`, глубокий индиго, местами `#411B54`;
- снег — холодный голубоватый, но **не белый**: `#9AA4B5` в тенях;
- тёплый свет — `#E9C46A`, янтарный, `#FFF6E5` в ядре;
- акценты — `#D4A545` (дерево, латунь), `#E11D48` (шарф, ягоды);
- кожа, щёки — `#F3DDC0`.

**Формула стиля** (общий префикс, повторять во всех промптах дословно):

```
soft painterly storybook illustration, gouache and colored pencil, visible paper grain,
children's book art, warm gentle mood, limited palette of deep indigo night, cool blue snow,
warm amber glow, cream highlights, soft volumetric light, falling snow, vertical 9:16 composition
```

**Отрицания** (для всех кадров):

```
--no text, letters, watermark, logo, signature, frame, borders,
photorealistic, 3d render, plastic skin, glossy eyes, anime, manga,
scary face, sharp teeth, horror, cluttered background, extra fingers, deformed hands, mutated limbs
```

---

## 3. Персонажи: карточки консистентности

Одна и та же формулировка во всех кадрах — иначе на третьей картинке Дед Мороз сменит шубу, а ребёнок — шапку.

### 3.1 Ребёнок — `{name}`

Шесть лет, рост до пояса взрослому. **Гендер не задаётся словами** — он задаётся референсом: в реальном продукте сюда подставляется фото ребёнка родителя (см. §7), в демо — нейтральный вариант.

```
a 6-year-old child seen from behind or three-quarter back view, face mostly hidden,
cream knitted hat with two wooden buttons, rust-red knitted scarf, quilted cream puffer coat,
soft grey felt boots with fur trim, small brass lantern with a candle inside, rosy cheeks,
small rounded hands in mittens
```

Почему со спины: лицо не нужно рисовать заново на каждом кадре, ребёнок узнаёт себя по одежде, и не возникает спора «похож / не похож».

### 3.2 Дед Мороз

```
kind elderly winter wizard, long silver beard with a few braided strands,
deep blue heavy coat with silver embroidery and soft fur trim, tall embroidered hat,
carved wooden staff with a small glowing crystal, warm crinkled eyes, gentle smile,
not scary, no red suit, no american santa claus
```

### 3.3 Снеговик

```
small round snowman, three snowballs, crooked carrot nose, two coal eyes,
mismatched twig arms, one arm wrapped in a checkered scarf, slightly tilted head,
friendly and a bit clumsy, snow dusted on shoulders
```

### 3.4 Мир

- **Лес** — ели в снегу, дорожка из утоптанного снега, вдалеке тёплые окна.
- **Терем** — бревенчатый, резные наличники, крыша в снегу, из окон льётся янтарный свет, на крыльце фонарь.
- **Фон** — всегда мягко размыт, чтобы герой читался силуэтом.

---

## 4. Кадры

### `S00` · Пролог · 11 с
**Кадр.** Ночь над сказочным лесом. На переднем плане — стол Деда Мороза у окна: раскрытая волшебная книга, из страницы поднимается тёплое свечение. Сам Дед склонился над книгой, палец на строчке.

```
wide establishing shot, snowy fairy-tale forest at night under a deep indigo sky with soft stars,
foreground: an old wooden table by a window inside a log house, an open glowing book,
warm light rising from its pages, an elderly winter wizard in a deep blue coat leaning over it,
finger on a line, snow falling outside the window, cozy amber interior against cold blue night
```

### `S01` · Развилка · выбор 1 · 8 с
**Кадр.** Ребёнок стоит на пороге между двумя дорогами: справа уходит в ельник, слева — к дому с тёплыми окнами. Обе дороги подсвечены.

```
a small child with a lantern standing on a snowy threshold between two paths,
on the right a path disappears into tall snow-covered fir trees, on the left a wooden house
with warm glowing windows, snow falling, indigo night, wide symmetrical composition
```

### `S02` · Тропа · `b1a` · 8 с
**Кадр.** Ребёнок шагнул в ельник, деревья расступились. Впереди на снегу — маленькая искра, будто кто-то идёт с фонариком.

```
child with a lantern walking into a snow-covered fir forest, trees parting to both sides,
a small warm spark of light far ahead between the trunks, footprints in fresh snow,
high dark trunks, falling snow, quiet and safe, not dark or threatening
```

### `S03` · Крыльцо · `b1b` · 8 с
**Кадр.** Ребёнок на крыльце дома, дверь распахнута сама, из сеней вырывается тёплый свет и пар от мороза.

```
child standing on a wooden porch covered with snow, door swung open by itself,
warm amber light and frost steam pouring out of the doorway, carved window frames,
lantern in the child's hand, cold blue exterior, cozy invitation, vertical composition
```

### `S04` · Встреча · `merge1` · 9 с
**Кадр.** Дед Мороз и ребёнок лицом к лицу на тропе, Дед улыбается в бороду, посох светится. Между ними — дорожка, ведущая дальше.

```
elderly winter wizard in a deep blue embroidered coat with a staff meeting a small child
with a lantern on a snowy forest path, both seen in three-quarter view, warm light between them,
friendly smile, falling snow, tall firs behind, the path continuing into the distance
```

### `S05` · Помощь · `b2a` · 7 с
**Кадр.** Ребёнок поправляет Снеговику морковку и завязывает шарф. Снеговик наклонился, протягивает тёплую искру в ладони.

```
child's mittened hands adjusting a carrot nose and tying a checkered scarf on a small snowman,
the snowman leaning forward and holding out a tiny warm glowing spark in its twig hand,
soft snowfall, warm spark lighting both faces, gentle and tender moment
```

### `S06` · Мимо · `b2b` · 7 с
**Кадр.** Ребёнок прошёл мимо, Снеговик остался позади, чуть поник, но не обижен. Тёплая искра в его ладони гаснет.

```
child walking away up a snowy path, back view, a small snowman left behind on the side of the path,
snowman slightly drooping but calm, a fading warm spark in its twig hand, cold blue night,
melancholy but not sad, wide shot, falling snow
```

### `S07` · Терем · `merge2` · 8 с
**Кадр.** Впереди терем, в окнах горит свет, из трубы дым. Ребёнок на переднем плане, спиной, смотрит на него.

```
a carved wooden fairy-tale house at night, snow on the roof, smoke from the chimney,
warm amber light in all the windows, the child standing in the foreground with back to camera,
lantern in hand, snowy clearing around, deep indigo sky, wide inviting shot
```

### `S08` · Звезда · `b3a` · 6 с
**Кадр.** Ребёнок держит в ладонях маленькую тёплую звезду, она греет руки, свет ложится на лицо и снег.

```
close-up of a child's mittened hands holding a small warm glowing star,
golden light spilling onto the snow and the child's coat, soft bokeh of falling snow behind,
intimate, tender, night, shallow depth of field
```

### `S09` · Колокольчик · `b3b` · 6 с
**Кадр.** В ладони — маленький латунный колокольчик с красной лентой. Вокруг тишина, снег.

```
close-up of a small brass bell with a red ribbon resting in a child's mittened hands,
soft golden reflections on the metal, quiet snowfall, deep blue background, shallow depth of field
```

### `S10` · Пряник · `b3c` · 6 с
**Кадр.** Огромный расписной пряник размером с голову, в глазури и сахарных узорах, в детских руках.

```
close-up of an oversized decorated gingerbread cookie with white icing patterns in a child's hands,
warm amber light, crumbs of sugar, cozy night background with falling snow, shallow depth of field
```

### `S11` · Финал F1 «Ты — герой» · 10 с
**Кадр.** Ребёнок и Снеговик вместе, Снеговик в новом шарфе, оба смотрят на горящую ёлку. Снег, свет, радость без пафоса.

```
child and a small snowman standing side by side looking at a glowing decorated fir tree,
the snowman wearing a checkered scarf, warm golden light from the tree on both of them,
falling snow, joyful but calm, wide shot, night
```

### `S12` · Финал F2 «Ты — волшебник» · 10 с
**Кадр.** В ладонях ребёнка — тёплый светящийся шар, вокруг него кружат искры. Ёлка за спиной.

```
child holding a warm glowing orb of light in both hands, small sparks and motes swirling around it,
the light reflecting on the child's coat and the snow, a decorated fir tree softly blurred behind,
magical but warm, not flashy, night, vertical composition
```

### `S13` · Финал F3 «Доброе сердце» · 10 с
**Кадр.** Снеговик и ребёнок, между ними горит тёплый фонарь. Снеговик положил руку-ветку на плечо.

```
child and small snowman close together, a warm lantern glowing between them,
the snowman resting a twig arm on the child's shoulder, soft golden light on both,
quiet snowfall, tender mood, close medium shot, night
```

### `S14` · Финал F4 «Хитринка» · 10 с
**Кадр.** Ребёнок оглядывается через плечо, улыбается, в руках пряник; позади — тропинка, которой он пришёл.

```
child looking back over the shoulder with a small smile, holding a gingerbread cookie,
the long snowy path behind leading back into the forest, warm light from the house on the right,
playful and warm mood, falling snow, medium shot, night
```

---

## 5. Служебные кадры (по желанию)

| ID | Что | Зачем |
|---|---|---|
| `BG01` | размытый зимний лес, без героя | фон под текстом и под экран загрузки |
| `BG02` | ёлка с гирляндой, боке | экран оплаты и «подарок отправлен» |
| `TH01` | миниатюра обложки: ёлка и окно | превью ссылки в мессенджере, 1:1 |

---

## 6. Задание модели, которая пишет сказку по картинке

Если картинку отдают в текстовую модель, чтобы она «придумала сказку» — у неё должен быть этот блок, иначе получится пересказ не той истории.

```
Ты — детский писатель. Тебе дают иллюстрацию из сказки «Ночь, когда зажглась ёлка»
и карточку кадра. Напиши к ней фрагмент сказки.

Правила:
1. 1–2 предложения, не больше 140 знаков.
2. Настоящее время, обращение на «ты»: «Ты шагаешь…», «Ты поправляешь…».
3. Опиши только то, что есть в кадре. Не добавляй новых персонажей и предметов.
4. Героя называй по имени. Имя уже стоит в нужном падеже — не склоняй его повторно.
   «Маша» → «Маше», «Машей»; «Миша» → «Мише», «Мишей».
5. Никакой морали и выводов — это делает финал.
6. Не пугай: темнота в сказке всегда безопасная.
7. Не упоминай интерфейс, кнопки, оплату.
```

Проверка после генерации: фрагмент не длиннее 140 знаков, имя стоит в правильном падеже, новых сущностей нет.

---

## 7. Как подставить фото ребёнка

В продукте герой — реальный ребёнок родителя, поэтому кадры `S01`–`S14` генерируются не с нуля, а поверх референса.

1. Фото приводится к 9:16, лицо в верхней трети.
2. Генерация в режиме reference / img2img, сила референса 0.55–0.7: лицо сохраняется, одежда и сцена — из промпта.
3. Seed фиксируется на всю сказку — иначе шапка и шарф «переоденутся» между сценами.
4. Одежда из §3.1 накладывается промптом, а не фотографией: так ребёнок в кадре — в сказочной шубе, но с узнаваемым лицом.
5. Перед показом — модерация: фото детей не хранится дольше сборки сказки.

---

## 8. Чек-лист приёмки

- [ ] все 14 кадров в 9:16, без текста внутри изображения;
- [ ] ребёнок в одной и той же одежде на всех кадрах;
- [ ] Дед Мороз в синей шубе, не в красной;
- [ ] Снеговик не выглядит злым ни на одном кадре;
- [ ] тёплый свет присутствует в каждом кадре — это язык сказки;
- [ ] верхние 220 px и нижние 420 px чистые под интерфейс;
- [ ] средний вес файла ≤ 250 КБ после сжатия (WebP, q80);
- [ ] каждый кадр совпадает по ID со сценой в `js/data.js`.
