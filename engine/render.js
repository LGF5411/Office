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
      if (facts && facts.colors) facts.colors = palette(facts.colors);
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
  const tally = new Map(), addC = (c, w) => { if (!c || c === 'transparent' || c === 'none' || /rgba\([^)]*,\s*0\)$/.test(c)) return; tally.set(c, (tally.get(c) || 0) + w); };
  const rootBg = [document.documentElement, document.body].map((e) => e && getComputedStyle(e).backgroundColor).find((c) => c && c !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c));
  addC(rootBg || 'rgb(255, 255, 255)', W * H);
  Array.from(document.querySelectorAll('body *')).slice(0, 4000).forEach((el) => {
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || (mode !== 'layout' && (r.top > H * 3 || r.bottom < 0))) return;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return;
    const area = Math.min(r.width * r.height, W * H);
    addC(cs.backgroundColor, area);
    if (/gradient/.test(cs.backgroundImage)) (cs.backgroundImage.match(/rgba?\([^)]+\)/g) || []).forEach((c) => addC(c, area / 3));
    if (Array.from(el.childNodes).some((x) => x.nodeType === 3 && x.textContent.trim())) addC(cs.color, Math.min(area, 20000));
    if (el instanceof SVGElement && el.tagName !== 'svg') { addC(cs.fill, area / 2); addC(cs.stroke, area / 6); }
    const bw = parseFloat(cs.borderTopWidth); if (bw >= 1 && cs.borderTopStyle !== 'none') addC(cs.borderTopColor, (r.width + r.height) * 2 * bw);
  });
  const short = Math.min(W, H);
  return { colors: Array.from(tally.entries()).sort((a, b) => b[1] - a[1]).slice(0, 24), minFont: minFont === 99 ? 0 : Math.round(minFont * 10) / 10, fontSizes: sizes.size, longLines, lineMax, tight, headGap,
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
        if (info.m && info.m.colors) { info.m.colors = palette(info.m.colors); info.colors = info.m.colors; }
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
      if (facts.m && facts.m.colors) { facts.m.colors = palette(facts.m.colors); facts.colors = facts.m.colors; }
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

// ---------- Источники для насмотренности: страница палитр или галерея сайтов ----------
const JS_SCAN = `(() => {
  const hex = (c) => { const m = String(c).match(/\\d+/g); return m ? '#' + m.slice(0, 3).map((x) => (+x).toString(16).padStart(2, '0')).join('').toUpperCase() : ''; };
  const solid = (el) => { const b = getComputedStyle(el).backgroundColor; return /^rgb\\(/.test(b) ? b : null; };
  const likesOf = (s) => { const m = /^([\\d.,]+)\\s*([KkMm]?)$/.exec(s || ''); if (!m) return 0; return Math.round(parseFloat(m[1].replace(',', '.')) * (/k/i.test(m[2]) ? 1e3 : /m/i.test(m[2]) ? 1e6 : 1)); };
  const isHex = (s) => /^#?[0-9A-F]{6}$/i.test(s), isNum = (s) => /^[\\d.,]+\\s*[KkMm]?$/.test(s);
  const palettes = [];
  const named = (card, cols) => { const lines = (card.innerText || '').split('\\n').map((x) => x.trim()).filter((x) => x && !isHex(x)); palettes.push({ name: (lines.find((x) => !isNum(x)) || '').slice(0, 60), likes: likesOf(lines.find(isNum)), colors: cols }); };
  const cards = document.querySelectorAll('.palette-card');
  if (cards.length) cards.forEach((c) => { const cols = Array.from(c.querySelectorAll('div')).filter((d) => solid(d) && d.offsetHeight > 30 && d.offsetWidth > 8).map((d) => hex(solid(d))); if (cols.length >= 3) named(c, cols); });
  else Array.from(document.querySelectorAll('body *')).slice(0, 8000).forEach((el) => {
    const n = el.children.length; if (n < 3 || n > 12) return;
    const kids = Array.from(el.children).filter((k) => { const r = k.getBoundingClientRect(); return r.height >= 24 && r.width >= 8 && solid(k); });
    if (kids.length < 3 || kids.length < n - 1) return;
    const tops = kids.map((k) => Math.round(k.getBoundingClientRect().top)); if (Math.max(...tops) - Math.min(...tops) > 3) return;
    const cols = kids.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).map((k) => hex(solid(k)));
    if (new Set(cols).size < 3) return;
    let card = el; for (let i = 0; i < 4 && card.parentElement; i++) { card = card.parentElement; if ((card.innerText || '').split('\\n').some((x) => x.trim() && !isHex(x.trim()) && !isNum(x.trim()))) break; }
    named(card, cols);
  });
  const host = location.host, links = [];
  document.querySelectorAll('a[href]').forEach((a) => { try { const u = new URL(a.href, location.href); if (u.host === host && u.pathname.split('/').filter(Boolean).length >= 2) links.push({ a, u }); } catch (e) {} });
  const count = {}; links.forEach(({ u }) => { const p = '/' + u.pathname.split('/').filter(Boolean)[0] + '/'; count[p] = (count[p] || 0) + 1; });
  const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  const prefix = top && top[1] >= 6 ? top[0] : '';
  const seen = new Set(), entries = [];
  if (prefix) links.filter(({ u }) => u.pathname.startsWith(prefix)).forEach(({ a, u }) => {
    const url = u.origin + u.pathname; if (seen.has(url)) return; seen.add(url);
    let card = a; for (let i = 0; i < 4 && card.parentElement && (card.parentElement.innerText || '').length < 220 && card.parentElement.querySelectorAll('a[href*="' + prefix + '"]').length <= 1; i++) card = card.parentElement;
    const v = card.querySelector('video'), src = v ? (v.currentSrc || v.src || (v.querySelector('source') || {}).src || v.getAttribute('data-src') || '') : '';
    const img = card.querySelector('img');
    entries.push({ url, lines: (card.innerText || '').split('\\n').map((x) => x.trim()).filter((x) => x && x.length < 60).slice(0, 4), video: src, image: img ? img.currentSrc || img.src : '' });
  });
  return { title: document.title, palettes: palettes.slice(0, 200), prefix, entries: entries.slice(0, 300) };
})()`;
function scanSource(url) {
  return serial(async () => {
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    const W = 1440, H = 900;
    const win = makeWin(W, H, captureSession());
    try {
      const wc = win.webContents;
      wc.on('will-navigate', (e) => e.preventDefault());
      win.setContentSize(W, H);
      await Promise.race([win.loadURL(url), sleep(25000)]);
      await settle(wc, 1200);
      for (let i = 0; i < 8; i++) { await wc.executeJavaScript('window.scrollBy(0, innerHeight); true', true).catch(() => {}); await sleep(400); }
      await wc.executeJavaScript("(() => { const b = Array.from(document.querySelectorAll('button')).find((x) => /load more|показать ещё|больше/i.test(x.innerText || '') && x.offsetParent); if (b) b.click(); return true; })()", true).catch(() => {});
      await sleep(1500);
      const data = (await Promise.race([wc.executeJavaScript(JS_SCAN, true), sleep(15000).then(() => null)]).catch(() => null)) || {};
      const map = (await Promise.race([wc.executeJavaScript(JS_MAP, true), sleep(15000).then(() => null)]).catch(() => null)) || { cats: [], cards: [], next: '' };
      const host = new URL(url).host;
      const urls = (data.palettes || []).length >= 3 ? [] : await readSitemaps(wc, host);
      const sitemap = data.prefix ? urls.filter((u) => { try { const p = new URL(u).pathname; return p.startsWith(data.prefix) && p.length > data.prefix.length; } catch (e) { return false; } }) : [];
      return { url, title: data.title || '', palettes: data.palettes || [], prefix: data.prefix || '', entries: data.entries || [], sitemap, map, urls };
    } finally { if (!win.isDestroyed()) win.destroy(); }
  });
}
// Кадры из видео-превью: окно с видео во весь экран, перемотка на доли длительности, снимок кадра
async function videoFrames(win, src, outDir, name, parts) {
  const wc = win.webContents;
  const page = path.join(outDir, '.' + name + '-video.html');
  fs.writeFileSync(page, `<!doctype html><html><body style="margin:0;background:#000;overflow:hidden"><video id="v" muted playsinline preload="auto" src="${String(src).replace(/"/g, '&quot;')}" style="width:100vw;height:100vh;object-fit:contain;display:block"></video></body></html>`);
  try {
    await Promise.race([win.loadFile(page), sleep(15000)]);
    const dur = await Promise.race([wc.executeJavaScript("new Promise((r) => { const v = document.getElementById('v'); if (v.readyState >= 1) r(v.duration); v.onloadedmetadata = () => r(v.duration); v.onerror = () => r(0); setTimeout(() => r(v.duration || 0), 12000); })", true), sleep(14000).then(() => 0)]).catch(() => 0);
    if (!(dur > 0)) return [];
    const out = [];
    for (const [i, part] of parts.entries()) {
      const at = Math.max(0.1, Math.min(dur - 0.1, dur * part));
      await Promise.race([wc.executeJavaScript(`new Promise((r) => { const v = document.getElementById('v'); v.onseeked = () => requestAnimationFrame(() => requestAnimationFrame(() => r(true))); v.currentTime = ${at}; setTimeout(() => r(false), 6000); })`, true), sleep(7000)]).catch(() => {});
      await sleep(150);
      const img = await grab(win, 1280, 720);
      if (!img || img.isEmpty()) continue;
      const base = path.join(outDir, `${name}-${i + 1}`);
      fs.writeFileSync(base + '.jpg', fitImg(img, 1280).toJPEG(82));
      fs.writeFileSync(base + '.thumb.jpg', fitImg(img, 480).toJPEG(80));
      out.push({ view: base + '.jpg', thumb: base + '.thumb.jpg', at: Math.round(at * 10) / 10 });
    }
    return out;
  } finally { try { fs.unlinkSync(page); } catch (e) { /* нет файла */ } }
}
const JS_ENTRY = `(() => {
  const vids = Array.from(document.querySelectorAll('video')).map((v) => ({ w: v.getBoundingClientRect().width, src: v.currentSrc || v.src || (v.querySelector('source') || {}).src || '' })).filter((v) => v.src).sort((a, b) => b.w - a.w);
  const t = (document.title || '').split(/\\s[:|—–-]\\s|:\\s/)[0].trim();
  const og = document.querySelector('meta[property="og:image"]'), d = document.querySelector('meta[name="description"]');
  let cat = '';
  const el = Array.from(document.querySelectorAll('body *')).find((e) => e.children.length === 0 && (e.textContent || '').trim() === t && e.getBoundingClientRect().width > 0);
  if (el) { let n = el.parentElement; for (let i = 0; i < 3 && n && !cat; i++, n = n.parentElement) { const lines = (n.innerText || '').split('\\n').map((x) => x.trim()).filter(Boolean); const k = lines.indexOf(t); if (k >= 0 && lines[k + 1] && lines[k + 1].length < 30 && !/^\\d/.test(lines[k + 1])) cat = lines[k + 1]; } }
  return { title: t, desc: d ? d.content : '', video: vids[0] ? vids[0].src : '', image: og ? og.content : '', category: cat };
})()`;
// Одна запись галереи → { title, desc, category, frames: [{ view, thumb }], palette }
function galleryEntry(entry, outDir, name) {
  return serial(async () => {
    ensureDir(outDir);
    const W = 1280, H = 720;
    const win = makeWin(W, H, captureSession());
    try {
      const wc = win.webContents;
      wc.on('will-navigate', (e) => e.preventDefault());
      win.setContentSize(W, H);
      let info = { title: (entry.lines || [])[0] || '', desc: '', video: entry.video || '', image: entry.image || '', category: (entry.lines || [])[1] || '' };
      if (!info.video || !info.category) {
        await Promise.race([win.loadURL(entry.url), sleep(25000)]);
        await settle(wc, 900);
        const got = (await Promise.race([wc.executeJavaScript(JS_ENTRY, true), sleep(8000).then(() => null)]).catch(() => null)) || {};
        info = { title: info.title || got.title || '', desc: got.desc || '', video: info.video || got.video || '', image: info.image || got.image || '', category: info.category || got.category || '' };
      }
      let frames = info.video ? await videoFrames(win, new URL(info.video, entry.url).href, outDir, name, [0.12, 0.5, 0.85]) : [];
      if (!frames.length) {
        await Promise.race([win.loadURL(info.image && /^https?:/.test(info.image) && !info.video ? info.image : entry.url), sleep(25000)]);
        await settle(wc, 1200);
        const img = await grab(win, W, H);
        if (img && !img.isEmpty()) {
          const base = path.join(outDir, name + '-1');
          fs.writeFileSync(base + '.jpg', fitImg(img, 1280).toJPEG(82));
          fs.writeFileSync(base + '.thumb.jpg', fitImg(img, 480).toJPEG(80));
          frames = [{ view: base + '.jpg', thumb: base + '.thumb.jpg', at: 0 }];
        }
      }
      const colors = [];
      for (const f of frames.slice(0, 2)) colors.push(...imageColors(f.thumb));
      return { ...info, url: entry.url, frames, palette: palette(colors).slice(0, 6).map((c) => c.hex) };
    } finally { if (!win.isDestroyed()) win.destroy(); }
  });
}
// Цвета картинки по пикселям миниатюры (грубо, для палитры кадра)
function imageColors(file) {
  try {
    const img = nativeImage.createFromPath(file);
    if (img.isEmpty()) return [];
    const small = img.resize({ width: 48 });
    const { width, height } = small.getSize(), buf = small.toBitmap(), tally = new Map();
    for (let i = 0; i < width * height; i++) {
      const b = buf[i * 4], g = buf[i * 4 + 1], r = buf[i * 4 + 2];
      const key = `rgb(${r & 0xF0}, ${g & 0xF0}, ${b & 0xF0})`;
      tally.set(key, (tally.get(key) || 0) + 1);
    }
    return Array.from(tally.entries()).sort((a, b) => b[1] - a[1]).slice(0, 24);
  } catch (e) { return []; }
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

// ---------- 0.8: карта большого источника, листы просмотра, кадры настоящих сайтов ----------
// Разделы («Название (число)» — облако категорий, фильтры), карточки записей (ссылка + картинка/видео + внешняя ссылка), следующая страница
const JS_MAP = `(() => {
  const host = location.host, here = location.origin + location.pathname;
  const abs = (h) => { try { return new URL(h, location.href); } catch (e) { return null; } };
  const SKIP = /^(tag|tags|category|categories|author|page|search|wp-content|wp-json|feed|comments|cart|account|login|signup|sign-up|privacy|terms|cookie|contact|about)$/i;
  const SOCIAL = /(^|\\.)(facebook|instagram|twitter|x|linkedin|youtube|youtu|pinterest|tiktok|t|telegram|whatsapp|threads|reddit|discord|medium)\\.(com|be|me|org|net)$/i;
  const entryUrl = (a) => { const u = abs(a.href); if (!u || u.host !== host) return ''; const p = u.pathname.split('/').filter(Boolean); if (p.length < 2 || SKIP.test(p[0]) || /\\.(jpe?g|png|webp|gif|svg|pdf|xml|mp4)$/i.test(u.pathname)) return ''; return u.origin + u.pathname; };
  const word = host.replace(/^www\\./, '').split('.')[0].toLowerCase();
  const pickExt = (root) => {
    let best = null;
    root.querySelectorAll('a[href]').forEach((a) => {
      const u = abs(a.href); if (!u || !/^https?:/.test(u.protocol) || u.host === host || SOCIAL.test(u.host)) return;
      const t = (a.innerText || a.getAttribute('aria-label') || '').trim();
      const sc = (new RegExp('utm_source=[^&]*' + word, 'i').test(u.search) ? 5 : 0) + (/visit|view|explore|website|live|open|launch|сайт|veeb/i.test(t) ? 4 : 0) + Math.min(3, a.getBoundingClientRect().width / 80);
      if (sc > 2 && (!best || sc > best.sc)) { ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'ref'].forEach((k) => u.searchParams.delete(k)); best = { sc, url: u.href }; }
    });
    return best ? best.url : '';
  };
  const cards = [], cseen = new Set(), byUrl = new Map();
  document.querySelectorAll('a[href]').forEach((a) => {
    const url = entryUrl(a); if (!url) return;
    const old = byUrl.get(url);
    if (old && old.ext && old.image) return; // одна запись бывает в разных блоках: «Discover» без ссылки на сайт, «Just arrived» — с ней
    let card = a;
    for (let i = 0; i < 6 && card.parentElement; i++) {
      const par = card.parentElement;
      if (new Set(Array.from(par.querySelectorAll('a[href]')).map(entryUrl).filter(Boolean)).size > 1 || (par.innerText || '').length > 700) break;
      card = par;
    }
    const img = card.querySelector('img'), v = card.querySelector('video');
    const vsrc = v ? (v.currentSrc || v.src || (v.querySelector('source') || {}).src || v.getAttribute('data-src') || '') : '';
    const isrc = img ? (img.currentSrc || img.src || img.getAttribute('data-src') || '') : '';
    if (!isrc && !vsrc && !old) return;
    if (old) { const ext = pickExt(card); if (!old.ext && ext) old.ext = ext; if (!old.image && isrc) old.image = isrc; if (!old.video && vsrc) old.video = vsrc; return; }
    cseen.add(url);
    const lines = (card.innerText || '').split('\\n').map((x) => x.trim()).filter((x) => x && x.length < 80);
    const titles = Array.from(card.querySelectorAll('a[href]')).filter((x) => entryUrl(x) === url).map((x) => (x.innerText || '').replace(/\\s+/g, ' ').trim()).filter((x) => x && x.length < 90 && !/^\\+?\\d+$/.test(x)).sort((p, q) => q.length - p.length);
    const d = card.querySelector('p');
    const c = { url, title: titles[0] || lines[0] || '', lines: lines.slice(0, 6), image: isrc, video: vsrc, ext: pickExt(card), desc: d ? (d.innerText || '').trim().slice(0, 200) : '', seg: new URL(url).pathname.split('/').filter(Boolean)[0] };
    byUrl.set(url, c);
    cards.push(c);
  });
  const cats = [], seen = new Set();
  document.querySelectorAll('a[href]').forEach((a) => {
    const u = abs(a.href); if (!u || u.host !== host) return;
    const t = (a.innerText || a.textContent || '').replace(/\\s+/g, ' ').trim();
    const m = /^(.{2,48}?)\\s*\\(?\\s*(\\d[\\d\\s.,]{0,8})\\s*\\)?$/.exec(t); if (!m) return;
    const name = m[1].trim(), count = parseInt(m[2].replace(/[\\s.,]/g, ''), 10);
    if (!(count >= 3) || /^(page|стр|lehek|views?|просмотр|\\d)/i.test(name) || !/[a-zа-яёõäöü]/i.test(name)) return;
    const href = u.origin + u.pathname; if (seen.has(href) || href === here || cseen.has(href)) return; seen.add(href);
    cats.push({ name, count, href, seg: u.pathname.split('/').filter(Boolean)[0] || '' });
  });
  const nameN = {}; cats.forEach((c) => { const k = c.seg + '|' + c.name; nameN[k] = (nameN[k] || 0) + 1; });
  const catsOk = cats.filter((c) => nameN[c.seg + '|' + c.name] === 1); // «Site 3», «Site 4»… в одном разделе — это записи; «Agency» в /category/ и /tag/ — разные
  const nx = document.querySelector('a[rel=next], .next a, a.next') || Array.from(document.querySelectorAll('a[href]')).find((a) => /^(next|следующ|järgmine|›|»|→)/i.test((a.innerText || '').trim()));
  const nu = nx ? abs(nx.href) : null;
  return { cats: catsOk, cards: cards.slice(0, 400), next: nu && nu.host === host ? nu.href : '' };
})()`;

// Все адреса из sitemap: индекс (Yoast, WordPress) → дочерние карты записей; метки, категории и картинки пропускаем
async function readSitemaps(wc, host) {
  const get = (f) => Promise.race([wc.executeJavaScript(`fetch(${JSON.stringify(f)}).then((r) => (r.ok ? r.text() : '')).catch(() => '')`, true), sleep(10000).then(() => '')]).catch(() => '');
  const locs = (xml) => (String(xml).match(/<loc>[^<]+<\/loc>/g) || []).map((x) => x.slice(5, -6).trim().replace(/&amp;/g, '&'));
  let urls = [];
  for (const f of ['/sitemap_index.xml', '/wp-sitemap.xml', '/sitemap.xml']) {
    const xml = await get(f);
    if (!xml) continue;
    if (/<sitemapindex/i.test(xml)) {
      const kids = locs(xml).filter((u) => !/tag|categor|author|image|video|news|taxonom|users?-/i.test(u)).slice(0, 10);
      for (const k of kids) { let p = k; try { const u = new URL(k); if (u.host !== host) continue; p = u.pathname; } catch (e) { continue; } urls.push(...locs(await get(p))); if (urls.length > 8000) break; }
    } else urls = locs(xml);
    if (urls.length) break;
  }
  return [...new Set(urls.filter((u) => { try { return new URL(u).host === host; } catch (e) { return false; } }))].slice(0, 8000);
}

// Страница раздела каталога → карточки (с переходом по «следующей» до pages страниц)
function listEntries(url, pages = 2) {
  return serial(async () => {
    const win = makeWin(1440, 900, captureSession());
    const out = [], seen = new Set();
    try {
      const wc = win.webContents;
      wc.on('will-navigate', (e) => e.preventDefault());
      let next = url;
      for (let i = 0; i < pages && next; i++) {
        await Promise.race([win.loadURL(next), sleep(25000)]);
        await settle(wc, 600);
        for (let k = 0; k < 4; k++) { await wc.executeJavaScript('window.scrollBy(0, innerHeight); true', true).catch(() => {}); await sleep(250); }
        const m = (await Promise.race([wc.executeJavaScript(JS_MAP, true), sleep(15000).then(() => null)]).catch(() => null)) || { cards: [], next: '' };
        for (const c of m.cards) if (!seen.has(c.url)) { seen.add(c.url); out.push(c); }
        next = m.next && m.next !== next ? m.next : '';
      }
    } finally { if (!win.isDestroyed()) win.destroy(); }
    return out;
  });
}

// Запись каталога без карточки (из sitemap): заголовок, описание, картинка, видео и ссылка на настоящий сайт
const JS_ENTRY2 = `(() => {
  const host = location.host, word = host.replace(/^www\\./, '').split('.')[0].toLowerCase();
  const SOCIAL = /(^|\\.)(facebook|instagram|twitter|x|linkedin|youtube|youtu|pinterest|tiktok|t|telegram|whatsapp|threads|reddit|discord|medium)\\.(com|be|me|org|net)$/i;
  let best = null;
  document.querySelectorAll('a[href]').forEach((a) => {
    let u; try { u = new URL(a.href); } catch (e) { return; }
    if (!/^https?:/.test(u.protocol) || u.host === host || SOCIAL.test(u.host)) return;
    const t = (a.innerText || a.getAttribute('aria-label') || '').trim();
    const sc = (new RegExp('utm_source=[^&]*' + word, 'i').test(u.search) ? 5 : 0) + (/visit|view|explore|website|live|open|launch|сайт|veeb/i.test(t) ? 4 : 0) + Math.min(3, a.getBoundingClientRect().width / 80);
    if (sc > 2 && (!best || sc > best.sc)) { ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'ref'].forEach((k) => u.searchParams.delete(k)); best = { sc, url: u.href }; }
  });
  const vids = Array.from(document.querySelectorAll('video')).map((v) => ({ w: v.getBoundingClientRect().width, src: v.currentSrc || v.src || (v.querySelector('source') || {}).src || '' })).filter((v) => v.src).sort((a, b) => b.w - a.w);
  const og = document.querySelector('meta[property="og:image"]'), d = document.querySelector('meta[name="description"], meta[property="og:description"]');
  return { title: (document.title || '').split(/\\s[:|—–-]\\s|:\\s/)[0].trim(), desc: d ? d.content : '', image: og ? og.content : '', video: vids[0] ? vids[0].src : '', ext: best ? best.url : '' };
})()`;
function entryInfo(url) {
  return serial(async () => {
    const win = makeWin(1440, 900, captureSession());
    try {
      win.webContents.on('will-navigate', (e) => e.preventDefault());
      await Promise.race([win.loadURL(url), sleep(25000)]);
      await settle(win.webContents, 500);
      return (await Promise.race([win.webContents.executeJavaScript(JS_ENTRY2, true), sleep(10000).then(() => null)]).catch(() => null)) || {};
    } finally { if (!win.isDestroyed()) win.destroy(); }
  });
}

// Лист быстрого просмотра: до 12 превью с номерами (картинки или кадр видео на 1,5 с) → один JPEG 1440 px
function contactSheet(items, file) {
  return serial(async () => {
    const W = 1440, rows = Math.ceil(items.length / 4), H = Math.max(300, 16 + rows * 262);
    const esc = (x) => String(x || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const cell = (it) => `<div class="c"><div class="m">${it.video && !it.image ? `<video muted playsinline preload="auto" src="${esc(it.video)}#t=1.5"></video>` : it.image ? `<img src="${esc(it.image)}" alt="">` : ''}<b class="n">${it.n}</b></div><div class="t">${esc(it.title || '—')}</div></div>`;
    const page = file.replace(/\.jpg$/i, '') + '.sheet.html';
    fs.writeFileSync(page, `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#EEEBF3;font:15px/1.3 Arial,sans-serif;color:#1d1b24;width:${W}px}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;padding:16px}.c{background:#fff;border-radius:6px;overflow:hidden}.m{position:relative;height:212px;background:#d9d5e2;overflow:hidden}.m img,.m video{width:100%;height:100%;object-fit:cover;display:block}.n{position:absolute;left:8px;top:8px;background:#111;color:#fff;font-size:18px;min-width:30px;height:30px;border-radius:15px;display:grid;place-items:center;padding:0 8px}.t{padding:8px 10px;height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}</style></head><body><div class="g">${items.map(cell).join('')}</div><script>window.__ready=false;const vs=[...document.querySelectorAll('video')];let left=vs.length;const done=()=>{if(--left<=0)window.__ready=true};if(!left)window.__ready=true;vs.forEach((v)=>{v.addEventListener('loadeddata',done,{once:true});v.addEventListener('error',done,{once:true})});setTimeout(()=>{window.__ready=true},12000);</script></body></html>`);
    const win = makeWin(W, H, captureSession());
    try {
      win.setContentSize(W, H);
      await Promise.race([win.loadFile(page), sleep(20000)]);
      await settle(win.webContents, 300);
      for (let i = 0; i < 30; i++) { if (await win.webContents.executeJavaScript('window.__ready === true', true).catch(() => true)) break; await sleep(500); }
      await sleep(300);
      const img = await grab(win, W, H);
      if (!img || img.isEmpty()) return null;
      fs.writeFileSync(file, img.toJPEG(82));
      return file;
    } finally { if (!win.isDestroyed()) win.destroy(); try { fs.unlinkSync(page); } catch (e) { /* нет файла */ } }
  });
}

// Окна согласия на cookies: нажать «принять», остатки (только fixed/sticky) спрятать — иначе первый экран закрыт баннером
const JS_CONSENT = `(() => {
  const ok = /^(accept( all| all cookies| cookies)?|allow( all| cookies)?|agree|i agree|got it|ok|okay|understood|nõustun|luba kõik|nõustu|принять( все)?|согласен|согласна|понятно|хорошо|zustimmen|alle akzeptieren|tout accepter|aceptar( todo)?)$/i;
  let n = 0;
  document.querySelectorAll('button, a, [role=button], input[type=button], input[type=submit]').forEach((b) => { const t = (b.innerText || b.value || '').replace(/\\s+/g, ' ').trim(); if (n < 2 && t.length < 32 && ok.test(t) && b.offsetParent) { try { b.click(); n++; } catch (e) {} } });
  document.querySelectorAll('[id*=cookie i],[class*=cookie i],[id*=consent i],[class*=consent i],[id*=gdpr i],[class*=gdpr i],#onetrust-banner-sdk,#CybotCookiebotDialog,.cc-window,.cky-consent-container').forEach((el) => { const cs = getComputedStyle(el); if (cs.position === 'fixed' || cs.position === 'sticky') el.style.setProperty('display', 'none', 'important'); });
  document.documentElement.style.removeProperty('overflow'); document.body && document.body.style.removeProperty('overflow');
  return n;
})()`;
const consent = (wc) => Promise.race([wc.executeJavaScript(JS_CONSENT, true), sleep(3000)]).catch(() => 0);
// Кадры различаются, если заметно поменялась хотя бы малая часть экрана (движется даже небольшой элемент)
function differs(a, b) {
  try {
    const x = a.resize({ width: 160 }).toBitmap(), y = b.resize({ width: 160 }).toBitmap();
    if (x.length !== y.length) return true;
    let n = 0;
    for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 60) n++;
    return n / (x.length / 4) > 0.004;
  } catch (e) { return false; }
}
// Настоящий сайт глазами куратора: первый экран, он же через 2,2 с (если что-то двигается), середина страницы, телефон 390
function siteFrames(url, outDir, name) {
  return serial(async () => {
    ensureDir(outDir);
    const frames = [];
    let info = {};
    const save = (img, i, label, w) => { const base = path.join(outDir, `${name}-${i}`); fs.writeFileSync(base + '.jpg', fitImg(img, w).toJPEG(82)); fs.writeFileSync(base + '.thumb.jpg', fitImg(img, 480).toJPEG(78)); frames.push({ view: base + '.jpg', thumb: base + '.thumb.jpg', label }); };
    for (const p of [{ w: 1440, h: 900 }, { w: 390, h: 844, mobile: true }]) {
      const win = makeWin(p.w, p.h, captureSession());
      try {
        const wc = win.webContents;
        wc.on('will-navigate', (e, u) => { if (!/^https?:/i.test(u)) e.preventDefault(); });
        win.setContentSize(p.w, p.h);
        const ua = p.mobile ? PHONE_UA : wc.getUserAgent().replace(/\s*(Electron|agent-office)\/\S+/gi, '');
        await Promise.race([win.loadURL(url, { userAgent: ua }), sleep(25000)]);
        await settle(wc, p.mobile ? 1800 : 300);
        await consent(wc);
        await sleep(250);
        const a = await grab(win, p.w, p.h);
        if (!a || a.isEmpty()) continue;
        if (p.mobile) { save(a, 4, 'телефон 390', 844); continue; }
        save(a, 1, 'первый экран', 1440);
        await sleep(2000);
        await consent(wc);
        const b = await grab(win, p.w, p.h);
        if (b && !b.isEmpty() && differs(a, b)) save(b, 2, 'первый экран через 2 с', 1440);
        info = (await Promise.race([wc.executeJavaScript(JS_INFO, true), sleep(8000).then(() => null)]).catch(() => null)) || {};
        if ((info.height || 0) > p.h * 1.6) {
          await wc.executeJavaScript(`window.scrollTo(0, ${Math.round(((info.height || 0) - p.h) * 0.45)}); true`, true).catch(() => {});
          await settle(wc, 1400);
          const c = await grab(win, p.w, p.h);
          if (c && !c.isEmpty()) save(c, 3, 'середина страницы', 1440);
        }
      } catch (e) { /* сайт не открылся в этом размере — снимаем, что вышло */ } finally { if (!win.isDestroyed()) win.destroy(); }
    }
    return { url, title: info.title || '', desc: info.desc || '', fonts: info.fonts || [], heads: info.heads || [], frames, palette: palette(info.colors || []).slice(0, 6).map((c) => c.hex) };
  });
}

module.exports = {
  toPng, renderHtml, renderPage, captureSite, auditSite, imageFit, sizeOf, toHex, palette, scanSource, galleryEntry, listEntries, entryInfo, contactSheet, siteFrames };
