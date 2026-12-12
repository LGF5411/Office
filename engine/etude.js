'use strict';
// Этюды (0.9): дизайнер повторяет первый экран изученного сайта (ПК 1440 и телефон 390) — учебная копия, в работы не идёт.
// Офис ставит копию рядом с оригиналом и меряет разницу (сходство композиции по зонам, шрифты, поля, ритм, движение),
// критик объясняет, чего не хватает до уровня; второй заход — по его шагам; уроки — на «да» Андрию.
// Подмешивается в Office: Object.assign(Office.prototype, require('./etude')(помощники)).
const fs = require('fs');
const path = require('path');
const P = require('./prompts');
const { slug, ensureDir, stamp } = require('./util');

const txt = (x, n) => String(x == null ? '' : x).trim().slice(0, n);
const arr = (x) => (Array.isArray(x) ? x : []);
const near = (a, b, tol = 0.1) => a != null && b != null && Math.abs(a - b) <= Math.max(2, Math.abs(a) * tol);

module.exports = (H) => {
  const { parseJson, short, plural } = H;
  return {
    addEtude(cardId, from) {
      const c = this.library.list().find((x) => x.id === cardId);
      if (!c) throw new Error('Карточки уже нет');
      if (!c.frames.length) throw new Error('У карточки нет кадров — этюд не из чего делать');
      if (this.S.tasks.some((t) => t.kind === 'etude' && t.src && t.src.card === cardId && !['done', 'stopped'].includes(t.status))) throw new Error('Этюд по этому сайту уже в работе');
      const name = c.title.split(' · ')[0];
      const t = this.newTask('etude', 'Этюд: ' + name, '');
      t.src = { card: cardId, title: name, url: c.link || '', frames: c.frames, data: c.data || '', from: from || null };
      return this.pushTask(t);
    },
    // Этюды, которые посоветовал куратор после обучения
    addEtudes(taskId) {
      const t = this.task(taskId);
      const ids = (t && t.learn && t.learn.etudes) || [];
      if (!ids.length) throw new Error('Куратор не посоветовал этюдов');
      let n = 0;
      for (const id of ids) { try { this.addEtude(id, taskId); n++; } catch (e) { this.log('Этюд не начат: ' + e.message); } }
      if (!n) throw new Error('Этюды по этим сайтам уже в работе или карточек нет');
      return n;
    },

    // Разница замеров оригинала и этюда — числа для критика и для карточки
    etudeDiff(o, d, p) {
      if (!o || !o.desk || !d) return [];
      const a = o.desk, out = [];
      const fam = (x) => (x ? x.fam : '');
      if (a.hero && d.hero) {
        if (!near(a.hero.fs, d.hero.fs)) out.push(`заголовок ${a.hero.fs} → ${d.hero.fs} px`);
        if (fam(a.hero) && fam(d.hero) && fam(a.hero).toLowerCase() !== fam(d.hero).toLowerCase()) out.push(`шрифт заголовка «${fam(a.hero)}» → «${fam(d.hero)}»`);
        if (Math.abs((a.hero.fw || 400) - (d.hero.fw || 400)) >= 200) out.push(`начертание заголовка ${a.hero.fw} → ${d.hero.fw}`);
        if (a.hero.lh && d.hero.lh && Math.abs(a.hero.lh - d.hero.lh) > 0.12) out.push(`межстрочный заголовка ${a.hero.lh} → ${d.hero.lh}`);
      }
      if (a.body && d.body && !near(a.body.fs, d.body.fs, 0.08)) out.push(`текст ${a.body.fs} → ${d.body.fs} px`);
      if (a.edge && d.edge && !near(a.edge.left, d.edge.left, 0.15)) out.push(`поле слева ${a.edge.left} → ${d.edge.left} px`);
      if (o.phone && o.phone.edge && p && p.edge && !near(o.phone.edge.left, p.edge.left, 0.2)) out.push(`поле на телефоне ${o.phone.edge.left} → ${p.edge.left} px`);
      if (o.phone && o.phone.hero && p && p.hero && !near(o.phone.hero.fs, p.hero.fs)) out.push(`заголовок на телефоне ${o.phone.hero.fs} → ${p.hero.fs} px`);
      if (a.measure && d.measure && !near(a.measure, d.measure, 0.15)) out.push(`ширина абзаца ${a.measure} → ${d.measure} px`);
      if (a.scale.length && d.scale.length && a.scale.slice(0, 4).join() !== d.scale.slice(0, 4).join()) out.push(`шкала ${a.scale.slice(0, 4).join(' · ')} → ${d.scale.slice(0, 4).join(' · ')}`);
      if (Math.abs((a.pills || 0) - (d.pills || 0)) >= 20) out.push(`«таблетки» ${a.pills}% → ${d.pills}%`);
      const rad = (x) => (x.radius[0] ? x.radius[0].v : 0);
      if (Math.abs(rad(a) - rad(d)) >= 4) out.push(`основной радиус ${rad(a)} → ${rad(d)} px`);
      if (Math.abs((a.media || 0) - (d.media || 0)) >= 20) out.push(`медиа на первом экране ${a.media}% → ${d.media}%`);
      if ((a.nAnims || 0) > 0 && (d.nAnims || 0) === 0) out.push(`движение: у оригинала ${a.nAnims} анимаций${a.libs.length ? ' (' + a.libs.join(', ') + ')' : ''}, в этюде нет`);
      else if ((a.nAnims || 0) === 0 && (d.nAnims || 0) > 3) out.push(`движение: в этюде ${d.nAnims} анимаций, у оригинала почти нет`);
      if (o.hover && o.hover.length) out.push('наведение у оригинала: ' + o.hover.slice(0, 2).join('; '));
      return out.slice(0, 12);
    },

    async etudeFlow(t) {
      const ws = this.cfg.workspace;
      if (!t.dir) t.dir = ensureDir(path.join(ws, 'tasks', stamp() + '-etyud-' + slug(t.src.title, 30)));
      const inputs = ensureDir(path.join(t.dir, 'inputs')), out = ensureDir(path.join(t.dir, 'out')), renders = ensureDir(path.join(t.dir, 'renders'));
      t.stage = 0;
      if (!t.orig) {
        this.setNow('designer', t, 'смотрит оригинал');
        const fr = t.src.frames.filter((f) => fs.existsSync(f));
        if (!fr.length) throw new Error('Кадры оригинала пропали из библиотеки');
        // первый экран «через 2 с» — уже после анимаций появления: с ним честнее сравнивать готовый этюд
        const desk = fr.find((f) => /-2\.jpg$/.test(f)) || fr.find((f) => /-1\.jpg$/.test(f)) || fr[0], phone = fr.find((f) => /-4\.jpg$/.test(f)) || null;
        const copies = [];
        fs.copyFileSync(desk, path.join(inputs, 'original-1440.jpg'));
        if (phone) fs.copyFileSync(phone, path.join(inputs, 'original-390.jpg'));
        const more = { 1: ['original-start.jpg', 'первый экран сразу после загрузки — начало движения'], 3: ['original-middle.jpg', 'середина страницы'] };
        fr.filter((f) => f !== desk && f !== phone).forEach((f) => { const k = (/-(\d)\.jpg$/.exec(f) || [])[1]; const m = more[k]; if (m) { fs.copyFileSync(f, path.join(inputs, m[0])); copies.push(`${m[0]} — ${m[1]}`); } });
        let anat = null;
        try { anat = t.src.data ? JSON.parse(fs.readFileSync(t.src.data, 'utf8')) : null; } catch (e) { anat = null; }
        t.orig = { desk: path.join(inputs, 'original-1440.jpg'), phone: phone ? path.join(inputs, 'original-390.jpg') : '', anat };
        const card = this.library.list().find((x) => x.id === t.src.card);
        fs.writeFileSync(path.join(t.dir, 'brief.md'), [
          `# Этюд: ${t.src.title}`,
          t.src.url ? 'Оригинал: ' + t.src.url : '',
          'Повтори первый экран (ПК 1440×900) и его вид на телефоне 390 в out/etude.html. Учебная копия — в работы офиса не идёт.',
          anat ? '## Замеры оригинала\n' + this.render.anatomyLine(anat.desk, anat.phone, anat.hover) : '## Замеров нет — опирайся на кадры',
          card ? '## Карточка куратора\n' + card.body.replace(/\n\*\*Замеры офиса:\*\*[^\n]*/, '').slice(0, 2500) : '',
          '## Кадры оригинала\n- inputs/original-1440.jpg — первый экран на ПК (после анимаций появления)' + (phone ? '\n- inputs/original-390.jpg — телефон' : '') + copies.map((n) => '\n- inputs/' + n).join('')
        ].filter(Boolean).join('\n\n'));
        this.changed();
      }
      t.etude = t.etude || { rounds: [] };
      const file = path.join(out, 'etude.html');
      for (let round = t.etude.rounds.length + 1; round <= 2; round++) {
        t.stage = 1;
        const prev = t.etude.rounds[t.etude.rounds.length - 1];
        const img = (f) => ({ type: 'image/jpeg', data: fs.readFileSync(f).toString('base64') });
        await this.agent('designer', t, {
          system: P.etude,
          prompt: prev ? `Второй заход. Критик сравнил этюд с оригиналом (${prev.score}/10): ${prev.summary}\nЧто исправить:\n${prev.fix.map((x, i) => `${i + 1}. ${x}`).join('\n')}${prev.diff.length ? '\nЗамеры (оригинал → этюд): ' + prev.diff.join('; ') : ''}\nИсправь out/etude.html и сделай render.` : 'Продолжай этюд: доведи out/etude.html и сделай render.',
          freshPrompt: 'Новый этюд. Прочитай brief.md, посмотри кадры оригинала (они ниже и в inputs/) и сделай out/etude.html. Потом render — он покажет ПК и телефон.',
          images: prev ? undefined : [t.orig.desk, t.orig.phone].filter(Boolean).map(img),
          sess: 'designer', cwd: t.dir, read: [this.library.root], write: [out],
          tools: ['Read', 'Write', 'Edit', 'Glob', 'Grep'], mcp: await this.tools(t),
          maxTurns: 40, maxUsd: 4, status: prev ? 'исправляет этюд' : 'повторяет первый экран'
        });
        if (!fs.existsSync(file)) throw new Error('Дизайнер не сделал out/etude.html');
        t.stage = 2;
        this.setNow('critic', t, 'ставит этюд рядом с оригиналом');
        const d = await this.render.renderHtml(file, renders, { anatomy: true });
        let ph = null;
        try { ph = await this.render.renderPage(file, renders, `etude-r${round}-390`, { w: 390, h: 844 }, { screens: 1, anatomy: true }); } catch (e) { this.log('Телефон этюда не снялся: ' + e.message); }
        const phoneShot = ph && ph.screens[0];
        const simD = this.render.compareShots(t.orig.desk, d.png), simP = t.orig.phone && phoneShot ? this.render.compareShots(t.orig.phone, phoneShot) : null;
        const diff = this.etudeDiff(t.orig.anat, d.anatomy, ph && ph.anatomy);
        const sims = `Сходство композиции (яркость и цвет по зонам): ПК ${simD ? simD.sim + '%' : '—'}${simD && simD.worst.length ? ', сильнее всего расходится: ' + simD.worst.join(', ') : ''}${simP ? `; телефон ${simP.sim}%${simP.worst.length ? ', расходится: ' + simP.worst.join(', ') : ''}` : ''}.`;
        const images = prev ? [d.view, phoneShot].filter(Boolean).map(img) : [t.orig.desk, d.view, t.orig.phone, phoneShot].filter(Boolean).map(img);
        const r = await this.agent('critic', t, {
          system: P.etudeCritic,
          prompt: prev ? `Второй заход дизайнера. Картинки: этюд 1440, этюд 390 (оригинал — в начале беседы). ${sims}\nЗамеры (оригинал → этюд): ${diff.join('; ') || 'числа близки'}.\nОцени заново: что исправлено, что осталось.`
            : `Этюд по сайту «${t.src.title}». ${sims}\nЗамеры (оригинал → этюд): ${diff.join('; ') || 'числа близки'}.${t.orig.anat ? '\nЗамеры оригинала целиком: ' + this.render.anatomyLine(t.orig.anat.desk, t.orig.anat.phone, t.orig.anat.hover) : ''}`,
          images, sess: 'critic', cwd: t.dir, tools: [], schema: P.ETUDE_SCHEMA, maxTurns: 3, maxUsd: 1.2, status: prev ? 'сравнивает второй заход' : 'сравнивает с оригиналом'
        });
        const v = r.structured || parseJson(r.text) || {};
        const score = Math.max(1, Math.min(10, Math.round(+v.score || 0) || 5));
        t.etude.rounds.push({ round, score, summary: txt(v.summary, 400), gaps: arr(v.gaps).slice(0, 6).map((g) => ({ what: txt(g.what, 120), original: txt(g.original, 200), etude: txt(g.etude, 200), why: txt(g.why, 240) })), fix: arr(v.fix).map((x) => txt(x, 240)).slice(0, 8), lessons: arr(v.lessons).filter((l) => l && l.title).slice(0, 3), sim: simD ? simD.sim : null, simP: simP ? simP.sim : null, worst: simD ? simD.worst : [], diff, desk: d.png, view: d.view, phone: phoneShot || '' });
        t.renders = [{ name: 'Этюд · ПК', png: d.png, view: d.view, thumb: d.thumb, w: d.w, h: d.h }, ...(phoneShot ? [{ name: 'Этюд · Телефон', png: ph.png, view: phoneShot, thumb: ph.thumb, w: ph.w, h: ph.h, tall: ph.h > ph.w * 1.6 }] : [])];
        this.changed();
        if (score >= 8 || !arr(v.fix).length) break;
        await this.checkBrake(t, 'designer');
      }
      await this.etudeSave(t);
    },

    async etudeSave(t) {
      t.stage = 3;
      const R = t.etude.rounds, last = R[R.length - 1], first = R[0];
      if (!last) throw new Error('Этюд не дошёл до сравнения');
      const root = this.library.root, dir = ensureDir(path.join(root, 'etudes', 'assets'));
      const base = slug(t.src.title, 30) + '-' + Date.now().toString(36);
      const pairs = [{ left: t.orig.desk, right: last.view || last.desk, l: 'Оригинал · ПК', r: `Этюд · ПК · ${last.score}/10` }];
      if (t.orig.phone && last.phone) pairs.push({ left: t.orig.phone, right: last.phone, l: 'Оригинал · телефон', r: 'Этюд · телефон', phone: true });
      const comp = path.join(t.dir, 'etude-compare.jpg');
      let thumb = '';
      try {
        if (await this.render.compose(pairs, comp)) {
          fs.copyFileSync(comp, path.join(dir, base + '.jpg'));
          fs.copyFileSync(comp.replace(/\.jpg$/, '.thumb.jpg'), path.join(dir, base + '.thumb.jpg'));
          thumb = `etudes/assets/${base}.thumb.jpg`;
          t.renders = [{ name: 'Оригинал и этюд', png: comp, view: comp, thumb: comp.replace(/\.jpg$/, '.thumb.jpg'), w: 0, h: 0 }, ...(t.renders || [])].slice(0, 3);
        }
      } catch (e) { this.log('Сравнение рядом не собралось: ' + e.message); }
      const frames = [];
      [[t.orig.desk, 'original-1440'], [last.view || last.desk, 'etude-1440'], [t.orig.phone, 'original-390'], [last.phone, 'etude-390']].forEach(([f, n]) => { try { if (f && fs.existsSync(f)) { const to = `etudes/assets/${base}-${n}.jpg`; if (/\.png$/i.test(f)) { const ni = require('electron').nativeImage.createFromPath(f); fs.writeFileSync(path.join(root, to), ni.toJPEG(84)); } else fs.copyFileSync(f, path.join(root, to)); frames.push(to); } } catch (e) { /* без кадра */ } });
      const lessons = [];
      for (const l of [...last.lessons, ...(first !== last ? first.lessons : [])]) if (!lessons.some((x) => x.title.toLowerCase() === String(l.title).toLowerCase())) lessons.push(l);
      const scoreLine = R.length > 1 ? `${first.score} → ${last.score} из 10` : `${last.score} из 10`;
      const simLine = R.map((r) => `${r.sim != null ? 'ПК ' + r.sim + '%' : ''}${r.simP != null ? ', телефон ' + r.simP + '%' : ''}`).filter(Boolean).join(' → ');
      const title = txt(`Этюд: ${t.src.title} · ${scoreLine}`, 80);
      this.library.add('etudes', {
        title,
        body: [
          last.summary,
          simLine ? '**Сходство композиции:** ' + simLine : '',
          last.gaps.length ? '**Чего не хватает до уровня оригинала:**\n' + last.gaps.map((g) => `- ${g.what}: у оригинала ${g.original}; в этюде ${g.etude}. ${g.why}`).join('\n') : '',
          R.length > 1 && first.fix.length ? '**Что дизайнер исправил во втором заходе:**\n' + first.fix.map((x) => '- ' + x).join('\n') : '',
          last.diff.length ? '**Замеры (оригинал → этюд):** ' + last.diff.join('; ') : '',
          lessons.length ? '**Уроки на «да» Андрию:**\n' + lessons.map((l) => '- ' + txt(l.title, 120)).join('\n') : '',
          `Учебная копия — в работы офиса не идёт.${t.src.url ? ' Оригинал: ' + t.src.url : ''}`
        ].filter(Boolean).join('\n\n'),
        tags: ['этюд', 'уровень', t.src.title.toLowerCase().slice(0, 30)], source: 'Этюд', thumb, frames, link: t.src.url || ''
      });
      for (const l of lessons.slice(0, 4)) this.proposeLesson(t, { title: txt(l.title, 90), text: txt(l.text, 600), tags: [...arr(l.tags).map((x) => txt(x, 24)), 'этюд'].slice(0, 5), shelf: 'lessons', who: 'Этюд' });
      t.etude.card = title;
      t.etude.final = last.score;
      t.status = 'done';
      t.doneAt = Date.now();
      this.log(`Этюд «${t.src.title}»: ${scoreLine}${lessons.length ? `, ${lessons.length} ${plural(lessons.length, 'урок', 'урока', 'уроков')} ждут «да»` : ''}`);
      this.toast('layers', `Этюд «${short(t.src.title)}»: ${scoreLine} — на полке «Этюды»`, 'mint');
    }
  };
};
