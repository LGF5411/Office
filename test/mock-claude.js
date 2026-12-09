'use strict';
// Подмена Claude для проверки офиса без подписки: AGENT_OFFICE_MOCK=1. В установщик не входит.
const fs = require('fs');
const path = require('path');

const MODELS = { fable: { id: 'fable' }, opus: { id: 'opus' }, sonnet: { id: 'sonnet' }, haiku: { id: 'haiku' } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const calls = new Map();
const usage = (n) => ({ weighted: n, cost: n / 1e6, usage: { input: n, output: 0, cacheWrite: 0, cacheRead: 0 }, model: 'mock', turns: 3 });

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

  if (/графический дизайнер/.test(sys)) {
    await emit('читает brief.md');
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

async function check() { await sleep(300); return { ok: true, email: 'test@office.local', plan: 'max', source: 'claude.ai' }; }
function openLogin() { return true; }

module.exports = { MODELS, run, check, openLogin, mcpServer, setVersion() {} };
