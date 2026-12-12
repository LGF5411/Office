'use strict';
// Большой источник (0.8): карта разделов → отбор куратора (изучить / пролистать / пропустить) → листы просмотра → настоящие сайты → выводы.
// «Перерыв» агентов — по-настоящему: каждая партия — новая беседа с тетрадью куратора (длинная беседа теряет детали);
// если куратор начал повторяться — партию пересматривает свежая беседа; 5-часовой лимит подписки близко — пауза до сброса.
// Подмешивается в Office: Object.assign(Office.prototype, require('./learn')(помощники)).
const fs = require('fs');
const path = require('path');
const P = require('./prompts');
const { slug, ensureDir, hhmm } = require('./util');

const txt = (x, n) => String(x == null ? '' : x).trim().slice(0, n);
const arr = (x) => (Array.isArray(x) ? x : []);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MOCK = !!process.env.AGENT_OFFICE_MOCK;
const TOK = { deep: 9000, sheet: 4000, plan: 7000, learn: 16000 }; // оценка токенов до первых замеров
const SHEET = 12;
const words = (s) => new Set(String(s || '').toLowerCase().replace(/[^a-zа-яё0-9 ]/gi, ' ').split(/\s+/).filter((w) => w.length > 3));
const jacc = (a, b) => { if (!a.size || !b.size) return 0; let n = 0; for (const w of a) if (b.has(w)) n++; return n / (a.size + b.size - n); };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const segOf = (u) => { try { return new URL(u).pathname.split('/').filter(Boolean)[0] || ''; } catch (e) { return ''; } };
const lastSeg = (u) => { try { const p = new URL(u).pathname.split('/').filter(Boolean); return p[p.length - 1] || ''; } catch (e) { return ''; } };
const fromSlug = (u) => lastSeg(u).replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const merge = (a, b) => { const seen = new Set(a.map((x) => x.url)); return [...a, ...b.filter((x) => x.url && !seen.has(x.url) && seen.add(x.url))]; };

module.exports = (H) => {
  const { parseJson, short, plural, hostOf } = H;
  return {
    // Источник большой, если у него есть разделы: облако категорий с числами, пути записей или подписи карточек
    sectionsOf(scan) {
      const map = scan.map || { cats: [], cards: [] };
      const cards = merge(arr(map.cards), arr(scan.entries).map((e) => ({ ...e, title: (e.lines || [])[0] || '' })));
      const bySeg = new Map();
      for (const c of arr(map.cats)) { if (!bySeg.has(c.seg)) bySeg.set(c.seg, []); bySeg.get(c.seg).push(c); }
      const groups = [...bySeg.entries()].filter(([, l]) => l.length >= 4);
      const pref = groups.find(([k]) => /^(category|categories|cat|section|sections|topics?|kategoori|kategorii|rubric)/i.test(k)) || groups.sort((a, b) => b[1].length - a[1].length)[0];
      if (pref) return { mode: 'cats', cards, list: pref[1].slice(0, 60).map((c) => ({ key: c.href, name: c.name, count: c.count, href: c.href, seg: lastSeg(c.href) })) };
      const cnt = new Map();
      for (const u of [...arr(scan.urls), ...cards.map((c) => c.url)]) { const s = segOf(u); try { if (s && new URL(u).pathname.split('/').filter(Boolean).length >= 2) cnt.set(s, (cnt.get(s) || 0) + 1); } catch (e) { /* не адрес */ } }
      const segs = [...cnt.entries()].filter(([, n]) => n >= 5).sort((a, b) => b[1] - a[1]);
      if (segs.length >= 3) return { mode: 'path', cards, list: segs.slice(0, 40).map(([k, n]) => ({ key: '/' + k + '/', name: k.replace(/[-_]+/g, ' '), count: n, seg: k })) };
      const lab = new Map();
      for (const c of cards) { const l = (c.lines || [])[1]; if (l && l.length < 40 && !/^\d/.test(l)) lab.set(l, (lab.get(l) || 0) + 1); }
      const labs = [...lab.entries()].sort((a, b) => b[1] - a[1]);
      if (labs.length >= 3) return { mode: 'label', cards, list: labs.slice(0, 40).map(([k, n]) => ({ key: 'label:' + k, name: k, count: n })) };
      return { mode: 'one', cards, list: [{ key: 'all', name: 'всё', count: Math.max(cards.length, arr(scan.sitemap).length) }] };
    },
    knownFor(lp, s, cards) {
      if (lp.mode === 'cats') return cards.filter((c) => c.seg === s.seg);
      if (lp.mode === 'path') return cards.filter((c) => c.seg === s.seg);
      if (lp.mode === 'label') return cards.filter((c) => (c.lines || [])[1] === s.name);
      return cards;
    },

    /* ---------- главный ход ---------- */
    async learnFlow(t, scan, link) {
      const S = this.S;
      this._scans = this._scans || new Map();
      if (scan) this._scans.set(t.id, scan);
      scan = this._scans.get(t.id) || scan;
      let lp = t.lp;
      if (!scan && (!lp || !lp.listed)) scan = await this.render.scanSource((lp && lp.url) || link.url); // продолжение после перезапуска
      if (!lp) {
        if (!scan) throw new Error('Источник не снят — попробуй ещё раз');
        const sec = this.sectionsOf(scan);
        const want = +((/(\d{1,3})\s*(?:сайт|пример|референс|шт|запис)/i.exec(t.text || '') || [])[1]) || 0;
        const capDeep = Math.max(4, Math.min(80, want || 20));
        lp = t.lp = {
          url: link.url, host: hostOf(link.url), mode: sec.mode,
          total: Math.max(arr(scan.urls).length, sec.list.reduce((a, s) => a + (s.count || 0), 0), sec.cards.length),
          sections: sec.list.map((s) => ({ ...s, samples: this.knownFor({ mode: sec.mode }, s, sec.cards).slice(0, 3).map((c) => ({ title: txt(c.title, 60), desc: txt(c.desc, 100) })) })),
          capDeep, capSkim: Math.min(160, capDeep * 4), promoCap: Math.ceil(capDeep / 4),
          deep: [], skim: [], sheets: 0, batches: 0, rests: 0, redo: 0, hooks: [], planned: false, listed: false
        };
        this.changed();
      }
      t.stage = 0;
      if (!lp.planned) {
        t.stage = 1;
        if (lp.sections.length < 3) {
          lp.sections.forEach((s) => { s.decision = 'deep'; s.take = Math.min(s.count || lp.capDeep, Math.ceil(lp.capDeep / lp.sections.length)); s.why = 'в источнике один раздел — изучаю выборку'; });
        } else await this.learnPlan(t, lp);
        lp.planned = true;
        this.estimateLearn(t, lp);
        this.changed();
      }
      if (!lp.listed) { await this.learnLists(t, lp, scan); lp.listed = true; this.notebookStart(t, lp); this.changed(); }
      t.stage = 2;
      await this.learnSkim(t, lp);
      t.stage = 3;
      await this.learnDeep(t, lp);
      if (t.stopReq) throw Object.assign(new Error('Остановлено'), { code: 'abort' });
      t.stage = 4;
      const done = lp.deep.filter((e) => e.state === 'done'), skimmed = lp.skim.filter((e) => e.state === 'done');
      if (!done.length && !skimmed.length) throw new Error('Не получилось снять ни одного сайта из источника');
      const cards = this.library.list().filter((c) => c.shelf === 'refs' && arr(lp.refs).includes(c.title)).slice(0, 40);
      let book = '';
      try { book = fs.readFileSync(this.notebookPath(t), 'utf8'); } catch (e) { /* тетради нет */ }
      const plan = this.planText(lp);
      if (!t.stopReq) {
        await this.learnFrom(t, `${lp.host}: изучено ${done.length}, пролистано ${skimmed.length}`,
          ['Тетрадь куратора:\n' + book.slice(-14000), cards.length ? 'Карточки изученных сайтов:\n' + cards.map((c) => `### ${c.title}\n${c.body.replace(/\n+/g, ' ').slice(0, 500)}`).join('\n\n') : ''].filter(Boolean).join('\n\n'),
          lp.host, false, plan);
      }
      S.refsSeen = [...new Set([...(S.refsSeen || []), ...done.map((e) => e.url), ...done.map((e) => e.ext).filter(Boolean), ...skimmed.map((e) => e.url)])].slice(-3000);
      t.gallery = { host: lp.host, done: arr(lp.refs).length, want: lp.deep.length, shot: done.length };
      t.status = 'done';
      t.doneAt = Date.now();
      this.log(`Куратор: ${lp.host} — изучено ${done.length}, пролистано ${skimmed.length}, пропущено разделов ${lp.sections.filter((s) => s.decision === 'skip').length}${lp.rests ? ', перерывов ' + lp.rests : ''}${lp.redo ? ', свежим взглядом ' + lp.redo : ''}`);
      this.toast('photo', `${lp.host}: ${arr(lp.refs).length} ${plural(arr(lp.refs).length, 'референс', 'референса', 'референсов')} на полке, уроки ждут твоего «да»`, 'sky');
      this._scans.delete(t.id);
    },

    // Отбор: куратор видит карту (разделы, числа, примеры, что уже есть в библиотеке) и сам решает, на что тратить внимание
    async learnPlan(t, lp) {
      const lib = this.library.list().filter((c) => !c.off);
      const refs = lib.filter((c) => c.shelf === 'refs');
      const topics = {};
      refs.forEach((c) => arr(c.tags).slice(0, 2).forEach((x) => { if (!/референс|первый экран|сайт целиком/.test(x)) topics[x] = (topics[x] || 0) + 1; }));
      const have = lib.filter((c) => ['lessons', 'canon', 'recipes'].includes(c.shelf) && c.who !== 'check').map((c) => '• ' + c.title).slice(0, 40).join('\n');
      const lines = lp.sections.map((s, i) => `${i + 1}. ${s.name} · ${s.count}${s.samples.length ? ' · например: ' + s.samples.map((x) => `«${x.title}»${x.desc ? ' — ' + x.desc : ''}`).join('; ') : ''}`);
      const r = await this.agent('curator', t, {
        system: P.curatorPlan,
        prompt: [
          `Источник: ${lp.host} — ${lp.total ? 'около ' + lp.total + ' записей' : 'много записей'}${lp.mode === 'label' ? ' (разделы — по подписям карточек на первой странице)' : ''}.`,
          'Разделы (номер. название · сколько · примеры):\n' + lines.join('\n'),
          `Бюджет: изучить не больше ${lp.capDeep} сайтов, пролистать не больше ${lp.capSkim}.`,
          `Уже есть в библиотеке: референсов ${refs.length}${Object.keys(topics).length ? ' (темы: ' + Object.entries(topics).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k} ${n}`).join(', ') + ')' : ''}.`,
          have ? 'Уроки и правила офиса:\n' + have : '',
          t.text ? 'Андрий написал: «' + txt(t.text, 400) + '»' : ''
        ].filter(Boolean).join('\n\n'),
        cwd: t.dir, tools: [], schema: P.PLAN_SCHEMA, maxTurns: 3, maxUsd: 1, status: 'решает, что изучать'
      });
      const v = r.structured || parseJson(r.text) || {};
      if (!arr(v.sections).length) throw new Error('Куратор не составил план обучения — попробуй ещё раз');
      const dec = new Map(arr(v.sections).map((x) => [+x.n, x]));
      lp.goal = txt(v.goal, 400);
      lp.sections.forEach((s, i) => {
        const x = dec.get(i + 1) || {};
        s.decision = ['deep', 'skim', 'skip'].includes(x.decision) ? x.decision : 'skip';
        s.why = txt(x.why, 240) || (x.decision ? '' : 'куратор не упомянул раздел');
        s.focus = txt(x.focus, 240);
        s.take = s.decision === 'skip' ? 0 : Math.max(1, Math.min(s.count || 999, Math.round(+x.take || (s.decision === 'deep' ? 3 : SHEET))));
      });
      // бюджет: лишнее снимаем с самых больших разделов
      for (const [k, cap] of [['deep', lp.capDeep], ['skim', lp.capSkim]]) {
        const l = lp.sections.filter((s) => s.decision === k);
        let sum = l.reduce((a, s) => a + s.take, 0);
        while (sum > cap) { const big = l.sort((a, b) => b.take - a.take)[0]; if (!big || big.take <= 1) break; big.take--; sum--; }
      }
    },
    estimateLearn(t, lp) {
      const e = this.estimates();
      const nd = lp.sections.filter((s) => s.decision === 'deep').reduce((a, s) => a + s.take, 0) + Math.min(lp.promoCap, Math.ceil(lp.capSkim / SHEET));
      const ns = lp.sections.filter((s) => s.decision === 'skim').reduce((a, s) => a + s.take, 0);
      const tok = Math.round(nd * (e.tok.learn || TOK.deep) + Math.ceil(ns / SHEET) * TOK.sheet + TOK.learn);
      lp.est = { tok, pct: e.ratio ? Math.round(tok * e.ratio * 10) / 10 : null };
      // тормоз задачи: от оценки плана с запасом (обучение длинное — обычные 3% его бы оборвали на середине)
      const cap0 = +this.cfg.taskCap || 0;
      if (cap0) t.capX = Math.max(t.capX || 1, Math.ceil((lp.est.pct ? lp.est.pct * 1.3 : 12) / cap0));
    },

    // Записи для изучения и просмотра: карточки со страницы → страницы раздела → sitemap
    async learnLists(t, lp, scan) {
      const sec = scan ? this.sectionsOf(scan) : { cards: [] };
      const seen = new Set(this.S.refsSeen || []);
      for (const s of lp.sections.filter((x) => x.decision !== 'skip' && x.take)) {
        if (t.stopReq) break;
        this.setNow('curator', t, `собирает раздел «${s.name}»`);
        let list = this.knownFor(lp, s, sec.cards);
        if (list.length < s.take * 2 && s.href) {
          try { list = merge(list, await this.render.listEntries(s.href, Math.min(4, Math.ceil(s.take / 10) + 1))); } catch (e) { this.log(`Раздел «${s.name}» не открылся: ${e.message}`); }
        }
        if (list.length < s.take && scan && (lp.mode === 'path' || lp.mode === 'one' || lp.mode === 'label')) {
          const pool = lp.mode === 'path' ? arr(scan.urls).filter((u) => segOf(u) === s.seg) : arr(scan.sitemap);
          list = merge(list, pool.map((u) => ({ url: u, title: fromSlug(u), lines: [], image: '', video: '', ext: '' })));
        }
        const fresh = shuffle(list.filter((e) => !seen.has(e.url) && !(e.ext && seen.has(e.ext))));
        const picked = fresh.slice(0, s.take).map((e) => ({ url: e.url, title: txt(e.title, 80), desc: txt(e.desc, 200), image: e.image || '', video: e.video || '', ext: e.ext || '', lines: arr(e.lines).slice(0, 3), sec: s.name, state: 'todo' }));
        picked.forEach((e) => seen.add(e.url));
        (s.decision === 'deep' ? lp.deep : lp.skim).push(...picked);
        s.got = picked.length;
        this.changed();
      }
    },

    /* ---------- тетрадь куратора: память между партиями вместо одной бесконечной беседы ---------- */
    notebookPath(t) { return path.join(t.dir, 'notebook.md'); },
    notebookStart(t, lp) {
      if (fs.existsSync(this.notebookPath(t))) return;
      fs.writeFileSync(this.notebookPath(t), `# Тетрадь куратора — ${lp.host}\n\n${this.planText(lp)}\n`);
    },
    notebookAdd(t, head, body) { try { fs.appendFileSync(this.notebookPath(t), `\n## ${head}\n${body}\n`); } catch (e) { /* без тетради */ } },
    notebookTail(t) {
      let s = '';
      try { s = fs.readFileSync(this.notebookPath(t), 'utf8'); } catch (e) { return ''; }
      const head = s.split('\n## ')[0].slice(0, 1200), tail = s.length > 4200 ? '…\n## ' + s.slice(-3000).split('\n## ').slice(1).join('\n## ') : s.slice(head.length);
      return 'Тетрадь куратора (что уже понято — не повторяй, ищи новое):\n' + head + (tail.trim() ? '\n' + tail.trim() : '');
    },
    planText(lp) {
      const g = (k) => lp.sections.filter((s) => s.decision === k);
      return [
        lp.goal ? 'Цель: ' + lp.goal : '',
        g('deep').length ? 'Изучить: ' + g('deep').map((s) => `${s.name} ${s.got != null ? s.got : s.take}`).join(', ') : '',
        g('skim').length ? 'Пролистать: ' + g('skim').map((s) => `${s.name} ${s.got != null ? s.got : s.take}`).join(', ') : '',
        g('skip').length ? 'Пропустить: ' + g('skip').map((s) => s.name).join(', ') : ''
      ].filter(Boolean).join('\n');
    },

    /* ---------- перерыв: 5-часовой лимит близко — ждём сброса; неделя у стопа — задача ждёт сброса недели ---------- */
    async learnRest(t, lp) {
      await this.refreshLimits(true);
      const wk = this.limits && this.limits.week;
      if (wk && wk.pct != null && wk.pct >= (this.cfg.planStop || 100) && wk.resetsAt && wk.resetsAt > Date.now()) {
        throw Object.assign(new Error(`Неделя Claude дошла до стопа ${this.cfg.planStop}% — обучение продолжится после сброса`), { code: 'limit', until: wk.resetsAt });
      }
      const lim = +this.cfg.restAt || 85, s = this.limits && this.limits.session;
      if (!s || s.pct == null || s.pct < lim) return;
      const until = Math.max(Date.now() + 60000, (s.resetsAt || Date.now() + 30 * 60000) + 60000);
      lp.rests = (lp.rests || 0) + 1;
      t.rest = { until, pct: s.pct };
      const at = hhmm(new Date(until));
      this.log(`«${short(t.title)}»: перерыв до ${at} — 5-часовой лимит ${Math.round(s.pct)}%`);
      this.toast('clock', `Агенты на перерыве до ${at}: 5-часовой лимит ${Math.round(s.pct)}%`, 'sky');
      try {
        while (!t.stopReq && Date.now() < until) {
          this.setNow('curator', t, `перерыв до ${at} · лимит 5 часов ${Math.round(s.pct)}%`);
          await sleep(MOCK ? 1500 : 120000);
          await this.refreshLimits(true);
          const s2 = this.limits && this.limits.session;
          if (s2 && s2.pct != null && s2.pct < lim) break;
        }
      } finally { t.rest = null; this.setNow('curator', t, null); }
      if (t.stopReq) throw Object.assign(new Error('Остановлено'), { code: 'abort' });
    },

    /* ---------- пролистать: лист из 12 превью, строка на сайт, сильное — в «изучить» ---------- */
    async learnSkim(t, lp) {
      const todo = lp.skim.filter((e) => e.state === 'todo');
      for (let i = 0; i < todo.length; i += SHEET) {
        if (t.stopReq || lp.finish) break;
        await this.learnRest(t, lp);
        const batch = todo.slice(i, i + SHEET), no = lp.sheets + 1;
        this.setNow('curator', t, `готовит лист ${no}`);
        for (const e of batch) {
          if (e.image || e.video || t.stopReq) continue;
          try { const inf = await this.render.entryInfo(e.url); Object.assign(e, { image: inf.image || '', video: inf.video || '', ext: e.ext || inf.ext || '', title: e.title || txt(inf.title, 80), desc: e.desc || txt(inf.desc, 200) }); } catch (er) { /* без превью */ }
        }
        const file = path.join(ensureDir(path.join(t.dir, 'skim')), `sheet-${no}.jpg`);
        const ok = await this.render.contactSheet(batch.map((e, k) => ({ n: k + 1, title: e.title || hostOf(e.ext || e.url), image: e.image, video: e.video })), file).catch(() => null);
        if (!ok) { batch.forEach((e) => { e.state = 'fail'; }); continue; }
        const r = await this.agent('curator', t, {
          system: P.curatorSkim, model: 'haiku', // пролистать — дёшево: всегда Haiku
          prompt: [this.notebookTail(t), `Лист ${no}: ${batch.length} ${plural(batch.length, 'сайт', 'сайта', 'сайтов')} из разделов: ${[...new Set(batch.map((e) => e.sec))].join(', ')}.`, batch.map((e, k) => `${k + 1}. ${e.title || hostOf(e.ext || e.url)}${e.desc ? ' — ' + txt(e.desc, 100) : ''}`).join('\n')].filter(Boolean).join('\n\n'),
          images: [{ type: 'image/jpeg', data: fs.readFileSync(file).toString('base64') }],
          cwd: t.dir, tools: [], schema: P.SKIM_SCHEMA, maxTurns: 3, maxUsd: 0.6, status: `листает: лист ${no}`
        });
        const v = r.structured || parseJson(r.text) || {};
        const items = arr(v.items);
        let promo = 0;
        batch.forEach((e, k) => {
          const x = items.find((y) => +y.n === k + 1) || {};
          e.note = txt(x.note, 160);
          e.state = 'done';
          if (x.promote && promo < 2 && lp.deep.filter((d) => d.promoted).length < lp.promoCap) { promo++; e.promoted = true; lp.deep.push({ ...e, note: e.note, state: 'todo', promoted: true }); }
        });
        lp.sheets = no;
        this.notebookAdd(t, `Лист ${no} (пролистать)`, [txt(v.note, 600), ...batch.map((e, k) => `${k + 1}. ${e.title || hostOf(e.ext || e.url)} (${e.sec}): ${e.note || '—'}${e.promoted ? ' → изучить' : ''}`)].filter(Boolean).join('\n'));
        this.changed();
        await this.checkBrake(t, 'learn');
      }
    },

    /* ---------- изучить: настоящий сайт (или видео-превью галереи), партии по 3–4 сайта, каждая — новая беседа ---------- */
    async studyEntry(e, dir, name) {
      if (!e.ext && !e.video) { // у записи каталога нет ссылки на сайт в карточке — ищем её на странице записи
        const inf = await this.render.entryInfo(e.url);
        Object.assign(e, { ext: inf.ext || '', video: inf.video || '', image: inf.image || '', title: e.title || txt(inf.title, 80), desc: e.desc || txt(inf.desc, 200) });
      }
      if (e.ext) {
        const g = await this.render.siteFrames(e.ext, dir, name);
        if (g.frames.length) return { ...g, via: 'site', title: e.title || txt(g.title, 80), desc: e.desc || g.desc, category: e.sec, entry: e.url };
      }
      const g = await this.render.galleryEntry({ url: e.url, lines: [e.title, e.sec].filter(Boolean), video: e.video || '', image: e.image || '' }, dir, name);
      return { ...g, via: e.video ? 'video' : 'page', title: g.title || e.title, category: e.sec || g.category, entry: e.url };
    },
    tired(lp, refs) {
      if (!refs.length) return false;
      const seen = arr(lp.hooks).map(words), mine = [];
      let bad = 0;
      for (const c of refs) {
        const w = words(`${c.hook} ${arr(c.take).join(' ')}`);
        if (String(c.hook || '').trim().length < 25 || seen.some((x) => jacc(x, w) >= 0.55) || mine.some((x) => jacc(x, w) >= 0.55)) bad++;
        mine.push(w);
      }
      return bad >= Math.ceil(refs.length / 2);
    },
    async learnDeep(t, lp) {
      const dir = ensureDir(path.join(t.dir, 'refs'));
      lp.refs = lp.refs || [];
      while (!t.stopReq && !lp.finish) {
        const todo = lp.deep.filter((e) => e.state === 'todo');
        if (!todo.length) break;
        await this.learnRest(t, lp);
        const batch = [];
        let imgs = 0;
        for (const e of todo) {
          if (batch.length >= 4 || imgs >= 10 || t.stopReq) break;
          const k = lp.deep.indexOf(e) + 1, total = lp.deep.length;
          this.setNow('curator', t, `открывает ${e.title || hostOf(e.ext || e.url)} · ${lp.deep.filter((x) => x.state !== 'todo').length + batch.length + 1} из ${total}`);
          try {
            const g = await this.studyEntry(e, dir, 'r' + k + '-' + slug(e.title || hostOf(e.ext || e.url), 24));
            if (g.frames.length) { batch.push({ e, g }); imgs += g.via === 'site' ? Math.min(4, g.frames.length) : Math.min(2, g.frames.length); } else e.state = 'fail';
          } catch (er) { e.state = 'fail'; this.log('Не снялся ' + (e.ext || e.url) + ': ' + er.message); }
          this.changed();
        }
        if (!batch.length) continue;
        const lines = [], images = [];
        batch.forEach(({ e, g }, k) => {
          const fr = g.via === 'site' ? g.frames.slice(0, 4) : g.frames.length > 1 ? [g.frames[0], g.frames[g.frames.length - 1]] : g.frames;
          lines.push(`Сайт ${k + 1}: «${g.title || 'без названия'}»${e.sec ? ' · раздел: ' + e.sec : ''}${g.via === 'site' ? ' · настоящий сайт ' + hostOf(g.url) : ' · превью из галереи'}. ${g.desc ? 'Описание: ' + txt(g.desc, 200) + '. ' : ''}${e.note ? 'При пролистывании ты отметил: ' + e.note + '. ' : ''}Кадры по порядку: ${fr.map((f) => f.label || 'кадр превью').join(', ')}. Цвета кадров: ${arr(g.palette).join(' ') || '—'}.${g.anatomy ? '\nЗамеры офиса: ' + this.render.anatomyLine(g.anatomy.desk, g.anatomy.phone, g.anatomy.hover) : ''}`);
          fr.forEach((f) => images.push({ type: 'image/jpeg', data: fs.readFileSync(f.view).toString('base64') }));
        });
        const focus = [...new Set(batch.map(({ e }) => (lp.sections.find((s) => s.name === e.sec) || {}).focus).filter(Boolean))];
        const no = lp.batches + 1;
        const ask = async (fresh) => {
          const r = await this.agent('curator', t, {
            system: P.curatorRefs,
            prompt: [this.notebookTail(t), lp.goal ? 'Твоя цель обучения: ' + lp.goal : '', focus.length ? 'Фокус разделов: ' + focus.join(' / ') : '',
              fresh ? 'Прошлый разбор этой партии повторял уже записанное (одни и те же формулировки). Это новая беседа — начни с чистого листа и посмотри на кадры свежим взглядом: что у каждого сайта своё?' : '',
              'Картинки идут по порядку сайтов, подписи кадров — в списке.', lines.join('\n'), 'В поле n — номер сайта из списка.'].filter(Boolean).join('\n\n'),
            images, cwd: t.dir, tools: [], schema: P.REFS_SCHEMA, maxTurns: 3, maxUsd: 1.5, status: fresh ? `свежий взгляд: партия ${no}` : `разбирает партию ${no}`
          });
          return r.structured || parseJson(r.text) || {};
        };
        let v = await ask(false);
        if (this.tired(lp, arr(v.refs)) && lp.redo < 3) {
          lp.redo++;
          this.log(`Куратор начал повторяться — партия ${no} уходит на свежий взгляд (новая беседа)`);
          const v2 = await ask(true);
          if (arr(v2.refs).length) v = v2;
        }
        const notes = [];
        batch.forEach(({ e, g }, k) => {
          const c = arr(v.refs).find((x) => +x.n === k + 1) || arr(v.refs)[k];
          if (!c) { e.state = 'fail'; return; }
          const title = this.saveRef(g, c);
          if (title) lp.refs.push(title);
          lp.hooks = [...arr(lp.hooks), txt(`${c.hook} ${arr(c.take).join(' ')}`, 240)].slice(-200);
          e.state = 'done';
          notes.push(`- ${g.title || e.title}${e.sec ? ' (' + e.sec + ')' : ''}: ${txt(c.hook, 200)}`);
        });
        lp.batches = no;
        this.notebookAdd(t, `Партия ${no} (изучить)`, [txt(v.note, 700), ...notes].filter(Boolean).join('\n'));
        this.changed();
        await this.checkBrake(t, 'learn');
      }
    }
  };
};
