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
