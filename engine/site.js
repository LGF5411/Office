'use strict';
// Этапы 2–3: сайты и интерфейсы. PM → структура (UX) → твоё «да» → дизайн (UI) → критик → твоё «да» →
// SEO → сборка (статичный сайт для GitHub Pages или Shopify-тема) → проверка 1920/1440/390 → твоё «да» → архив.
// Плюс проекты по клиентам. Подмешивается в Office: Object.assign(Office.prototype, require('./site')(помощники)).
const fs = require('fs');
const path = require('path');
const { zipSync } = require('fflate');
const P = require('./prompts');
const shopify = require('./shopify');
const { slug, ensureDir, stamp, uid, inside, copyInto } = require('./util');

const VP = { desk: { w: 1440, h: 900 }, phone: { w: 390, h: 844 }, wide: { w: 1920, h: 1080 } };
const PLAT = { static: 'страница на GitHub', shopify: 'Shopify-тема', none: 'только макеты' };
const IMGX = /\.(png|jpe?g|webp|gif|svg|avif)$/i;
const THEME_DIRS = ['layout', 'templates', 'sections', 'snippets', 'blocks', 'assets', 'config', 'locales'];
const STEP = { pm: 'pm', pm2: 'pm', ux: 'ux', ui: 'ui', seo: 'seo', build: 'code', check: 'check' };

const txt = (x, n) => String(x == null ? '' : x).trim().slice(0, n);
const arr = (x) => (Array.isArray(x) ? x : []);
function walk(dir, out = [], depth = 0) {
  if (depth > 6 || !fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out, depth + 1); else out.push(p);
  }
  return out;
}
const relTo = (root, p) => path.relative(root, p).replace(/\\/g, '/');

// Ссылки и файлы сайта: всё, на что ссылаются страницы и CSS, должно лежать в папке сайта
function checkLinks(root) {
  const bad = [];
  for (const f of walk(root).filter((x) => /\.(html?|css)$/i.test(x))) {
    const src = fs.readFileSync(f, 'utf8');
    const refs = new Set();
    if (/\.html?$/i.test(f)) {
      for (const m of src.matchAll(/\s(?:href|src|poster|data-src)\s*=\s*["']([^"']+)["']/gi)) refs.add(m[1]);
      for (const m of src.matchAll(/\ssrcset\s*=\s*["']([^"']+)["']/gi)) for (const part of m[1].split(',')) refs.add(part.trim().split(/\s+/)[0]);
    }
    for (const m of src.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)) refs.add(m[1]);
    for (const raw of refs) {
      const ref = raw.trim();
      if (!ref || /^(https?:|mailto:|tel:|data:|javascript:|#|\/\/|sms:|blob:)/i.test(ref) || ref.includes('{{')) continue;
      let clean = ref.split(/[?#]/)[0];
      try { clean = decodeURIComponent(clean); } catch (e) { /* как есть */ }
      if (!clean) continue;
      if (clean.startsWith('/')) { bad.push({ from: relTo(root, f), ref, why: 'ссылка от корня домена — на GitHub Pages (адрес …/репозиторий/) сломается, нужна относительная' }); continue; }
      const target = path.resolve(path.dirname(f), clean);
      if (!inside(target, root)) { bad.push({ from: relTo(root, f), ref, why: 'ведёт за пределы сайта' }); continue; }
      const ok = (fs.existsSync(target) && (fs.statSync(target).isFile() || fs.existsSync(path.join(target, 'index.html')))) || fs.existsSync(target + '.html');
      if (!ok) bad.push({ from: relTo(root, f), ref, why: 'файла нет' });
    }
  }
  return bad.slice(0, 30);
}

// Тексты страницы для SEO: title, заголовки, картинки, начало текста
function outline(file) {
  const h = fs.readFileSync(file, 'utf8');
  const strip = (s) => String(s).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const heads = [...h.matchAll(/<(h[1-3])[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => m[1].toUpperCase() + ': ' + strip(m[2])).filter((x) => x.length > 4).slice(0, 14);
  const imgs = [...h.matchAll(/<img\b[^>]*>/gi)].map((m) => { const src = (/\ssrc=["']([^"']+)/i.exec(m[0]) || [])[1] || ''; const alt = (/\salt=["']([^"']*)/i.exec(m[0]) || [])[1]; return path.basename(src) + (alt ? ` (alt «${alt}»)` : ' (без alt)'); }).slice(0, 12);
  return { title: strip((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(h) || [])[1] || ''), heads, imgs, body: strip((/<body[^>]*>([\s\S]*)<\/body>/i.exec(h) || [0, h])[1]).slice(0, 1400) };
}

function zipDir(root, filter) {
  const files = {};
  for (const f of walk(root)) {
    const r = relTo(root, f);
    if (filter && !filter(r)) continue;
    files[r] = new Uint8Array(fs.readFileSync(f));
  }
  return zipSync(files, { level: 6 });
}

module.exports = (H) => {
  const { issueLines, measureLine, short, parseJson, clamp, plural, HARD } = H;
  const yes = (b) => (b ? 'да' : 'нет');
  const pageLine = (r) => {
    const f = r.facts || {};
    return [`замеры: ${measureLine(f.m)}`, `прокрутка вбок: ${yes(f.overflowX)}`, r.w < 600 ? `кнопок и ссылок меньше 44 px: ${f.smallTargets || 0}; полей мельче 16 px: ${f.smallInputs || 0}` : '', `анимаций: ${r.anims || 0}`, f.reducedMotionOff ? 'prefers-reduced-motion гасит анимации' : '', (r.errors || []).length ? 'ошибки консоли: ' + r.errors.slice(0, 3).join(' | ') : ''].filter(Boolean).join('; ');
  };

  return {
    /* ---------- поток ---------- */
    async siteFlow(t) {
      const s = t.site;
      if (!t.prepared) {
        t.stage = 0;
        await this.prepare(t, 'pm');
        for (const d of ['ux', 'ui']) ensureDir(path.join(t.dir, 'out', d));
        t.prepared = true;
      }
      for (;;) {
        const ph = s.phase;
        if (!STEP[ph]) return;
        const tok0 = t.tokens || 0, pct0 = this.weekPct();
        let stop;
        try { stop = await this['site_' + ph](t); } finally { await this.recordCost(t, STEP[ph], tok0, pct0).catch(() => {}); }
        if (stop) return;
      }
    },

    // PM: план, вопросы и платформа
    async site_pm(t) {
      const s = t.site;
      t.stage = 0;
      const r = await this.agent('pm', t, {
        system: P.pm, prompt: 'Новый сайт. Прочитай brief.md и входные файлы и составь план.', sess: 'pm', cwd: t.dir, read: [this.library.root],
        tools: ['Read', 'Glob', 'Grep'], schema: P.PM_SCHEMA, maxTurns: 14, maxUsd: 1.5, status: 'читает бриф'
      });
      this.applyPlan(t, r.structured || parseJson(r.text) || {});
      const qs = s.plan.questions;
      if (this.S.night.on) { s.platform = s.platform || s.plan.platform; s.phase = 'ux'; this.log('Ночь: PM решил сам — ' + PLAT[s.platform]); return false; }
      if (!qs.length && s.platform) { s.phase = 'ux'; return false; }
      t.status = 'waiting';
      t.waitWhy = 'ask';
      this.addDecision({ kind: 'ask', taskId: t.id, title: 'PM спрашивает: ' + short(t.title), text: s.plan.summary, data: { questions: qs, platform: s.platform ? null : { rec: s.plan.platform, why: s.plan.platform_why }, catalog: s.plan.catalog.length } });
      this.toast('inbox', 'PM спрашивает, как делаем сайт', 'sky');
      return true;
    },
    async site_pm2(t) {
      const s = t.site;
      const ans = s.answers.map((a) => `- ${a.q} → ${a.a}`).join('\n');
      const r = await this.agent('pm', t, {
        system: P.pm, prompt: `Андрий ответил:\n${ans}\n\nОбнови план с учётом ответов. Вопросов больше не задавай (questions — пустой список).`,
        freshPrompt: `Новый сайт. Прочитай brief.md и входные файлы и составь план. Андрий уже ответил на вопросы:\n${ans}\nВопросов не задавай.`,
        sess: 'pm', cwd: t.dir, read: [this.library.root], tools: ['Read', 'Glob', 'Grep'], schema: P.PM_SCHEMA, maxTurns: 10, maxUsd: 1.2, status: 'обновляет план'
      });
      this.applyPlan(t, r.structured || parseJson(r.text) || {});
      s.plan.questions = [];
      this.writePlan(t);
      s.phase = 'ux';
      return false;
    },
    applyPlan(t, v) {
      const s = t.site, ids = new Set();
      const pages = arr(v.pages).slice(0, 6).map((p, i) => {
        let id = i === 0 ? 'index' : slug((p && (p.id || p.name)) || 'page', 24);
        if (!id || id === 'zadacha') id = 'page';
        while (ids.has(id)) id += '-2';
        ids.add(id);
        return { id, name: txt(p && p.name, 40) || id, purpose: txt(p && p.purpose, 300), sections: arr(p && p.sections).slice(0, 12).map((x) => txt(x, 220)).filter(Boolean) };
      });
      if (!pages.length) throw new Error('PM не вернул страницы — нажми «Попробовать снова»');
      s.plan = {
        summary: txt(v.summary, 600), audience: txt(v.audience, 300), goal: txt(v.goal, 300), lang: txt(v.lang, 8).toLowerCase() || 'en', tone: txt(v.tone, 200),
        pages, flows: arr(v.flows).slice(0, 5).map((x) => txt(x, 300)), have: arr(v.have).slice(0, 12).map((x) => txt(x, 200)), need: arr(v.need).slice(0, 12).map((x) => txt(x, 200)),
        platform: v.platform === 'shopify' ? 'shopify' : 'static', platform_why: txt(v.platform_why, 240),
        catalog: arr(v.catalog).slice(0, 12).map((c) => ({ title: txt(c && c.title, 80), price: txt(c && c.price, 30), note: txt(c && c.note, 160) })).filter((c) => c.title),
        questions: arr(v.questions).slice(0, 3).map((q) => ({ q: txt(q && q.q, 200), options: arr(q && q.options).slice(0, 4).map((o) => txt(o, 80)).filter(Boolean) })).filter((q) => q.q)
      };
      s.pages = pages;
      s.lang = s.plan.lang;
      this.writePlan(t);
    },
    writePlan(t) {
      const s = t.site, p = s.plan;
      const md = [
        `# План сайта: ${t.title}`, p.summary, '',
        `- Для кого: ${p.audience}`, `- Главное действие: ${p.goal}`, `- Язык сайта: ${p.lang}`, `- Тон: ${p.tone}`,
        `- Платформа: ${s.platform ? PLAT[s.platform] : 'ещё не выбрана'} (PM советует: ${PLAT[p.platform]} — ${p.platform_why})`, s.url ? `- Адрес сайта: ${s.url}` : '', '',
        '## Страницы', ...p.pages.map((g, i) => `${i + 1}. ${g.name} — ${g.id}.html. ${g.purpose}\n${g.sections.map((x) => '   - ' + x).join('\n')}`), '',
        p.flows.length ? '## Пути пользователя\n' + p.flows.map((x) => '- ' + x).join('\n') + '\n' : '',
        '## Контент', 'Есть: ' + (p.have.join('; ') || '—'), 'Нужно от клиента: ' + (p.need.join('; ') || '—'), '',
        p.catalog.length ? '## Каталог (из брифа)\n' + p.catalog.map((c) => `- ${c.title}${c.price ? ' — ' + c.price : ''}${c.note ? ' · ' + c.note : ''}`).join('\n') + '\n' : '',
        (s.answers || []).length ? '## Ответы Андрия\n' + s.answers.map((a) => `- ${a.q} → ${a.a}`).join('\n') : ''
      ].filter((x) => x !== '').join('\n');
      fs.writeFileSync(path.join(t.dir, 'out', 'plan.md'), md, 'utf8');
    },

    // Продуктовый дизайнер: структура (вайрфреймы)
    async site_ux(t) {
      const s = t.site;
      t.stage = 1;
      const list = s.pages.map((p) => `out/ux/${p.id}.html (${p.name})`).join(', ');
      const fb = t.feedback.length && s.fbSeen !== t.feedback.length ? t.feedback[t.feedback.length - 1] : '';
      const fresh = [`Этап UX. Прочитай brief.md и out/plan.md. Сделай out/ux/map.md и вайрфреймы: ${list}. После каждой страницы — render_page.`, fb ? `Андрий уже смотрел структуру и просит: «${fb}».` : ''].filter(Boolean).join('\n\n');
      const delta = fb ? `Андрий посмотрел структуру и просит: «${fb}». Исправь это в out/ux/, остальное не трогай. Потом render_page изменённых страниц.` : 'Продолжай: доведи вайрфреймы до сдачи и сделай render_page каждой страницы.';
      await this.runProduct(t, fresh, delta, fb ? 'исправляет структуру' : 'рисует структуру', 70, 8);
      s.fbSeen = t.feedback.length;
      await this.renderSitePages(t, 'ux');
      this.askSiteApproval(t, 'ux');
      return true;
    },
    async runProduct(t, fresh, delta, status, maxTurns, maxUsd) {
      try {
        const r = await this.agent('product', t, {
          system: P.product(this.library.canonText()), prompt: delta, freshPrompt: fresh, sess: 'product', cwd: t.dir, read: [this.library.root],
          write: [path.join(t.dir, 'out', 'ux'), path.join(t.dir, 'out', 'ui')], tools: ['Read', 'Write', 'Edit', 'Glob', 'Grep'], mcp: await this.siteTools(t, 'design'),
          maxTurns, maxUsd, status
        });
        t.designNote = String(r.text || '').slice(0, 1200);
      } catch (e) {
        if (!['turns', 'budget'].includes(e.code)) throw e;
        this.log('Продуктовый дизайнер не уложился в лимит шагов — смотрим, что успел');
      }
    },

    // Продуктовый дизайнер: финальный дизайн + критик по раундам
    async site_ui(t) {
      const s = t.site;
      t.stage = 2;
      for (;;) {
        if (t.next !== 'critic') {
          const last = t.reviews.filter((v) => v.stage === 'ui').pop();
          const fb = t.feedback.length && s.fbSeen !== t.feedback.length ? t.feedback[t.feedback.length - 1] : '';
          const list = s.pages.map((p) => `out/ui/${p.id}.html (${p.name})`).join(', ');
          if (!s.shift) s.shift = P.pickShifts(1)[0];
          const start = [
            'Структура утверждена' + (s.uxNote ? `. Андрий добавил: «${s.uxNote}»` : '') + '.',
            `Теперь UI: финальный дизайн тех же страниц — ${list}. Палитру, шрифты, подачу и движение придумай сам — по брифу, плану и бренду.`,
            'Кладбище клише сайтов (нельзя):\n' + [...P.SITE_CLICHES, ...(this.S.cliches || []).slice(-12)].map((c) => '• ' + c).join('\n'),
            `Сдвиг для идеи — ${s.shift.kind.toLowerCase()}: «${s.shift.value}». Возьми его отправной точкой, но сайт должен оставаться понятным.`,
            'Если в брифе есть референсы из библиотеки — открой их кадры (Read): это уровень и приёмы, не образец для копии.',
            'После каждой страницы — render_page; проверь и ПК, и телефон.'
          ].join('\n\n');
          let delta;
          if (!s.uiStarted) delta = start;
          else if (fb) delta = `Андрий посмотрел дизайн и просит: «${fb}». Исправь это в out/ui/, остальное не трогай. Потом render_page изменённых страниц.`;
          else if (last && !last.pass) delta = `Критик посмотрел страницы (${last.score}/10). Исправь это — остальное не трогай:\n${issueLines(last.issues.filter((i) => i.severity !== 'мелочь'))}\n\nПотом render_page изменённых страниц.`;
          else delta = 'Продолжай: доведи дизайн страниц до сдачи и сделай render_page каждой.';
          const fresh = `Этап UI. Прочитай brief.md, out/plan.md, out/ux/map.md и утверждённые вайрфреймы out/ux/*.html.\n\n${start}` + (fb ? `\n\nАндрий просит: «${fb}».` : '');
          await this.runProduct(t, fresh, delta, s.uiStarted ? 'исправляет дизайн' : 'рисует дизайн', 90, 12);
          s.uiStarted = true;
          s.fbSeen = t.feedback.length;
          await this.renderSitePages(t, 'ui');
          await this.checkBrake(t, 'critic');
        }
        t.next = null;
        t.round = (t.round || 0) + 1;
        this.changed();
        let v;
        try { v = await this.siteCritic(t, 'ui'); } catch (e) {
          if (HARD.includes(e.code)) throw e;
          v = { pass: true, score: 0, summary: 'Критик не ответил (' + e.message + ') — посмотри сам', issues: [], skipped: true };
        }
        t.reviews.push({ stage: 'ui', attempt: t.attempt, ...v, at: Date.now() });
        if (v.pass) break;
        this.S.stats.repeats++;
        const cap = t.roundsCap || Math.max(1, Math.min(3, +this.cfg.attempts || 2));
        if (t.round >= cap) { this.askHelp(t, { stuck: true, noChief: true }); return true; }
        await this.checkBrake(t, 'designer');
        t.attempt++;
        this.log(`Критик вернул дизайн «${short(t.title)}» (${v.score}/10)`);
      }
      this.askSiteApproval(t, 'ui');
      return true;
    },

    // SEO: title, description, h1, alt, разметка
    async site_seo(t) {
      const s = t.site;
      t.stage = 3;
      const pages = s.pages.map((p) => {
        const f = path.join(t.dir, 'out', 'ui', p.id + '.html');
        if (!fs.existsSync(f)) return `### ${p.id} — ${p.name}\n(макета нет)`;
        const o = outline(f);
        return `### ${p.id} — ${p.name}\ntitle макета: ${o.title || '—'}\nЗаголовки:\n${o.heads.map((x) => '- ' + x).join('\n') || '- нет'}\nКартинки: ${o.imgs.join('; ') || 'нет'}\nТекст: ${o.body}`;
      }).join('\n\n');
      const r = await this.agent('seo', t, {
        system: P.seo, prompt: [`Сайт: ${t.title}. ${s.plan.summary}`, `Для кого: ${s.plan.audience}. Главное действие: ${s.plan.goal}. Язык: ${s.lang}.`, s.platform === 'shopify' ? 'Платформа — Shopify: у товаров и коллекций title и description берутся из админки, для них дай шаблон.' : '', 'Страницы:\n\n' + pages].filter(Boolean).join('\n\n'),
        cwd: t.dir, tools: [], schema: P.SEO_SCHEMA, maxTurns: 4, maxUsd: 1, status: 'пишет title и description'
      });
      const v = r.structured || parseJson(r.text) || {};
      const used = new Set();
      const seo = {
        site: { name: txt(v.site && v.site.name, 80) || t.title, lang: txt(v.site && v.site.lang, 8) || s.lang },
        pages: s.pages.map((p, i) => {
          const g = arr(v.pages).find((x) => x && (x.id === p.id || slug(x.id || '') === p.id)) || arr(v.pages)[i] || {};
          let sl = i === 0 ? 'index' : slug(g.slug || p.id, 40);
          while (used.has(sl)) sl += '-2';
          used.add(sl);
          return { id: p.id, name: p.name, slug: sl, title: txt(g.title, 70), description: txt(g.description, 170), h1: txt(g.h1, 120), keywords: arr(g.keywords).slice(0, 6).map((k) => txt(k, 60)), schema: txt(g.schema, 40) || 'WebPage', alts: arr(g.alts).slice(0, 20).map((a) => ({ img: txt(a && a.img, 120), alt: txt(a && a.alt, 160) })) };
        }),
        issues: arr(v.issues).slice(0, 10).map((x) => txt(x, 240))
      };
      s.seo = seo;
      fs.writeFileSync(path.join(t.dir, 'out', 'seo.json'), JSON.stringify(seo, null, 2), 'utf8');
      fs.writeFileSync(path.join(t.dir, 'out', 'seo.md'), [`# SEO: ${seo.site.name}`, '', ...seo.pages.map((p) => `## ${p.name} — ${p.slug}.html\n- title (${p.title.length}): ${p.title}\n- description (${p.description.length}): ${p.description}\n- H1: ${p.h1}\n- ключевые: ${p.keywords.join(', ')}\n- разметка: ${p.schema}${p.alts.length ? '\n- alt: ' + p.alts.map((a) => `${a.img} — «${a.alt}»`).join('; ') : ''}`), '', seo.issues.length ? '## Замечания к макетам\n' + seo.issues.map((x) => '- ' + x).join('\n') : ''].join('\n'), 'utf8');
      s.phase = 'build';
      return false;
    },

    // Кодер: сборка
    async site_build(t) {
      const s = t.site, shop = s.platform === 'shopify';
      t.stage = 3;
      const root = path.join(t.dir, 'out', shop ? 'theme' : 'site');
      if (!s.assets) s.assets = this.copySiteImages(t, shop ? path.join(root, 'assets') : path.join(root, 'assets', 'img'));
      const pages = (s.seo ? s.seo.pages : s.pages.map((p, i) => ({ id: p.id, name: p.name, slug: i ? p.id : 'index' }))).map((p) => `out/ui/${p.id}.html → ${shop ? 'шаблон ' + (p.slug === 'index' ? 'index' : 'page.' + p.slug) : p.slug + '.html'} (${p.name})`).join('\n');
      const tool = shop ? 'check_theme' : 'check_site';
      const imgs = s.assets.length ? `Картинки уже лежат в ${shop ? 'out/theme/assets/' : 'out/site/assets/img/'}: ${s.assets.join(', ')}.` : 'Картинок во входных файлах нет — без выдуманных фото: плашки и типографика.';
      const fresh = [`Собери ${shop ? 'Shopify-тему в out/theme/' : 'сайт в out/site/'} из утверждённых макетов. Страницы:\n${pages}`, 'План — out/plan.md, SEO — out/seo.json.', imgs,
        shop && s.plan.catalog.length ? 'Товары из брифа (в магазин их внесёт Андрий, тема берёт из Shopify): ' + s.plan.catalog.map((c) => c.title).join(', ') : '',
        !shop && s.url ? 'Адрес сайта: ' + s.url : '', s.uiNote ? `Андрий при утверждении дизайна сказал: «${s.uiNote}».` : '', `Когда соберёшь — вызови ${tool} и исправь, что он найдёт.`].filter(Boolean).join('\n\n');
      const last = t.reviews.filter((v) => v.stage === 'check').pop();
      const fb = t.feedback.length && s.fbSeen !== t.feedback.length ? t.feedback[t.feedback.length - 1] : '';
      let delta;
      if (!s.built) delta = fresh;
      else if (fb) delta = `Андрий посмотрел собранный сайт и просит: «${fb}». Исправь это, остальное не трогай. Потом ${tool}.`;
      else if (last && !last.pass) delta = `Проверка нашла (${last.score}/10). Исправь это — остальное не трогай:\n${issueLines(last.issues.filter((i) => i.severity !== 'мелочь'))}\n\nПотом ${tool}.`;
      else delta = `Продолжай: доведи сборку и вызови ${tool}.`;
      try {
        const r = await this.agent('coder', t, {
          system: P.coder(shop ? 'shopify' : 'static', this.library.canonText(1500)), prompt: delta, freshPrompt: fresh + (fb ? `\n\nАндрий просит: «${fb}».` : ''), sess: 'coder', cwd: t.dir,
          read: [this.library.root], write: [root], tools: ['Read', 'Write', 'Edit', 'Glob', 'Grep'], mcp: await this.siteTools(t, shop ? 'shopify' : 'static'),
          maxTurns: 120, maxUsd: 14, status: s.built ? 'исправляет сборку' : 'собирает ' + (shop ? 'тему' : 'сайт')
        });
        t.designNote = String(r.text || '').slice(0, 1200);
      } catch (e) {
        if (!['turns', 'budget'].includes(e.code)) throw e;
        this.log('Кодер не уложился в лимит шагов — проверяем, что собрал');
      }
      s.built = true;
      s.fbSeen = t.feedback.length;
      s.phase = 'check';
      return false;
    },

    // Проверка сборки: автопроверки (ссылки, Theme Check, консоль, адаптив) + критик сравнивает с макетами
    async site_check(t) {
      const s = t.site, shop = s.platform === 'shopify';
      t.stage = 4;
      const a = shop ? await this.themeAudit(t, {}) : await this.staticAudit(t, {});
      if (!a.renders.length) throw new Error(shop ? 'Предпросмотр темы не получился: ' + (a.summary || 'нет шаблонов') : 'В out/site/ нет страниц — кодер ничего не собрал');
      t.renders = a.renders;
      t.round = (t.round || 0) + 1;
      this.changed();
      let v;
      try { v = await this.siteCritic(t, 'check', a); } catch (e) {
        if (HARD.includes(e.code)) throw e;
        v = { score: 0, summary: 'Критик не ответил (' + e.message + ') — посмотри сам', issues: [], skipped: true };
      }
      const issues = [...a.auto, ...(v.issues || [])].slice(0, 14);
      const crit = issues.filter((i) => i.severity === 'критично').length, imp = issues.filter((i) => i.severity === 'важно').length;
      v = { ...v, issues, pass: t.round >= 2 ? crit === 0 : crit + imp === 0, round: t.round, auto: a.auto.length };
      t.hints = v.pass ? issues.filter((i) => i.severity !== 'критично').slice(0, 5) : [];
      t.reviews.push({ stage: 'check', attempt: t.attempt, ...v, at: Date.now() });
      if (v.pass) { s.phase = 'result'; this.askSiteResult(t); return true; }
      this.S.stats.repeats++;
      const cap = t.roundsCap || Math.max(1, Math.min(3, +this.cfg.attempts || 2));
      if (t.round >= cap) { this.askHelp(t, { stuck: true, noChief: true }); return true; }
      s.phase = 'build';
      await this.checkBrake(t, 'build');
      t.attempt++;
      this.log(`Проверка вернула сборку «${short(t.title)}» (${v.score}/10)`);
      return false;
    },

    /* ---------- снимки ---------- */
    async renderSitePages(t, stage) {
      const s = t.site, out = [];
      this.setNow('product', t, 'снимает страницы');
      for (const p of s.pages) {
        const f = path.join(t.dir, 'out', stage, p.id + '.html');
        if (!fs.existsSync(f)) { this.log(`Нет страницы out/${stage}/${p.id}.html`); continue; }
        for (const [k, vp, n] of [['ПК', VP.desk, 2], ['Телефон', VP.phone, 1]]) {
          try { out.push({ name: `${p.name} · ${k}`, page: p.id, vp: vp.w, ...(await this.render.renderPage(f, path.join(t.dir, 'renders', stage), `${p.id}-${vp.w}`, vp, { screens: n })) }); } catch (e) { this.log(`Не снялась ${p.id} (${vp.w}): ${e.message}`); }
        }
      }
      this.setNow('product', t, null);
      if (!out.length) throw Object.assign(new Error(`Продуктовый дизайнер не сохранил страницы в out/${stage}/`), { code: 'empty' });
      t.renders = out;
      if (stage === 'ui') s.uiRenders = out.map((r) => ({ ...r }));
      this.changed();
      return out;
    },

    async staticAudit(t, o) {
      const s = t.site, root = path.join(t.dir, 'out', 'site');
      const order = (s.seo ? s.seo.pages.map((p) => p.slug) : []).concat(['index']);
      const files = walk(root).filter((f) => /\.html$/i.test(f) && path.dirname(f) === root).sort((a, b) => {
        const ia = order.indexOf(path.basename(a, '.html')), ib = order.indexOf(path.basename(b, '.html'));
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      }).slice(0, 8);
      const renders = [], auto = [];
      if (!files.length) return { renders, auto, summary: 'В out/site/ нет страниц', images: [] };
      const links = checkLinks(root);
      for (const b of links.slice(0, 8)) auto.push({ file: b.from, problem: `ссылка «${b.ref}» — ${b.why}`, fix: 'исправь путь или положи файл в out/site/', severity: 'критично' });
      const vps = o.quick ? [['ПК', VP.desk]] : [['ПК', VP.desk], ['ПК 1920', VP.wide]];
      this.setNow('coder', t, 'проверяет сайт на ПК и телефоне');
      for (const [i, f] of files.entries()) {
        const id = path.basename(f, '.html'), page = (s.seo && s.seo.pages.find((p) => p.slug === id)) || { name: id, id };
        if (o.page && o.page !== id && o.page !== page.id && i) continue;
        const list = id === '404' ? [['ПК', VP.desk]] : [...vps.filter(([kk]) => kk === 'ПК' || i === 0), ['Телефон', VP.phone]];
        for (const [k, vp] of list) {
          try { renders.push({ name: `${page.name} · ${k}`, page: page.id, slug: id, vp: vp.w, ...(await this.render.renderPage(f, path.join(t.dir, 'renders', 'site'), `${id}-${vp.w}`, vp, { screens: 1 })) }); } catch (e) { auto.push({ file: id, problem: `страница не открылась (${vp.w}): ${e.message}`, fix: 'проверь HTML', severity: 'критично' }); }
        }
      }
      this.setNow('coder', t, null);
      this.pageIssues(t, renders, auto, false);
      return { renders, auto, summary: this.auditSummary(renders, auto, links.length), images: renders.filter((r) => (o.page ? r.slug === o.page || r.page === o.page : r.page === renders[0].page)).map((r) => r.view) };
    },

    async themeAudit(t, o) {
      const s = t.site, root = path.join(t.dir, 'out', 'theme');
      const renders = [], auto = [];
      if (!fs.existsSync(path.join(root, 'layout', 'theme.liquid'))) return { renders, auto: [{ file: 'layout/theme.liquid', problem: 'темы ещё нет', fix: 'собери тему', severity: 'критично' }], summary: 'В out/theme/ нет layout/theme.liquid', images: [] };
      this.setNow('coder', t, 'Theme Check и предпросмотр темы');
      const chk = await shopify.checkTheme(root);
      for (const e of chk.errors.slice(0, 10)) auto.push({ file: e.file + (e.line ? ':' + e.line : ''), problem: `Theme Check ${e.check}: ${e.message}`, fix: 'исправь по сообщению линтера', severity: 'критично' });
      for (const e of chk.warnings.slice(0, 5)) auto.push({ file: e.file + (e.line ? ':' + e.line : ''), problem: `Theme Check ${e.check}: ${e.message}`, fix: 'исправь по сообщению линтера', severity: 'важно' });
      const photos = walk(path.join(t.dir, 'inputs')).filter((f) => /\.(png|jpe?g)$/i.test(f) && !/[\\/]refs[\\/]/.test(f)).slice(0, 8);
      const prev = await shopify.previewTheme(root, path.join(t.dir, 'out', 'preview'), { lang: s.lang, shopName: (s.seo && s.seo.site.name) || t.title, catalog: s.plan.catalog, photos, pages: s.pages });
      for (const e of prev.errors.slice(0, 6)) auto.push({ file: e.file, problem: 'предпросмотр офиса: ' + e.message, fix: 'проверь Liquid в этом файле', severity: 'важно' });
      const want = o.quick ? ['index', 'product'] : ['index', 'collection', 'product', 'cart'];
      for (const [i, p] of prev.pages.filter((x) => want.includes(x.name)).entries()) {
        for (const [k, vp] of [['ПК', VP.desk], ...(i === 0 && !o.quick ? [['ПК 1920', VP.wide]] : []), ['Телефон', VP.phone]]) {
          try { renders.push({ name: `${p.name} · ${k}`, page: p.name, vp: vp.w, ...(await this.render.renderPage(p.file, path.join(t.dir, 'renders', 'site'), `${p.name}-${vp.w}`, vp, { screens: 1 })) }); } catch (e) { auto.push({ file: 'templates/' + p.name + '.json', problem: `предпросмотр не снялся (${vp.w}): ${e.message}`, fix: 'проверь шаблон', severity: 'важно' }); }
        }
      }
      this.setNow('coder', t, null);
      this.pageIssues(t, renders, auto, true);
      s.themeCheck = { errors: chk.errors.length, warnings: chk.warnings.length, at: Date.now() };
      return { renders, auto, summary: this.auditSummary(renders, auto, 0, chk), images: renders.filter((r) => r.page === (o.page || 'index')).map((r) => r.view) };
    },

    // Автозамечания по фактам страниц (важность — по правилам Андрия)
    pageIssues(t, renders, auto, theme) {
      const ui = t.site.uiRenders || [];
      for (const r of renders) {
        const f = r.facts || {}, where = `${r.page} (${r.vp})`, add = (severity, problem, fix) => auto.push({ file: where, problem, fix, severity });
        if (r.vp < 600 && f.overflowX) add('критично', 'на телефоне страница прокручивается вбок', 'найди элемент шире экрана: max-width:100%, переносы, overflow-wrap');
        if (f.reducedMotionOff) add('критично', 'prefers-reduced-motion выключает анимации — у Андрия они должны работать и на ПК', 'убери отключение анимаций в @media (prefers-reduced-motion)');
        for (const e of (r.errors || []).slice(0, 2)) add(/Uncaught|is not defined|Cannot read/i.test(e) ? 'критично' : 'важно', 'ошибка в консоли: ' + e.slice(0, 160), 'исправь скрипт или путь');
        if (r.vp === VP.desk.w) {
          if (!f.title && !theme) add('критично', 'нет <title>', 'добавь title из seo.json');
          if (!f.desc && !theme) add('важно', 'нет meta description', 'добавь description из seo.json');
          if (!f.lang) add('важно', 'нет <html lang>', 'укажи язык сайта');
          if (f.h1 !== 1 && !theme) add('важно', `H1 на странице: ${f.h1 || 0}`, 'ровно один H1 из seo.json');
          if (f.imgNoAlt) add('важно', `картинок без alt: ${f.imgNoAlt}`, 'alt из seo.json');
          const mock = ui.find((u) => u.vp === VP.desk.w && (u.page === r.page || (r.page === 'index' && u.page === 'index')));
          if (mock && (mock.anims || 0) > 0 && !(r.anims > 0)) add('важно', `в макете ${mock.anims} анимаций, а на ПК после сборки — ни одной`, 'перенеси анимации из макета; проверь, что они запускаются и на ПК');
        }
        if (r.vp < 600) {
          if ((f.smallTargets || 0) > 2) add('важно', `на телефоне ${f.smallTargets} кнопок и ссылок меньше 44 px`, 'зона нажатия не меньше 44×44');
          if (f.smallInputs) add('важно', `полей с шрифтом мельче 16 px: ${f.smallInputs} (iPhone приблизит страницу)`, 'font-size полей 16 px');
          if (f.m && f.m.nearEdge > 2) add('мелочь', `текст ближе 12 px к краю экрана: ${f.m.nearEdge}`, 'поля страницы не меньше 16 px');
        }
      }
      // одинаковые замечания на разных страницах — одной строкой
      const seen = new Map();
      for (let i = auto.length - 1; i >= 0; i--) {
        const k = auto[i].problem;
        if (seen.has(k)) { seen.get(k).file = auto[i].file + ', ' + seen.get(k).file; auto.splice(i, 1); } else seen.set(k, auto[i]);
      }
    },
    auditSummary(renders, auto, links, chk) {
      return [
        `Снято: ${renders.map((r) => r.name).join(', ')}.`,
        chk ? `Theme Check: ошибок ${chk.errors.length}, предупреждений ${chk.warnings.length}.` : `Битых ссылок и файлов: ${links}.`,
        ...renders.map((r) => `- ${r.name}: ${pageLine(r)}`),
        auto.length ? 'Замечания проверки:\n' + issueLines(auto) : 'Автопроверки чистые.'
      ].join('\n');
    },

    async siteCritic(t, stage, a) {
      const s = t.site, files = t.renders || [];
      const read = (f) => ({ type: 'image/jpeg', data: fs.readFileSync(f).toString('base64') });
      const images = [], order = [];
      const add = (file, label) => { if (file && fs.existsSync(file) && images.length < 14) { images.push(read(file)); order.push(label); } };
      const push = (r, label) => { if (r) add(r.view, label || r.name); };
      if (stage === 'ui') {
        for (const r of files.filter((x) => x.vp === VP.desk.w)) { push(r); if (r.screens && r.screens[1]) add(r.screens[1], r.name + ', 2-й экран'); }
        for (const r of files.filter((x) => x.vp === VP.phone.w)) push(r);
      } else {
        const mock = s.uiRenders || [];
        for (const r of files.filter((x) => x.vp === VP.desk.w)) { push(mock.find((m) => m.vp === r.vp && (m.page === r.page || (r.page === 'index' && m.page === 'index'))), 'макет: ' + r.page); push(r, 'сайт: ' + r.name); }
        for (const r of files.filter((x) => x.vp !== VP.desk.w)) push(r, 'сайт: ' + r.name);
      }
      const facts = files.map((r) => `- ${r.name}: ${pageLine(r)}`).join('\n');
      const lessons = this.library.search(t.text, 6, ['lessons']).map((c) => `• ${c.title}: ${c.body.slice(0, 200)}`).join('\n');
      const plan = `План: ${s.plan.summary}\nДля кого: ${s.plan.audience}. Главное действие: ${s.plan.goal}.\nСтраницы: ${s.pages.map((p) => `${p.name} (${p.id}) — ${p.purpose}`).join('; ')}`;
      const fresh = stage === 'ui' ? [
        'Задача: ' + (t.text || t.title), plan, t.feedback.length ? 'Андрий просил: ' + t.feedback.join(' / ') : '',
        'Кладбище клише сайтов:\n' + P.SITE_CLICHES.map((c) => '• ' + c).join('\n'),
        'Канон:\n' + this.library.canonText(2000), lessons ? 'Уроки:\n' + lessons : '',
        'Снимки по порядку картинок: ' + order.map((x, i) => `${i + 1}) ${x}`).join('; '), 'Замеры офиса:\n' + facts
      ] : [
        'Задача: собранный ' + (s.platform === 'shopify' ? 'Shopify-магазин (предпросмотр темы на тестовых товарах)' : 'сайт для GitHub Pages') + ' по утверждённым макетам. ' + (t.text || t.title).slice(0, 600), plan,
        'Проверь верность макету (тексты, отступы, цвета, шрифты, анимации), адаптив на 1920, 1440 и 390, понятность и удобство. Автопроверки офиса уже в списке ниже — не повторяй их, добавляй только то, что видно глазами.',
        'Канон:\n' + this.library.canonText(1500), 'Снимки по порядку картинок: ' + order.map((x, i) => `${i + 1}) ${x}`).join('; '),
        'Автопроверки офиса:\n' + (a.auto.length ? issueLines(a.auto) : 'чисто'), 'Замеры:\n' + facts
      ];
      const again = [
        (stage === 'ui' ? 'Дизайнер исправил страницы по твоим замечаниям.' : 'Кодер исправил сборку.') + ' Новые снимки: ' + order.map((x, i) => `${i + 1}) ${x}`).join('; '),
        t.feedback.length && s.fbSeen ? 'Андрий просил: ' + t.feedback[t.feedback.length - 1] : '',
        stage === 'check' ? 'Автопроверки офиса:\n' + (a.auto.length ? issueLines(a.auto) : 'чисто') : '', 'Замеры:\n' + facts,
        'Сначала проверь каждое своё прошлое замечание: исправлено или нет. Новые замечания — только критичные.'
      ];
      const r = await this.agent('critic', t, {
        system: P.siteCritic + P.SEVERITY + P.checkRules(this.library.checkText()), prompt: again.filter(Boolean).join('\n\n'), freshPrompt: fresh.filter(Boolean).join('\n\n'),
        sess: stage === 'ui' ? 'critic' : 'critic2', images, cwd: t.dir, tools: [], schema: P.CRITIC_SCHEMA, maxTurns: 4, maxUsd: 2, status: stage === 'ui' ? 'проверяет дизайн страниц' : 'сверяет сайт с макетами'
      });
      return this.judge(r, t);
    },

    /* ---------- решения ---------- */
    askSiteApproval(t, stage) {
      const s = t.site;
      t.status = 'approval';
      t.stage = stage === 'ux' ? 1 : 2;
      const last = t.reviews.filter((v) => v.stage === 'ui').pop();
      let map = '';
      try { map = fs.readFileSync(path.join(t.dir, 'out', 'ux', 'map.md'), 'utf8').split('\n').filter((l) => l.trim()).slice(0, 14).join('\n'); } catch (e) { /* без карты */ }
      const flags = [];
      for (const r of t.renders) { const f = r.facts || {}; if (r.vp < 600 && f.overflowX) flags.push(`${r.page}: на телефоне прокрутка вбок`); }
      const text = [
        stage === 'ux' ? `Структура: ${s.pages.length} ${plural(s.pages.length, 'страница', 'страницы', 'страниц')} — ${s.pages.map((p) => p.name).join(', ')}. Это вайрфреймы: проверяем порядок блоков и путь к действию, не красоту.` : (last ? (last.skipped ? last.summary : `Критик: ${last.score}/10 — ${last.summary}`) : ''),
        stage === 'ui' && (t.hints || []).length ? 'Мелочи на твой взгляд:\n' + issueLines(t.hints) : '',
        flags.length ? 'Замеры: ' + flags.join('; ') : '',
        t.designNote || '', stage === 'ux' && map ? 'Карта сайта:\n' + map : ''
      ].filter(Boolean).join('\n\n');
      this.addDecision({ kind: 'approve', taskId: t.id, title: (stage === 'ux' ? 'Утвердить структуру: ' : 'Утвердить дизайн: ') + short(t.title), text, thumbs: this.thumbs(t), data: { stage, platform: s.platform || s.plan.platform, rec: s.plan.platform, live: path.join(t.dir, 'out', stage, 'index.html'), pages: s.pages.length } });
      if (this.S.night.on) this.S.night.done++;
      this.log((stage === 'ux' ? 'Структура готова: ' : 'Дизайн готов: ') + t.title);
      this.toast(stage === 'ux' ? 'layers' : 'paint', this.S.night.on ? 'Сайт ждёт тебя утром' : stage === 'ux' ? 'Структура сайта готова — утверди или поправь' : 'Дизайн сайта готов — утверди или поправь', 'mint');
    },
    askSiteResult(t) {
      const s = t.site;
      t.status = 'approval';
      t.stage = 5;
      const last = t.reviews.filter((v) => v.stage === 'check').pop();
      const text = [
        `${s.platform === 'shopify' ? 'Shopify-тема собрана и прошла Theme Check' : 'Сайт собран'}; проверено на ПК 1920 и 1440 и телефоне 390${s.platform === 'shopify' ? ' (предпросмотр на тестовых товарах)' : ''}.`,
        last ? (last.skipped ? last.summary : `Критик: ${last.score}/10 — ${last.summary}`) : '',
        (t.hints || []).length ? 'Мелочи на твой взгляд:\n' + issueLines(t.hints) : '', t.designNote || ''
      ].filter(Boolean).join('\n\n');
      this.addDecision({ kind: 'result', taskId: t.id, title: (s.platform === 'shopify' ? 'Принять тему: ' : 'Принять сайт: ') + short(t.title), text, thumbs: this.thumbs(t), data: { site: true, live: this.siteLive(t) } });
      if (this.S.night.on) this.S.night.done++;
      this.log('Сайт готов к проверке: ' + t.title);
      this.toast('check', this.S.night.on ? 'Сайт готов — решишь утром' : 'Сайт собран — нужен твой взгляд', 'mint');
    },
    siteLive(t) {
      const s = t.site;
      if (!s || !t.dir) return '';
      const c = ['build', 'check', 'result', 'done'].includes(s.phase) && s.platform !== 'none' ? path.join(t.dir, 'out', s.platform === 'shopify' ? 'preview' : 'site', 'index.html') : '';
      if (c && fs.existsSync(c)) return c;
      for (const st of ['ui', 'ux']) { const f = path.join(t.dir, 'out', st, 'index.html'); if (fs.existsSync(f)) return f; }
      return '';
    },

    // Решения по сайту: вопросы PM, утверждения, «не сошлось»
    async siteDecide(d, t, action, comment, extra) {
      const S = this.S, s = t.site;
      if (d.kind === 'ask') {
        if (action === 'stop') { t.status = 'stopped'; return; }
        const qs = (d.data && d.data.questions) || [];
        const ans = arr(extra.answers);
        s.answers = action === 'auto' ? [] : qs.map((q, i) => ({ q: q.q, a: txt(ans[i], 300) })).filter((a) => a.a);
        if (d.data && d.data.platform) s.platform = ['static', 'shopify', 'none'].includes(extra.platform) && action !== 'auto' ? extra.platform : d.data.platform.rec;
        if (/^https?:\/\/\S+$/i.test(txt(extra.url, 200))) s.url = txt(extra.url, 200);
        s.phase = s.answers.length ? 'pm2' : 'ux';
        this.writePlan(t);
        this.log(`Сайт «${short(t.title)}»: ${PLAT[s.platform]}${s.answers.length ? ', ответов: ' + s.answers.length : ''}`);
        this.requeue(t, true);
        return;
      }
      if (d.kind === 'approve') {
        const stage = d.data.stage;
        if (action === 'yes') {
          t.round = 0; t.roundsCap = null; t.attempt = 1; t.next = null;
          if (stage === 'ux') { s.phase = 'ui'; s.uxNote = comment || ''; this.log('Структура утверждена: ' + t.title); this.requeue(t, true); return; }
          s.platform = ['static', 'shopify', 'none'].includes(extra.platform) ? extra.platform : s.platform || s.plan.platform;
          s.uiNote = comment || '';
          s.uiRenders = (t.renders || []).map((r) => ({ ...r }));
          this.log('Дизайн утверждён: ' + t.title + ' — ' + PLAT[s.platform]);
          if (s.platform === 'none') { await this.deliverSite(t); this.librarian(t, 'принял макеты сайта', comment); return; }
          s.phase = 'seo';
          this.requeue(t, true);
          return;
        }
        if (action === 'fix') {
          if (!comment) { S.decisions.push(d); throw new Error('Напиши, что поправить'); }
          t.feedback.push(comment);
          t.round = 0; t.roundsCap = null; t.next = null;
          s.phase = stage;
          this.log((stage === 'ux' ? 'Правка структуры: ' : 'Правка дизайна: ') + t.title);
          this.requeue(t, true);
          this.librarian(t, 'вернул ' + (stage === 'ux' ? 'структуру' : 'дизайн') + ' на доработку', comment);
          return;
        }
        t.status = 'stopped';
        return;
      }
      if (d.kind === 'help') {
        const stuck = !!(d.data && d.data.stuck);
        if (action === 'retry') {
          if (['budget', 'turns'].includes(t.lastErr)) t.boost = Math.min(4, (t.boost || 1) * 2);
          if (comment) t.feedback.push(comment);
          if (stuck) { t.roundsCap = (t.round || 0) + 1; t.attempt++; if (s.phase === 'check') s.phase = 'build'; }
          this.requeue(t, true);
        } else if (action === 'accept') {
          if (s.phase === 'ui' || s.phase === 'ux') this.askSiteApproval(t, s.phase); else if (['build', 'check'].includes(s.phase)) { s.phase = 'result'; this.askSiteResult(t); } else { S.decisions.push(d); throw new Error('Принимать пока нечего'); }
        } else t.status = 'stopped';
      }
    },

    /* ---------- сдача ---------- */
    async deliverSite(t) {
      const s = t.site, shop = s.platform === 'shopify';
      t.stage = 6;
      this.learnPalette(t);
      this.changed();
      const res = ensureDir(path.join(t.dir, 'result'));
      const name = slug(t.title, 32);
      const mk = ensureDir(path.join(res, 'mockups'));
      for (const r of s.uiRenders || []) { try { fs.copyFileSync(r.png, path.join(mk, path.basename(r.png))); } catch (e) { /* файл мог пропасть */ } }
      for (const f of ['plan.md', 'seo.md']) { const p = path.join(t.dir, 'out', f); if (fs.existsSync(p)) fs.copyFileSync(p, path.join(res, f)); }
      let zipName = '';
      if (s.platform === 'none' || !s.built) {
        const files = {};
        for (const f of walk(path.join(t.dir, 'out', 'ui'))) files['out/ui/' + relTo(path.join(t.dir, 'out', 'ui'), f)] = new Uint8Array(fs.readFileSync(f));
        for (const f of walk(path.join(t.dir, 'inputs')).filter((x) => IMGX.test(x) && !/[\\/]refs[\\/]/.test(x))) files['inputs/' + relTo(path.join(t.dir, 'inputs'), f)] = new Uint8Array(fs.readFileSync(f));
        zipName = name + '-maketi.zip';
        fs.writeFileSync(path.join(res, zipName), zipSync(files, { level: 6 }));
      } else if (shop) {
        const root = path.join(t.dir, 'out', 'theme');
        this.pruneImages(root, path.join(root, 'assets'));
        zipName = name + '-theme.zip';
        fs.writeFileSync(path.join(res, zipName), zipDir(root, (r) => THEME_DIRS.includes(r.split('/')[0])));
        fs.writeFileSync(path.join(res, 'Как загрузить в Shopify.md'), [
          `# ${t.title} — тема Shopify`, '', `1. Shopify admin → Online Store → Themes → Add theme → Upload zip file → выбери ${zipName}.`,
          '2. Тема появится в библиотеке тем. Customize — тексты, картинки, меню и блоки правятся в редакторе без кода.',
          '3. Товары, коллекции и меню (main-menu, footer) заводятся в админке — тема берёт их сама.', '4. Проверь на телефоне и опубликуй (Publish).', '',
          `Проверено офисом: Theme Check — ошибок ${s.themeCheck ? s.themeCheck.errors : '?'}; предпросмотр на тестовых товарах — ПК 1920 и 1440, телефон 390. В настоящем магазине — проверь после загрузки.`
        ].join('\n'), 'utf8');
      } else {
        const root = path.join(t.dir, 'out', 'site');
        this.pruneImages(root, path.join(root, 'assets', 'img'));
        const base = s.url && /^https?:\/\//i.test(s.url) ? s.url.replace(/\/?$/, '/') : '';
        fs.writeFileSync(path.join(root, 'robots.txt'), 'User-agent: *\nAllow: /\n' + (base ? `Sitemap: ${base}sitemap.xml\n` : ''), 'utf8');
        if (base) {
          const pages = walk(root).filter((f) => /\.html$/i.test(f) && !/404\.html$/i.test(f)).map((f) => relTo(root, f)).sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)));
          fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${base}${p === 'index.html' ? '' : p}</loc></url>`).join('\n')}\n</urlset>\n`, 'utf8');
        }
        zipName = name + '-site.zip';
        fs.writeFileSync(path.join(res, zipName), zipDir(root));
        fs.writeFileSync(path.join(res, 'Как опубликовать на GitHub.md'), [
          `# ${t.title} — сайт для GitHub Pages`, '', `1. Распакуй ${zipName}. В репозитории на GitHub: Add file → Upload files → перетащи всё содержимое (index.html должен лежать в корне).`,
          '2. Settings → Pages → Source: Deploy from a branch → main и / (root) → Save.', '3. Через минуту сайт откроется по адресу https://<логин>.github.io/<репозиторий>/.',
          base ? `4. sitemap.xml сделан для ${base}.` : '4. Когда будет постоянный адрес — скажи офису: он сделает sitemap.xml.', '',
          'Проверено офисом: ссылки и файлы, консоль, ПК 1920 и 1440, телефон 390, анимации на ПК.'
        ].join('\n'), 'utf8');
      }
      s.zip = path.join(res, zipName);
      s.phase = 'done';
      t.status = 'done';
      this.dropSessions(t);
      t.doneAt = Date.now();
      this.S.stats.done++;
      let thumb = '';
      const first = (s.uiRenders || t.renders || [])[0];
      if (first) { try { const n = 'assets/' + name + '-' + Date.now().toString(36) + '.jpg'; fs.copyFileSync(first.thumb, path.join(this.library.root, 'archive', n)); thumb = 'archive/' + n; } catch (e) { /* без превью */ } }
      this.library.add('archive', { title: t.title, body: `Сайт сдан ${new Date().toLocaleDateString('ru-RU')}: ${PLAT[s.platform] || 'макеты'}, ${s.pages.length} ${plural(s.pages.length, 'страница', 'страницы', 'страниц')}. Файлы: ${res}\n\n${(t.text || '').slice(0, 600)}`, tags: ['сдано', 'сайт'], source: 'офис', thumb });
      this.projectNote(t);
      this.log('Сдано: ' + t.title);
      this.toast('box', s.platform === 'shopify' ? 'Тема готова — архив для Shopify в папке result' : s.platform === 'none' ? 'Макеты сданы — папка result' : 'Сайт готов — архив для GitHub в папке result', 'mint');
    },
    // Картинки, на которые никто не ссылается, в архив не идут
    pruneImages(root, dir) {
      if (!fs.existsSync(dir)) return;
      const text = walk(root).filter((f) => /\.(html?|css|js|json|liquid)$/i.test(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
      for (const f of fs.readdirSync(dir)) if (IMGX.test(f) && !text.includes(f)) { try { fs.unlinkSync(path.join(dir, f)); } catch (e) { /* занят */ } }
    },
    copySiteImages(t, dest) {
      ensureDir(dest);
      const names = [];
      for (const f of walk(path.join(t.dir, 'inputs')).filter((x) => IMGX.test(x) && !/[\\/](refs|past)[\\/]/.test(x) && !/\.(view|thumb)\.jpg$/i.test(x)).slice(0, 40)) {
        const n = path.basename(copyInto(f, dest));
        names.push(n);
      }
      return names;
    },

    /* ---------- инструменты агентов ---------- */
    async siteTools(t, kind) {
      const s = t.site;
      const text = (x) => ({ content: [{ type: 'text', text: x }] });
      const img = (f) => ({ type: 'image', data: fs.readFileSync(f).toString('base64'), mimeType: 'image/jpeg' });
      return this.claude.mcpServer((z) => {
        const defs = [];
        if (kind === 'design') defs.push(['render_page', 'Снять страницу out/ux/<файл> или out/ui/<файл> на ПК 1440 и телефоне 390: первые экраны и замеры офиса. Вызывай после каждой правки страницы.',
          { file: z.string().describe('например ui/index.html или index.html — тогда папка текущего этапа') },
          async ({ file }) => {
            let f = String(file || '').replace(/\\/g, '/').replace(/^\.?\/?(out\/)?/, '');
            if (!/^(ux|ui)\//.test(f)) f = (s.phase === 'ux' ? 'ux/' : 'ui/') + f;
            if (!/\.html?$/i.test(f)) f += '.html';
            const abs = path.join(t.dir, 'out', f);
            if (!inside(abs, path.join(t.dir, 'out')) || !fs.existsSync(abs)) return text('Нет файла out/' + f);
            try {
              const nm = f.replace(/[/\\]/g, '-').replace(/\.html?$/i, ''), dir = path.join(t.dir, 'renders', 'tool');
              const dsk = await this.render.renderPage(abs, dir, nm + '-1440', VP.desk, { screens: 2 });
              const ph = await this.render.renderPage(abs, dir, nm + '-390', VP.phone, { screens: 1 });
              return { content: [{ type: 'text', text: `ПК 1440 (высота ${dsk.h} px): ${pageLine(dsk)}\nТелефон 390 (высота ${ph.h} px): ${pageLine(ph)}\nКартинки: ПК — первые экраны, потом телефон.` }, ...dsk.screens.map(img), ...ph.screens.map(img)] };
            } catch (e) { return text('Не получилось снять: ' + e.message); }
          }]);
        if (kind === 'static') defs.push(['check_site', 'Проверить собранный сайт out/site/: ссылки и файлы, ошибки консоли, ПК 1440 и телефон 390, замеры. Вызывай после сборки и после правок.',
          { page: z.string().optional().describe('имя страницы без .html, чьи снимки показать (по умолчанию главная)') },
          async ({ page }) => {
            try {
              const a = await this.staticAudit(t, { quick: true, page: page ? String(page).replace(/\.html$/i, '') : '' });
              return { content: [{ type: 'text', text: a.summary }, ...a.images.slice(0, 3).map(img)] };
            } catch (e) { return text('Проверка не прошла: ' + e.message); }
          }]);
        if (kind === 'shopify') defs.push(['check_theme', 'Проверить тему out/theme/: Theme Check (линтер Shopify) и предпросмотр на тестовых товарах на ПК 1440 и телефоне 390. Вызывай после сборки и после правок.',
          { page: z.string().optional().describe('шаблон, чьи снимки показать: index, product, collection, cart') },
          async ({ page }) => {
            try {
              const a = await this.themeAudit(t, { quick: true, page: page ? String(page) : '' });
              return { content: [{ type: 'text', text: a.summary }, ...a.images.slice(0, 3).map(img)] };
            } catch (e) { return text('Проверка не прошла: ' + e.message); }
          }]);
        defs.push(['library_search', 'Найти в библиотеке офиса гайды, уроки, рецепты и референсы по словам.', { query: z.string() },
          async ({ query }) => {
            const found = this.library.search(query, 5);
            if (found.length) this.library.bump(found.map((c) => c.id));
            return text(found.length ? found.map((c) => this.library.cardText(c, 600)).join('\n\n') : 'Ничего не нашлось.');
          }]);
        defs.push(['request_files', 'Попросить у Андрия файлы с его компьютера (логотип, фото, тексты). Он выберет сам, копии лягут в inputs/pc/. Проси, только когда без них никак.',
          { why: z.string().describe('коротко: что нужно и зачем'), folder: z.boolean().optional().describe('нужна целая папка') },
          async ({ why, folder }) => {
            const res = await this.requestFiles(t, String(why || ''), !!folder);
            return text(res.denied || 'Андрий дал файлы:\n' + res.files.join('\n'));
          }]);
        return defs;
      });
    },

    /* ---------- проекты по клиентам (создаются по его кнопке) ---------- */
    projectsRoot() { return ensureDir(path.join(this.cfg.workspace, 'projects')); },
    project(id) { return (this.S.projects || []).find((p) => p.id === id); },
    addProject({ name, client, notes }) {
      name = txt(name, 60);
      if (!name) throw new Error('Назови проект');
      this.S.projects = this.S.projects || [];
      if (this.S.projects.some((p) => p.name.toLowerCase() === name.toLowerCase())) throw new Error('Проект с таким названием уже есть');
      let dir = path.join(this.projectsRoot(), slug(name, 40)), i = 2;
      while (fs.existsSync(dir)) dir = path.join(this.projectsRoot(), slug(name, 40) + '-' + (i++));
      ensureDir(path.join(dir, 'files'));
      const p = { id: uid('p'), name, client: txt(client, 60), dir, created: Date.now() };
      this.S.projects.push(p);
      fs.writeFileSync(path.join(dir, 'notes.md'), String(notes || '').trim().slice(0, 6000), 'utf8');
      this.log('Новый проект: ' + name);
      this.changed();
      return p.id;
    },
    saveProject({ id, name, client, notes }) {
      const p = this.project(id);
      if (!p) throw new Error('Проекта уже нет');
      if (name != null && txt(name, 60)) p.name = txt(name, 60);
      if (client != null) p.client = txt(client, 60);
      if (notes != null) fs.writeFileSync(path.join(ensureDir(p.dir), 'notes.md'), String(notes).trim().slice(0, 6000), 'utf8');
      this.changed();
      return true;
    },
    projectNotes(p) { try { return fs.readFileSync(path.join(p.dir, 'notes.md'), 'utf8'); } catch (e) { return ''; } },
    projectFilesList(p) { try { return fs.readdirSync(path.join(p.dir, 'files')).filter((f) => !f.startsWith('.')).slice(0, 40).map((f) => ({ name: f, path: path.join(p.dir, 'files', f) })); } catch (e) { return []; } },
    async addProjectFiles(id, paths) {
      const p = this.project(id);
      if (!p) throw new Error('Проекта уже нет');
      let n = 0;
      for (const f of paths || []) {
        try { if (fs.statSync(f).isFile()) { await this.normImage(copyInto(f, ensureDir(path.join(p.dir, 'files')))); n++; this.S.access.unshift({ path: f, at: Date.now(), task: 'проект ' + p.name }); } } catch (e) { /* пропускаем */ }
      }
      this.S.access.length = Math.min(this.S.access.length, 40);
      this.changed();
      return n;
    },
    removeProjectFile(id, name) {
      const p = this.project(id);
      if (!p) throw new Error('Проекта уже нет');
      const f = path.join(p.dir, 'files', path.basename(String(name)));
      if (fs.existsSync(f)) fs.unlinkSync(f);
      this.changed();
      return true;
    },
    removeProject(id) {
      const p = this.project(id);
      if (!p) return false;
      this.S.projects = this.S.projects.filter((x) => x.id !== id);
      for (const t of this.S.tasks) if (t.project === id) t.project = null;
      this.log('Проект убран: ' + p.name + ' (папка осталась на диске)');
      this.changed();
      return true;
    },
    // Для брифа задачи: заметки, файлы проекта и прошлые сданные работы — агенты держат единый стиль
    projectBrief(t, inputs) {
      const p = t.project && this.project(t.project);
      if (!p) return '';
      const lines = [`## Проект «${p.name}»${p.client ? ' · клиент ' + p.client : ''}`];
      const notes = this.projectNotes(p).trim();
      if (notes) lines.push(notes);
      const files = this.projectFilesList(p);
      if (files.length) {
        const dest = ensureDir(path.join(inputs, 'project'));
        for (const f of files) { try { fs.copyFileSync(f.path, path.join(dest, f.name)); } catch (e) { /* пропускаем */ } }
        lines.push('Файлы проекта: ' + files.map((f) => 'inputs/project/' + f.name).join(', '));
      }
      const past = this.S.tasks.filter((x) => x.project === p.id && x.id !== t.id && x.status === 'done' && (x.renders || []).length).slice(-4);
      if (past.length) {
        const dest = ensureDir(path.join(inputs, 'project', 'past'));
        const got = [];
        for (const x of past) {
          const r = (x.site && x.site.uiRenders && x.site.uiRenders[0]) || x.renders[0];
          try { const n = slug(x.title, 30) + path.extname(r.png); fs.copyFileSync(r.png, path.join(dest, n)); got.push(`inputs/project/past/${n} («${x.title}»)`); } catch (e) { /* пропал */ }
        }
        if (got.length) lines.push('Прошлые сданные работы проекта — держи с ними единый стиль: ' + got.join(', '));
      }
      return lines.join('\n') + '\n';
    },
    projectNote(t) {
      const p = t.project && this.project(t.project);
      if (!p) return;
      p.last = Date.now();
      try { fs.appendFileSync(path.join(p.dir, 'history.md'), `- ${new Date().toLocaleDateString('ru-RU')} сдано «${t.title}» → ${path.join(t.dir, 'result')}\n`, 'utf8'); } catch (e) { /* не важно */ }
    }
  };
};

module.exports.checkLinks = checkLinks;
module.exports.outline = outline;
module.exports.VP = VP;
module.exports.PLAT = PLAT;
