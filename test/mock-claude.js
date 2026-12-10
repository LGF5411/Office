'use strict';
// Подмена Claude для проверки офиса без подписки: AGENT_OFFICE_MOCK=1. В установщик не входит.
const fs = require('fs');
const path = require('path');

const MODELS = { fable: { id: 'fable' }, opus: { id: 'opus' }, sonnet: { id: 'sonnet' }, haiku: { id: 'haiku' } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const calls = new Map();
let spent = 0; // лимит недели в mock растёт от потраченных токенов
const usage = (n) => { spent += n; return { weighted: n, cost: n / 1e6, usage: { input: n, output: 0, cacheWrite: 0, cacheRead: 0 }, model: 'mock', turns: 3 }; };

function fakeZ() {
  const t = () => { const o = { describe: () => o, optional: () => o }; return o; };
  return { string: t, boolean: t, number: t };
}
async function mcpServer(defs) { return { type: 'sdk', name: 'office', tools: defs(fakeZ()) }; }
const tool = (o, name) => o.mcp.tools.find((x) => x[0] === name)[3];

function banner(color, title) {
  return `<!doctype html><html><head><meta name="office-size" content="1080x1080"><style>
html,body{margin:0;width:1080px;height:1080px;overflow:hidden;font-family:Segoe UI,Arial,sans-serif}
body{background:linear-gradient(140deg,${color},#FFE3D3);display:grid;place-items:center}
h1{font-size:72px;color:#2A2638;margin:0;text-align:center;max-width:800px}
p{font-size:30px;color:#4b4660;text-align:center}
img{width:220px;height:220px;object-fit:cover;border-radius:24px;display:block;margin:0 auto 30px}
</style></head><body><div>${fs.existsSync(title.img || '') ? `<img src="../inputs/${path.basename(title.img)}">` : ''}<h1>${title.text}</h1><p>Офис агентов · тест</p></div></body></html>`;
}

async function run(o) {
  const sys = o.system || '';
  const emit = async (text) => { if (o.onEvent) o.onEvent({ kind: 'tool', text }); await sleep(250); if (o.signal && o.signal.aborted) throw Object.assign(new Error('Остановлено'), { code: 'abort' }); };
  const n = (calls.get(o.cwd + sys.slice(0, 20)) || 0) + 1;
  calls.set(o.cwd + sys.slice(0, 20), n);

  if (/Ты — Творец/.test(sys)) {
    await emit('выписывает клише');
    if (!/Сдвиги для концептов/.test(o.prompt)) throw new Error('нет сдвигов');
    const pal = [['#FF5A36', '#FFE8D6', '#1E1B3A'], ['#00A889', '#F4FFF9', '#13212A'], ['#7B5CFF', '#FFF27A', '#101010'], ['#E8C6FF', '#2B0F3A', '#FF8FB1']];
    return { text: '', structured: { cliches: ['мрамор и золото', 'брызги воды', 'подиум-цилиндр', 'листья вокруг'], ideas: pal.map((p, i) => ({ title: ['Приливная карта', 'Лабораторный журнал', 'Желейный пресс', 'Мыльная плёнка'][i], idea: 'Крем как ' + ['линия прилива', 'запись опыта', 'упругий отпечаток', 'радужная плёнка'][i] + '.', why: 'Читается за секунду.', shift: 'сдвиг ' + (i + 1), palette: p.map((hex, k) => ({ hex, role: ['акцент', 'фон', 'текст'][k] })), fonts: [{ family: ['Unbounded', 'IBM Plex Mono', 'Rubik', 'Fraunces'][i], use: 'заголовок' }], composition: 'асимметрия', motion: 'вход 2 с, петля', avoids: ['подиум'], novelty: 9 - i, risk: 'может быть шумно' })) }, ...usage(9000) };
  }
  if (/Режим «Творец»/.test(sys)) {
    await emit('читает concepts.md');
    const files = [...o.prompt.matchAll(/out\/([\w-]+)\.html/g)].map((m) => m[1]);
    if (!files.length) throw new Error('нет файлов концептов в задании');
    for (const [i, f] of files.entries()) {
      await emit('пишет ' + f + '.html');
      fs.writeFileSync(path.join(o.cwd, 'out', f + '.html'), `<!doctype html><html><head><meta name="office-size" content="1080x1350"><style>
html,body{margin:0;width:1080px;height:1350px;overflow:hidden;font-family:Georgia,serif;background:${i ? '#13212A' : '#FFE8D6'}}
.b{position:absolute;left:120px;top:200px;width:300px;height:300px;border-radius:50%;background:${i ? '#00A889' : '#FF5A36'};animation:m 2.2s ease-out both}
h1{position:absolute;left:120px;bottom:180px;margin:0;font-size:84px;color:${i ? '#F4FFF9' : '#1E1B3A'};animation:t 1.6s .6s ease-out both}
@keyframes m{from{transform:translateX(-400px) scale(.4)}to{transform:translateX(420px) scale(1)}}
@keyframes t{from{opacity:0;letter-spacing:40px}to{opacity:1;letter-spacing:0}}
</style></head><body><div class="b"></div><h1>Концепт ${i + 1}</h1></body></html>`);
    }
    const r = await tool(o, 'render')({ file: files[0] + '.html' });
    if (!/раскадровка: renders\//.test(r.content[0].text)) throw new Error('render без раскадровки: ' + r.content[0].text);
    return { text: 'Сделал ' + files.join(', '), structured: null, ...usage(20000) };
  }
  if (/в режиме «Творец»/.test(sys)) {
    if (/критик/i.test(sys) && (!/Правила исполнения/.test(sys) || !/Замеры офиса/.test(o.prompt))) throw new Error('критик Творца без правил или замеров');
    await emit('проверяет новизну и ремесло');
    if (!o.images || o.images.length < 5) throw new Error('критик Творца без раскадровки: ' + (o.images || []).length);
    return { text: '', structured: { pass: true, score: 8, summary: 'Свежо и аккуратно, движение читается по кадрам.', issues: [] }, ...usage(5000) };
  }
  if (/Ты — ревьюер/.test(sys)) {
    await emit('смотрит первый экран и путь к действию');
    if (!o.images || o.images.length < 2) throw new Error('ревьюеру мало снимков: ' + (o.images || []).length);
    if (!/Правила исполнения/.test(sys)) throw new Error('ревьюер без правил исполнения');
    if (/Сайт http/.test(o.prompt) && !/Автопроверки/.test(o.prompt)) throw new Error('ревьюер без автопроверок');
    return { text: '', structured: { score: 6, summary: 'Тёплый и понятный первый экран, но на телефоне главная кнопка уходит вниз, а подписи в подвале слишком мелкие.', strengths: ['Ясный заголовок и тёплая палитра', 'Одна главная кнопка без конкурентов'], issues: [
      { area: 'UX', severity: 'критично', where: 'первый экран, телефон', problem: 'Кнопка «Заказать» ниже сгиба — до неё надо листать.', fix: 'Поднять кнопку под заголовок, вступление сократить до строки.', principle: 'Главное действие видно без прокрутки' },
      { area: 'типографика', severity: 'важно', where: 'подвал', problem: 'Подписи 11 px сливаются с фоном.', fix: 'Минимум 14 px и межстрочный 1,5.', principle: 'Мелкий текст — не меньше 14 px' },
      { area: 'адаптив', severity: 'мелочь', where: 'меню', problem: 'Пункты меню почти касаются друг друга.', fix: 'Зазор 16 px между пунктами.', principle: '' }
    ], top: ['Поднять кнопку на первый экран телефона', 'Увеличить подписи в подвале до 14 px'], lessons: [{ title: 'Главное действие — без прокрутки', text: 'На телефоне кнопка главного действия видна на первом экране.' }, { title: 'Мелкий текст — от 14 px', text: 'Подписи и подвал не мельче 14 px с межстрочным 1,5.' }] }, ...usage(12000) };
  }
  if (/Ты — автор кейсов/.test(sys)) {
    await emit('пишет кейс');
    if (!/Идеи Творца/.test(o.prompt) || !o.images || !o.images.length) throw new Error('автору кейса не хватило материалов');
    return { text: '', structured: { title: 'Крем, который двигается: постер без клише', subtitle: 'Как отказ от подиумов и брызг привёл к постеру-приливу для крема.', role: 'Арт-директор · макеты — агенты Офиса на Claude', problem: 'Реклама кремов похожа одна на другую: мрамор, золото, брызги. Нужно было яркое и современное решение, которое не спутаешь с другими.', approach: 'Сначала выписали клише и запретили их, потом взяли случайные сдвиги и придумали четыре идеи. Я выбрал две самые непохожие.', process: [{ title: 'Клише — под запрет', text: 'Четыре привычных приёма вычеркнули до начала работы.' }, { title: 'Четыре идеи', text: 'Каждая — со своим сдвигом, палитрой и движением.' }, { title: 'Две в работу', text: 'Выбрал «Приливную карту» и «Желейный пресс».' }, { title: 'Проверка', text: 'Критик смотрел раскадровку, а не только кадр.' }], decisions: ['Движение рассказывает о текстуре крема, а не украшает.', 'Один акцентный цвет на постер.'], result: 'Два анимированных постера 1080×1350 с раскадровкой и живым HTML.', learned: ['Запрет клише в начале экономит попытки.', 'Анимацию проверять по кадрам.'] }, ...usage(7000) };
  }
  if (/Режим «Адаптация»/.test(sys)) {
    await emit('читает brief.md');
    const brief = fs.readFileSync(path.join(o.cwd, 'brief.md'), 'utf8');
    const targets = [...brief.matchAll(/out\/(\S+?)-(\d+)x(\d+)\.html/g)];
    if (!targets.length) throw new Error('нет размеров в брифе');
    if (!fs.readdirSync(path.join(o.cwd, 'inputs', 'master')).some((f) => /\.png$/.test(f))) throw new Error('нет мастера');
    for (const [, name, w, h] of targets) {
      await emit(`пишет ${name}-${w}x${h}.html`);
      fs.writeFileSync(path.join(o.cwd, 'out', `${name}-${w}x${h}.html`), banner(n > 1 ? '#BFE8D6' : '#B9AEFF', { text: 'Коллекция' }).replace('1080x1080', w + 'x' + h).replace('width:1080px;height:1080px', `width:${w}px;height:${h}px`).replace('font-size:72px', `font-size:${Math.max(18, Math.round(Math.min(w, h) / 15))}px`));
    }
    await tool(o, 'render')({ file: `${targets[0][1]}-${targets[0][2]}x${targets[0][3]}.html` });
    return { text: 'Сделал ' + targets.length + ' размеров', structured: null, ...usage(9000) };
  }
  if (/графический дизайнер/.test(sys)) {
    await emit('читает brief.md');
    if (/Правила исполнения/.test(sys)) throw new Error('правила проверки попали дизайнеру');
    fs.writeFileSync(path.join(o.cwd, 'mock-system.txt'), sys);
    const brief = fs.readFileSync(path.join(o.cwd, 'brief.md'), 'utf8');
    const img = (fs.readdirSync(path.join(o.cwd, 'inputs')).find((f) => /\.png$/i.test(f)) || '');
    await emit('пишет banner-1080x1080.html');
    fs.writeFileSync(path.join(o.cwd, 'out', 'banner-1080x1080.html'), banner(n > 1 ? '#BFE8D6' : '#B9AEFF', { text: n > 1 ? 'Весенняя коллекция' : 'Коллекция', img: img && path.join(o.cwd, 'inputs', img) }));
    fs.writeFileSync(path.join(o.cwd, 'out', 'story-1080x1920.html'), banner('#FFD9C7', { text: 'Сторис' }).replace('1080x1080', '1080x1920').replace(/height:1080px/g, 'height:1920px'));
    await emit('смотрит рендер banner-1080x1080.html');
    const r = await tool(o, 'render')({ file: 'banner-1080x1080.html' });
    if (!r.content.some((c) => c.type === 'image')) throw new Error('render не вернул картинку');
    await tool(o, 'library_search')({ query: 'баннер типографика' });
    return { text: `Сделал banner-1080x1080.html и story-1080x1920.html (попытка ${n}). Бриф: ${brief.length} символов.`, structured: null, ...usage(15000) };
  }
  if (/критик/.test(sys)) {
    await emit('проверяет по канону');
    if (!o.images || !o.images.length) throw new Error('критик без картинок');
    if (!/Правила исполнения/.test(sys) || !/Близость и отступы/.test(sys)) throw new Error('критик без правил исполнения');
    if (!/Замеры офиса/.test(o.prompt) || !/самый мелкий текст \d/.test(o.prompt) || !/текст до края \d+ px/.test(o.prompt)) throw new Error('критик без замеров: ' + o.prompt.slice(-300));
    if (/razmery/.test(o.cwd) && (!/мастер-макет/.test(o.prompt) || o.images.length < 2)) throw new Error('критик адаптации без мастера');
    const pass = n % 2 === 0;
    return { text: '', structured: { pass, score: pass ? 8 : 5, summary: pass ? 'Аккуратно, иерархия читается.' : 'Заголовок слабый, мало воздуха.', issues: pass ? [] : [{ file: 'banner-1080x1080', problem: 'заголовок теряется', fix: 'усилить вес и дать воздух' }] }, ...usage(4000) };
  }
  if (/главный/.test(sys)) {
    await emit('разбирает дело');
    return { text: 'Причина: слабая иерархия.\nЧто сделал: усилил заголовок.\nУрок: Заголовок держит вес, а не размер', structured: null, ...usage(30000) };
  }
  if (/куратор/.test(sys)) {
    await emit('пишет гайды');
    const src = (/сайт (\S+)/.exec(o.prompt) || [])[1] || 'фото';
    return { text: '', structured: { guides: [{ source: src, title: 'Мягкая лавандовая палитра', summary: 'Светлый фон, лавандовый акцент, много воздуха.', palette: [{ hex: '#F5F3FA', role: 'фон' }, { hex: '#6A5AE0', role: 'акцент' }, { hex: '#26223A', role: 'текст' }], fonts: [{ family: 'Manrope', use: 'всё' }], grid: '12 колонок, поля 80 px', ideas: ['крупные поля', 'мягкие тени'], tags: ['палитра', 'лаванда'] }] }, ...usage(6000) };
  }
  if (/библиотекарь/.test(sys)) {
    await emit('собирает уроки');
    return { text: '', structured: { lessons: [{ title: 'Заголовку — воздух вокруг', text: 'Вокруг главного заголовка поле не меньше его высоты.', shelf: 'lessons', tags: ['типографика'] }] }, ...usage(2000) };
  }
  throw new Error('неизвестная роль');
}

const LIMITS = () => ({ week: { pct: Math.round((75 + spent / 40000) * 10) / 10, resetsAt: Date.now() + 2 * 86400000 }, session: { pct: 12, resetsAt: Date.now() + 3 * 3600000 }, at: Date.now() });
async function check() { await sleep(300); return { ok: true, email: 'long.test.address09@example.com', plan: 'Claude Max', source: 'claude.ai', limits: LIMITS() }; }
async function limits() { await sleep(100); return LIMITS(); }
function openLogin() { return true; }

module.exports = { MODELS, run, check, limits, openLogin, mcpServer, setVersion() {} };
