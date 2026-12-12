'use strict';
const fs = require('fs');
const path = require('path');
const { slug, ensureDir, readJson, writeJson } = require('./util');

const SHELVES = ['canon', 'guides', 'lessons', 'recipes', 'refs', 'concepts', 'etudes', 'archive', 'notes'];

function parse(md) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(md);
  if (!m) return { meta: {}, body: md.trim() };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i < 1) continue;
    const k = line.slice(0, i).trim();
    let v = line.slice(i + 1).trim();
    if (/^\[.*\]$/.test(v)) v = v.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean);
    meta[k] = v;
  }
  return { meta, body: m[2].trim() };
}

function serialize(meta, body) {
  const clean = (v) => String(v).replace(/\r?\n/g, ' ').trim();
  const lines = Object.entries(meta)
    .filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length))
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? '[' + v.map((x) => clean(x).replace(/[,[\]]/g, ' ')).join(', ') + ']' : clean(v)}`);
  return `---\n${lines.join('\n')}\n---\n\n${String(body || '').trim()}\n`;
}

const WORD = /[\p{L}\p{N}]+/gu;
function terms(text) {
  return (String(text || '').toLowerCase().match(WORD) || [])
    .filter((w) => w.length > 2)
    .map((w) => (w.length > 6 ? w.slice(0, 6) : w));
}

const SEED = [
  ['canon', 'Иконка у каждого значения', ['иконки', 'значения', 'интерфейс'], 'Цифры, термины и значения всегда идут с иконкой: кто не понял значение, поймёт по знаку. Иконки — забота о человеке, лишними они не бывают.'],
  ['canon', 'Без коробок и «таблеток» везде', ['контейнеры', 'формы', 'минимализм'], 'Не заворачивай всё в карточки и скруглённые плашки — это выглядит по-детски и тяжело. Порядок держат выравнивание, воздух и ритм, а не рамки.'],
  ['canon', 'Сдержанные размеры текста', ['типографика', 'размеры', 'иерархия'], 'Аккуратно — значит минимально, но с пользой. Огромный текст делает дизайн громким и спорит за внимание. Иерархию строй весом, цветом и отступами.'],
  ['canon', 'Читается каждая строка', ['читаемость', 'отступы', 'контраст'], 'Важен не только контраст: строки и мелкие детали не слипаются и не касаются друг друга. Ищи такие огрехи сам до сдачи.'],
  ['canon', 'Вау — через мягкость', ['стиль', 'цвет', 'эмоция'], 'Мягкое, приятное глазу исполнение, приятные цвета и ощущение нового дают «вау». Строгое и сдержанное — только «неплохо». Тёмное тоже может впечатлить — через свет, анимацию и игру размеров.'],
  ['canon', 'Смелые идеи со вкусом', ['идеи', 'уникальность'], 'Пробуй необычное, а не прячься в стандартные шаблоны «потому что так не делают». Повторы в работах — ошибка. Но смелость — со вкусом и с пользой для задачи.'],
  ['canon', 'Поля на широких экранах', ['сетка', 'поля', '1920'], 'На 1920 содержимое держится ближе к центру, куда смотрит глаз, но не сжимается в узкую колонку. Текст ближе к краям, чем кажется нужным.'],
  ['canon', 'Анимации работают и на ПК', ['анимация', 'пк'], 'Никогда не выключай анимации через prefers-reduced-motion. Проверяй на ПК 1920 так же, как на телефоне.'],
  ['canon', 'Цвет без ИИ-штампов', ['цвет', 'палитра', 'новизна'], 'Не повторяй цвета, которые ИИ ставит по умолчанию, — развивай своё чувство цвета: учись на палитрах и уроках из библиотеки и на работах, которые Андрий принял. Офис сам меряет цвета макета и показывает «ИИ-штампы».'],
  ['recipes', 'Баннер: как собрать', ['баннер', 'размеры', 'иерархия'], '1. Одна мысль на баннер.\n2. Иерархия: главное → подпись → кнопка или лого.\n3. Безопасные поля — не меньше 6% короткой стороны.\n4. Текст на 1080 px — не мельче 24 px, подписи — не мельче 20 px.\n5. Лого не ближе 12 px к краю.\n6. Тест: смысл читается за 2 секунды.\n7. Набор размеров: сначала мастер, потом адаптации без потери композиции.'],
  ['canon', 'Иерархия: один главный', ['иерархия', 'акцент', 'проверка'], 'Один главный элемент на экран или макет и не больше трёх уровней важности. Главное выделяют насыщенностью шрифта, цветом, местом и воздухом вокруг, а не только размером: крупный текст делает дизайн громким.\n\nПроверка прищуром: размой картинку — первым должно читаться главное.\n\nЛишнее — то, что не помогает понять или сделать. Иконки у значений, подписи и пояснения не лишние: их делают тише, а не убирают.', { who: 'check' }],
  ['canon', 'Близость и отступы', ['отступы', 'близость', 'сетка', 'проверка'], 'Внутренний отступ меньше внешнего в 2–3 раза: заголовок ближе к своему тексту, чем к предыдущему блоку; кнопка ближе к своему тексту, чем к соседней группе.\n\nШкала: 4, 8, 12, 16, 24, 32, 48, 64, 96 — без случайных чисел. Полшага 4 — для мелочей: иконка и подпись, межстрочные.\n\nВоздух — между группами, не внутри и не поровну везде. Группы показывают отступами, а не рамками и подложками. На 1920 растут только крупные отступы.', { who: 'check' }],
  ['canon', 'Ритм и сетка', ['сетка', 'выравнивание', 'ритм', 'проверка'], 'Края текстов и блоков стоят на общих направляющих и не прыгают от блока к блоку. Оптика важнее математики: круглые иконки, кавычки и треугольник «play» подвигают на глаз на 1–2 px.\n\nОднотипное — одинаково: пропорции, радиусы, отступы, состояния. Радиус выбирают осознанно, иногда это 0.\n\nОдин смелый ход на фоне строгого ритма — замысел, несколько — хаос.', { who: 'check' }],
  ['canon', 'Читаемость и адаптив', ['читаемость', 'адаптив', 'типографика', 'проверка'], 'Строка текста 45–75 знаков, межстрочный 1,4–1,6 у абзацев (заголовки плотнее, 1,1–1,25). Не больше 4–5 размеров шрифта и двух гарнитур.\n\nТекст не ближе 4–6% короткой стороны к краю макета. На телефоне зона нажатия от 44 px, между соседними кнопками от 8 px, текст не ближе 16 px к краю экрана.\n\nУ кнопок есть состояния: наведение, фокус, нажатие, неактивное. Проверка самыми длинными строками на эстонском и русском (privaatsuspoliitika, достопримечательности) и на ширинах 390, 768, 1440, 1920.', { who: 'check' }]
];

class Library {
  constructor(root) {
    this.root = root;
    SHELVES.forEach((s) => ensureDir(path.join(root, s)));
    ensureDir(path.join(root, 'guides', 'assets'));
    ensureDir(path.join(root, 'concepts', 'assets'));
    this.cache = null;
  }

  // Посев: новые карточки из SEED приходят и в старые библиотеки, но удалённое им не возвращается (.seeds.json)
  seed() {
    const mark = path.join(this.root, '.seeds.json');
    const done = new Set(readJson(mark, []));
    const all = this.list();
    let added = 0;
    for (const [shelf, title, tags, body, extra = {}] of SEED) {
      const key = slug(title);
      if (done.has(key)) continue;
      if (!all.some((c) => c.seed === key || c.title.toLowerCase() === title.toLowerCase())) {
        this.add(shelf, { title, tags, body, source: extra.who === 'check' ? 'правила исполнения' : 'правила Андрия', who: extra.who || '', seed: key });
        added++;
      }
      done.add(key);
    }
    writeJson(mark, [...done]);
    return added;
  }
  seedIfEmpty() { return this.seed(); }

  file(id) {
    const [shelf, name] = String(id).split('/');
    if (!SHELVES.includes(shelf) || !name || name.includes('..') || !name.endsWith('.md')) throw new Error('Нет такой карточки');
    return path.join(this.root, shelf, name);
  }

  list() {
    if (this.cache) return this.cache;
    const out = [];
    for (const shelf of SHELVES) {
      const dir = path.join(this.root, shelf);
      let names = [];
      try { names = fs.readdirSync(dir).filter((n) => n.endsWith('.md')); } catch (e) { continue; }
      for (const name of names) {
        try {
          const full = path.join(dir, name);
          const { meta, body } = parse(fs.readFileSync(full, 'utf8'));
          const thumb = meta.thumb ? path.join(this.root, meta.thumb) : '';
          out.push({
            id: shelf + '/' + name, shelf, file: full,
            title: meta.title || name.replace(/\.md$/, ''),
            tags: Array.isArray(meta.tags) ? meta.tags : [],
            source: meta.source || '', created: meta.created || '',
            palette: Array.isArray(meta.palette) ? meta.palette.filter((x) => /^#[0-9a-f]{3,8}$/i.test(x)) : [],
            fonts: Array.isArray(meta.fonts) ? meta.fonts : [],
            used: +meta.used || 0,
            off: meta.off === '1' || meta.off === 'true',
            who: meta.who === 'check' ? 'check' : '',
            seed: meta.seed || '',
            home: SHELVES.includes(meta.shelf) ? meta.shelf : '',
            thumb: thumb && fs.existsSync(thumb) ? thumb : '',
            frames: (Array.isArray(meta.frames) ? meta.frames : []).map((f) => path.join(this.root, f)).filter((f) => fs.existsSync(f)),
            data: meta.data && fs.existsSync(path.join(this.root, meta.data)) ? path.join(this.root, meta.data) : '',
            link: meta.link || '',
            body,
            excerpt: body.split(/\n\s*\n/)[0].replace(/^#+\s*/gm, '').replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim().replace(/^(.{157})[\s\S]{4,}$/, (m, a) => a.replace(/\s+\S*$/, '').replace(/[\s,;:—–-]+$/, '') + '…')
          });
        } catch (e) { /* битую карточку пропускаем */ }
      }
    }
    out.sort((a, b) => String(b.created).localeCompare(String(a.created)));
    this.cache = out;
    return out;
  }

  add(shelf, { title, body, tags = [], source = '', palette = [], fonts = [], thumb = '', who = '', seed = '', frames = [], data = '', link = '' }) {
    if (!SHELVES.includes(shelf)) shelf = 'notes';
    const dir = path.join(this.root, shelf);
    let name = slug(title) + '.md', i = 2;
    while (fs.existsSync(path.join(dir, name))) name = slug(title) + '-' + (i++) + '.md';
    const meta = { title, shelf, tags, source, palette, fonts, thumb, frames, who, seed, data, link, created: new Date().toISOString().slice(0, 16).replace('T', ' '), used: 0 };
    fs.writeFileSync(path.join(dir, name), serialize(meta, body), 'utf8');
    this.cache = null;
    return shelf + '/' + name;
  }

  archive(id) {
    const from = this.file(id);
    const to = path.join(this.root, 'archive', path.basename(from));
    fs.renameSync(from, fs.existsSync(to) ? to.replace(/\.md$/, '-' + Date.now() + '.md') : to);
    this.cache = null;
  }

  // Выключенная карточка остаётся на полке, но агенты её не видят
  setOff(id, off) {
    const f = this.file(id);
    const { meta, body } = parse(fs.readFileSync(f, 'utf8'));
    if (off) meta.off = '1'; else delete meta.off;
    fs.writeFileSync(f, serialize(meta, body), 'utf8');
    this.cache = null;
  }

  remove(id) {
    const f = this.file(id);
    if (!fs.existsSync(f)) throw new Error('Карточки уже нет');
    const { meta } = parse(fs.readFileSync(f, 'utf8'));
    fs.unlinkSync(f);
    this.cache = null;
    const root = path.resolve(this.root), th = meta.thumb ? path.resolve(root, meta.thumb) : '';
    if (th && th.startsWith(root + path.sep) && /[\\/]assets[\\/]/.test(th) && !this.list().some((c) => c.thumb && path.resolve(c.thumb) === th)) {
      try { fs.unlinkSync(th); } catch (e) { /* превью уже нет */ }
    }
  }

  // Из архива — обратно на полку, где карточку создали
  restore(id) {
    const from = this.file(id);
    const { meta } = parse(fs.readFileSync(from, 'utf8'));
    const home = SHELVES.includes(meta.shelf) && meta.shelf !== 'archive' ? meta.shelf : null;
    if (!home) throw new Error('Эту карточку создали в архиве — возвращать её некуда');
    let to = path.join(this.root, home, path.basename(from));
    if (fs.existsSync(to)) to = to.replace(/\.md$/, '-' + Date.now() + '.md');
    fs.renameSync(from, to);
    this.cache = null;
    return home;
  }

  bump(ids) {
    for (const id of ids) {
      try {
        const f = this.file(id);
        const { meta, body } = parse(fs.readFileSync(f, 'utf8'));
        meta.used = (+meta.used || 0) + 1;
        fs.writeFileSync(f, serialize(meta, body), 'utf8');
      } catch (e) { /* карточку могли удалить */ }
    }
    this.cache = null;
  }

  search(query, n = 6, shelves = null) {
    const q = [...new Set(terms(query))];
    if (!q.length) return [];
    return this.list()
      .filter((c) => c.shelf !== 'archive' && !c.off && c.who !== 'check' && (!shelves || shelves.includes(c.shelf)))
      .map((c) => {
        const head = new Set(terms(c.title + ' ' + c.tags.join(' ')));
        const body = new Set(terms(c.body));
        let score = 0;
        for (const w of q) { if (head.has(w)) score += 3; else if (body.has(w)) score += 1; }
        return { c, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || b.c.used - a.c.used)
      .slice(0, n)
      .map((x) => x.c);
  }

  // Канон для тех, кто делает (дизайнер, Творец, главный): включённое, без правил проверки
  canonText(max = 3200) {
    const t = this.list().filter((c) => c.shelf === 'canon' && !c.off && c.who !== 'check').map((c) => `• ${c.title}: ${c.body.replace(/\s+/g, ' ')}`).join('\n');
    return t.slice(0, max);
  }

  // Правила исполнения — только для критика и ревьюера
  checkText(max = 3600) {
    const t = this.list().filter((c) => c.shelf === 'canon' && !c.off && c.who === 'check').map((c) => `• ${c.title}: ${c.body.replace(/\s+/g, ' ')}`).join('\n');
    return t.slice(0, max);
  }

  cardText(c, max = 700) {
    const extra = [c.palette.length ? 'палитра ' + c.palette.join(' ') : '', c.fonts.length ? 'шрифты ' + c.fonts.join(', ') : ''].filter(Boolean).join('; ');
    return `[${c.id}] ${c.title}${extra ? ' (' + extra + ')' : ''}\n${c.body.slice(0, max)}${c.frames && c.frames.length ? '\nКадры (открой Read): ' + c.frames.join(', ') : ''}`;
  }

  // ---------- палитры: library/palettes.json (собирает куратор по ссылкам Андрия; «наши» — одобренные им работы) ----------
  palettes() {
    if (this.pcache) return this.pcache;
    let list = null;
    try { list = JSON.parse(fs.readFileSync(path.join(this.root, 'palettes.json'), 'utf8')); } catch (e) { list = null; }
    if (!Array.isArray(list)) list = []; // пусто, пока Андрий не даст ссылку на палитры — агенты собирают сами
    this.pcache = list;
    return list;
  }
  savePalettes() { fs.writeFileSync(path.join(this.root, 'palettes.json'), JSON.stringify(this.pcache || [], null, 1), 'utf8'); }
  addPalettes(items, source, extra = {}) {
    const C = require('./colors');
    const list = this.palettes();
    let n = 0;
    for (const p of items || []) {
      const colors = (p.colors || []).map(C.hexOf).filter(Boolean).slice(0, 10);
      if (colors.length < 3) continue;
      const dup = list.find((q) => q.colors.length === colors.length && q.colors.every((c, i) => C.dE(c, colors[i]) < 3));
      if (dup) { if (p.likes) dup.likes = p.likes; continue; }
      list.push({ id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(p.name || 'Палитра').slice(0, 60), likes: +p.likes || 0, colors, source: source || p.source || '', added: Date.now(), used: 0, ...extra });
      n++;
    }
    this.savePalettes();
    return n;
  }
  paletteSet(id, patch) {
    const p = this.palettes().find((x) => x.id === id);
    if (!p) throw new Error('Палитры уже нет');
    Object.assign(p, patch);
    this.savePalettes();
  }
  paletteRemove(id) { this.pcache = this.palettes().filter((x) => x.id !== id); this.savePalettes(); }
  paletteUse(id) { const p = this.palettes().find((x) => x.id === id); if (p) { p.used = (p.used || 0) + 1; p.last = Date.now(); this.savePalettes(); } }
}

module.exports = { Library, SHELVES, parse, serialize };
