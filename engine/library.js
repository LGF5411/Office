'use strict';
const fs = require('fs');
const path = require('path');
const { slug, ensureDir } = require('./util');

const SHELVES = ['canon', 'guides', 'lessons', 'recipes', 'refs', 'concepts', 'archive', 'notes'];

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
  ['recipes', 'Баннер: как собрать', ['баннер', 'размеры', 'иерархия'], '1. Одна мысль на баннер.\n2. Иерархия: главное → подпись → кнопка или лого.\n3. Безопасные поля — не меньше 6% короткой стороны.\n4. Текст на 1080 px — не мельче 24 px, подписи — не мельче 20 px.\n5. Лого не ближе 12 px к краю.\n6. Тест: смысл читается за 2 секунды.\n7. Набор размеров: сначала мастер, потом адаптации без потери композиции.']
];

class Library {
  constructor(root) {
    this.root = root;
    SHELVES.forEach((s) => ensureDir(path.join(root, s)));
    ensureDir(path.join(root, 'guides', 'assets'));
    ensureDir(path.join(root, 'concepts', 'assets'));
    this.cache = null;
  }

  seedIfEmpty() {
    if (this.list().length) return false;
    for (const [shelf, title, tags, body] of SEED) this.add(shelf, { title, tags, body, source: 'правила Андрия' });
    return true;
  }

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
            thumb: thumb && fs.existsSync(thumb) ? thumb : '',
            body,
            excerpt: body.split(/\n\s*\n/)[0].replace(/^#+\s*/gm, '').replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim().slice(0, 160)
          });
        } catch (e) { /* битую карточку пропускаем */ }
      }
    }
    out.sort((a, b) => String(b.created).localeCompare(String(a.created)));
    this.cache = out;
    return out;
  }

  add(shelf, { title, body, tags = [], source = '', palette = [], fonts = [], thumb = '' }) {
    if (!SHELVES.includes(shelf)) shelf = 'notes';
    const dir = path.join(this.root, shelf);
    let name = slug(title) + '.md', i = 2;
    while (fs.existsSync(path.join(dir, name))) name = slug(title) + '-' + (i++) + '.md';
    const meta = { title, shelf, tags, source, palette, fonts, thumb, created: new Date().toISOString().slice(0, 16).replace('T', ' '), used: 0 };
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
      .filter((c) => c.shelf !== 'archive' && (!shelves || shelves.includes(c.shelf)))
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

  canonText(max = 3200) {
    const t = this.list().filter((c) => c.shelf === 'canon').map((c) => `• ${c.title}: ${c.body.replace(/\s+/g, ' ')}`).join('\n');
    return t.slice(0, max);
  }

  cardText(c, max = 700) {
    const extra = [c.palette.length ? 'палитра ' + c.palette.join(' ') : '', c.fonts.length ? 'шрифты ' + c.fonts.join(', ') : ''].filter(Boolean).join('; ');
    return `[${c.id}] ${c.title}${extra ? ' (' + extra + ')' : ''}\n${c.body.slice(0, max)}`;
  }
}

module.exports = { Library, SHELVES, parse, serialize };
