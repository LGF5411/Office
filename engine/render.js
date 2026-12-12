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
      const facts = await win.webContents.executeJavaScript(JS_LAYOUT).catch(() => null);
      const img = await grab(win, w, h);
      if (!img || img.isEmpty()) throw new Error('Не получилось снять макет ' + path.basename(file));
      return { ...saveViews(img, base), frames, html: file, anims, facts };
    } finally { if (!win.isDestroyed()) win.destroy(); }
  });
}


// Замеры исполнения: длина строки, межстрочный, заголовки, шаг отступов, текст у краёв. mode: layout | desktop | phone
const MEASURE_FN = String.raw`function (mode) {
  const W = innerWidth, H = innerHeight;
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; };
  const sizes = new Set(); let minFont = 99, edge = 1e9, outside = 0, nearEdge = 0, k = 0, n;
  const textEls = new Set(), rg = document.createRange();
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while ((n = tw.nextNode()) && k < 3000) {
    const t = n.textContent.trim(), el = n.parentElement;
    if (!t || !el || !vis(el)) continue;
    k++; textEls.add(el);
    const fs = parseFloat(getComputedStyle(el).fontSize); sizes.add(Math.round(fs)); if (fs < minFont) minFont = fs;
    rg.selectNodeContents(n); const r = rg.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (mode === 'layout') {
      if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) outside++;
      else edge = Math.min(edge, r.left, r.top, W - r.right, H - r.bottom);
    } else if (mode === 'phone' && r.top < H * 3 && (r.left < 12 || r.right > W - 12)) nearEdge++;
  }
  const leaf = (b) => !b.querySelector('p, div, li, ul, ol, h1, h2, h3, h4, h5, h6, section, article, table, figure');
  const blockOf = (el) => { let e = el; while (e && e !== document.body) { if (!/^inline/.test(getComputedStyle(e).display)) return e; e = e.parentElement; } return el; };
  const blocks = new Set(); textEls.forEach((el) => { const b = blockOf(el); if (leaf(b)) blocks.add(b); });
  let longLines = 0, lineMax = 0, tight = 0;
  blocks.forEach((b) => {
    const cs = getComputedStyle(b), fs = parseFloat(cs.fontSize); let lh = parseFloat(cs.lineHeight); if (isNaN(lh)) lh = fs * 1.2;
    const h = b.getBoundingClientRect().height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const lines = Math.round(h / lh), len = (b.innerText || '').trim().replace(/\s+/g, ' ').length;
    if (lines < 2 || !len) return;
    const per = Math.round(len / lines); if (per > lineMax) lineMax = per; if (per > 80) longLines++;
    if (fs < 28 && lh / fs < 1.3) tight++;
  });
  const items = Array.from(blocks).concat(Array.from(document.querySelectorAll('img, svg, video, canvas, button, input, a'))).filter(vis).slice(0, 1500);
  let headGap = 0;
  Array.from(document.querySelectorAll('h1, h2, h3, h4')).filter(vis).slice(0, 60).forEach((hd) => {
    const r = hd.getBoundingClientRect(); let above = 1e9, below = 1e9;
    for (const el of items) {
      if (el === hd || el.contains(hd) || hd.contains(el)) continue;
      const q = el.getBoundingClientRect();
      if (q.right <= r.left || q.left >= r.right) continue;
      if (q.bottom <= r.top + 1) above = Math.min(above, r.top - q.bottom);
      else if (q.top >= r.bottom - 1) below = Math.min(below, q.top - r.bottom);
    }
    if (above < 1e9 && below < 1e9 && above > 0 && below >= above) headGap++;
  });
  const vals = new Set(); let off = 0, total = 0;
  Array.from(document.querySelectorAll('body *')).slice(0, 2500).forEach((el) => {
    if (!vis(el)) return; const cs = getComputedStyle(el);
    ['marginTop', 'marginBottom', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'rowGap', 'columnGap'].forEach((p) => {
      const v = parseFloat(cs[p]); if (!(v > 2) || v > 200) return;
      const x = Math.round(v); total++; vals.add(x); if (x % 4) off++;
    });
  });
  const short = Math.min(W, H);
  return { minFont: minFont === 99 ? 0 : Math.round(minFont * 10) / 10, fontSizes: sizes.size, longLines, lineMax, tight, headGap,
    spacingDistinct: vals.size, spacingOff: off, spacingTotal: total, nearEdge,
    edge: edge === 1e9 ? null : Math.max(0, Math.round(edge)), edgePct: edge === 1e9 ? null : Math.round(Math.max(0, edge) / short * 1000) / 10, outside };
}`;
const JS_LAYOUT = `(${MEASURE_FN})('layout')`;

// Картинка любого формата, который понимает Chromium (avif, webp…) → PNG; длинная сторона не больше max
function toPng(file, outFile, max = 2400) {
  return serial(async () => {
    const tmp = path.join(path.dirname(file), '.office-png-' + Date.now() + '.html');
    fs.writeFileSync(tmp, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;overflow:hidden;background:#fff}img{display:block;width:100vw;height:100vh;object-fit:contain}</style><img id="i" src="${encodeURIComponent(path.basename(file))}">`, 'utf8');
    const win = makeWin(400, 400, session.fromPartition('office-render'));
    try {
      await Promise.race([win.loadFile(tmp), sleep(15000)]);
      const [nw, nh] = await win.webContents.executeJavaScript(`new Promise((ok) => { const i = document.getElementById('i'); const f = () => ok([i.naturalWidth, i.naturalHeight]); if (i.complete && i.naturalWidth) f(); else { i.onload = f; i.onerror = () => ok([0, 0]); } })`);
      if (!nw || !nh) throw new Error('Картинка не открылась: ' + path.basename(file));
      const k = Math.min(1, max / Math.max(nw, nh)), w = Math.round(nw * k), h = Math.round(nh * k);
      win.setContentSize(w, h);
      await settle(win.webContents, 200);
      const img = await grab(win, w, h);
      if (!img || img.isEmpty()) throw new Error('Не получилось перевести ' + path.basename(file));
      fs.writeFileSync(outFile, img.toPNG());
      return outFile;
    } finally { if (!win.isDestroyed()) win.destroy(); try { fs.unlinkSync(tmp); } catch (e) { /* уже нет */ } }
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
  const targets = ${mobile} ? Array.from(document.querySelectorAll('a, button, [role=button], input, select')).filter((el) => { if (!vis(el)) return false; const r = el.getBoundingClientRect(); if (getComputedStyle(el).display === 'inline' && el.closest('p, li')) return false; return r.height < 44 || r.width < 44; }).length : 0;
  const inputs = ${mobile} ? Array.from(document.querySelectorAll('input, select, textarea')).filter((el) => vis(el) && parseFloat(getComputedStyle(el).fontSize) < 16).length : 0;
  const ctas = Array.from(document.querySelectorAll('a, button')).filter(vis).map((el) => (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ')).filter((x) => x && x.length < 40).slice(0, 14);
  const nav = document.querySelector('nav'); const res = performance.getEntriesByType('resource'); const ne = performance.getEntriesByType('navigation')[0];
  return { title: document.title, lang: document.documentElement.lang || '', desc: (document.querySelector('meta[name="description"]') || {}).content || '',
    h1: document.querySelectorAll('h1').length, images: document.images.length, imgNoAlt: Array.from(document.images).filter((i) => !i.alt).length,
    minFont: minFont === 99 ? 0 : Math.round(minFont * 10) / 10, smallText: small, fontSizes: sizes.size, fonts: Array.from(fonts).filter(Boolean).slice(0, 8),
    reducedMotionOff: reduced, anims: document.getAnimations ? document.getAnimations().length : 0,
    overflowX: document.documentElement.scrollWidth > innerWidth + 2, smallTargets: targets, smallInputs: inputs, ctas,
    navLinks: nav ? nav.querySelectorAll('a').length : 0, height: document.documentElement.scrollHeight,
    loadMs: ne ? Math.round(ne.duration) : 0, requests: res.length, kb: Math.round(res.reduce((a, r) => a + (r.transferSize || 0), 0) / 1024),
    m: (${MEASURE_FN})(${mobile} ? 'phone' : 'desktop') };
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

// ---------- Страница сайта целиком (этапы 2–3) ----------
// Окно размера экрана, прокрутка до конца (срабатывают появления), анимации — в конечное состояние,
// снимок всей высоты через CDP (100vh не раздувается), первые экраны — для глаз агентов и превью.
const MAX_PAGE_H = 16000;
async function finishAnims(wc) {
  try {
    await Promise.race([wc.executeJavaScript(`(() => {
      const an = document.getAnimations ? document.getAnimations() : [];
      an.forEach((a) => { try { const t = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null; if (t && isFinite(t.endTime)) a.finish(); else { a.pause(); a.currentTime = 1200; } } catch (e) {} });
      return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(an.length)))); })()`, true), sleep(3000)]);
  } catch (e) { /* без анимаций */ }
}
function renderPage(file, outDir, name, vp, opts = {}) {
  return serial(async () => {
    const W = vp.w, H = vp.h, mobile = W < 600;
    ensureDir(outDir);
    const win = makeWin(W, H, captureSession());
    const errors = [];
    try {
      const wc = win.webContents;
      wc.on('console-message', (e, level, message) => {
        const lv = e && e.level != null ? e.level : level, msg = e && e.message != null ? e.message : message;
        if ((lv === 'error' || lv === 3) && errors.length < 20) errors.push(String(msg).slice(0, 300));
      });
      wc.on('will-navigate', (e) => e.preventDefault());
      if (mobile) wc.setUserAgent(PHONE_UA);
      win.setContentSize(W, H);
      await Promise.race([win.loadFile(file), sleep(20000)]);
      await settle(wc, 400);
      let height = await wc.executeJavaScript('document.documentElement.scrollHeight', true).catch(() => H);
      for (let y = Math.round(H * 0.8); y < Math.min(height, MAX_PAGE_H); y += Math.round(H * 0.8)) {
        await wc.executeJavaScript(`window.scrollTo(0, ${y}); true`, true).catch(() => {});
        await sleep(110);
      }
      await wc.executeJavaScript('window.scrollTo(0, 0); true', true).catch(() => {});
      await sleep(250);
      await finishAnims(wc);
      const facts = (await Promise.race([wc.executeJavaScript(JS_AUDIT(mobile), true), sleep(8000).then(() => null)]).catch(() => null)) || {};
      height = clamp(await wc.executeJavaScript('Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)', true).catch(() => H), H, MAX_PAGE_H);
      let img = null;
      try {
        wc.debugger.attach('1.3');
        const shot = await wc.debugger.sendCommand('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: W, height, scale: 1 } });
        img = nativeImage.createFromBuffer(Buffer.from(shot.data, 'base64'));
      } catch (e) { img = null; } finally { try { wc.debugger.detach(); } catch (e) { /* уже отключён */ } }
      if (!img || img.isEmpty()) img = await grab(win, W, H); // запасной путь — только первый экран
      if (!img || img.isEmpty()) throw new Error('Не получилось снять страницу ' + path.basename(file));
      const size = img.getSize(), base = path.join(outDir, name);
      fs.writeFileSync(base + '.png', img.toPNG());
      const screens = [];
      for (let i = 0; i < (opts.screens || 2); i++) {
        const h = Math.min(H, size.height - i * H);
        if (h < H * 0.25) break;
        const f = `${base}.s${i + 1}.jpg`;
        fs.writeFileSync(f, fitImg(img.crop({ x: 0, y: i * H, width: size.width, height: h }), mobile ? 900 : 1280).toJPEG(84));
        screens.push(f);
      }
      fs.writeFileSync(base + '.thumb.jpg', fitImg(img.crop({ x: 0, y: 0, width: size.width, height: Math.min(H, size.height) }), 480).toJPEG(82));
      return { png: base + '.png', thumb: base + '.thumb.jpg', view: screens[0] || base + '.thumb.jpg', screens, w: size.width, h: size.height, html: file, facts, errors, anims: facts.anims || 0 };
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

module.exports = {
  toPng, renderHtml, renderPage, captureSite, auditSite, imageFit, sizeOf, toHex, palette };
