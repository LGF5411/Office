'use strict';
// Насмотренность и цвет: агенты учатся сами по ссылкам — галерея сайтов с видео-превью и страница палитр.
// Сайты отдаёт локальный сервер теста, Claude подменён. Запуск: xvfb-run -a -s "-screen 0 1920x1080x24" node test/e2e-taste.js
const fs = require('fs');
const path = require('path');
const http = require('http');
const { execSync } = require('child_process');
const { _electron: electron } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');

const ROOT = path.resolve(__dirname, '..');
const UD = '/tmp/ao-ud3', WS = '/tmp/ao-ws3', SHOTS = process.env.SHOTS || '/tmp/ao-shots', VIDEO = '/tmp/ao-test.mp4';
const ok = (c, m) => { if (!c) throw new Error('ПРОВАЛ: ' + m); console.log('✓ ' + m); };

const CATS = ['Real estate', 'Food & drink', 'Portfolios'];
const page = (body, title) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><meta name="description" content="${title} — hero section prompt"></head><body style="font-family:Arial;margin:0">${body}</body></html>`;
const PALS = [['Sunny Beach Day', '124.3K', '264653-2A9D8F-E9C46A-F4A261-E76F51'], ['Fiery Ocean', '34.8K', '780000-C1121F-FDF0D5-003049-669BBC'], ['Soft Sand', '2,166', 'EDEDE9-D6CCC2-F5EBE0-E3D5CA-D5BDAF'], ['Deep Sea', '9.1K', '0D1B2A-1B263B-415A77-778DA9-E0E1DD'], ['Dark Sunset', '3K', '335C67-FFF3B0-E09F3E-9E2A2B-540B0E'], ['Rose Petal', '880', '880D1E-DD2D4A-F26A8D-F49CBB-CBEEF3']];
const DIR = { portfolio: ['Portfolio', 5], agency: ['Agency', 3], 'industrial-design': ['Industrial Design', 7], resources: ['Resources', 40], 'resources/jobs': ['Jobs & Freelancing', 6], 'resources/stock': ['Stock Photography', 8] };
const segOf = (cat) => cat.split('/')[0];
const items = (cat) => Array.from({ length: DIR[cat][1] }, (_, i) => ({ slug: `${segOf(cat).slice(0, 3)}${cat.includes('/') ? cat.split('/')[1].slice(0, 2) : ''}${i + 1}`, title: `${DIR[cat][0]} ${['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'][i] || i + 1}`, seg: segOf(cat) }));
const COLORS = ['#2F6F6A', '#B5523B', '#5B4B8A', '#C9A227', '#3C5A99', '#8A3B5B', '#4E7D3A', '#9A6B3F'];
const flags = { dir: false };
function serve() {
  const video = fs.readFileSync(VIDEO);
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    const port = srv.address().port, card = (it, ext) => `<li class="wp-block-post" style="display:inline-block;width:300px;margin:8px;vertical-align:top"><a href="/${it.seg}/${it.slug}/"><img src="/img/${it.slug}.svg" alt="" style="width:300px;height:188px"></a><a href="/tag/motion/">Motion</a> ${ext ? `<a href="http://localhost:${port}/site/${it.slug}?utm_source=test&amp;utm_medium=referral" style="display:inline-block;width:110px">View Website</a>` : ''}<h3><a href="/${it.seg}/${it.slug}/">${it.title}</a></h3><p>${it.title} — студия, которая показывает работы крупно.</p></li>`;
    // защита от ботов, как у многих каталогов: агент «Electron/agent-office» — отказ; первый заход — страница проверки, которая сама пропускает
    if (flags.dir && (u.pathname === '/dir/' || u.pathname.startsWith('/category/')) && /Electron|agent-office/i.test(req.headers['user-agent'] || '')) { res.statusCode = 403; return res.end('Access denied'); }
    if (flags.dir && u.pathname === '/dir/' && !/pass=1/.test(req.headers.cookie || '')) return res.end('<!doctype html><html><head><title>Just a moment...</title></head><body>Checking your browser before accessing.<script>setTimeout(() => { document.cookie = "pass=1; path=/"; location.reload(); }, 1200)</script></body></html>');
    if (u.pathname === '/dir/') {
      const cloud = Object.entries(DIR).map(([k, [n, c]]) => `<a class="tag-cloud-link" href="/category/${k}/">${n}<span>(${c})</span></a>`).join(' ') + ' ' + [['Minimal', 10], ['Motion', 12], ['Website', 9], ['Dark', 4]].map(([n, c]) => `<a class="tag-cloud-link" href="/tag/${n.toLowerCase()}/">${n}<span>(${c})</span></a>`).join(' ');
      return res.end(page(`<h1>Showcase</h1><p>${cloud}</p><ul>${[items('portfolio')[0], items('resources')[0], items('agency')[0]].map((it) => card(it, true)).join('')}</ul>`, 'Curated showcase'));
    }
    const cm = /^\/category\/(.+?)\/(?:page\/(\d+)\/)?$/.exec(u.pathname);
    if (cm && DIR[cm[1]]) {
      const pg = +(cm[2] || 1), all = items(cm[1]), list = all.slice((pg - 1) * 4, pg * 4);
      return res.end(page(`<h1>${DIR[cm[1]][0]}</h1><ul>${list.map((it) => card(it, false)).join('')}</ul>${all.length > pg * 4 ? `<a rel="next" href="/category/${cm[1]}/page/${pg + 1}/">Next Page</a>` : ''}`, DIR[cm[1]][0] + ' Archives'));
    }
    const im = /^\/img\/(\w+)\.svg$/.exec(u.pathname);
    if (im) { res.setHeader('Content-Type', 'image/svg+xml'); const c = COLORS[im[1].length % COLORS.length]; return res.end(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="${c}"/><text x="40" y="220" font-size="90" font-family="Arial" fill="#fff">${im[1]}</text></svg>`); }
    const sm = /^\/site\/(\w+)$/.exec(u.pathname);
    if (sm) return res.end(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${sm[1]} studio</title><style>body{margin:0;font-family:Arial;background:#F6F1EA;color:#1C1A17}header{height:100vh;display:grid;place-items:center;position:relative;overflow:hidden}h1{font-size:64px;margin:0}.dot{position:absolute;width:120px;height:120px;border-radius:50%;background:#2F6F6A;left:8%;top:20%;animation:m 1.6s linear forwards}@keyframes m{to{transform:translateX(900px)}}section{height:900px;border-top:1px solid #ccc;padding:40px;font-size:28px}#cc{position:fixed;left:0;right:0;bottom:0;height:90px;background:#E0001B;color:#fff;display:flex;align-items:center;justify-content:center;gap:20px;font-size:20px}.cta{position:absolute;right:40px;top:30px;background:#1C1A17;color:#fff;padding:12px 20px;text-decoration:none;font-size:16px;transition:background-color .3s ease}.cta:hover{background:#2F6F6A}@media (max-width:500px){h1{font-size:32px}}</style></head><body><header><a class="cta" href="#">Book a call</a><div class="dot"></div><h1>${sm[1]} studio</h1></header><section>Work</section><section>About</section><div id="cc">We use cookies <button onclick="document.getElementById('cc').remove()">Accept all</button></div></body></html>`);
    const em = /^\/(portfolio|agency|industrial-design|resources)\/(\w+)\/$/.exec(u.pathname);
    if (em) return res.end(page(`<h1>${em[2]}</h1><a href="http://localhost:${port}/site/${em[2]}?utm_source=test">Visit website</a>`, em[2] + ' - Test Showcase'));
    if (flags.dir && u.pathname === '/sitemap_index.xml') { res.setHeader('Content-Type', 'application/xml'); return res.end(`<?xml version="1.0"?><sitemapindex><sitemap><loc>http://${req.headers.host}/post-sitemap.xml</loc></sitemap><sitemap><loc>http://${req.headers.host}/post_tag-sitemap.xml</loc></sitemap></sitemapindex>`); }
    if (flags.dir && u.pathname === '/post-sitemap.xml') { res.setHeader('Content-Type', 'application/xml'); return res.end(`<?xml version="1.0"?><urlset>${Object.keys(DIR).flatMap(items).map((it) => `<url><loc>http://${req.headers.host}/${it.seg}/${it.slug}/</loc></url>`).join('')}</urlset>`); }
    if (flags.dir && u.pathname === '/post_tag-sitemap.xml') { res.setHeader('Content-Type', 'application/xml'); return res.end(`<?xml version="1.0"?><urlset><url><loc>http://${req.headers.host}/tag/motion/</loc></url></urlset>`); }
    if (u.pathname === '/gallery') {
      const cards = Array.from({ length: 9 }, (_, i) => `<div class="card" style="display:inline-block;width:300px;margin:8px"><a href="/design/s${i + 1}">Site ${i + 1}</a><div>${CATS[i % 3]}</div><video muted playsinline preload="metadata" src="/v/s${i + 1}.mp4" style="width:300px"></video></div>`).join('');
      return res.end(page(`<h1>Gallery</h1>${cards}`, 'Gallery'));
    }
    if (u.pathname === '/sitemap.xml') { res.setHeader('Content-Type', 'application/xml'); return res.end(`<?xml version="1.0"?><urlset>${Array.from({ length: 14 }, (_, i) => `<url><loc>http://${req.headers.host}/design/s${i + 1}</loc></url>`).join('')}</urlset>`); }
    if (u.pathname.startsWith('/design/')) { const n = u.pathname.split('/').pop(); return res.end(page(`<h1>${n}</h1><div>${n}</div><div>Restaurant</div><video src="/v/${n}.mp4" muted style="width:900px"></video>`, `${n}: Free Hero Section Prompt | Gallery`)); }
    if (u.pathname.startsWith('/v/')) {
      const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
      res.setHeader('Content-Type', 'video/mp4'); res.setHeader('Accept-Ranges', 'bytes');
      if (range) { const a = +range[1], b = range[2] ? +range[2] : video.length - 1; res.writeHead(206, { 'Content-Range': `bytes ${a}-${b}/${video.length}`, 'Content-Length': b - a + 1 }); return res.end(video.subarray(a, b + 1)); }
      res.setHeader('Content-Length', video.length); return res.end(video);
    }
    if (u.pathname === '/palettes') {
      return res.end(page(PALS.map(([n, l, c]) => `<div class="palette-card" style="display:inline-block;width:330px;margin:10px"><div class="palette" style="display:flex">${c.split('-').map((x) => `<div style="background:#${x};height:124px;flex:1"><span style="opacity:0">${x}</span></div>`).join('')}</div><div class="name">${n}</div><div class="likes">${l}</div></div>`).join(''), 'Trending Color Palettes'));
    }
    res.statusCode = 404; res.end('нет');
  });
  return new Promise((r) => srv.listen(0, () => r(srv)));
}

(async () => {
  for (const d of [UD, WS]) fs.rmSync(d, { recursive: true, force: true });
  fs.mkdirSync(UD, { recursive: true });
  fs.mkdirSync(SHOTS, { recursive: true });
  if (!fs.existsSync(VIDEO)) execSync(`ffmpeg -y -loglevel error -f lavfi -i "testsrc=size=640x360:rate=25" -t 4 -c:v libx264 -pix_fmt yuv420p -movflags +faststart ${VIDEO}`);
  fs.writeFileSync(path.join(UD, 'config.json'), JSON.stringify({ workspace: WS, attempts: 2 }));
  const srv = await serve();
  const base = 'http://127.0.0.1:' + srv.address().port;

  const app = await electron.launch({ executablePath: require(path.join(ROOT, 'node_modules', 'electron')), args: [ROOT], env: { ...process.env, AGENT_OFFICE_MOCK: '1', AGENT_OFFICE_USERDATA: UD } });
  const errors = [];
  const win = await app.firstWindow();
  win.on('pageerror', (e) => errors.push(e.stack || e.message));
  win.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find((x) => x.isVisible()) || BrowserWindow.getAllWindows()[0]; w.setSize(1600, 960); });
  await win.waitForSelector('.composer');
  await win.evaluate(() => { window.office.onState((st) => { window.__S = st; }); return window.office.get().then((st) => { window.__S = st; }); });
  await win.waitForFunction(() => window.__S && window.__S.conn.ok, null, { timeout: 15000 });
  const act = (type, p) => win.evaluate(([a, b]) => window.office.act(a, b), [type, p]);
  const done = (id, ms = 240000) => win.waitForFunction((x) => { const t = window.__S.tasks.find((y) => y.id === x); return t && (t.status === 'done' || (t.status === 'waiting' && t.error)); }, id, { timeout: ms }).then(() => win.evaluate((x) => window.__S.tasks.find((y) => y.id === x), id));

  const s0 = await win.evaluate(() => window.office.get());
  ok(s0.palettes.length === 0, 'палитр в программе нет, пока агенты не соберут их сами');

  // 1. Галерея сайтов: кадры из видео-превью → референсы → выводы куратора
  const r1 = await act('task', { text: 'Насмотренность: возьми 6 сайтов из галереи', mode: 'guide', attachments: [{ kind: 'link', url: base + '/gallery', name: 'gallery' }] });
  const t1 = await done(r1.data);
  ok(t1.status === 'done', 'галерея разобрана' + (t1.error ? ': ' + t1.error : ''));
  const st1 = await win.evaluate(() => window.office.get());
  const refs = st1.library.filter((c) => c.shelf === 'refs');
  ok(t1.lp && t1.lp.mode === 'label' && t1.lp.sections.length === 3 && t1.lp.sections.filter((x) => x.decision === 'deep').length === 2, 'галерея с темами — куратор составил план по темам');
  ok(refs.length === 5 && t1.lp.promoted === 1, 'на полке «Референсы» 5 сайтов (4 по плану + 1 поднят при пролистывании): ' + refs.map((c) => c.title).join(' | '));
  ok(refs.every((c) => c.thumb) && new Set(refs.map((c) => c.tags.find((x) => /ресторан|недвиж/.test(x)))).size === 2, 'у каждого кадр-превью и тема по-русски');
  const topics = refs.map((c) => (/· (Real estate|Food & drink|Portfolios)/.exec(c.excerpt + c.title) || [])[1]);
  void topics;
  const notes = st1.library.filter((c) => c.shelf === 'notes' && /Обучение: .*изучено 5, пролистано 2/.test(c.title));
  ok(notes.length === 1 && t1.learn && /приёме движения/.test(t1.learn.summary), 'куратор сделал выводы: конспект «Обучение» и «Чему научились» в задаче');
  const lessons1 = st1.decisions.filter((d) => d.kind === 'lesson' && d.taskId === t1.id);
  ok(lessons1.length === 2 && lessons1.every((d) => d.data.who === 'Куратор'), 'уроки из галереи ждут его «да» — сами в библиотеку не попали');
  const learnPrompt = fs.readFileSync(path.join(t1.dir, 'mock-learn-refs.txt'), 'utf8');
  ok(/изучено 5, пролистано 2/.test(learnPrompt) && /Тетрадь куратора/.test(learnPrompt) && /Приём:/.test(learnPrompt), 'выводы куратор делал по тетради и своим карточкам');
  const frames = fs.readdirSync(path.join(WS, 'library', 'refs', 'assets')).filter((f) => /-\d\.jpg$/.test(f));
  ok(frames.length >= 12, 'кадры из видео лежат в библиотеке: ' + frames.length);
  ok(fs.existsSync(path.join(t1.dir, 'skim', 'sheet-1.jpg')), 'лист просмотра собран из видео-превью');
  await win.click('[data-v="office"]');
  await win.waitForTimeout(600);
  await win.screenshot({ path: path.join(SHOTS, '50-learn-gallery.png') });

  // 2. Страница палитр: собрать → куратор решает, что заезжено
  const r2 = await act('task', { text: 'Палитры', mode: 'guide', attachments: [{ kind: 'link', url: base + '/palettes', name: 'palettes' }] });
  const t2 = await done(r2.data);
  ok(t2.status === 'done', 'палитры собраны' + (t2.error ? ': ' + t2.error : ''));
  const st2 = await win.evaluate(() => window.office.get());
  ok(st2.palettes.length === 6, 'на полке «Палитры» 6 палитр');
  const sunny = st2.palettes.find((p) => p.name === 'Sunny Beach Day');
  ok(sunny && sunny.classic && sunny.likes === 124300, 'куратор сам назвал «Sunny Beach Day» заезженной (124 тыс. лайков)');
  ok(st2.decisions.filter((d) => d.kind === 'lesson' && d.taskId === t2.id).length === 2, 'уроки о цвете тоже ждут его «да»');
  await win.click('[data-v="library"]');
  await win.click('[data-act="shelf"][data-s="palettes"]');
  await win.waitForSelector('.pals .pal');
  await win.waitForTimeout(300);
  await win.screenshot({ path: path.join(SHOTS, '51-palettes.png') });
  await win.click('[data-act="shelf"][data-s="refs"]');
  await win.waitForTimeout(400);
  await win.screenshot({ path: path.join(SHOTS, '52-refs.png') });

  // 3. Принять урок о цвете → он появляется в брифе следующей задачи; цвет ИИ виден в замерах критика
  const les = st2.decisions.find((d) => d.kind === 'lesson' && d.taskId === t2.id);
  await act('decide', { id: les.id, action: 'yes' });
  const r3 = await act('task', { text: 'Баннер кофейни 1080×1080, ИИ-тест цвета', mode: 'task' });
  const res3 = await win.waitForFunction((x) => window.__S.decisions.find((d) => d.kind === 'result' && d.taskId === x), r3.data, { timeout: 180000 }).then((h) => h.jsonValue());
  const t3 = await win.evaluate((x) => window.__S.tasks.find((y) => y.id === x), r3.data);
  const brief = fs.readFileSync(path.join(t3.dir, 'brief.md'), 'utf8');
  const offers = (brief.split('## Цвет')[1] || '').split('\n## ')[0].split('\n').filter((l) => /^\d\. /.test(l));
  ok(offers.length === 3 && /из библиотеки|наша/.test(offers.join()) && /вариация/.test(offers.join()) && /сгенерирована офисом/.test(offers.join()), 'в брифе 3 отправные точки цвета: из собранных палитр, вариация, своя');
  ok(!/Sunny Beach Day — из библиотеки/.test(brief), 'заезженную палитру как есть не предлагают');
  ok(/Что офис уже понял о цвете/.test(brief) && /Тёмный якорь и тёплый нейтральный/.test(brief), 'принятый урок о цвете дошёл до дизайнера');
  await act('decide', { id: res3.id, action: 'yes' });
  await win.waitForFunction((x) => window.__S.tasks.find((t) => t.id === x).status === 'done', r3.data, { timeout: 30000 });
  const st3 = await win.evaluate(() => window.office.get());
  ok(st3.palettes.some((p) => p.ours && /Из «Баннер кофейни/.test(p.name)), 'палитра принятой работы — в «наших»');
  // 4. Каталог (как uiuxshowcase.com): карта разделов → отбор куратора → лист просмотра → настоящие сайты → выводы; перерыв и свежий взгляд
  flags.dir = true;
  fs.writeFileSync(path.join(UD, 'mock-rest'), '1'); // 5-часовой лимит 91% — офис должен уйти на перерыв
  const r4 = await act('task', { text: 'Каталог uiux: отбери, что изучить', mode: 'guide', attachments: [{ kind: 'link', url: base + '/dir/', name: 'dir' }] });
  await win.click('[data-v="office"]');
  await win.waitForFunction((x) => { const t = window.__S.tasks.find((y) => y.id === x); return t && t.rest; }, r4.data, { timeout: 150000 });
  const tr = await win.evaluate((x) => window.__S.tasks.find((y) => y.id === x), r4.data);
  ok(/перерыв до \d\d:\d\d/.test(tr.now ? tr.now.text : ''), 'лимит 5 часов 91% — агенты на перерыве: ' + (tr.now && tr.now.text));
  await win.waitForTimeout(700);
  await win.screenshot({ path: path.join(SHOTS, '53-learn-plan.png') });
  fs.unlinkSync(path.join(UD, 'mock-rest'));
  const t4 = await done(r4.data, 300000);
  ok(t4.status === 'done', 'каталог изучен' + (t4.error ? ': ' + t4.error : ''));
  const lp = t4.lp, dec = (n) => (lp.sections.find((x) => x.name === n) || {}).decision;
  ok(!t4.note && (await win.evaluate(() => window.__S.log.some((l) => /Источник 127\.0\.0\.1: разделов 6 \(cats\)/.test(l)))), 'защита от ботов и страница проверки не помешали: каталог узнан, в журнале — что нашлось');
  ok(lp.mode === 'cats' && lp.sections.length === 6 && !lp.sections.some((x) => /Minimal|Motion/.test(x.name)), 'разделы — категории с числами, метки не смешались: ' + lp.sections.map((x) => x.name).join(', '));
  ok(dec('Portfolio') === 'deep' && dec('Industrial Design') === 'skim' && dec('Resources') === 'skip' && lp.sections.every((x) => x.why), 'куратор сам решил: изучить, пролистать, пропустить — и почему');
  ok(lp.deepN === 4 && lp.deepDone === 4 && lp.promoted === 1 && lp.skimDone === 6 && lp.sheets === 1, `изучено 4 (2 + 1 + 1 поднятый), пролистано 6 на одном листе: ${lp.deepDone}/${lp.deepN}, ${lp.skimDone}, листов ${lp.sheets}`);
  ok(lp.rests === 1, 'перерыв до сброса 5-часового лимита был, работа продолжилась сама');
  ok(lp.redo === 1, 'куратор начал повторяться — партию пересмотрела новая беседа');
  const plan4 = fs.readFileSync(path.join(t4.dir, 'mock-plan.txt'), 'utf8');
  ok(/Portfolio · 5/.test(plan4) && /Бюджет: изучить не больше 20/.test(plan4) && /Уже есть в библиотеке: референсов 5/.test(plan4), 'куратору показали карту, бюджет и что уже есть в библиотеке');
  const book = fs.readFileSync(path.join(t4.dir, 'notebook.md'), 'utf8');
  ok(/Лист 1 \(пролистать\)/.test(book) && /Партия 1 \(изучить\)/.test(book) && /Партия 2 \(изучить\)/.test(book) && /→ изучить/.test(book), 'тетрадь куратора: лист, две партии, отметка «изучить»');
  const shots = fs.readdirSync(path.join(t4.dir, 'refs')).filter((f) => /^r\d+-.*-\d\.jpg$/.test(f));
  const per = {};
  shots.forEach((f) => { const k = f.split('-')[0]; per[k] = (per[k] || 0) + 1; });
  ok(Object.keys(per).length === 4 && Object.values(per).every((n) => n === 4), 'у каждого сайта 4 кадра: первый экран, через 2 с, середина, телефон — ' + JSON.stringify(per));
  const px = await app.evaluate(({ nativeImage }, f) => { const img = nativeImage.createFromPath(f); const { width, height } = img.getSize(); const b = img.toBitmap(); const i = ((height - 30) * width + Math.floor(width / 2)) * 4; return [b[i + 2], b[i + 1], b[i], width, height]; }, path.join(t4.dir, 'refs', shots.find((f) => /-1\.jpg$/.test(f))));
  ok(!(px[0] > 180 && px[1] < 80 && px[2] < 80) && px[3] === 1440, 'баннер cookies убран перед снимком (низ кадра не красный): ' + px.join(','));
  const psz = await app.evaluate(({ nativeImage }, f) => nativeImage.createFromPath(f).getSize(), path.join(t4.dir, 'refs', shots.find((f) => /-4\.jpg$/.test(f))));
  ok(psz.width === 390, 'кадр телефона — 390 px: ' + JSON.stringify(psz));
  const st4 = await win.evaluate(() => window.office.get());
  const cards4 = st4.library.filter((c) => c.shelf === 'refs' && /localhost/.test(c.source));
  ok(cards4.length === 4, 'на полке 4 карточки настоящих сайтов (источник — сам сайт, не каталог): ' + cards4.length);
  const body4 = fs.readFileSync(cards4[0].file, 'utf8');
  ok(/из каталога http:\/\/127\.0\.0\.1/.test(body4) && /сайт целиком/.test(body4) && (body4.match(/refs\/assets\//g) || []).length >= 5, 'в карточке — сайт, запись каталога и 4 кадра');
  ok(/\*\*Рецепт уровня:\*\* Заголовок 64/.test(body4) && /\*\*Замеры офиса:\*\* шрифты: заголовок «Arial» 64\//.test(body4) && /наведение: кнопка «Book a call»: фон #1c1a17 → #2f6f6a/i.test(body4) && /движение: [^.]*css transform/.test(body4), 'разбор устройства: шрифты, шкала, движение, наведение и рецепт уровня в карточке');
  ok(cards4.every((c) => c.nframes === 4 && c.data), 'у карточек есть кадры и файл замеров — из них можно делать этюд');
  const n4 = st4.library.find((c) => c.shelf === 'notes' && /изучено 4, пролистано 6/.test(c.title));
  ok(n4 && /План обучения/.test(fs.readFileSync(n4.file, 'utf8')), 'конспект «Обучение» с планом куратора');
  await win.click('[data-v="office"]');
  if (await win.$(`[data-act="pickTask"][data-id="${r4.data}"]`)) await win.click(`[data-act="pickTask"][data-id="${r4.data}"]`);
  await win.waitForTimeout(500);
  await win.screenshot({ path: path.join(SHOTS, '54-learn-done.png') });
  // 5. Этюд: куратор посоветовал сайт → дизайнер повторяет первый экран → офис меряет разницу → критик → второй заход → уроки
  ok(t4.learn && t4.learn.etudes.length === 1, 'куратор посоветовал этюд по одному из изученных сайтов');
  await win.click(`[data-act="etudes"][data-id="${r4.data}"]`);
  const t5id = await win.waitForFunction(() => { const t = window.__S.tasks.find((y) => y.kind === 'etude'); return t && t.id; }, null, { timeout: 30000 }).then((h) => h.jsonValue());
  const t5 = await done(t5id, 300000);
  ok(t5.status === 'done', 'этюд готов' + (t5.error ? ': ' + t5.error : ''));
  const R = t5.etude.rounds;
  ok(R.length === 2 && R[0].score === 5 && R[1].score === 8 && R.every((r) => typeof r.sim === 'number' && typeof r.simP === 'number'), `два захода 5 → 8, сходство ПК и телефона посчитано: ${R.map((r) => r.sim + '/' + r.simP).join(' → ')}`);
  const crit1 = fs.readFileSync(path.join(t5.dir, 'mock-etude-critic-1.txt'), 'utf8');
  ok(/заголовок 64 → 40 px/.test(crit1) && /движение: у оригинала \d+ анимац/.test(crit1), 'критик получил разницу в числах: заголовок 64 → 40 px, у этюда нет движения');
  ok(fs.existsSync(path.join(t5.dir, 'mock-etude-render-2.txt')) && /Телефон 390/.test(fs.readFileSync(path.join(t5.dir, 'mock-etude-render-1.txt'), 'utf8')), 'render этюда показывает дизайнеру ПК и телефон и расхождения с оригиналом');
  const calls5 = fs.readFileSync(path.join(t5.dir, 'mock-calls.txt'), 'utf8');
  ok(/designer resume=yes/.test(calls5) && /critic resume=yes/.test(calls5), 'второй заход — продолжение тех же бесед дизайнера и критика');
  ok(fs.existsSync(path.join(t5.dir, 'etude-compare.jpg')), 'оригинал и этюд рядом — одна картинка');
  const st5 = await win.evaluate(() => window.office.get());
  const ec = st5.library.filter((c) => c.shelf === 'etudes');
  ok(ec.length === 1 && /5 → 8 из 10/.test(ec[0].title) && ec[0].thumb && ec[0].nframes === 4, 'на полке «Этюды» карточка: 5 → 8, превью и 4 кадра: ' + (ec[0] && ec[0].title));
  ok(/Учебная копия — в работы офиса не идёт/.test(fs.readFileSync(ec[0].file, 'utf8')), 'этюд помечен как учебная копия');
  const les5 = st5.decisions.filter((d) => d.kind === 'lesson' && d.taskId === t5id);
  ok(les5.length === 3 && les5.every((d) => d.data.who === 'Этюд'), 'уроки этюда (из обоих заходов, без повторов) ждут его «да»: ' + les5.length);
  await win.click('[data-v="office"]');
  if (await win.$(`[data-act="pickTask"][data-id="${t5id}"]`)) await win.click(`[data-act="pickTask"][data-id="${t5id}"]`);
  await win.waitForTimeout(500);
  await win.screenshot({ path: path.join(SHOTS, '56-etude-task.png') });
  await win.click('[data-v="library"]');
  await win.click('[data-act="shelf"][data-s="etudes"]');
  await win.waitForTimeout(400);
  await win.screenshot({ path: path.join(SHOTS, '57-etudes-shelf.png') });
  await win.click('[data-act="shelf"][data-s="refs"]');
  await win.waitForTimeout(300);
  ok((await win.$$('[data-act="etude"]')).length >= 4, 'у референсов с кадрами есть кнопка «Этюд»');
  ok(!errors.length, 'ошибок в консоли нет' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await app.close();
  srv.close();
  console.log('ВСЁ ПРОШЛО');
})().catch((e) => { console.error(e); process.exit(1); });
