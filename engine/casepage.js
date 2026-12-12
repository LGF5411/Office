'use strict';
// Страница-кейс для портфолио: статичный HTML с картинками рядом (папка case/). Тексты пишет агент, вёрстку — этот модуль.
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const L = {
  en: { role: 'Role', tools: 'Made with', year: 'Year', problem: 'The task', approach: 'Approach', process: 'Process', rejected: 'What we ruled out', ideas: 'Directions explored', chosen: 'chosen', result: 'Result', motion: 'Motion, frame by frame', decisions: 'Key decisions', learned: 'What I learned', credit: 'Made in Agent Office: art direction — Andrii, layouts — Claude agents.', toolsVal: 'Agent Office (Claude agents), HTML/CSS' },
  ru: { role: 'Роль', tools: 'Чем сделано', year: 'Год', problem: 'Задача', approach: 'Подход', process: 'Процесс', rejected: 'Что отбросили', ideas: 'Направления', chosen: 'выбрано', result: 'Результат', motion: 'Движение по кадрам', decisions: 'Ключевые решения', learned: 'Чему научился', credit: 'Сделано в Офисе агентов: арт-дирекция — Андрий, макеты — агенты Claude.', toolsVal: 'Офис агентов (агенты Claude), HTML/CSS' },
  et: { role: 'Roll', tools: 'Tööriistad', year: 'Aasta', problem: 'Ülesanne', approach: 'Lähenemine', process: 'Protsess', rejected: 'Mida välistasime', ideas: 'Suunad', chosen: 'valitud', result: 'Tulemus', motion: 'Liikumine kaader-kaadrilt', decisions: 'Olulised otsused', learned: 'Mida õppisin', credit: 'Tehtud Agent Office’is: kunstiline juhtimine — Andrii, kujundused — Claude’i agendid.', toolsVal: 'Agent Office (Claude’i agendid), HTML/CSS' }
};

const ICON = {
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  chip: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  x: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7'
};
const ic = (n) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;

function build({ lang = 'en', data, results = [], ideas = [], cliches = [], year, accent = '#6A5AE0' }) {
  const t = L[lang] || L.en;
  const hero = results[0];
  const sec = (n, title, body) => `<section class="sec rv"><div class="lab"><span class="num">${String(n).padStart(2, '0')}</span>${esc(title)}</div><div class="body">${body}</div></section>`;
  const p = (x) => `<p>${esc(x)}</p>`;
  let n = 0;
  const parts = [
    sec(++n, t.problem, p(data.problem)),
    sec(++n, t.approach, p(data.approach)),
    sec(++n, t.process, `<ol class="steps">${(data.process || []).map((s) => `<li><b>${esc(s.title)}</b><span>${esc(s.text)}</span></li>`).join('')}</ol>`)
  ];
  if (cliches.length) parts.push(sec(++n, t.rejected, `<ul class="rej">${cliches.slice(0, 10).map((c) => `<li>${ic('x')}<span>${esc(c)}</span></li>`).join('')}</ul>`));
  if (ideas.length) {
    parts.push(sec(++n, t.ideas, `<div class="ideas">${ideas.map((x) => `<div class="idea${x.chosen ? ' on' : ''}">
      <div class="sw">${(x.palette || []).map((c) => `<i style="background:${esc(c.hex)}" title="${esc(c.hex)}"></i>`).join('')}</div>
      <b>${esc(x.title)}${x.chosen ? ` <em>${ic('check')}${esc(t.chosen)}</em>` : ''}</b><span>${esc(x.idea)}</span></div>`).join('')}</div>`));
  }
  if (data.decisions && data.decisions.length) parts.push(sec(++n, t.decisions, `<ul class="dec">${data.decisions.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>`));
  parts.push(sec(++n, t.result, p(data.result) + results.map((r) => `<figure class="res rv"><img src="${esc(r.img)}" alt="${esc(r.name)}" loading="lazy" width="${r.w}" height="${r.h}">
    ${r.frames && r.frames.length ? `<figcaption>${esc(t.motion)}</figcaption><div class="frames">${r.frames.map((f, i) => `<img src="${esc(f)}" alt="${i + 1}" loading="lazy">`).join('')}</div>` : ''}</figure>`).join('')));
  if (data.learned && data.learned.length) parts.push(sec(++n, t.learned, `<ul class="dec">${data.learned.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>`));

  return `<!doctype html>
<html lang="${esc(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(data.title)}</title>
<meta name="description" content="${esc(data.subtitle)}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--bg:#F7F6F3;--text:#1F1D26;--muted:#6B6878;--line:#E6E3EC;--acc:${esc(accent)}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--text);font:400 17px/1.65 Manrope,"Segoe UI",system-ui,sans-serif}
.wrap{max-width:1360px;margin:0 auto;padding:0 clamp(20px,5vw,80px)}
header{padding:clamp(56px,9vw,120px) 0 40px}
.meta{display:flex;flex-wrap:wrap;gap:12px 32px;margin:0 0 28px;color:var(--muted);font-size:14px}
.meta span{display:inline-block;max-width:100%}
.meta svg{vertical-align:-3px;margin-right:7px}
.meta b{color:var(--text);font-weight:600}
h1{margin:0;max-width:18ch;font-size:clamp(34px,4.2vw,58px);line-height:1.08;font-weight:700;letter-spacing:-.02em}
.sub{margin:18px 0 0;max-width:52ch;font-size:clamp(17px,1.4vw,20px);color:var(--muted)}
.hero{margin:48px 0 24px}
.hero img{display:block;width:auto;height:auto;max-width:100%;max-height:82vh;border-radius:14px}
.sec{display:grid;grid-template-columns:minmax(160px,1fr) 3fr;gap:24px 48px;padding:48px 0;border-top:1px solid var(--line)}
.lab{font-size:14px;font-weight:600;color:var(--muted);display:flex;gap:12px;align-items:baseline}
.num{color:var(--acc);font-variant-numeric:tabular-nums}
.body{max-width:860px}
.body p{margin:0 0 16px}
.steps{list-style:none;margin:0;padding:0;counter-reset:s}
.steps li{display:grid;grid-template-columns:36px 1fr;gap:4px 8px;padding:14px 0;border-bottom:1px solid var(--line);counter-increment:s}
.steps li::before{content:counter(s,decimal-leading-zero);grid-row:span 2;color:var(--acc);font-weight:600;font-size:14px;padding-top:3px}
.steps b{font-weight:600}
.steps span{color:var(--muted)}
.rej{list-style:none;margin:0;padding:0;columns:2;column-gap:40px}
.rej li{display:flex;gap:10px;align-items:flex-start;padding:6px 0;color:var(--muted);break-inside:avoid}
.rej svg{flex:none;margin-top:5px;color:#C0533A}
.ideas{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:28px}
.idea{display:flex;flex-direction:column;gap:8px;padding-top:14px;border-top:2px solid var(--line)}
.idea.on{border-top-color:var(--acc)}
.idea b{font-weight:600;line-height:1.35}
.idea em{display:inline-flex;align-items:center;gap:4px;font-style:normal;font-size:13px;color:var(--acc);margin-left:6px}
.idea span{color:var(--muted);font-size:15px}
.sw{display:flex;gap:6px}
.sw i{width:22px;height:22px;border-radius:6px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)}
.dec{margin:0;padding-left:20px}
.dec li{margin:6px 0}
.res{margin:32px 0 0}
.res img{display:block;width:auto;height:auto;max-width:100%;max-height:86vh;border-radius:14px}
figcaption{margin:18px 0 10px;font-size:14px;font-weight:600;color:var(--muted)}
.frames{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;max-width:860px}
.frames img{width:100%;height:auto;border-radius:10px;background:#fff}
footer{padding:48px 0 72px;border-top:1px solid var(--line);color:var(--muted);font-size:14px}
.rv{opacity:0;transform:translateY(22px);transition:opacity .8s cubic-bezier(.2,.7,.2,1),transform .8s cubic-bezier(.2,.7,.2,1)}
.rv.in{opacity:1;transform:none}
@media (max-width:760px){.sec{grid-template-columns:1fr;gap:12px;padding:36px 0}.rej{columns:1}.frames{grid-template-columns:repeat(2,1fr)}body{font-size:16px}}
</style>
</head>
<body>
<div class="wrap">
<header class="rv">
  <div class="meta"><span>${ic('user')}${esc(t.role)}: <b>${esc(data.role)}</b></span><span>${ic('chip')}${esc(t.tools)}: <b>${esc(t.toolsVal)}</b></span><span>${ic('cal')}${esc(t.year)}: <b>${esc(year)}</b></span></div>
  <h1>${esc(data.title)}</h1>
  <p class="sub">${esc(data.subtitle)}</p>
  ${hero ? `<div class="hero"><img src="${esc(hero.img)}" alt="${esc(hero.name)}" width="${hero.w}" height="${hero.h}"></div>` : ''}
</header>
${parts.join('\n')}
<footer>${esc(t.credit)}</footer>
</div>
<script>
// Появление блоков при прокрутке — одинаково на ПК и телефоне
(function () {
  var els = document.querySelectorAll('.rv');
  if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
  var io = new IntersectionObserver(function (list) { list.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }); }, { threshold: 0.12 });
  els.forEach(function (e) { io.observe(e); });
})();
</script>
</body>
</html>
`;
}

module.exports = { build };
