'use strict';
// Сквозная проверка: настоящий Electron + интерфейс + движок, Claude подменён (mock-claude).
// Запуск: xvfb-run -a -s "-screen 0 1920x1080x24" node test/e2e.js
const fs = require('fs');
const path = require('path');
const http = require('http');
const { _electron: electron } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const { zipSync, strToU8 } = require('fflate');

const ROOT = path.resolve(__dirname, '..');
const UD = '/tmp/ao-ud', WS = '/tmp/ao-ws', SHOTS = process.env.SHOTS || '/tmp/ao-shots';
const ok = (c, m) => { if (!c) throw new Error('ПРОВАЛ: ' + m); console.log('✓ ' + m); };
const pngSize = (f) => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

(async () => {
  for (const d of [UD, WS]) fs.rmSync(d, { recursive: true, force: true });
  fs.mkdirSync(UD, { recursive: true });
  fs.mkdirSync(SHOTS, { recursive: true });
  fs.writeFileSync(path.join(UD, 'config.json'), JSON.stringify({ workspace: WS }));
  fs.writeFileSync('/tmp/ao-brand.zip', zipSync({ 'brand/logo.txt': strToU8('logo'), '../evil.txt': strToU8('x') }));
  const server = http.createServer((req, res) => {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end('<!doctype html><html><head><title>Кофейня Сад</title><style>body{margin:0;font-family:Georgia,serif;background:#F7F1EA;color:#2B2522}header{background:#2B2522;color:#F7F1EA;padding:60px}h1{font-size:64px;margin:0}button{background:#C4643F;color:#fff;border:0;padding:16px 28px;font-size:18px}section{height:1400px;padding:60px;background:linear-gradient(#F7F1EA,#E9C9B5)}</style></head><body><header><h1>Кофейня Сад</h1><button>Заказать</button></header><section><h2>Меню</h2><p>Кофе и выпечка</p></section></body></html>');
  }).listen(8765);

  const app = await electron.launch({ executablePath: require(path.join(ROOT, 'node_modules', 'electron')), args: [ROOT], env: { ...process.env, AGENT_OFFICE_MOCK: '1', AGENT_OFFICE_USERDATA: UD } });
  const errors = [];
  const win = await app.firstWindow();
  win.on('pageerror', (e) => errors.push(e.message));
  win.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find((x) => x.isVisible()) || BrowserWindow.getAllWindows()[0]; w.setSize(1600, 960); });
  await win.waitForSelector('.composer');
  await win.evaluate(() => { window.office.onState((st) => { window.__S = st; }); return window.office.get().then((st) => { window.__S = st; }); });
  await win.waitForFunction(() => /Claude ·/.test(document.querySelector('#top').innerText), null, { timeout: 15000 });
  ok(true, 'окно открылось, Claude «подключён» (mock)');
  const lib0 = await win.evaluate(async () => (await window.office.get()).library.length);
  ok(lib0 >= 8, 'библиотека засеяна каноном: ' + lib0);
  await win.screenshot({ path: path.join(SHOTS, '01-office.png') });

  // Библиотека: правила исполнения, выключить, архив → вернуть, удалить
  const l0 = await win.evaluate(() => window.office.get());
  ok(l0.library.filter((c) => c.shelf === 'canon' && c.who === 'check').length === 4, 'в Каноне 4 правила исполнения «только для проверки»');
  const wow = l0.library.find((c) => c.title === 'Вау — через мягкость');
  await win.click('[data-v="library"]');
  await win.click('[data-act="shelf"][data-s="canon"]');
  await win.click(`[data-act="libToggle"][data-id="${wow.id}"]`);
  await win.waitForFunction((id) => window.__S.library.find((c) => c.id === id).off, wow.id, { timeout: 5000 });
  await win.waitForSelector('.lc.off');
  await win.waitForTimeout(400);
  await win.screenshot({ path: path.join(SHOTS, '20-library-off.png') });
  const rec = l0.library.find((c) => c.shelf === 'recipes');
  await win.click('[data-act="shelf"][data-s="recipes"]');
  await win.click(`[data-act="libArchive"][data-id="${rec.id}"]`);
  await win.waitForFunction(() => window.__S.library.some((c) => c.shelf === 'archive' && c.home === 'recipes'), null, { timeout: 5000 });
  await win.click('[data-act="shelf"][data-s="archive"]');
  const arch = (await win.evaluate(() => window.office.get())).library.find((c) => c.shelf === 'archive' && c.home === 'recipes');
  await win.click(`[data-act="libRestore"][data-id="${arch.id}"]`);
  await win.waitForFunction(() => window.__S.library.some((c) => c.shelf === 'recipes') && !window.__S.library.some((c) => c.shelf === 'archive' && c.home === 'recipes'), null, { timeout: 5000 });
  ok(true, 'рецепт ушёл в архив и вернулся на полку «Рецепты»');
  const noteId = await win.evaluate(async () => (await window.office.act('libAdd', { shelf: 'notes', title: 'Временная заметка', text: 'Удалить в тесте.' })).data);
  const noteFile = (await win.evaluate(() => window.office.get())).library.find((c) => c.id === noteId).file;
  await win.click('[data-act="shelf"][data-s="notes"]');
  await win.click(`.lc [data-act="libDel"][data-id="${noteId}"]`);
  await win.waitForSelector('.lc .confirm');
  await win.waitForTimeout(300);
  await win.screenshot({ path: path.join(SHOTS, '21-library-delete.png') });
  await win.click(`.lc .confirm [data-act="libDel"][data-id="${noteId}"]`);
  await win.waitForFunction((id) => !window.__S.library.some((c) => c.id === id), noteId, { timeout: 5000 });
  ok(!fs.existsSync(noteFile), 'заметка удалена с диска после подтверждения');
  await win.click('[data-v="office"]');

  // Задача с фото, архивом и ссылкой
  await win.fill('#brief', 'Баннер 1080×1080 и сторис для весенней коллекции. Мягко и свежо.');
  const tid = await win.evaluate(async (a) => {
    const r = await window.office.act('task', { text: document.querySelector('#brief').value, mode: 'task', attachments: [{ kind: 'photo', path: a.photo }, { kind: 'archive', path: a.zip }, { kind: 'link', url: 'http://127.0.0.1:8765/' }] });
    return r.ok ? r.data : r.error;
  }, { photo: path.join(ROOT, 'build', 'icon.png'), zip: '/tmp/ao-brand.zip' });
  ok(/^t/.test(tid), 'задача создана ' + tid);
  await win.waitForFunction(() => /пишет|смотрит|читает|снимает|проверяет/.test(document.querySelector('#taskCard').innerText), null, { timeout: 30000 });
  await win.screenshot({ path: path.join(SHOTS, '02-working.png') });
  await win.waitForFunction(() => window.__S.decisions.some((d) => d.kind === 'result'), null, { timeout: 90000, polling: 500 });
  let s = await win.evaluate(() => window.office.get());
  let t = s.tasks.find((x) => x.id === s.decisions.find((d) => d.kind === 'result').taskId);
  ok(t.attempt === 2, 'критик вернул на правку, вторая попытка прошла (attempt=' + t.attempt + ')');
  ok(t.renders.length === 2, 'снято макетов: ' + t.renders.length);
  const brief = fs.readFileSync(path.join(t.dir, 'brief.md'), 'utf8');
  ok(/inputs\/icon\.png/.test(brief) && /brand\/logo\.txt/.test(brief), 'бриф: фото и распакованный архив');
  ok(!fs.existsSync(path.join(t.dir, 'evil.txt')) && !fs.existsSync(path.join(WS, 'tasks', 'evil.txt')), 'архив не вылез за папку');
  ok(/127\.0\.0\.1.*палитра: #/.test(brief), 'бриф: снимок сайта и палитра');
  ok(fs.existsSync(path.join(t.dir, 'inputs', 'refs', '127-0-0-1-1.view.jpg')), 'снимок сайта сохранён');

  await win.click('[data-v="decisions"]');
  await win.waitForSelector('.decs .th img');
  await win.screenshot({ path: path.join(SHOTS, '03-decisions.png') });

  // На доработку с комментарием
  const did = s.decisions.find((d) => d.kind === 'result').id;
  await win.fill(`textarea[data-comment="${did}"]`, 'Сделай заголовок крупнее');
  await win.click(`[data-act="decide"][data-id="${did}"][data-a="no"]`);
  await win.waitForFunction((id) => window.__S.decisions.some((d) => d.kind === 'result' && d.id !== id), did, { timeout: 90000, polling: 500 });
  s = await win.evaluate(() => window.office.get());
  ok(s.decisions.some((d) => d.kind === 'lesson'), 'библиотекарь предложил урок после возврата');
  const did2 = s.decisions.find((d) => d.kind === 'result').id;
  await win.click(`[data-act="decide"][data-id="${did2}"][data-a="yes"]`);
  await win.waitForFunction((id) => window.__S.tasks.find((x) => x.id === id).status === 'done', tid, { timeout: 30000 });
  s = await win.evaluate(() => window.office.get());
  t = s.tasks.find((x) => x.id === tid);
  const res = path.join(t.dir, 'result');
  const files = fs.readdirSync(res).sort();
  ok(files.length === 2, 'в result: ' + files.join(', '));
  ok(String(pngSize(path.join(res, 'banner-1080x1080.png'))) === '1080,1080', 'PNG баннера ровно 1080×1080');
  ok(String(pngSize(path.join(res, 'story-1080x1920.png'))) === '1080,1920', 'PNG сторис ровно 1080×1920');
  ok(s.library.some((c) => c.shelf === 'archive' && c.thumb), 'в архиве карточка с превью');
  const calls1 = fs.readFileSync(path.join(s.tasks.find((x) => x.id === tid).dir, 'mock-calls.txt'), 'utf8').trim().split('\n');
  const resumed = (role) => calls1.filter((l) => l.startsWith(role)).map((l, i) => (i === 0) !== /resume=yes/.test(l)).every(Boolean);
  ok(resumed('designer') && resumed('critic') && calls1.filter((l) => l.startsWith('designer')).length >= 2, 'дизайнер и критик начинают один раз, дальше продолжают свои беседы: ' + calls1.join(' / '));
  const dsys = fs.readFileSync(path.join(s.tasks.find((x) => x.id === tid).dir, 'mock-system.txt'), 'utf8');
  ok(!/Вау — через мягкость/.test(dsys) && /Иконка у каждого значения/.test(dsys) && !/Близость и отступы/.test(dsys), 'дизайнер не видит выключенную карточку и правила проверки');

  const lesson = (await win.evaluate(() => window.office.get())).decisions.find((d) => d.kind === 'lesson');
  await win.click(`[data-act="decide"][data-id="${lesson.id}"][data-a="yes"]`);
  await win.waitForFunction(() => window.__S.library.some((c) => c.shelf === 'lessons'), null, { timeout: 10000 });
  ok(true, 'урок записан на полку');

  // Куратор через интерфейс
  await win.click('[data-v="office"]');
  await win.click('[data-act="mode"][data-m="guide"]');
  await win.click('[data-act="link"]');
  await win.fill('#linkIn', 'http://127.0.0.1:8765/');
  await win.click('[data-act="addlink"]');
  await win.fill('#brief', 'Возьми палитру и шрифты');
  await win.click('[data-act="send"]');
  await win.waitForFunction(() => window.__S.library.some((c) => c.shelf === 'guides'), null, { timeout: 60000, polling: 500 });
  ok(true, 'куратор положил гайд');
  await win.click('[data-v="library"]');
  await win.click('[data-act="shelf"][data-s="guides"]');
  await win.waitForSelector('.lc .cover');
  await win.screenshot({ path: path.join(SHOTS, '04-library.png') });

  // Творец: 4 идеи → выбор двух → макеты с раскадровкой → «да» → полка «Концепты»
  await win.click('[data-v="office"]');
  await win.click('[data-act="mode"][data-m="creator"]');
  await win.fill('#brief', 'Яркий современный дизайн для крема, 1080×1350');
  await win.click('[data-act="send"]');
  await win.waitForFunction(() => window.__S.decisions.some((d) => d.kind === 'concepts'), null, { timeout: 60000, polling: 500 });
  await win.click('[data-v="decisions"]');
  await win.waitForSelector('.idea');
  ok((await win.locator('.idea').count()) === 4, 'Творец прислал 4 идеи');
  await win.locator('.idea').nth(0).click();
  await win.locator('.idea').nth(2).click();
  ok((await win.locator('.idea.on').count()) === 2, 'выбрано две идеи');
  await win.waitForTimeout(450);
  await win.screenshot({ path: path.join(SHOTS, '12-ideas.png') });
  await win.click('[data-act="ideasDraw"]');
  await win.waitForFunction(() => window.__S.decisions.some((d) => d.kind === 'result' && d.thumbs.some((x) => x.frames.length)), null, { timeout: 90000, polling: 500 });
  s = await win.evaluate(() => window.office.get());
  const ct = s.tasks.find((x) => x.kind === 'creator');
  ok(ct.renders.length === 2 && ct.renders.every((r) => r.frames.length === 4), 'два концепта, у каждого 4 кадра раскадровки');
  ok(ct.renders.every((r) => String(pngSize(r.full)) === '1080,1350'), 'постеры ровно 1080×1350');
  await win.waitForSelector('.decs .frames img');
  await win.waitForTimeout(450);
  await win.screenshot({ path: path.join(SHOTS, '13-creator-result.png') });
  const cd = s.decisions.find((d) => d.kind === 'result' && d.taskId === ct.id);
  await win.click(`[data-act="decide"][data-id="${cd.id}"][data-a="yes"]`);
  await win.waitForFunction(() => window.__S.library.filter((c) => c.shelf === 'concepts').length === 2, null, { timeout: 20000 });
  const res2 = path.join(ct.dir, 'result');
  ok(fs.readdirSync(res2).filter((f) => /\.html$/.test(f)).length === 2 && fs.readdirSync(res2).filter((f) => /\.f\d\.jpg$/.test(f)).length === 8, 'в result: 2 живых HTML и 8 кадров');
  ok(true, 'концепты на полке «Концепты»');

  // Набор размеров из сданной задачи — через интерфейс
  await win.click('[data-v="office"]');
  await win.click(`[data-act="pickTask"][data-id="${tid}"]`);
  await win.click(`[data-act="panel"][data-k="adapt"][data-id="${tid}"]`);
  await win.click('[data-act="sizeToggle"][data-s="1080x1350"]');
  await win.click('[data-act="sizeToggle"][data-s="728x90"]');
  await win.fill('#sizeIn', '1500х500');
  await win.click('[data-act="sizeAdd"]');
  ok((await win.locator('.sz.on').count()) === 3, 'выбрано три размера, свой (с русской «х») добавлен');
  await win.waitForTimeout(300);
  await win.screenshot({ path: path.join(SHOTS, '14-sizes.png') });
  await win.click('[data-act="adaptGo"]');
  await win.waitForFunction(() => window.__S.decisions.some((d) => d.kind === 'result' && (window.__S.tasks.find((x) => x.id === d.taskId) || {}).kind === 'adapt'), null, { timeout: 120000, polling: 500 });
  s = await win.evaluate(() => window.office.get());
  const at = s.tasks.find((x) => x.kind === 'adapt');
  ok(at.attempt === 2, 'критик адаптации сверил с мастером и вернул на правку');
  ok(at.renders.map((r) => r.name).sort().join() === 'banner-1080x1350,banner-1500x500,banner-728x90', 'размеры: ' + at.renders.map((r) => r.name).join(', '));
  ok(at.renders.every((r) => String(pngSize(r.full)) === r.name.split('-').pop().replace('x', ',')), 'каждый PNG ровно своего размера');
  const ad = s.decisions.find((d) => d.kind === 'result' && d.taskId === at.id);
  await win.click('[data-v="decisions"]');
  await win.click(`[data-act="decide"][data-id="${ad.id}"][data-a="yes"]`);
  await win.waitForFunction((id) => window.__S.tasks.find((x) => x.id === id).status === 'done', at.id, { timeout: 30000 });
  ok(fs.readdirSync(path.join(at.dir, 'result')).filter((f) => /\.png$/.test(f)).length === 3, 'набор размеров сдан в result');

  // Кейс для портфолио из задачи Творца — через интерфейс
  await win.click('[data-v="office"]');
  await win.click(`[data-act="pickTask"][data-id="${ct.id}"]`);
  await win.click(`[data-act="panel"][data-k="case"][data-id="${ct.id}"]`);
  await win.click('[data-act="caseLang"][data-l="ru"]');
  await win.waitForTimeout(300);
  await win.screenshot({ path: path.join(SHOTS, '15-case-panel.png') });
  await win.click('[data-act="caseGo"]');
  await win.waitForFunction(() => window.__S.tasks.some((x) => x.kind === 'case' && x.status === 'done'), null, { timeout: 60000, polling: 500 });
  s = await win.evaluate(() => window.office.get());
  const kt = s.tasks.find((x) => x.kind === 'case');
  const khtml = fs.readFileSync(kt.caseHtml, 'utf8');
  ok(/Крем, который двигается/.test(khtml) && /lang="ru"/.test(khtml), 'страница кейса собрана на русском');
  ok(fs.readdirSync(path.join(path.dirname(kt.caseHtml), 'img')).length === 10, 'в кейсе 2 макета и 8 кадров');
  const cwp = app.waitForEvent('window');
  await app.evaluate(({ BrowserWindow }, f) => { const w = new BrowserWindow({ width: 1440, height: 900, show: true }); w.loadFile(f); }, kt.caseHtml);
  const cp = await cwp;
  await cp.waitForLoadState();
  const cph = await cp.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < cph; y += 500) { await cp.evaluate((v) => window.scrollTo(0, v), y); await cp.waitForTimeout(60); }
  await cp.waitForTimeout(1000);
  await cp.screenshot({ path: path.join(SHOTS, '16-case-1440.png'), fullPage: true });
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find((x) => /Кейс|Крем/.test(x.getTitle())); if (w) w.setContentSize(390, 844); });
  await cp.waitForTimeout(500);
  await cp.evaluate(() => window.scrollTo(0, 0));
  await cp.waitForTimeout(500);
  await cp.screenshot({ path: path.join(SHOTS, '17-case-390.png') });
  await cp.close();

  // Разбор сайта через интерфейс: ссылка → ПК и телефон → уроки
  await win.click('[data-v="office"]');
  await win.click('[data-act="mode"][data-m="review"]');
  await win.click('[data-act="link"]');
  await win.fill('#linkIn', 'http://127.0.0.1:8765/');
  await win.click('[data-act="addlink"]');
  await win.fill('#brief', 'Посмотри мобильную версию и путь к заказу');
  await win.waitForTimeout(300);
  await win.screenshot({ path: path.join(SHOTS, '18-review-composer.png') });
  const lessons0 = s.library.filter((c) => c.shelf === 'lessons').length;
  await win.click('[data-act="send"]');
  await win.waitForFunction(() => window.__S.decisions.some((d) => d.kind === 'review'), null, { timeout: 90000, polling: 500 });
  s = await win.evaluate(() => window.office.get());
  const rt = s.tasks.find((x) => x.kind === 'review');
  const rshots = fs.readdirSync(path.join(rt.dir, 'shots')).filter((f) => /\.png$/.test(f));
  ok(rshots.some((f) => /desktop/.test(f)) && rshots.some((f) => /phone/.test(f)), 'сайт снят на ПК и телефоне: ' + rshots.join(', '));
  ok(String(pngSize(path.join(rt.dir, 'shots', rshots.find((f) => /phone-1\.png$/.test(f))))) === '390,844', 'снимок телефона 390×844');
  ok(String(pngSize(path.join(rt.dir, 'shots', rshots.find((f) => /desktop-1\.png$/.test(f))))) === '1920,1080', 'снимок ПК 1920×1080');
  ok(fs.existsSync(rt.report) && /Главное исправить/.test(fs.readFileSync(rt.report, 'utf8')), 'отчёт report.md записан');
  const rd = s.decisions.find((d) => d.kind === 'review');
  ok(rd.data.facts.length >= 12, 'автопроверки: ' + rd.data.facts.map((f) => f.join(': ')).join(' | '));
  await win.click('[data-v="decisions"]');
  await win.waitForSelector('.rv .iss li');
  await win.waitForTimeout(450);
  await win.screenshot({ path: path.join(SHOTS, '19-review.png'), fullPage: true });
  await win.click(`[data-act="decide"][data-id="${rd.id}"][data-a="lessons"]`);
  await win.waitForFunction((n) => window.__S.library.filter((c) => c.shelf === 'lessons').length === n + 2, lessons0, { timeout: 10000 });
  s = await win.evaluate(() => window.office.get());
  ok(s.library.some((c) => c.shelf === 'notes' && /^Разбор:/.test(c.title)), 'разбор в «Конспектах», два урока на полке');
  ok(s.tasks.find((x) => x.id === rt.id).status === 'done', 'задача разбора закрыта');

  // Тормоз расхода: задача встаёт на паузу, «Продолжить» идёт дальше с проверки, а не заново
  await win.evaluate(() => window.office.act('config', { taskCap: 1 }));
  await win.click('[data-v="office"]');
  await win.click('[data-act="mode"][data-m="task"]');
  await win.fill('#brief', 'Баннер 1080×1080 для проверки тормоза');
  await win.click('[data-act="send"]');
  await win.waitForFunction(() => window.__S.decisions.some((d) => d.kind === 'brake'), null, { timeout: 90000, polling: 500 });
  s = await win.evaluate(() => window.office.get());
  const bd = s.decisions.find((d) => d.kind === 'brake'), bt = s.tasks.find((x) => x.id === bd.taskId);
  ok(bt.status === 'waiting' && bt.waitWhy === 'brake' && bd.data.cap === 1, 'тормоз сработал: ' + bd.text);
  await win.click('[data-v="decisions"]');
  await win.waitForTimeout(400);
  await win.screenshot({ path: path.join(SHOTS, '25-brake.png') });
  await win.click(`[data-act="decide"][data-id="${bd.id}"][data-a="more"]`);
  await win.waitForFunction((id) => window.__S.decisions.some((d) => d.kind === 'result' && d.taskId === id), bt.id, { timeout: 90000, polling: 500 });
  const calls2 = fs.readFileSync(path.join(bt.dir, 'mock-calls.txt'), 'utf8').trim().split('\n');
  ok(calls2[0].startsWith('designer') && calls2[1].startsWith('critic') && calls2.filter((l) => /^designer/.test(l)).length === 2, 'после «Продолжить» офис пошёл к критику, а не переделывал: ' + calls2.join(' / '));

  // Не сошлось: главный — только по кнопке, с ценой, и продолжает беседу дизайнера
  await win.evaluate(() => window.office.act('config', { taskCap: 3, attempts: 1 }));
  await win.click('[data-v="office"]');
  await win.fill('#brief', 'Баннер 1080×1080 для проверки главного');
  await win.click('[data-act="send"]');
  await win.waitForFunction(() => window.__S.decisions.some((d) => d.kind === 'help' && d.data && d.data.stuck), null, { timeout: 90000, polling: 500 });
  s = await win.evaluate(() => window.office.get());
  const hd = s.decisions.find((d) => d.kind === 'help' && d.data && d.data.stuck), ht = s.tasks.find((x) => x.id === hd.taskId);
  ok(hd.data.chief && !ht.chief, 'после раундов главный не пришёл сам — офис спросил');
  await win.click('[data-v="decisions"]');
  await win.waitForSelector(`[data-act="decide"][data-id="${hd.id}"][data-a="chief"]`);
  await win.waitForTimeout(400);
  await win.screenshot({ path: path.join(SHOTS, '26-stuck.png') });
  await win.click(`[data-act="decide"][data-id="${hd.id}"][data-a="chief"]`);
  await win.waitForFunction((id) => window.__S.decisions.some((d) => d.kind === 'result' && d.taskId === id), ht.id, { timeout: 90000, polling: 500 });
  const calls3 = fs.readFileSync(path.join(ht.dir, 'mock-calls.txt'), 'utf8').trim().split('\n');
  ok(calls3.some((l) => /^chief resume=yes fork=yes/.test(l)), 'главный продолжил беседу дизайнера (ответвление): ' + calls3.join(' / '));
  await win.evaluate(() => window.office.act('config', { attempts: 2 }));

  // Цена заранее: замеры расхода и оценка в % недели
  ok(s.est && s.est.ratio > 0 && s.est.n >= 5, 'оценка по прошлым задачам: ' + (s.est && s.est.n) + ' замеров, design ≈ ' + Math.round(s.est.tok.design / 1000) + ' тыс.');
  ok(s.tasks.filter((x) => x.pct != null).length >= 4, 'у задач записан расход в % недели');
  await win.click('[data-v="office"]');
  await win.click('[data-act="mode"][data-m="task"]');
  ok(/недели/.test(await win.locator('#composer .est').innerText()), 'в композере видна цена заранее: ' + await win.locator('#composer .est').innerText());

  await win.click('[data-v="settings"]');
  await win.screenshot({ path: path.join(SHOTS, '05-settings.png'), fullPage: true });
  await win.click('.top [data-act="night"]');
  await win.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'night');
  await win.click('[data-v="office"]');
  await win.screenshot({ path: path.join(SHOTS, '06-night.png') });
  await win.click('.top [data-act="night"]');
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => x.isVisible()).setSize(1920, 1080));
  await win.waitForTimeout(400);
  await win.screenshot({ path: path.join(SHOTS, '07-office-1920.png') });

  ok(!errors.length, 'ошибок в консоли интерфейса нет' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await app.close();
  server.close();
  console.log('ВСЁ ПРОШЛО');
})().catch((e) => { console.error(e); process.exit(1); });
