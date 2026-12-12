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

async function inner(o) {
  const sys = o.system || '';
  const emit = async (text) => { if (o.onEvent) o.onEvent({ kind: 'tool', text }); await sleep(250); if (o.signal && o.signal.aborted) throw Object.assign(new Error('Остановлено'), { code: 'abort' }); };
  const n = (calls.get(o.cwd + sys.slice(0, 20)) || 0) + 1;
  calls.set(o.cwd + sys.slice(0, 20), n);
  if (/Сейчас этюд/.test(sys)) {
    await emit('повторяет первый экран');
    if (!o.resume && (!o.images || o.images.length !== 2)) throw new Error('дизайнеру этюда не дали кадры оригинала: ' + (o.images || []).length);
    if (!o.resume && !/Замеры оригинала/.test(fs.readFileSync(path.join(o.cwd, 'brief.md'), 'utf8'))) throw new Error('в брифе этюда нет замеров оригинала');
    if (o.resume && !/Второй заход/.test(o.prompt)) throw new Error('второй заход без замечаний критика');
    const big = !!o.resume;
    fs.writeFileSync(path.join(o.cwd, 'out', 'etude.html'), `<!doctype html><html><head><meta charset="utf-8"><meta name="office-size" content="1440x900"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font-family:Arial;background:#F6F1EA;color:#1C1A17}header{height:100vh;display:grid;place-items:center;position:relative;overflow:hidden}h1{font-size:${big ? 64 : 40}px;margin:0}.dot{position:absolute;width:120px;height:120px;border-radius:50%;background:#2F6F6A;left:8%;top:20%;${big ? 'animation:m 1.6s linear forwards' : ''}}@keyframes m{to{transform:translateX(900px)}}@media (max-width:500px){h1{font-size:32px}}</style></head><body><header><div class="dot"></div><h1>studio studio</h1></header></body></html>`);
    const r = await tool(o, 'render')({ file: 'etude.html' });
    if (r.content.filter((c) => c.type === 'image').length !== 2 || !/Телефон 390/.test(r.content[0].text)) throw new Error('render этюда не показал ПК и телефон');
    fs.writeFileSync(path.join(o.cwd, 'mock-etude-render-' + (big ? 2 : 1) + '.txt'), r.content[0].text);
    return { text: big ? 'Поправил заголовок и движение.' : 'Сделал этюд.', structured: null, ...usage(20000) };
  }
  if (/Сравни этюд/.test(sys)) {
    await emit('сравнивает');
    if (!o.resume && (o.images || []).length !== 4) throw new Error('критику этюда нужно 4 картинки, а пришло ' + (o.images || []).length);
    if (o.resume && (o.images || []).length !== 2) throw new Error('во втором заходе критику — только новые 2 картинки');
    if (!/Сходство композиции/.test(o.prompt) || !/Замеры \(оригинал → этюд\)/.test(o.prompt)) throw new Error('критик этюда без сходства и замеров: ' + o.prompt.slice(0, 300));
    fs.writeFileSync(path.join(o.cwd, 'mock-etude-critic-' + (o.resume ? 2 : 1) + '.txt'), o.prompt);
    return { text: '', structured: o.resume
      ? { score: 8, summary: 'Заголовок и движение на месте; не хватает воздуха над заголовком.', gaps: [{ what: 'воздух', original: 'заголовок по центру с полем 30%', etude: 'чуть выше', why: 'центр держит спокойствие' }], fix: [], lessons: [{ title: 'Движение — одно, но через весь экран', text: 'Один элемент проходит экран за 1,6 с — этого хватает, чтобы первый экран ожил.', tags: ['движение'] }] }
      : { score: 5, summary: 'Заголовок мелкий, нет движения.', gaps: [{ what: 'заголовок', original: '64 px', etude: '40 px', why: 'крупный заголовок держит экран' }, { what: 'движение', original: 'точка проходит экран за 1,6 с', etude: 'нет', why: 'без движения экран мёртвый' }], fix: ['заголовок 64 px', 'добавь движение точки: translateX 900px за 1,6 с linear'], lessons: [{ title: 'Заголовок первого экрана — в размер оригинала, не меньше', text: 'Шкала задаётся заголовком: 64 против 40 px меняет весь экран.', tags: ['типографика'] }, { title: 'Пустой экран оживляет одно движение', text: 'Без движения первый экран выглядит макетом.', tags: ['движение'] }] }, ...usage(6000) };
  }
  if (/что из источника изучать/.test(sys)) {
    await emit('решает, что изучать');
    const secs = [...o.prompt.matchAll(/^(\d+)\. (.+?) · (\d+)/gm)].map((m) => ({ n: +m[1], name: m[2].trim(), count: +m[3] }));
    if (!/Бюджет: изучить не больше \d+/.test(o.prompt)) throw new Error('куратору не сказали бюджет');
    fs.writeFileSync(path.join(o.cwd, 'mock-plan.txt'), o.prompt);
    const RULE = { 'Portfolio': ['deep', 2, 'живые портфолио — типографика и подача работ', 'как подаются проекты и шрифт'], 'Agency': ['deep', 1, 'агентства показывают систему, а не один экран', 'навигация и сетка'], 'Industrial Design': ['skim', 6, 'много похожего — достаточно пролистать', 'фото продукта'], 'Real estate': ['deep', 2, 'спокойные первые экраны', 'кадр и заголовок'], 'Food & drink': ['deep', 2, 'тёплая подача', 'фото и шрифт'], 'Portfolios': ['skim', 2, 'пролистать — найти необычное', ''] };
    return { text: '', structured: { goal: 'Высокий уровень — когда приём держит смысл, а не украшает; в библиотеке мало живых сайтов целиком.', sections: secs.map((x) => { const r = RULE[x.name] || ['skip', 0, 'инструменты и ресурсы не учат делать макеты', '']; return { n: x.n, decision: r[0], take: r[1], why: r[2], focus: r[3] }; }) }, ...usage(4000) };
  }
  if (/лист быстрого просмотра/.test(sys)) {
    await emit('листает');
    if (!o.images || o.images.length !== 1) throw new Error('лист просмотра — одна картинка, а пришло ' + (o.images || []).length);
    if (o.model !== 'haiku') throw new Error('пролистывать должен Haiku, а не ' + o.model);
    const items = [...o.prompt.matchAll(/^(\d+)\. (.+)$/gm)].map((m) => +m[1]);
    return { text: '', structured: { items: items.map((n) => ({ n, note: n === 2 ? 'фото продукта на сером и тонкий гротеск' : 'обычный', promote: n === 2 })), note: 'На листе много одинаковых студийных фото продукта; выделяется один сайт.' }, ...usage(2500) };
  }
  if (/карточку-референс/.test(sys)) {
    await emit('конспекты');
    const sites = [...o.prompt.matchAll(/^Сайт (\d+): «([^»]*)»/gm)].map((m) => m[2]);
    const k = sites.length;
    if (!k || !o.images || o.images.length < k) throw new Error('куратору мало кадров: ' + (o.images || []).length + ' на ' + k);
    if (/uiux/.test(o.cwd) && (!/Тетрадь куратора/.test(o.prompt) || !/настоящий сайт localhost/.test(o.prompt) || o.images.length < k * 3)) throw new Error('куратор без тетради или без кадров настоящего сайта: ' + o.images.length + ' на ' + k);
    if (o.resume) throw new Error('партия должна идти в новой беседе');
    if (/uiux/.test(o.cwd) && (!/Замеры офиса: шрифты: заголовок «Arial» 64\//.test(o.prompt) || !/наведение: кнопка «Book a call»: фон #1C1A17 → #2F6F6A за 0\.3s ease/i.test(o.prompt))) throw new Error('куратор без замеров или наведения: ' + (/Замеры офиса:[^\n]*/.exec(o.prompt) || [''])[0].slice(0, 600));
    // «устал»: первая партия каталога — одинаковые короткие формулировки; со свежим взглядом — разные
    const tired = /uiux/.test(o.cwd) && !/свежим взглядом/.test(o.prompt) && !global.__mockTired;
    if (tired) global.__mockTired = true;
    const HOOKS = ['крупный кадр продукта и мелкая подпись в углу экрана', 'сетка из трёх колонок с длинной горизонтальной прокруткой', 'тёмный фон и световое пятно, которое следует за курсором', 'типографика на весь экран и одна фотография снизу', 'карточки проектов раскрываются при наведении мышью', 'видео в маске из букв названия студии', 'бумажная текстура и рукописные подписи к работам', 'монохромная палитра с одним кислотным акцентом'];
    return { text: '', structured: { note: tired ? 'всё похоже' : 'Партия: ' + sites.join(', ') + '. Ново: подача работ через одну деталь.', refs: sites.map((title, i) => ({ n: i + 1, topic: i % 2 ? 'недвижимость' : 'ресторан', tags: ['первый экран', i % 2 ? 'недвижимость' : 'ресторан'], hook: tired ? 'обычный герой' : HOOKS[(global.__mockHook = (global.__mockHook || 0) + 1) % HOOKS.length] + ' — ' + title, composition: 'текст слева, кадр справа', type: 'антиква и гротеск', motion: 'наезд камеры между кадрами', color: 'тёплые нейтрали и один акцент', recipe: 'Заголовок 64/1.0 по центру, поле 8% ширины; одно движение 1,6 с linear через весь экран; кнопка темнеет на наведении за 0,3 с.', take: tired ? ['обычный герой'] : ['деталь вместо общего плана'], avoid: ['видео на весь экран без смысла'] })) }, ...usage(8000) };
  }
  if (/Агенты учатся сами/.test(sys)) {
    await emit('делает выводы');
    const pal = /Материал: палитры/.test(o.prompt);
    const classic = [...o.prompt.matchAll(/^\d+\. (.+?) \((\d+) лайков\)/gm)].find((m) => +m[2] >= 40000);
    fs.writeFileSync(path.join(o.cwd, 'mock-learn-' + (pal ? 'pal' : 'refs') + '.txt'), o.prompt);
    return { text: '', structured: { summary: pal ? 'Живые палитры держатся на одном тёмном якоре и тёплом светлом нейтральном; заезженные — пять равных насыщенных цветов.' : 'Сильные первые экраны держатся на одном приёме движения и тихом заголовке.', patterns: ['один тёмный якорь', 'тёплый светлый фон'], cliches: pal ? (classic ? [classic[1]] : []) : ['видео-герой на весь экран с белым заголовком по центру'], lessons: [{ title: pal ? 'Тёмный якорь и тёплый нейтральный' : 'Один приём движения на экран', text: pal ? 'Держи палитру на одном тёмном якоре и тёплом светлом нейтральном, остальное — акценты.' : 'На первом экране один главный приём движения, остальное тихо.', tags: [pal ? 'цвет' : 'движение'] }, { title: pal ? 'Не пять равных цветов' : 'Заголовок тише картинки', text: 'Проверка: один цвет главный.', tags: ['цвет'] }], next: 'попробовать в ближайшем баннере', etudes: pal ? [] : [((/^### (.+)$/m.exec(o.prompt) || [])[1] || '').split(' · ')[0]].filter(Boolean) }, ...usage(5000) };
  }

  // ---------- этапы 2–3: сайты ----------
  if (/Ты — продакт-менеджер/.test(sys)) {
    await emit('читает бриф');
    const brief = fs.readFileSync(path.join(o.cwd, 'brief.md'), 'utf8');
    if (/Проект «/.test(brief)) fs.writeFileSync(path.join(o.cwd, 'mock-project.txt'), brief);
    const shop = /магазин/i.test(brief), answered = /Андрий (уже )?ответил/.test(o.prompt);
    return { text: '', structured: {
      summary: shop ? 'Магазин зёрен кофе: каталог, карточка товара, корзина.' : 'Сайт кофейни: меню, атмосфера и бронь стола.',
      audience: 'жители района и офисы рядом', goal: shop ? 'купить зёрна' : 'забронировать стол', lang: 'et', tone: 'тёплый и спокойный',
      pages: [{ id: 'index', name: 'Главная', purpose: 'понять, что это, и забронировать', sections: ['первый экран: предложение и кнопка брони', 'меню дня', 'как нас найти'] }, { id: 'menu', name: 'Меню', purpose: 'выбрать, что попробовать', sections: ['кофе', 'выпечка'] }],
      flows: ['пришёл из карты → увидел меню → забронировал'], have: ['название', 'фото кофе'], need: ['цены', 'часы работы'],
      platform: shop ? 'shopify' : 'static', platform_why: shop ? 'нужны корзина и оплата' : 'витрина без корзины',
      catalog: shop ? [{ title: 'Espresso uba', price: '12,90 €', note: 'Brasiilia' }, { title: 'Filtri uba', price: '14 €', note: 'Etioopia' }] : [],
      questions: answered ? [] : [{ q: 'Нужна онлайн-бронь стола?', options: ['Да, форма', 'Нет, только телефон'] }]
    }, ...usage(6000) };
  }
  if (/Ты — продуктовый дизайнер/.test(sys)) {
    const ui = /Этап UI|Теперь UI|дизайн/.test(o.prompt) && !/Этап UX/.test(o.prompt) && !/структуру/.test(o.prompt);
    await emit(ui ? 'рисует дизайн' : 'рисует структуру');
    if (/Правила исполнения/.test(sys)) throw new Error('правила проверки попали продуктовому дизайнеру');
    if (ui && !o.resume) throw new Error('UI начался с нуля, а не продолжил беседу UX');
    if (ui && /Теперь UI/.test(o.prompt) && (!/Кладбище клише/.test(o.prompt) || !/Сдвиг для идеи/.test(o.prompt))) throw new Error('UI без клише и сдвига');
    const plan = fs.readFileSync(path.join(o.cwd, 'out', 'plan.md'), 'utf8');
    const ids = [...plan.matchAll(/— ([\w-]+)\.html/g)].map((m) => m[1]);
    const img = fs.readdirSync(path.join(o.cwd, 'inputs')).find((f) => /\.png$/i.test(f));
    const dir = path.join(o.cwd, 'out', ui ? 'ui' : 'ux');
    if (!ui) fs.writeFileSync(path.join(dir, 'map.md'), '# Карта\n- Главная → Меню → Бронь\n- Пути: карта → меню → бронь');
    for (const id of ids) {
      await emit('пишет ' + id + '.html');
      const nav = ids.map((x) => `<a href="${x}.html">${x === 'index' ? 'Avaleht' : 'Menüü'}</a>`).join('');
      fs.writeFileSync(path.join(dir, id + '.html'), `<!doctype html><html lang="et"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kohvik Aed</title><style>
*{box-sizing:border-box}body{margin:0;font:17px/1.6 ${ui ? 'Georgia,serif' : 'Arial,sans-serif'};color:#2B2522;background:${ui ? '#F7F1EA' : '#fff'}}
header{display:flex;gap:24px;align-items:center;padding:20px 6vw;border-bottom:1px solid #ddd}header a{color:inherit;padding:12px 4px;min-height:44px;display:inline-block}
.hero{min-height:70vh;display:grid;align-content:center;padding:0 6vw;${ui ? 'background:linear-gradient(160deg,#F7F1EA,#E9C9B5)' : 'background:#eee'}}
h1{font-size:clamp(34px,5vw,64px);margin:0 0 16px;max-width:14ch}.btn{display:inline-block;padding:14px 24px;background:${ui ? '#C4643F' : '#999'};color:#fff;text-decoration:none;min-height:44px}
section{padding:72px 6vw}.ph{height:260px;background:#ccc;display:grid;place-items:center;color:#555}img{max-width:100%;height:auto;display:block}
${ui ? '.rv{opacity:0;transform:translateY(24px);transition:opacity .7s,transform .7s}.rv.in{opacity:1;transform:none}@keyframes f{from{opacity:0}to{opacity:1}}.hero h1{animation:f 1.2s both}' : ''}
@media(max-width:600px){header{gap:8px;padding:12px 16px}section{padding:48px 16px}.hero{padding:0 16px}}
</style></head><body><header><b>Kohvik Aed</b>${nav}</header><div class="hero"><h1>${id === 'index' ? 'Hommikukohv aias' : 'Menüü'}</h1><p>Röstitud Tallinnas, serveeritud aias.</p><a class="btn" href="#bron">Broneeri laud</a></div>
<section class="rv"><h2>Täna</h2>${ui && img ? `<img src="../../inputs/${img}" alt="Kohv">` : '<div class="ph">фото: кофе на столе</div>'}</section><section class="rv" id="bron"><h2>Broneeri</h2><p>Helista +372 000 0000</p></section>
${ui ? "<script>const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)e.target.classList.add('in')}));document.querySelectorAll('.rv').forEach(el=>io.observe(el));</script>" : ''}</body></html>`);
    }
    const r = await tool(o, 'render_page')({ file: 'index.html' });
    if (!r.content.some((c) => c.type === 'image') || !/ПК 1440/.test(r.content[0].text) || !/Телефон 390/.test(r.content[0].text)) throw new Error('render_page без снимков: ' + JSON.stringify(r.content[0]).slice(0, 200));
    return { text: ui ? 'Сделал дизайн: тёплая бумага и терракота, появления при прокрутке.' : 'Сделал карту и вайрфреймы двух страниц.', structured: null, ...usage(ui ? 30000 : 20000) };
  }
  if (/Ты — SEO-специалист/.test(sys)) {
    await emit('пишет title и description');
    const ids = [...o.prompt.matchAll(/### ([\w-]+) — (.+)/g)];
    if (!ids.length) throw new Error('SEO без страниц');
    return { text: '', structured: { site: { name: 'Kohvik Aed', lang: 'et' }, pages: ids.map(([, id, name], i) => ({ id, slug: i ? 'menuu' : 'index', title: (i ? 'Menüü' : 'Kohvik Aed') + ' — kohv ja saiakesed Tallinnas', description: 'Hommikukohv aias: värske röst, saiakesed ja vaikne nurk tööks. Broneeri laud või tule läbi juba täna.', h1: i ? 'Menüü' : 'Hommikukohv aias', keywords: ['kohvik Tallinn', 'hommikukohv'], schema: i ? 'WebPage' : 'LocalBusiness', alts: [{ img: 'coffee.png', alt: 'Tass kohvi aias' }] })), issues: ['на главной нет alt у декоративной картинки'] }, ...usage(4000) };
  }
  if (/Ты — кодер «Офиса агентов»/.test(sys)) {
    const shop = /Shopify-тема/.test(sys);
    const fix = /Проверка нашла|Андрий посмотрел собранный/.test(o.prompt);
    await emit(fix ? 'исправляет сборку' : 'собирает ' + (shop ? 'тему' : 'сайт'));
    if (!fix && o.resume) throw new Error('кодер на продолжении получил полный бриф');
    if (shop) {
      const T = path.join(o.cwd, 'out', 'theme');
      const w = (f, c) => { fs.mkdirSync(path.dirname(path.join(T, f)), { recursive: true }); fs.writeFileSync(path.join(T, f), c); };
      const asset = fs.readdirSync(path.join(T, 'assets')).find((f) => /\.png$/i.test(f)) || '';
      w('layout/theme.liquid', `<!doctype html><html lang="{{ request.locale.iso_code }}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{{ page_title }}</title><meta name="description" content="{{ page_description | escape }}">{{ content_for_header }}{{ 'base.css' | asset_url | stylesheet_tag }}</head><body>{% sections 'header-group' %}<main>{{ content_for_layout }}</main><script src="{{ 'app.js' | asset_url }}" defer></script></body></html>`);
      w('sections/header.liquid', `<header class="hdr"><a href="{{ routes.root_url }}">{{ shop.name }}</a>{% for l in linklists[section.settings.menu].links %}<a href="{{ l.url }}">{{ l.title }}</a>{% endfor %}<a href="{{ routes.cart_url }}">{{ 'general.cart' | t }} ({{ cart.item_count }})</a></header>{% schema %}{"name":"Header","settings":[{"type":"link_list","id":"menu","label":"Menu","default":"main-menu"}]}{% endschema %}`);
      w('sections/header-group.json', '{"type":"header","name":"Header","sections":{"header":{"type":"header","settings":{}}},"order":["header"]}');
      w('sections/hero.liquid', `<section class="hero"><h1>{{ section.settings.title }}</h1>${asset ? `<img src="{{ '${asset}' | asset_url }}" alt="{{ section.settings.title | escape }}" width="600" height="600">` : ''}<a class="btn" href="{{ routes.all_products_collection_url }}">{{ 'general.shop' | t }}</a></section>{% schema %}{"name":"Hero","settings":[{"type":"text","id":"title","label":"Title","default":"Värske röst igal hommikul"}],"presets":[{"name":"Hero"}]}{% endschema %}`);
      w('sections/featured.liquid', `<section class="grid">{% for product in collections.all.products limit: 4 %}{% render 'card', product: product %}{% endfor %}</section>{% schema %}{"name":"Featured","settings":[],"presets":[{"name":"Featured"}]}{% endschema %}`);
      w('snippets/card.liquid', `<a class="card" href="{{ product.url }}">{{ product.featured_image | image_url: width: 600 | image_tag }}<h3>{{ product.title }}</h3><span>{{ product.price | ${fix ? 'money' : 'money_with_magic'} }}</span></a>`);
      w('sections/main-product.liquid', `<section class="pdp">{{ product.featured_image | image_url: width: 900 | image_tag }}<div><h1>{{ product.title }}</h1><p>{{ product.price | money }}</p>{% form 'product', product %}<input type="hidden" name="id" value="{{ product.selected_or_first_available_variant.id }}"><button class="btn">{{ 'products.add' | t }}</button>{% endform %}</div></section>{% schema %}{"name":"Product","settings":[]}{% endschema %}`);
      w('sections/main-collection.liquid', `<section class="grid">{% for product in collection.products %}{% render 'card', product: product %}{% endfor %}</section>{% schema %}{"name":"Collection","settings":[]}{% endschema %}`);
      w('sections/main-cart.liquid', `<section class="cart">{% for item in cart.items %}<p>{{ item.title }} × {{ item.quantity }} — {{ item.final_line_price | money }}</p>{% endfor %}<b>{{ cart.total_price | money }}</b></section>{% schema %}{"name":"Cart","settings":[]}{% endschema %}`);
      w('templates/index.json', '{"sections":{"hero":{"type":"hero","settings":{}},"featured":{"type":"featured","settings":{}}},"order":["hero","featured"]}');
      w('templates/product.json', '{"sections":{"main":{"type":"main-product","settings":{}}},"order":["main"]}');
      w('templates/collection.json', '{"sections":{"main":{"type":"main-collection","settings":{}}},"order":["main"]}');
      w('templates/cart.json', '{"sections":{"main":{"type":"main-cart","settings":{}}},"order":["main"]}');
      w('config/settings_schema.json', '[{"name":"theme_info","theme_name":"Aed","theme_version":"1.0.0","theme_author":"Agent Office","theme_documentation_url":"https://example.com","theme_support_url":"https://example.com"}]');
      w('config/settings_data.json', '{"current":{}}');
      w('locales/et.default.json', '{"general":{"cart":"Ostukorv","shop":"Vaata tooteid"},"products":{"add":"Lisa korvi"}}');
      w('assets/base.css', '*{box-sizing:border-box}body{margin:0;font:17px/1.6 Georgia,serif;background:#F7F1EA;color:#2B2522}.hdr{display:flex;gap:20px;padding:20px 6vw}.hdr a{color:inherit;min-height:44px;padding:12px 0}.hero{padding:80px 6vw;animation:f 1s both}@keyframes f{from{opacity:0}to{opacity:1}}.hero img{max-width:100%;height:auto}.btn{display:inline-block;padding:14px 24px;background:#C4643F;color:#fff;min-height:44px;border:0}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:24px;padding:40px 6vw}.card{color:inherit;text-decoration:none;min-height:44px;display:block}.card img,.pdp img{width:100%;height:auto}.pdp{display:grid;grid-template-columns:1fr 1fr;gap:40px;padding:40px 6vw}@media(max-width:600px){.pdp{grid-template-columns:1fr}.hdr{gap:10px;padding:12px 16px;flex-wrap:wrap}}');
      w('assets/app.js', '');
      const r = await tool(o, 'check_theme')({});
      if (!/Theme Check/.test(r.content[0].text)) throw new Error('check_theme без Theme Check: ' + r.content[0].text.slice(0, 200));
      return { text: fix ? 'Исправил фильтр цены.' : 'Собрал тему OS 2.0: шапка, главная, товар, коллекция, корзина.', structured: null, ...usage(40000) };
    }
    const S = path.join(o.cwd, 'out', 'site');
    const seo = JSON.parse(fs.readFileSync(path.join(o.cwd, 'out', 'seo.json'), 'utf8'));
    const imgs = fs.readdirSync(path.join(S, 'assets', 'img'));
    fs.mkdirSync(path.join(S, 'css'), { recursive: true });
    fs.mkdirSync(path.join(S, 'js'), { recursive: true });
    fs.writeFileSync(path.join(S, 'css', 'style.css'), '*{box-sizing:border-box}body{margin:0;font:17px/1.6 Georgia,serif;background:#F7F1EA;color:#2B2522}header{display:flex;gap:24px;padding:20px 6vw}header a{color:inherit;min-height:44px;padding:12px 4px;display:inline-block}.hero{min-height:70vh;display:grid;align-content:center;padding:0 6vw;background:linear-gradient(160deg,#F7F1EA,#E9C9B5)}h1{font-size:clamp(34px,5vw,64px);margin:0;animation:f 1.2s both}@keyframes f{from{opacity:0}to{opacity:1}}section{padding:72px 6vw}img{max-width:100%;height:auto;display:block}.btn{display:inline-block;padding:14px 24px;background:#C4643F;color:#fff;min-height:44px}@media(max-width:600px){header{gap:8px;padding:12px 16px}section,.hero{padding-left:16px;padding-right:16px}}');
    fs.writeFileSync(path.join(S, 'js', 'main.js'), "document.documentElement.classList.add('js');");
    for (const p of seo.pages) {
      fs.writeFileSync(path.join(S, p.slug + '.html'), `<!doctype html><html lang="et"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${p.title}</title><meta name="description" content="${p.description}"><link rel="stylesheet" href="css/style.css"></head><body><header><b>Kohvik Aed</b>${seo.pages.map((x) => `<a href="${x.slug}.html">${x.name}</a>`).join('')}${fix ? '' : '<a href="kontakt.html">Kontakt</a>'}</header><div class="hero"><h1>${p.h1}</h1><a class="btn" href="#bron">Broneeri laud</a></div><section id="bron">${imgs[0] ? `<img src="assets/img/${imgs[0]}" alt="Tass kohvi aias">` : ''}<p>Helista +372 000 0000</p></section><script src="js/main.js"></script></body></html>`);
    }
    fs.writeFileSync(path.join(S, '404.html'), '<!doctype html><html lang="et"><head><meta charset="utf-8"><title>Lehte ei leitud</title><meta name="description" content="Lehte ei leitud"><link rel="stylesheet" href="css/style.css"></head><body><h1>Lehte ei leitud</h1><a href="index.html">Avalehele</a></body></html>');
    const r = await tool(o, 'check_site')({});
    if (!/Снято:/.test(r.content[0].text)) throw new Error('check_site без отчёта');
    return { text: fix ? 'Убрал битую ссылку.' : 'Собрал сайт: 2 страницы, общий CSS, SEO из seo.json.', structured: null, ...usage(45000) };
  }
  if (/Смотришь страницы сайта/.test(sys)) {
    await emit('проверяет страницы');
    if (!o.images || o.images.length < 2) throw new Error('критику сайта мало снимков: ' + (o.images || []).length);
    if (!/Правила исполнения/.test(sys) || !/Замеры/.test(o.prompt)) throw new Error('критик сайта без правил или замеров');
    const check = /собранный|Кодер исправил/.test(o.prompt);
    if (check && !/макет:/.test(o.prompt) && !o.resume) throw new Error('критик сборки без макетов для сравнения');
    const pass = check || n % 2 === 0;
    return { text: '', structured: { pass, score: pass ? 8 : 6, summary: pass ? 'Страницы аккуратные, путь к брони короткий.' : 'Меню на телефоне тесное.', issues: pass ? [] : [{ file: 'index', problem: 'на телефоне пункты меню слиплись', fix: 'зазор 16 px', severity: 'важно' }] }, ...usage(6000) };
  }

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
    if (o.resume && !/Исправь|Продолжай/.test(o.prompt)) throw new Error('дизайнер на продолжении получил полный бриф');
    if (!/Самопроверка перед сдачей/.test(sys)) throw new Error('у дизайнера нет самопроверки');
    fs.writeFileSync(path.join(o.cwd, 'mock-system.txt'), sys);
    const brief = fs.readFileSync(path.join(o.cwd, 'brief.md'), 'utf8');
    const img = (fs.readdirSync(path.join(o.cwd, 'inputs')).find((f) => /\.png$/i.test(f)) || '');
    await emit('пишет banner-1080x1080.html');
    fs.writeFileSync(path.join(o.cwd, 'out', 'banner-1080x1080.html'), banner(n > 1 ? '#BFE8D6' : /ИИ-тест/.test(brief) ? '#6366F1' : '#B9AEFF', { text: n > 1 ? 'Весенняя коллекция' : 'Коллекция', img: img && path.join(o.cwd, 'inputs', img) }));
    fs.writeFileSync(path.join(o.cwd, 'out', 'story-1080x1920.html'), banner('#FFD9C7', { text: 'Сторис' }).replace('1080x1080', '1080x1920').replace(/height:1080px/g, 'height:1920px'));
    await emit('смотрит рендер banner-1080x1080.html');
    const r = await tool(o, 'render')({ file: 'banner-1080x1080.html' });
    if (!r.content.some((c) => c.type === 'image')) throw new Error('render не вернул картинку');
    await tool(o, 'library_search')({ query: 'баннер типографика' });
    return { text: `Сделал banner-1080x1080.html и story-1080x1920.html (попытка ${n}). Бриф: ${brief.length} символов.`, structured: null, ...usage(/тормоз/i.test(brief) && !o.resume ? 50000 : 15000) };
  }
  if (/критик/.test(sys) && !/Ты — главный/.test(sys)) {
    await emit('проверяет по канону');
    if (!o.images || !o.images.length) throw new Error('критик без картинок');
    if (!/Правила исполнения/.test(sys) || !/Близость и отступы/.test(sys)) throw new Error('критик без правил исполнения');
    if (!/Замеры офиса/.test(o.prompt) || !/самый мелкий текст \d/.test(o.prompt) || !/текст до края \d+ px/.test(o.prompt)) throw new Error('критик без замеров: ' + o.prompt.slice(-300));
    if (/razmery/.test(o.cwd) && (!/мастер-макет/.test(o.prompt) || o.images.length < 2)) throw new Error('критик адаптации без мастера');
    if (/ИИ-тест/.test(fs.existsSync(path.join(o.cwd, 'brief.md')) ? fs.readFileSync(path.join(o.cwd, 'brief.md'), 'utf8') : '') && !o.resume && !/ИИ-штампы: цвета ИИ по умолчанию: #6366F1/.test(o.prompt)) throw new Error('критик не увидел цвет ИИ: ' + o.prompt.slice(-400));
    const pass = n % 2 === 0;
    return { text: '', structured: { pass, score: pass ? 8 : 5, summary: pass ? 'Аккуратно, иерархия читается.' : 'Заголовок слабый, мало воздуха.', issues: pass ? [] : [{ file: 'banner-1080x1080', problem: 'заголовок теряется', fix: 'усилить вес и дать воздух' }] }, ...usage(4000) };
  }
  if (/главный/.test(sys)) {
    await emit('разбирает дело');
    if (!o.resume || !o.fork) throw new Error('главный начал с нуля, а не продолжил беседу дизайнера');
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

// Тест «перерыва»: файл mock-rest в папке данных — 5-часовой лимит 91%, пока тест его не уберёт
const restOn = () => fs.existsSync(path.join(process.env.AGENT_OFFICE_USERDATA || '/tmp/none', 'mock-rest'));
const LIMITS = () => ({ week: { pct: Math.round((75 + spent / 40000) * 10) / 10, resetsAt: Date.now() + 2 * 86400000 }, session: { pct: restOn() ? 91 : 12, resetsAt: Date.now() + (restOn() ? 60000 : 3 * 3600000) }, at: Date.now() });
async function check() { await sleep(300); return { ok: true, email: 'long.test.address09@example.com', plan: 'Claude Max', source: 'claude.ai', limits: LIMITS() }; }
async function limits() { await sleep(100); return LIMITS(); }
function openLogin() { return true; }

// Беседы: продолжение (resume) и ответвление (fork) записываются в mock-calls.txt — тест проверяет, что агенты не начинают заново
async function run(o) {
  const r = await inner(o);
  const sid = o.resume ? (o.fork ? o.resume + '-fork' : o.resume) : 'mock-' + Math.random().toString(36).slice(2, 8);
  const sys = o.system || '';
  const role = /Ты — главный/.test(sys) ? 'chief' : /Ты — продакт-менеджер/.test(sys) ? 'pm' : /Ты — продуктовый дизайнер/.test(sys) ? 'product' : /Ты — SEO-специалист/.test(sys) ? 'seo' : /кодер «Офиса/.test(sys) ? 'coder' : /Смотришь страницы сайта/.test(sys) ? 'sitecritic' : /критик/.test(sys) ? 'critic' : /графический дизайнер/.test(sys) ? 'designer' : 'other';
  try { if (o.cwd && fs.existsSync(o.cwd)) fs.appendFileSync(path.join(o.cwd, 'mock-calls.txt'), `${role} resume=${o.resume ? 'yes' : 'no'} fork=${o.fork ? 'yes' : 'no'}\n`); } catch (e) { /* не важно */ }
  return { ...r, sessionId: sid };
}

module.exports = { MODELS, run, removeSessions() { return 0; }, check, limits, openLogin, mcpServer, setVersion() {} };
