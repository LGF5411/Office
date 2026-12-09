'use strict';
// Рендер макетов HTML → PNG и снимки сайтов для куратора. Работает в скрытом окне (offscreen).
const fs = require('fs');
const path = require('path');
const { BrowserWindow, session, nativeImage } = require('electron');
const { ensureDir } = require('./util');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let chain = Promise.resolve();
const serial = (fn) => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };

function sizeOf(html) {
  const m = /<meta[^>]*name=["']office-size["'][^>]*content=["']\s*(\d{2,5})\s*[x×*]\s*(\d{2,5})/i.exec(html) ||
    /<meta[^>]*content=["']\s*(\d{2,5})\s*[x×*]\s*(\d{2,5})["'][^>]*name=["']office-size["']/i.exec(html);
  return { w: clamp(m ? +m[1] : 1080, 50, 6000), h: clamp(m ? +m[2] : 1080, 50, 6000) };
}

let captureReady = false;
function captureSession() {
  const s = session.fromPartition('office-capture');
  if (!captureReady) {
    captureReady = true;
    s.setPermissionRequestHandler((wc, perm, cb) => cb(false));
    s.on('will-download', (e, item) => item.cancel());
  }
  return s;
}

function makeWin(w, h, ses) {
  const win = new BrowserWindow({
    show: false, width: w, height: h, useContentSize: true, frame: false, skipTaskbar: true, enableLargerThanScreen: true,
    webPreferences: { offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, session: ses, spellcheck: false }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.setAudioMuted(true);
  win.webContents.setFrameRate(30);
  return win;
}

async function settle(wc, ms) {
  try {
    await Promise.race([wc.executeJavaScript(`(async () => {
      try { await document.fonts.ready; } catch (e) {}
      await Promise.all(Array.from(document.images).filter((i) => !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 5000); })));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return true; })()`, true), sleep(8000)]);
  } catch (e) { /* страница могла запретить скрипты — снимаем как есть */ }
  await sleep(ms);
}

function grab(win, w, h) {
  return new Promise((resolve) => {
    const wc = win.webContents;
    let done = false;
    const finish = async (img) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      wc.removeListener('paint', onPaint);
      if (!img || img.isEmpty()) { try { img = await wc.capturePage(); } catch (e) { img = null; } }
      if (img && !img.isEmpty()) {
        const s = img.getSize();
        if (s.width !== w || s.height !== h) img = img.resize({ width: w, height: h, quality: 'best' });
      }
      resolve(img);
    };
    const onPaint = (e, dirty, img) => finish(img);
    const timer = setTimeout(() => finish(null), 5000);
    wc.on('paint', onPaint);
    wc.invalidate();
  });
}

function saveViews(img, base) {
  // PNG в полном размере, view.jpg ≤1568 px — для глаз агентов, thumb.jpg ≤480 px — для интерфейса
  const { width: w, height: h } = img.getSize();
  fs.writeFileSync(base + '.png', img.toPNG());
  const fit = (max) => (Math.max(w, h) > max ? img.resize(w >= h ? { width: max, quality: 'best' } : { height: max, quality: 'best' }) : img);
  fs.writeFileSync(base + '.view.jpg', fit(1568).toJPEG(86));
  fs.writeFileSync(base + '.thumb.jpg', fit(480).toJPEG(82));
  return { png: base + '.png', view: base + '.view.jpg', thumb: base + '.thumb.jpg', w, h };
}

// Макет out/<имя>.html → renders/<имя>.png
function renderHtml(file, outDir) {
  return serial(async () => {
    const html = fs.readFileSync(file, 'utf8');
    const { w, h } = sizeOf(html);
    ensureDir(outDir);
    const win = makeWin(w, h, session.fromPartition('office-render'));
    try {
      win.webContents.on('will-navigate', (e) => e.preventDefault());
      win.setContentSize(w, h);
      await Promise.race([win.loadFile(file), sleep(20000)]);
      await settle(win.webContents, 350);
      const img = await grab(win, w, h);
      if (!img || img.isEmpty()) throw new Error('Не получилось снять макет ' + path.basename(file));
      return saveViews(img, path.join(outDir, path.basename(file, path.extname(file))));
    } finally { if (!win.isDestroyed()) win.destroy(); }
  });
}

const JS_INFO = `(() => {
  const tally = new Map();
  const add = (c, w) => { if (!c || c === 'transparent' || /rgba\\([^)]*,\\s*0\\)$/.test(c)) return; tally.set(c, (tally.get(c) || 0) + w); };
  const all = Array.from(document.querySelectorAll('body, body *')).slice(0, 5000);
  const vh = innerHeight * 2.2;
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if (r.width < 3 || r.height < 3 || r.top > vh || r.bottom < 0) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    const area = Math.min(r.width * r.height, innerWidth * innerHeight);
    add(cs.backgroundColor, area);
    if (Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim())) add(cs.color, Math.min(area, 30000));
  }
  const fonts = [];
  for (const sel of ['h1', 'h2', 'h3', 'p', 'a', 'button', 'body']) {
    const el = document.querySelector(sel);
    if (el) fonts.push([sel, getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim(), getComputedStyle(el).fontSize]);
  }
  const heads = Array.from(document.querySelectorAll('h1, h2, h3')).map((h) => h.innerText.trim().replace(/\\s+/g, ' ').slice(0, 90)).filter(Boolean).slice(0, 12);
  const d = document.querySelector('meta[name="description"]');
  return { title: document.title, desc: d ? d.content : '', colors: Array.from(tally.entries()).sort((a, b) => b[1] - a[1]).slice(0, 24), fonts, heads, height: document.documentElement.scrollHeight };
})()`;

function toHex(c) {
  const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(c);
  return m ? '#' + [m[1], m[2], m[3]].map((x) => (+x).toString(16).padStart(2, '0')).join('') : null;
}
function palette(colors) {
  const out = [];
  const dist = (a, b) => { const p = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)); const [r1, g1, b1] = p(a), [r2, g2, b2] = p(b); return Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2); };
  for (const [c, wgt] of colors) {
    const hex = toHex(c);
    if (!hex) continue;
    const near = out.find((o) => dist(o.hex, hex) < 24);
    if (near) near.weight += wgt; else out.push({ hex, weight: wgt });
  }
  const total = out.reduce((s, o) => s + o.weight, 0) || 1;
  return out.sort((a, b) => b.weight - a.weight).slice(0, 8).map((o) => ({ hex: o.hex, share: Math.round(o.weight / total * 100) }));
}

// Снимок сайта: два экрана 1440×900, палитра, шрифты, заголовки
function captureSite(url, outDir, name) {
  return serial(async () => {
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    ensureDir(outDir);
    const W = 1440, H = 900;
    const win = makeWin(W, H, captureSession());
    try {
      win.webContents.on('will-navigate', (e, u) => { if (!/^https?:/i.test(u)) e.preventDefault(); });
      win.setContentSize(W, H);
      const ua = win.webContents.getUserAgent().replace(/\s*(Electron|agent-office)\/\S+/gi, '');
      await Promise.race([win.loadURL(url, { userAgent: ua }), sleep(25000)]);
      await settle(win.webContents, 2200);
      const info = await Promise.race([win.webContents.executeJavaScript(JS_INFO, true), sleep(8000).then(() => null)]) || { title: '', desc: '', colors: [], fonts: [], heads: [] };
      const shots = [];
      const a = await grab(win, W, H);
      if (a && !a.isEmpty()) shots.push(saveViews(a, path.join(outDir, name + '-1')));
      if ((info.height || 0) > H * 1.4) {
        try { await win.webContents.executeJavaScript(`window.scrollTo(0, ${H}); true`, true); } catch (e) { /* без прокрутки */ }
        await settle(win.webContents, 1200);
        const b = await grab(win, W, H);
        if (b && !b.isEmpty()) shots.push(saveViews(b, path.join(outDir, name + '-2')));
      }
      return { url, title: info.title, desc: info.desc, heads: info.heads, fonts: info.fonts, palette: palette(info.colors || []), shots };
    } finally { if (!win.isDestroyed()) win.destroy(); }
  });
}

// Фото → уменьшенная копия JPEG (для глаз агентов и превью). WebP/GIF Electron не читает — вернёт null.
function imageFit(file, max, dest) {
  const img = nativeImage.createFromPath(file);
  if (img.isEmpty()) return null;
  const { width: w, height: h } = img.getSize();
  const out = Math.max(w, h) > max ? img.resize(w >= h ? { width: max, quality: 'best' } : { height: max, quality: 'best' }) : img;
  const buf = out.toJPEG(84);
  if (dest) fs.writeFileSync(dest, buf);
  return buf;
}

module.exports = { renderHtml, captureSite, imageFit, sizeOf, toHex, palette };
