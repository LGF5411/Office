'use strict';
// Насмотренность и цвет: галереи сайтов → полка «Референсы» (кадры + конспект куратора),
// страницы палитр → «Палитры», отправные точки цвета в бриф, одобренные палитры — в память.
// Подмешивается в Office: Object.assign(Office.prototype, require('./taste')(помощники)).
const fs = require('fs');
const path = require('path');
const P = require('./prompts');
const C = require('./colors');
const { slug, ensureDir } = require('./util');

const txt = (x, n) => String(x == null ? '' : x).trim().slice(0, n);
const arr = (x) => (Array.isArray(x) ? x : []);
const GALLERY_WORDS = /галере|подборк|референс|насмотр/i;
const LEARN_WORDS = /галере|подборк|референс|насмотр|каталог|изуч|отбер|обуч|учи/i;

module.exports = (H) => {
  const { parseJson, short, plural, hostOf } = H;
  return {
    /* ---------- цвет в бриф ---------- */
    colorBrief(t) {
      if (!['design', 'creator', 'site'].includes(t.kind)) return '';
      let offs;
      try { offs = C.offers(this.library.palettes()); } catch (e) { return ''; }
      const learned = this.library.list().filter((c) => ['lessons', 'canon'].includes(c.shelf) && !c.off && c.who !== 'check' && c.tags.some((x) => /цвет|палитр/i.test(x))).slice(0, 4);
      t.palOffers = offs.map((o) => ({ id: o.id || null, name: o.name, colors: o.colors, kind: o.kind }));
      const proj = t.project && this.project ? this.project(t.project) : null;
      const brand = /#[0-9a-f]{6}\b/i.test((t.text || '') + ' ' + (proj ? this.projectNotes(proj) : ''));
      return [
        '## Цвет',
        brand ? 'В брифе или заметках проекта есть цвета бренда — они главные. Отправные точки ниже — только для фона, оттенков и акцентов.'
          : 'Палитру собери сам из одной отправной точки (можно скрестить две). Офис выбрал их случайно и не повторяет недавние:',
        ...offs.map((o, i) => `${i + 1}. ${o.name} — ${C.KIND[o.kind]}: ${o.colors.join(' ')}${o.roles ? ` (${o.roles})` : ''}`),
        'Развивай отправную точку, а не копируй. Цвета ИИ по умолчанию — нельзя (правило Андрия): замеры офиса в ответе render покажут «ИИ-штампы», если они появятся.',
        learned.length ? 'Что офис уже понял о цвете (уроки):\n' + learned.map((c) => `• ${c.title}: ${c.body.replace(/\s+/g, ' ').slice(0, 220)}`).join('\n') : '',
        ''
      ].join('\n');
    },

    // После «да» Андрия: палитра работы — в «наши» палитры, отправная точка — отмечается как использованная
    learnPalette(t) {
      try {
        const r = (t.site && t.site.uiRenders && t.site.uiRenders[0]) || (t.renders || [])[0];
        const f = r && r.facts;
        const cols = arr((f && (f.colors || (f.m && f.m.colors))) || []).filter((c) => c && c.hex);
        if (cols.length < 3) return;
        const main = [];
        for (const c of cols) if (!main.some((m) => C.dE(m, c.hex) < 8)) main.push(c.hex);
        if (main.length < 3) return;
        let best = null;
        for (const o of t.palOffers || []) {
          const d = o.colors.reduce((s, x) => s + Math.min(...main.map((m) => C.dE(m, x))), 0) / o.colors.length;
          if (!best || d < best.d) best = { o, d };
        }
        if (best && best.d < 16 && best.o.id) this.library.paletteUse(best.o.id);
        const ai = C.aiCheck(cols, []);
        const n = this.library.addPalettes([{ name: 'Из «' + short(t.title) + '»', colors: main.slice(0, 6) }], 'наша', { task: t.id, ai: ai.hits.length ? 1 : 0, base: best && best.d < 16 ? best.o.name : '' });
        if (n) this.log(`Палитра «${short(t.title)}» — в наши${best && best.d < 16 ? ` (отправная точка: ${best.o.name})` : ''}`);
      } catch (e) { this.log('Палитру не записал: ' + e.message); }
    },

    /* ---------- источники куратора: палитры и галереи ---------- */
    // Возвращает вложения для обычного гайда; null — если всё уже сделано здесь
    async curateSources(t) {
      if (t.lp) { await this.learnFlow(t, null, null); return null; } // продолжение после тормоза, перерыва или перезапуска
      const rest = [];
      let pal = 0, gallery = null;
      for (const a of t.attachments) {
        if (a.kind !== 'link') { rest.push(a); continue; }
        this.setNow('curator', t, 'смотрит ' + a.name);
        let scan = null;
        try { scan = await this.render.scanSource(a.url); } catch (e) { this.log('Не открылся ' + a.url + ': ' + e.message); }
        if (scan && scan.palettes.length >= 3) {
          const n = this.library.addPalettes(scan.palettes, hostOf(a.url));
          pal += n;
          this.log(`Палитры с ${hostOf(a.url)}: найдено ${scan.palettes.length}, новых ${n}`);
          await this.studyPalettes(t, scan.palettes, hostOf(a.url));
          continue;
        }
        const isBig = (sc) => sc && this.sectionsOf(sc).mode !== 'one' && ((sc.map && sc.map.cards.length >= 6) || sc.entries.length >= 6 || (sc.urls || []).length >= 30);
        // Андрий просит учиться, а каталог не узнан — второй заход (сайт мог долго грузиться или проверять «браузер»)
        if (scan && !isBig(scan) && LEARN_WORDS.test(t.text || '')) { try { this.setNow('curator', t, 'смотрит ' + a.name + ' ещё раз'); scan = await this.render.scanSource(a.url); } catch (e) { /* остаётся первый снимок */ } }
        const videos = scan ? scan.entries.filter((e) => e.video).length : 0;
        const big = isBig(scan);
        if (scan) {
          const sec = this.sectionsOf(scan), cards = Math.max((scan.map && scan.map.cards.length) || 0, scan.entries.length);
          this.log(`Источник ${hostOf(a.url)}: разделов ${sec.mode === 'one' ? 0 : sec.list.length}${sec.mode === 'one' ? '' : ' (' + sec.mode + ')'}, карточек ${cards}, адресов в sitemap ${(scan.urls || []).length}`);
          if (!big && LEARN_WORDS.test(t.text || '')) t.note = `${hostOf(a.url)}: каталог не узнан (разделов ${sec.mode === 'one' ? 0 : sec.list.length}, карточек ${cards}) — снят как обычный сайт`;
        }
        if (scan && !gallery && (big || (scan.entries.length >= 6 && (videos >= 4 || GALLERY_WORDS.test(t.text || ''))))) { gallery = { scan, link: a }; continue; }
        rest.push(a);
      }
      if (pal) this.syncClassics();
      if (gallery) { await this.learnFlow(t, gallery.scan, gallery.link); return null; }
      if (!rest.length && (pal || t.learn)) {
        t.stage = 4; t.status = 'done'; t.doneAt = Date.now();
        this.toast('paint', `Палитр в библиотеке: +${pal}. Куратор сделал выводы — уроки ждут твоего «да»`, 'peach');
        return null;
      }
      if (!rest.length) throw new Error('На странице нет ни палитр, ни галереи сайтов — дай ссылку на сайт или фото');
      return rest;
    },

    // Палитры, которые офис собрал со страницы: куратор сам решает, что в них работает и что заезжено
    async studyPalettes(t, list, host) {
      const lines = list.slice(0, 80).map((p, i) => `${i + 1}. ${p.name || 'без названия'}${p.likes ? ` (${p.likes} лайков)` : ''}: ${p.colors.join(' ')}`).join('\n');
      const v = await this.learnFrom(t, `палитры (${list.length})`, 'Палитры по порядку страницы:\n' + lines + '\n\nВ cliches — точные названия заезженных палитр из списка.', host, true);
      const names = new Set(arr(v && v.cliches).map((x) => String(x).toLowerCase().trim()));
      if (names.size) {
        for (const p of this.library.palettes()) if (names.has(String(p.name).toLowerCase().trim())) p.cliche = 1;
        this.library.savePalettes();
        this.syncClassics();
      }
    },
    // Выводы куратора по материалу → конспект в «Конспекты», шаблоны → кладбище клише, уроки → на «да» Андрию
    async learnFrom(t, what, material, host, palettes = false, plan = '') {
      const have = [...this.library.list().filter((c) => ['lessons', 'recipes', 'canon'].includes(c.shelf)).map((c) => '• ' + c.title),
        ...this.S.decisions.filter((d) => d.kind === 'lesson').map((d) => '• ' + d.title + ' (ждёт «да»)')].join('\n').slice(0, 2400);
      let v = {};
      try {
        const r = await this.agent('curator', t, { system: P.curatorLearn, prompt: [`Материал: ${what} с ${host}.`, material.slice(0, 24000), 'Уже есть в библиотеке:\n' + have].join('\n\n'), cwd: t.dir, tools: [], schema: P.LEARN_SCHEMA, maxTurns: 3, maxUsd: 1, status: 'делает выводы' });
        v = r.structured || parseJson(r.text) || {};
      } catch (e) { this.log('Куратор не сделал выводы: ' + e.message); return {}; }
      const lessons = arr(v.lessons).slice(0, 4).filter((l) => l && l.title);
      const cl = arr(v.cliches).map((x) => txt(x, 140)).filter(Boolean).slice(0, 10);
      if (!palettes && cl.length) this.S.cliches = [...new Set([...(this.S.cliches || []), ...cl])].slice(-40);
      this.library.add('notes', {
        title: txt(`Обучение: ${what} · ${host}`, 80),
        body: [txt(v.summary, 900), plan ? '**План обучения (решил куратор):**\n' + plan : '', arr(v.patterns).length ? '**Закономерности:**\n' + arr(v.patterns).slice(0, 6).map((x) => '- ' + txt(x, 300)).join('\n') : '',
          cl.length ? (palettes ? '**Заезженные палитры** (агенты берут их только как основу вариаций):\n' : '**Шаблоны** (ушли в кладбище клише):\n') + cl.map((x) => '- ' + x).join('\n') : '',
          v.next ? '**Попробовать:** ' + txt(v.next, 400) : '', lessons.length ? '**Уроки на «да» Андрию:**\n' + lessons.map((l) => '- ' + txt(l.title, 120)).join('\n') : ''].filter(Boolean).join('\n\n'),
        tags: ['обучение', palettes ? 'цвет' : 'референсы', host], source: host
      });
      lessons.forEach((l) => this.proposeLesson(t, { title: txt(l.title, 90), text: txt(l.text, 400), tags: [...arr(l.tags).slice(0, 4), palettes ? 'цвет' : 'насмотренность'], shelf: 'lessons', who: 'Куратор' }));
      // куратор советует этюды: названия → карточки с кадрами и замерами
      const norm = (x) => String(x || '').toLowerCase().split(' · ')[0].replace(/[«»"]/g, '').trim();
      const refCards = palettes ? [] : this.library.list().filter((c) => c.shelf === 'refs' && c.frames.length && c.data);
      const etudes = [...new Set(arr(v.etudes).map((x) => { const k = norm(x); const c = k && refCards.find((r) => norm(r.title) === k || norm(r.title).includes(k) || k.includes(norm(r.title))); return c ? c.id : null; }).filter(Boolean))].slice(0, 3);
      t.learn = { summary: txt(v.summary, 600), lessons: lessons.length, cliches: cl.length, what, etudes };
      t.designNote = txt(v.summary, 1200);
      this.changed();
      return v;
    },
    saveRef(g, c) {
      const root = this.library.root;
      ensureDir(path.join(root, 'refs', 'assets'));
      const base = slug(g.title || 'ref', 30) + '-' + Date.now().toString(36);
      const frames = [];
      g.frames.forEach((f, k) => { try { const name = `assets/${base}-${k + 1}.jpg`; fs.copyFileSync(f.view, path.join(root, 'refs', name)); frames.push('refs/' + name); } catch (e) { /* пропал */ } });
      let thumb = '';
      try { const name = `assets/${base}.thumb.jpg`; fs.copyFileSync(g.frames[0].thumb, path.join(root, 'refs', name)); thumb = 'refs/' + name; } catch (e) { /* без превью */ }
      const list = (x) => arr(x).slice(0, 4).map((y) => '- ' + txt(y, 200)).join('\n');
      const topic = txt(c.topic, 40) || txt(g.category, 40);
      let data = '';
      if (g.anatomy) { try { data = `refs/assets/${base}.anatomy.json`; fs.writeFileSync(path.join(root, data), JSON.stringify({ url: g.url, entry: g.entry || '', ...g.anatomy })); } catch (e) { data = ''; } }
      const meas = g.anatomy ? this.render.anatomyLine(g.anatomy.desk, g.anatomy.phone, g.anatomy.hover) : '';
      const body = [
        c.hook ? '**Приём:** ' + txt(c.hook, 300) : '',
        c.composition ? '**Композиция:** ' + txt(c.composition, 300) : '',
        c.type ? '**Шрифт:** ' + txt(c.type, 240) : '',
        c.motion ? '**Движение:** ' + txt(c.motion, 300) : '',
        c.color ? '**Цвет:** ' + txt(c.color, 240) : '',
        c.recipe ? '**Рецепт уровня:** ' + txt(c.recipe, 700) : '',
        meas ? '**Замеры офиса:** ' + txt(meas, 1400) : '',
        arr(c.take).length ? '**Взять:**\n' + list(c.take) : '',
        arr(c.avoid).length ? '**Не копировать:**\n' + list(c.avoid) : '',
        `Источник: ${g.url}${g.entry && g.entry !== g.url ? ' (из каталога ' + g.entry + ')' : ''}${g.category ? ' · ' + g.category : ''}`
      ].filter(Boolean).join('\n\n');
      const title = txt(`${g.title || 'Сайт'}${topic ? ' · ' + topic : ''}`, 80);
      this.library.add('refs', {
        title, body,
        tags: [...new Set([...arr(c.tags).map((x) => txt(x, 30)), topic, 'референс', g.via === 'site' ? 'сайт целиком' : 'первый экран'].filter(Boolean))].slice(0, 8),
        source: hostOf(g.url), palette: arr(g.palette).slice(0, 5), thumb, frames, data, link: g.url || ''
      });
      return title;
    },

    /* ---------- палитры: действия из библиотеки ---------- */
    palToggle(id) { const p = this.library.palettes().find((x) => x.id === id); if (!p) throw new Error('Палитры уже нет'); this.library.paletteSet(id, { off: !p.off }); this.changed(); return !p.off; },
    palDelete(id) { this.library.paletteRemove(id); this.syncClassics(); this.changed(); return true; },
    // Кнопка «Собрать тренды coolors» — та же задача куратору, что и ссылка в «В библиотеку»: соберёт и сделает выводы
    palRefresh(url = 'https://coolors.co/palettes/trending') {
      return this.addTask({ text: 'Палитры: тренды coolors — собери и сделай выводы о цвете', mode: 'guide', attachments: [{ kind: 'link', url, name: hostOf(url) }] });
    },
    palettesSnap() {
      try {
        return this.library.palettes().map((p) => ({ id: p.id, name: p.name, colors: p.colors, source: p.source || '', likes: p.likes || 0, off: !!p.off, used: p.used || 0, classic: (p.likes || 0) >= C.CLASSIC_LIKES, ai: !C.clean(p.colors), ours: p.source === 'наша', base: p.base || '' }));
      } catch (e) { return []; }
    }
  };
};
