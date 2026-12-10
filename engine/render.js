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

function fitImg(img, max) {
  const { width: w, height: h } = img.getSize();
  return Math.max(w, h) > max ? img.resize(w >= h ? { width: max, quality: 'best' } : { height: max, quality: 'best' }) : img;
}

function saveViews(img, base) {
  // PNG в полном размере, view.jpg ≤1568 px — для глаз агентов, thumb.jpg ≤480 px — для интерфейса
  const { width: w, height: h } = img.getSize();
  fs.writeFileSync(base + '.png', img.toPNG());
  fs.writeFileSync(base + '.view.jpg', fitImg(img, 1568).toJPEG(86));
  fs.writeFileSync(base + '.thumb.jpg', fitImg(img, 480).toJPEG(82));
  return { png: base + '.png', view: base + '.view.jpg', thumb: base + '.thumb.jpg', w, h };
}

// Остановить все CSS-анимации на нужной секунде (Web Animations API) — для раскадровки и честного постера
async function animCount(wc) {
  try { return await wc.executeJavaScript('document.getAnimations ? document.getAnimations().length : 0', true); } catch (e) { return 0; }
}
async function seek(wc, sec) {
  try {
    await Promise.race([wc.executeJavaScript(`(() => {
      const an = document.getAnimations ? document.getAnimations() : [];
      an.forEach((a) => { try { a.pause(); a.currentTime = ${Math.round(sec * 1000)}; } catch (e) {} });
      return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(an.length)))); })()`, true), sleep(3000)]);
  } catch (e) { /* страница без анимаций */ }
}

// Макет out/<имя>.html → renders/<имя>.png; с opts.frames — ещё раскадровка renders/<имя>.f1…fN.jpg
function renderHtml(file, outDir, opts = {}) {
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
      const base = path.join(outDir, path.basename(file, path.extname(file)));
      const anims = await animCount(win.webContents);
      const frames = [];
      if (opts.frames && anims) {
        for (let i = 0; i < opts.frames.length; i++) {
          await seek(win.webContents, opts.frames[i]);
          const fr = await grab(win, w, h);
          if (fr && !fr.isEmpty()) { const f = `${base}.f${i + 1}.jpg`; fs.writeFileSync(f, fitImg(fr, 480).toJPEG(80)); frames.push({ file: f, t: opts.frames[i] }); }
        }
      }
      if (anims) await seek(win.webContents, opts.poster || 3.2);
      const img = await grab(win, w, h);
      if (!img || img.isEmpty()) throw new Error('Не получилось снять макет ' + path.basename(file));
      return { ...saveViews(img, base), frames, html: file, anims };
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

// ---------- Разбор сайта: ПК 1920 и телефон 390, снимки экранов и автопроверки ----------
const JS_AUDIT = (mobile) => `(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity !== 0; };
  const sizes = new Map(); let minFont = 99, small = 0, k = 0, n;
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while ((n = w.nextNode()) && k < 4000) {
    const t = n.textContent.trim(); const el = n.parentElement;
    if (!t || !el || !vis(el)) continue;
    k++; const fs = parseFloat(getComputedStyle(el).fontSize);
    sizes.set(Math.round(fs), 1); if (fs < minFont) minFont = fs; if (fs < 12) small++;
  }
  const fonts = new Set();
  Array.from(document.querySelectorAll('body *')).slice(0, 3000).forEach((el) => fonts.add(getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim()));
  let reduced = false;
  try { for (const sh of Array.from(document.styleSheets)) { let rules; try { rules = sh.cssRules; } catch (e) { continue; } for (const r of Array.from(rules || [])) { if (r.media && /prefers-reduced-motion/.test(r.media.mediaText) && /(animation|transition)[^;]*(none|0s|0\\.0)/.test(r.cssText)) reduced = true; } } } catch (e) {}
  const targets = ${mobile} ? Array.from(document.querySelectorAll('a, button, [role=button], input, select')).filter((el) => { if (!vis(el)) return false; const r = el.getBoundingClientRect(); return r.height < 40 || r.width < 40; }).length : 0;
  const inputs = ${mobile} ? Array.from(document.querySelectorAll('input, select, textarea')).filter((el) => vis(el) && parseFloat(getComputedStyle(el).fontSize) < 16).length : 0;
  const ctas = Array.from(document.querySelectorAll('a, button')).filter(vis).map((el) => (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ')).filter((x) => x && x.length < 40).slice(0, 14);
  const nav = document.querySelector('nav'); const res = performance.getEntriesByType('resource'); const ne = performance.getEntriesByType('navigation')[0];
  return { title: document.title, lang: document.documentElement.lang || '', desc: (document.querySelector('meta[name="description"]') || {}).content || '',
    h1: document.querySelectorAll('h1').length, images: document.images.length, imgNoAlt: Array.from(document.images).filter((i) => !i.alt).length,
    minFont: minFont === 99 ? 0 : Math.round(minFont * 10) / 10, smallText: small, fontSizes: sizes.size, fonts: Array.from(fonts).filter(Boolean).slice(0, 8),
    reducedMotionOff: reduced, anims: document.getAnimations ? document.getAnimations().length : 0,
    overflowX: document.documentElement.scrollWidth > innerWidth + 2, smallTargets: targets, smallInputs: inputs, ctas,
    navLinks: nav ? nav.querySelectorAll('a').length : 0, height: document.documentElement.scrollHeight,
    loadMs: ne ? Math.round(ne.duration) : 0, requests: res.length, kb: Math.round(res.reduce((a, r) => a + (r.transferSize || 0), 0) / 1024) };
})()`;
const PHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

function auditSite(url, outDir, name) {
  return serial(async () => {
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    ensureDir(outDir);
    const out = { url };
    for (const p of [{ key: 'desktop', w: 1920, h: 1080, screens: 3 }, { key: 'phone', w: 390, h: 844, screens: 3, mobile: true }]) {
      const win = makeWin(p.w, p.h, captureSession());
      try {
        win.webContents.on('will-navigate', (e, u) => { if (!/^https?:/i.test(u)) e.preventDefault(); });
        win.setContentSize(p.w, p.h);
        const ua = p.mobile ? PHONE_UA : win.webContents.getUserAgent().replace(/\s*(Electron|agent-office)\/\S+/gi, '');
        await Promise.race([win.loadURL(url, { userAgent: ua }), sleep(25000)]);
        await settle(win.webContents, 2000);
        const height = await win.webContents.executeJavaScript('document.documentElement.scrollHeight', true).catch(() => p.h);
        const shots = [];
        let anims = 0;
        for (let i = 0; i < p.screens; i++) {
          if (i) {
            if (i * p.h > height - p.h / 3) break;
            await win.webContents.executeJavaScript(`window.scrollTo(0, ${i * p.h}); true`, true).catch(() => {});
            await settle(win.webContents, 1100);
          }
          anims = Math.max(anims, await animCount(win.webContents));
          const img = await grab(win, p.w, p.h);
          if (img && !img.isEmpty()) shots.push(saveViews(img, path.join(outDir, `${name}-${p.key}-${i + 1}`)));
        }
        const info = (await Promise.race([win.webContents.executeJavaScript(JS_AUDIT(!!p.mobile), true), sleep(8000).then(() => null)]).catch(() => null)) || {};
        out[p.key] = { ...info, anims: Math.max(anims, info.anims || 0), shots };
      } finally { if (!win.isDestroyed()) win.destroy(); }
    }
    return out;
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

module.exports = { renderHtml, captureSite, auditSite, imageFit, sizeOf, toHex, palette };
