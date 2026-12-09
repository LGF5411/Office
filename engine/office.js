'use strict';
// Офис: очередь задач, этапы, агенты, решения, ночная смена, бюджет.
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { pathToFileURL } = require('url');
const { unzipSync } = require('fflate');
const { slug, ensureDir, hhmm, stamp, uid, inside, copyInto } = require('./util');
const P = require('./prompts');

const IMG = /\.(png|jpe?g|webp|gif)$/i;
const HARD = ['abort', 'auth', 'limit'];
const short = (s, n = 40) => (String(s).length > n ? String(s).slice(0, n - 1) + '…' : String(s));
const fileUrl = (p) => (p ? pathToFileURL(p).href : '');
const hostOf = (u) => { try { return new URL(/^https?:/i.test(u) ? u : 'https://' + u).hostname.replace(/^www\./, ''); } catch (e) { return String(u).slice(0, 40); } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
function parseJson(text) {
  const m = /\{[\s\S]*\}/.exec(String(text || ''));
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch (e) { return null; }
}

function unzipTo(file, dest) {
  const buf = fs.readFileSync(file);
  if (buf.length > 300 * 1048576) throw new Error('архив больше 300 МБ');
  let total = 0, count = 0;
  const files = unzipSync(new Uint8Array(buf), {
    filter: (f) => {
      if (count >= 1500 || f.originalSize > 100 * 1048576 || total + f.originalSize > 600 * 1048576) return false;
      total += f.originalSize; count++;
      return true;
    }
  });
  ensureDir(dest);
  let n = 0;
  for (const [name, data] of Object.entries(files)) {
    const clean = name.replace(/\\/g, '/').split('/').filter((p) => p && p !== '.' && p !== '..').join('/');
    if (!clean || name.endsWith('/') || /(^|\/)__MACOSX(\/|$)/.test(clean)) continue;
    const out = path.join(dest, clean);
    if (!inside(out, dest)) continue;
    ensureDir(path.dirname(out));
    fs.writeFileSync(out, data);
    n++;
  }
  return n;
}

function copyTree(src, dest, lim = { files: 300, bytes: 300 * 1048576 }) {
  let files = 0, bytes = 0;
  const walk = (s, d) => {
    for (const e of fs.readdirSync(s, { withFileTypes: true })) {
      if (files >= lim.files || bytes >= lim.bytes) return;
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const sp = path.join(s, e.name), dp = path.join(d, e.name);
      if (e.isDirectory()) { ensureDir(dp); walk(sp, dp); } else if (e.isFile()) {
        const size = fs.statSync(sp).size;
        if (bytes + size > lim.bytes) continue;
        fs.copyFileSync(sp, dp); files++; bytes += size;
      }
    }
  };
  ensureDir(dest);
  walk(src, dest);
  return files;
}

function listFiles(dir, max = 60) {
  const out = [];
  const walk = (d) => {
    let list = [];
    try { list = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const e of list) {
      if (out.length >= max) return;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else out.push(p);
    }
  };
  walk(dir);
  return out;
}

class Office extends EventEmitter {
  constructor({ store, claude, render, ui, Library, version }) {
    super();
    Object.assign(this, { store, claude, render, ui, Library, version });
    this.runs = new Map();
    this.pending = new Map();
    this.agents = {};
    this.current = null;
    this.running = false;
    this.pause = null;
    this.conn = { ok: false, checking: true, email: '', plan: '', source: '', error: '' };
    this.update = { state: 'idle' };
    this.open();
    this.nightTimer = setInterval(() => this.tickNight(), 60000);
  }

  get S() { return this.store.state; }
  get cfg() { return this.store.config; }

  open() {
    const ws = this.cfg.workspace;
    ensureDir(path.join(ws, 'tasks'));
    this.store.loadState();
    this.library = new this.Library(path.join(ws, 'library'));
    this.library.seedIfEmpty();
    ensureDir(path.join(ws, 'library', 'archive', 'assets'));
  }

  /* ---------- служебное ---------- */
  task(id) { return this.S.tasks.find((t) => t.id === id); }
  changed() {
    this.store.save();
    clearTimeout(this.emitT);
    this.emitT = setTimeout(() => this.emit('state'), 120);
  }
  log(text) {
    this.S.log.unshift(hhmm() + ' · ' + text);
    if (this.S.log.length > 80) this.S.log.length = 80;
    this.changed();
  }
  toast(icon, text, tone) { this.emit('toast', { icon, text, tone }); }
  setNow(role, t, text) {
    this.agents[role] = text ? { text, taskId: t ? t.id : null, title: t ? t.title : '' } : null;
    if (t) t.now = text ? { who: role, text } : null;
    this.changed();
  }
  account(t, r) {
    if (!r) return;
    this.store.weekRoll();
    this.S.stats.tokens += r.weighted || 0;
    this.S.stats.cost += r.cost || 0;
    if (t) { t.tokens = (t.tokens || 0) + (r.weighted || 0); t.cost = (t.cost || 0) + (r.cost || 0); }
    this.changed();
  }
  addDecision(d) {
    const dec = { id: uid('d'), created: Date.now(), morning: this.S.night.on || undefined, thumbs: [], data: {}, ...d };
    this.S.decisions.push(dec);
    this.changed();
    return dec;
  }
  dropDecisions(taskId, kinds) {
    for (const d of this.S.decisions.filter((x) => x.taskId === taskId && (!kinds || kinds.includes(x.kind)))) {
      const res = this.pending.get(d.id);
      if (res) { this.pending.delete(d.id); res({ denied: 'Задача остановлена.' }); }
    }
    this.S.decisions = this.S.decisions.filter((x) => !(x.taskId === taskId && (!kinds || kinds.includes(x.kind))));
  }
  thumbs(t) { return (t.renders || []).slice(0, 8).map((r) => ({ name: r.name, path: r.thumb, full: r.png, w: r.w, h: r.h })); }

  snapshot() {
    const S = this.S, cfg = this.cfg;
    const pubThumb = (x) => ({ name: x.name, w: x.w, h: x.h, url: fileUrl(x.path), full: x.full });
    return {
      version: this.version,
      workspace: cfg.workspace,
      conn: this.conn, pause: this.pause, update: this.update,
      config: { models: cfg.models, weeklyBudget: cfg.weeklyBudget, attempts: cfg.attempts, night: cfg.night, hasKey: !!cfg.key },
      current: this.current,
      tasks: S.tasks.slice(-40).map((t) => ({
        id: t.id, kind: t.kind, title: t.title, status: t.status, stage: t.stage, attempt: t.attempt, created: t.created,
        now: t.now || null, error: t.error || '', tokens: t.tokens || 0, dir: t.dir || '', chief: t.chiefUsed || 0,
        renders: (t.renders || []).map((r) => ({ name: r.name, w: r.w, h: r.h, url: fileUrl(r.thumb), full: r.png })),
        review: t.reviews && t.reviews.length ? t.reviews[t.reviews.length - 1] : null
      })),
      decisions: S.decisions.map((d) => ({ ...d, thumbs: (d.thumbs || []).map(pubThumb) })),
      library: this.library.list().map((c) => ({ id: c.id, file: c.file, shelf: c.shelf, title: c.title, tags: c.tags, source: c.source, created: c.created, palette: c.palette, fonts: c.fonts, used: c.used, excerpt: c.excerpt, thumb: fileUrl(c.thumb) })),
      stats: { ...S.stats, budget: cfg.weeklyBudget * 1000 },
      night: { ...S.night, until: cfg.night.until },
      agents: this.agents,
      log: S.log.slice(0, 30),
      access: S.access.slice(0, 12)
    };
  }

  /* ---------- подключение ---------- */
  async checkConn() {
    this.conn = { ...this.conn, checking: true, error: '' };
    this.changed();
    try { this.conn = { ...(await this.claude.check(this.store.getKey())), checking: false }; } catch (e) { this.conn = { ok: false, checking: false, error: e.message }; }
    this.changed();
    if (this.conn.ok) this.kick();
    return this.conn;
  }

  /* ---------- агент ---------- */
  async agent(role, t, opts) {
    const model = opts.model || this.cfg.models[role] || 'sonnet';
    if (t && (t.stopReq || (t.sos && ['designer', 'critic'].includes(role)))) throw Object.assign(new Error('Остановлено'), { code: 'abort' });
    const ac = new AbortController();
    const id = uid('r');
    this.runs.set(id, { role, taskId: t ? t.id : null, ac });
    this.setNow(role, t, opts.status || 'начинает');
    try {
      const r = await this.claude.run({
        ...opts, model, key: this.store.getKey(), signal: ac.signal,
        onEvent: (e) => { if (e.kind === 'tool') this.setNow(role, t, e.text); }
      });
      this.account(t, r);
      return r;
    } catch (e) {
      if (e.partial) this.account(t, e.partial);
      const next = { fable: 'opus', opus: 'sonnet' }[model];
      if (e.code === 'model' && next) {
        this.log(`Модель ${model} недоступна — ${role} работает на ${next}`);
        return this.agent(role, t, { ...opts, model: next });
      }
      if (e.code === 'auth') { this.conn = { ...this.conn, ok: false, error: '' }; }
      throw e;
    } finally {
      this.runs.delete(id);
      this.setNow(role, t, null);
    }
  }
  abortTask(taskId, roles) {
    for (const r of this.runs.values()) if (r.taskId === taskId && (!roles || roles.includes(r.role))) r.ac.abort();
  }

  /* ---------- очередь ---------- */
  kick() { if (!this.running) setImmediate(() => this.loop().catch((e) => this.log('Сбой офиса: ' + e.message))); }
  blocked() {
    if (!this.conn.ok) return { reason: 'auth' };
    this.store.weekRoll();
    if (this.S.stats.tokens >= this.cfg.weeklyBudget * 1000) return { reason: 'budget' };
    if (this.pause && this.pause.reason === 'limit' && Date.now() < this.pause.until) return this.pause;
    if (this.S.night.on && this.S.night.done >= this.cfg.night.tasks) return { reason: 'night' };
    return null;
  }
  async loop() {
    if (this.running) return;
    this.running = true;
    try {
      for (;;) {
        const next = this.S.tasks.filter((t) => t.status === 'queued').sort((a, b) => (a.queuedAt || 0) - (b.queuedAt || 0))[0];
        const b = next ? this.blocked() : null;
        this.pause = b;
        if (!next || b) break;
        await this.process(next);
      }
    } finally {
      this.running = false;
      this.changed();
    }
  }

  async process(t) {
    this.current = t.id;
    t.status = 'working';
    t.error = '';
    this.changed();
    try {
      if (t.kind === 'guide') await this.curate(t);
      else await this.designFlow(t);
    } catch (e) {
      this.onTaskError(t, e);
    } finally {
      this.current = null;
      t.now = null;
      t.stopReq = false;
      this.changed();
    }
  }

  onTaskError(t, e) {
    this.dropDecisions(t.id, ['pc']);
    if (e.code === 'abort') { t.status = this.closing ? 'queued' : 'stopped'; if (!this.closing) this.log('Остановлено: ' + t.title); return; }
    if (e.code === 'auth') {
      t.status = 'queued';
      this.toast('alert', 'Claude не подключён — войди в настройках', 'peach');
      return;
    }
    if (e.code === 'limit') {
      t.status = 'queued';
      this.pause = { reason: 'limit', until: e.until };
      clearTimeout(this.limitT);
      this.limitT = setTimeout(() => this.kick(), Math.max(60000, e.until - Date.now() + 5000));
      this.log('Лимит Claude исчерпан — продолжу в ' + hhmm(new Date(e.until)));
      return;
    }
    t.status = 'waiting';
    t.error = e.message;
    this.log('Сбой в «' + short(t.title) + '»: ' + e.message);
    this.addDecision({ kind: 'help', taskId: t.id, title: 'Сбой: ' + short(t.title), text: e.message, thumbs: this.thumbs(t), data: { failed: true } });
  }

  /* ---------- задачи ---------- */
  addTask({ text, mode, attachments = [], picks = [] }) {
    text = String(text || '').trim().slice(0, 8000);
    const atts = [];
    for (const a of attachments.slice(0, 40)) {
      if (a.kind === 'link' && /^https?:\/\/\S+$/i.test(a.url || '')) atts.push({ kind: 'link', url: a.url, name: hostOf(a.url) });
      else if (a.path && fs.existsSync(a.path) && fs.statSync(a.path).isFile()) atts.push({ kind: a.kind || 'file', path: a.path, name: path.basename(a.path), size: fs.statSync(a.path).size });
    }
    for (const u of text.match(/https?:\/\/[^\s<>"')]+/g) || []) if (!atts.some((a) => a.url === u)) atts.push({ kind: 'link', url: u, name: hostOf(u) });
    if (!text && !atts.length) throw new Error('Опиши задачу или прикрепи файлы');
    const kind = mode === 'guide' ? 'guide' : 'design';
    const firstLine = text.replace(/https?:\/\/\S+/g, '').split('\n').map((s) => s.trim()).find(Boolean) || '';
    const link = atts.find((a) => a.kind === 'link');
    const title = (firstLine || (kind === 'guide' ? 'Гайд: ' + (link ? link.name : 'фото') : 'Новая задача')).slice(0, 70);
    const t = {
      id: uid('t'), kind, title, text, created: Date.now(), queuedAt: Date.now(), status: 'queued', stage: 0, attempt: 1,
      attachments: atts, picks: picks.filter((p) => typeof p === 'string').slice(0, 10), feedback: [], reviews: [], renders: [], tokens: 0, cost: 0
    };
    this.S.tasks.push(t);
    if (this.S.tasks.length > 200) this.S.tasks.splice(0, this.S.tasks.length - 200);
    this.log((kind === 'guide' ? 'Куратору: ' : 'Новая задача: ') + title);
    this.changed();
    this.kick();
    return t.id;
  }

  requeue(t, front) {
    t.status = 'queued';
    t.queuedAt = front ? 1 : Date.now();
    t.error = '';
    this.changed();
    this.kick();
  }

  stop(id) {
    const t = this.task(id);
    if (!t) return;
    if (t.status === 'working') { t.stopReq = true; this.abortTask(id); } else if (['queued', 'waiting', 'approval'].includes(t.status)) {
      t.status = 'stopped';
      this.dropDecisions(id);
    }
    this.changed();
  }
  resume(id) {
    const t = this.task(id);
    if (t && ['stopped', 'waiting'].includes(t.status)) { this.dropDecisions(id); this.requeue(t, false); }
  }
  remove(id) {
    const t = this.task(id);
    if (!t || t.status === 'working') return;
    this.dropDecisions(id);
    this.S.tasks = this.S.tasks.filter((x) => x.id !== id);
    this.changed();
  }
  sos(id) {
    const t = this.task(id || this.current) || [...this.S.tasks].reverse().find((x) => x.kind === 'design' && ['waiting', 'approval'].includes(x.status));
    if (!t || t.kind !== 'design') throw new Error('Сейчас нет задачи, которую можно отдать главному');
    if (this.S.night.on && this.S.night.chief >= this.cfg.night.chief) throw new Error('Ночной лимит главного исчерпан');
    t.sos = true;
    if (t.status === 'working') this.abortTask(t.id, ['designer', 'critic']);
    else { this.dropDecisions(t.id); this.requeue(t, true); }
    this.toast('crown', 'Главный идёт: ' + short(t.title), 'peach');
    this.changed();
  }

  /* ---------- дизайн ---------- */
  async designFlow(t) {
    if (!t.prepared) { t.stage = 0; await this.prepare(t); t.prepared = true; }
    for (;;) {
      if (t.sos) {
        t.sos = false;
        if (await this.chief(t, 'Андрий нажал SOS')) break;
        return this.askHelp(t);
      }
      t.stage = 1;
      this.changed();
      try { await this.designer(t); } catch (e) {
        if (e.code === 'abort' && t.sos && !t.stopReq) continue;
        if (!['turns', 'budget'].includes(e.code)) throw e;
        this.log('Дизайнер не уложился в лимит шагов — смотрим, что успел');
      }
      await this.renderAll(t);
      t.stage = 2;
      this.changed();
      let v;
      try { v = await this.critic(t); } catch (e) {
        if (e.code === 'abort' && t.sos && !t.stopReq) continue;
        if (HARD.includes(e.code)) throw e;
        v = { pass: true, score: 0, summary: 'Критик не ответил (' + e.message + ') — посмотри сам', issues: [], skipped: true };
      }
      t.reviews.push({ attempt: t.attempt, ...v, at: Date.now() });
      if (v.pass) break;
      this.S.stats.repeats++;
      if (t.attempt >= this.cfg.attempts) {
        if (await this.chief(t, t.attempt + ' ' + plural(t.attempt, 'попытка', 'попытки', 'попыток') + ' не прошли проверку')) break;
        return this.askHelp(t);
      }
      t.attempt++;
      this.log(`Критик вернул «${short(t.title)}» на правку (${v.score}/10)`);
    }
    this.askApproval(t);
  }

  async prepare(t) {
    const ws = this.cfg.workspace;
    let dir = path.join(ws, 'tasks', stamp() + '-' + slug(t.title)), i = 2;
    while (fs.existsSync(dir)) dir = path.join(ws, 'tasks', stamp() + '-' + slug(t.title) + '-' + (i++));
    t.dir = dir;
    const inputs = ensureDir(path.join(dir, 'inputs'));
    ensureDir(path.join(dir, 'out'));
    ensureDir(path.join(dir, 'renders'));
    this.setNow('designer', t, 'читает бриф');
    const notes = [];
    for (const a of t.attachments.filter((x) => x.kind !== 'link')) {
      try {
        if (/\.zip$/i.test(a.path)) notes.push(`архив ${a.name}: распаковано ${unzipTo(a.path, path.join(inputs, slug(path.basename(a.path, '.zip'))))} файлов`);
        else copyInto(a.path, inputs);
        if (/\.(rar|7z|tar|gz)$/i.test(a.path)) notes.push(`архив ${a.name} не распакован (умею только zip) — лежит как есть`);
      } catch (e) { notes.push(`не удалось взять ${a.name}: ${e.message}`); }
    }
    const refs = [];
    for (const a of t.attachments.filter((x) => x.kind === 'link').slice(0, 4)) {
      this.setNow('designer', t, 'открывает ' + a.name);
      try { refs.push(await this.render.captureSite(a.url, path.join(inputs, 'refs'), slug(a.name))); } catch (e) { notes.push(`сайт ${a.url} не открылся: ${e.message}`); }
    }
    const all = this.library.list();
    const picked = t.picks.map((id) => all.find((c) => c.id === id)).filter(Boolean);
    const found = this.library.search(t.text, 5, ['guides', 'lessons', 'recipes', 'refs', 'notes']).filter((c) => !picked.includes(c));
    t.usedCards = [...picked, ...found].map((c) => c.id);
    const rel = (p) => path.relative(dir, p).replace(/\\/g, '/');
    const files = listFiles(inputs).filter((p) => !inside(p, path.join(inputs, 'refs')));
    const brief = [
      '# Задача', t.text || '(без текста — смотри входные файлы)', '',
      '## Входные файлы', files.length ? files.map((p) => '- ' + rel(p)).join('\n') : '- нет', '',
      refs.length ? '## Сайты-референсы\n' + refs.map((r) => `- ${r.url} — «${r.title || ''}»; палитра: ${r.palette.map((c) => c.hex + ' ' + c.share + '%').join(', ')}; шрифты: ${r.fonts.map((f) => f[0] + ' ' + f[1]).join(', ')}; снимки: ${r.shots.map((s) => rel(s.view)).join(', ')}`).join('\n') + '\n' : '',
      picked.length ? '## Андрий выбрал из библиотеки\n' + picked.map((c) => this.library.cardText(c)).join('\n\n') + '\n' : '',
      found.length ? '## Похожее из библиотеки\n' + found.map((c) => this.library.cardText(c, 400)).join('\n\n') + '\n' : '',
      notes.length ? '## Пометки офиса\n' + notes.map((n) => '- ' + n).join('\n') : ''
    ].filter((x) => x !== '').join('\n');
    fs.writeFileSync(path.join(dir, 'brief.md'), brief, 'utf8');
    if (t.usedCards.length) this.library.bump(t.usedCards);
  }

  tools(t) {
    const text = (s) => ({ content: [{ type: 'text', text: s }] });
    return this.claude.mcpServer((z) => [
      ['render', 'Сделать PNG из макета out/<файл>.html и показать снимок. Вызывай после каждого изменения макета.',
        { file: z.string().describe('имя файла в out/, например banner-1080x1080.html') },
        async ({ file }) => {
          const f = path.join(t.dir, 'out', path.basename(String(file)));
          if (!fs.existsSync(f)) return text('Нет файла out/' + path.basename(String(file)));
          try {
            const r = await this.render.renderHtml(f, path.join(t.dir, 'renders'));
            return { content: [{ type: 'text', text: `Снимок renders/${path.basename(r.png)} (${r.w}×${r.h})` }, { type: 'image', data: fs.readFileSync(r.view).toString('base64'), mimeType: 'image/jpeg' }] };
          } catch (e) { return text('Не получилось снять: ' + e.message); }
        }],
      ['library_search', 'Найти в библиотеке офиса гайды, уроки, рецепты и референсы по словам. Используй, когда нет идей или нужен пример.',
        { query: z.string() },
        async ({ query }) => {
          const found = this.library.search(query, 5);
          if (found.length) this.library.bump(found.map((c) => c.id));
          return text(found.length ? found.map((c) => this.library.cardText(c, 600)).join('\n\n') : 'Ничего не нашлось.');
        }],
      ['request_files', 'Попросить у Андрия файлы с его компьютера (логотип, фото, исходники). Он выберет их сам, копии лягут в inputs/pc/. Проси, только когда без них никак.',
        { why: z.string().describe('коротко: что нужно и зачем'), folder: z.boolean().optional().describe('нужна целая папка') },
        async ({ why, folder }) => {
          const res = await this.requestFiles(t, String(why || ''), !!folder);
          return text(res.denied || 'Андрий дал файлы:\n' + res.files.join('\n'));
        }]
    ]);
  }

  requestFiles(t, why, folder) {
    if (this.S.night.on) return Promise.resolve({ denied: 'Ночная смена: доступ к ПК закрыт до утра. Работай с тем, что есть.' });
    const d = this.addDecision({ kind: 'pc', taskId: t.id, title: (folder ? 'Папка с ПК' : 'Файлы с ПК') + ' для «' + short(t.title) + '»', text: why, data: { folder } });
    this.toast('monitor', 'Агент просит файлы с ПК', 'sky');
    this.setNow('designer', t, 'ждёт файлы с ПК');
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(d.id);
        this.S.decisions = this.S.decisions.filter((x) => x.id !== d.id);
        this.changed();
        resolve({ denied: 'Андрий не ответил за 30 минут — продолжай без этих файлов.' });
      }, 30 * 60000);
      this.pending.set(d.id, (res) => { clearTimeout(timer); resolve(res); });
    });
  }

  async designer(t) {
    const last = t.reviews[t.reviews.length - 1];
    const fresh = !last && !t.feedback.length;
    const parts = [fresh ? 'Новая задача. Прочитай brief.md и сделай макеты в out/.' : `Попытка ${t.attempt}. Исправь макеты в out/ — не переделывай с нуля без нужды.`];
    if (last && !last.pass) parts.push(`Замечания критика (${last.score}/10): ${last.summary}\n` + (last.issues || []).map((i) => `- ${i.file}: ${i.problem} → ${i.fix}`).join('\n'));
    if (t.feedback.length) parts.push('Андрий сказал: «' + t.feedback[t.feedback.length - 1] + '»');
    const r = await this.agent('designer', t, {
      system: P.designer(this.library.canonText()), prompt: parts.join('\n\n'), cwd: t.dir,
      read: [this.library.root], write: [path.join(t.dir, 'out')],
      tools: ['Read', 'Write', 'Edit', 'Glob', 'Grep'], mcp: await this.tools(t),
      maxTurns: 45, maxUsd: 5, status: fresh ? 'читает бриф' : 'исправляет'
    });
    t.designNote = String(r.text || '').slice(0, 1200);
  }

  async renderAll(t) {
    const out = path.join(t.dir, 'out');
    let names = [];
    try { names = fs.readdirSync(out).filter((n) => /\.html?$/i.test(n) && !n.startsWith('_')).sort().slice(0, 12); } catch (e) { /* пусто */ }
    this.setNow('designer', t, 'снимает макеты');
    const renders = [];
    for (const n of names) {
      try { renders.push({ name: n.replace(/\.html?$/i, ''), ...(await this.render.renderHtml(path.join(out, n), path.join(t.dir, 'renders'))) }); } catch (e) { this.log('Не снялся макет ' + n + ': ' + e.message); }
    }
    t.renders = renders;
    this.setNow('designer', t, null);
  }

  async critic(t) {
    const files = t.renders || [];
    if (!files.length) return { pass: false, score: 0, summary: 'В out/ нет ни одного макета — дизайнер ничего не сохранил.', issues: [{ file: 'out/', problem: 'нет макетов', fix: 'Сохрани макеты как out/<имя>.html с meta office-size' }] };
    const images = files.slice(0, 6).map((r) => ({ type: 'image/jpeg', data: fs.readFileSync(r.view).toString('base64') }));
    const lessons = this.library.search(t.text, 6, ['lessons']).map((c) => `• ${c.title}: ${c.body.slice(0, 200)}`).join('\n');
    const prompt = [
      'Задача: ' + (t.text || t.title),
      t.feedback.length ? 'Андрий просил: ' + t.feedback.join(' / ') : '',
      'Макеты по порядку картинок: ' + files.slice(0, 6).map((r, i) => `${i + 1}) ${r.name} ${r.w}×${r.h}`).join('; '),
      'Канон:\n' + this.library.canonText(2000),
      lessons ? 'Уроки:\n' + lessons : ''
    ].filter(Boolean).join('\n\n');
    const r = await this.agent('critic', t, { system: P.critic, prompt, images, cwd: t.dir, tools: [], schema: P.CRITIC_SCHEMA, maxTurns: 4, maxUsd: 1.5, status: 'проверяет по канону' });
    const v = r.structured || parseJson(r.text) || {};
    const score = clamp(Math.round(+v.score || 0), 0, 10);
    return {
      pass: !!v.pass && score >= 7, score,
      summary: String(v.summary || 'без пояснений').slice(0, 500),
      issues: (Array.isArray(v.issues) ? v.issues : []).slice(0, 8).map((i) => ({ file: String(i.file || ''), problem: String(i.problem || ''), fix: String(i.fix || '') }))
    };
  }

  async chief(t, reason) {
    const S = this.S;
    if (S.night.on && S.night.chief >= this.cfg.night.chief) { this.log('Ночной лимит главного исчерпан — «' + short(t.title) + '» ждёт утра'); return false; }
    S.stats.chief++;
    if (S.night.on) S.night.chief++;
    t.chiefUsed = (t.chiefUsed || 0) + 1;
    this.log('Главный взял «' + short(t.title) + '»: ' + reason);
    t.stage = 1;
    const last = t.reviews[t.reviews.length - 1];
    const history = t.reviews.map((v) => `- попытка ${v.attempt} (${v.score}/10): ${v.summary}`).join('\n');
    let r;
    try {
      r = await this.agent('chief', t, {
        system: P.chief(this.library.canonText()),
        prompt: [`Почему позвали: ${reason}.`, history ? 'История проверок:\n' + history : '', last && last.issues && last.issues.length ? 'Последние замечания:\n' + last.issues.map((i) => `- ${i.file}: ${i.problem} → ${i.fix}`).join('\n') : '', t.feedback.length ? 'Андрий сказал: «' + t.feedback.join(' / ') + '»' : ''].filter(Boolean).join('\n\n'),
        cwd: t.dir, read: [this.library.root], write: [path.join(t.dir, 'out')],
        tools: ['Read', 'Write', 'Edit', 'Glob', 'Grep'], mcp: await this.tools(t), maxTurns: 50, maxUsd: 8, status: 'разбирает дело'
      });
    } catch (e) {
      if (HARD.includes(e.code)) throw e;
      this.log('Главный не справился: ' + e.message);
      return false;
    }
    t.chiefNote = String(r.text || '').slice(0, 1500);
    await this.renderAll(t);
    t.stage = 2;
    let v;
    try { v = await this.critic(t); } catch (e) {
      if (HARD.includes(e.code)) throw e;
      v = { pass: true, score: 0, summary: 'Критик не ответил — посмотри сам', issues: [], skipped: true };
    }
    t.reviews.push({ attempt: t.attempt, by: 'chief', ...v, at: Date.now() });
    const lesson = /Урок:\s*(.+)/i.exec(t.chiefNote);
    if (lesson) this.proposeLesson(t, { title: lesson[1].trim().slice(0, 90), text: lesson[1].trim(), shelf: 'lessons', tags: [], who: 'Главный' });
    return v.pass;
  }

  askHelp(t) {
    t.status = 'waiting';
    const last = t.reviews[t.reviews.length - 1];
    const text = [last ? `Критик (${last.score}/10): ${last.summary}` : '', t.chiefNote ? 'Главный: ' + t.chiefNote.split('\n').filter(Boolean).slice(0, 3).join(' ') : ''].filter(Boolean).join('\n');
    this.addDecision({ kind: 'help', taskId: t.id, title: 'Нужна подсказка: ' + short(t.title), text, thumbs: this.thumbs(t) });
    if (this.S.night.on) this.S.night.done++;
    this.toast('alert', this.S.night.on ? 'Задача ждёт утра: нужна подсказка' : 'Нужна твоя подсказка', 'peach');
  }

  askApproval(t) {
    t.status = 'approval';
    t.stage = 3;
    const last = t.reviews[t.reviews.length - 1];
    const text = [last ? (last.skipped ? last.summary : `Критик: ${last.score}/10 — ${last.summary}`) : '', t.designNote || ''].filter(Boolean).join('\n');
    this.addDecision({ kind: 'result', taskId: t.id, title: 'Принять работу: ' + short(t.title), text, thumbs: this.thumbs(t) });
    if (this.S.night.on) this.S.night.done++;
    this.log('Готово к проверке: ' + t.title);
    this.toast('check', this.S.night.on ? 'Работа готова — решишь утром' : 'Работа готова — нужен твой взгляд', 'mint');
  }

  async deliver(t) {
    t.stage = 4;
    this.changed();
    const res = ensureDir(path.join(t.dir, 'result'));
    for (const r of t.renders || []) { try { fs.copyFileSync(r.png, path.join(res, path.basename(r.png))); } catch (e) { /* файл мог пропасть */ } }
    t.status = 'done';
    t.doneAt = Date.now();
    this.S.stats.done++;
    let thumb = '';
    const first = (t.renders || [])[0];
    if (first) {
      try {
        const name = 'assets/' + slug(t.title) + '-' + Date.now().toString(36) + '.jpg';
        fs.copyFileSync(first.thumb, path.join(this.library.root, 'archive', name));
        thumb = 'archive/' + name;
      } catch (e) { /* без превью */ }
    }
    this.library.add('archive', { title: t.title, body: `Сдано ${new Date().toLocaleDateString('ru-RU')}. Файлы: ${res}\n\n${(t.text || '').slice(0, 600)}`, tags: ['сдано'], source: 'офис', thumb });
    this.log('Сдано: ' + t.title);
    this.toast('box', 'Сдано — файлы в папке result', 'mint');
  }

  proposeLesson(t, l) {
    const title = String(l.title || '').trim();
    if (!title) return;
    if (this.library.list().some((c) => c.title.toLowerCase() === title.toLowerCase())) return;
    this.addDecision({ kind: 'lesson', taskId: t ? t.id : null, title, text: String(l.text || '').slice(0, 400), data: { shelf: l.shelf === 'recipes' ? 'recipes' : 'lessons', tags: (l.tags || []).slice(0, 5), who: l.who || 'Библиотекарь' } });
  }

  librarian(t, verdict, comment) {
    if (!t || !this.conn.ok) return;
    const fails = (t.reviews || []).filter((v) => !v.pass && !v.skipped);
    if (!fails.length && !comment && !t.chiefNote) return;
    const existing = this.library.list().filter((c) => ['lessons', 'recipes', 'canon'].includes(c.shelf)).map((c) => '• ' + c.title).join('\n').slice(0, 2500);
    const prompt = [
      'Задача: ' + (t.text || t.title).slice(0, 600),
      `Итог: Андрий ${verdict}.` + (comment ? ` Комментарий: «${comment}»` : ''),
      fails.length ? 'Замечания критика:\n' + fails.map((v) => `- попытка ${v.attempt} (${v.score}/10): ${v.summary}; ` + (v.issues || []).map((i) => i.problem).join('; ')).join('\n') : '',
      t.chiefNote ? 'Главный: ' + t.chiefNote.slice(0, 600) : '',
      'Уже есть:\n' + existing
    ].filter(Boolean).join('\n\n');
    this.agent('librarian', t, { system: P.librarian, prompt, cwd: t.dir || this.cfg.workspace, tools: [], schema: P.LESSON_SCHEMA, maxTurns: 4, maxUsd: 0.6, status: 'собирает уроки' })
      .then((r) => {
        const v = r.structured || parseJson(r.text) || {};
        const list = (Array.isArray(v.lessons) ? v.lessons : []).slice(0, 2);
        list.forEach((l) => this.proposeLesson(t, { ...l, who: 'Библиотекарь' }));
        if (list.length) this.toast('bulb', 'Библиотекарь предлагает ' + list.length + ' ' + plural(list.length, 'урок', 'урока', 'уроков'), 'peach');
      })
      .catch((e) => this.log('Библиотекарь не смог: ' + e.message));
  }

  /* ---------- куратор ---------- */
  async curate(t) {
    const ws = this.cfg.workspace;
    if (!t.dir) t.dir = ensureDir(path.join(ws, 'tasks', stamp() + '-gaid-' + slug(t.title)));
    t.stage = 0;
    this.setNow('curator', t, 'открывает источники');
    const sources = [];
    for (const a of t.attachments) {
      if (a.kind === 'link') {
        this.setNow('curator', t, 'снимает ' + a.name);
        try { sources.push({ kind: 'site', ...(await this.render.captureSite(a.url, path.join(t.dir, 'shots'), slug(a.name))) }); } catch (e) { this.log('Сайт не открылся: ' + a.url); }
      } else if (IMG.test(a.path)) {
        const dest = copyInto(a.path, ensureDir(path.join(t.dir, 'photos')));
        const view = this.render.imageFit(dest, 1568, dest + '.view.jpg');
        const thumb = this.render.imageFit(dest, 480, dest + '.thumb.jpg');
        sources.push({ kind: 'photo', name: path.basename(dest), file: dest, view: view ? dest + '.view.jpg' : '', thumb: thumb ? dest + '.thumb.jpg' : '' });
      }
    }
    if (!sources.length) throw new Error('Куратору нечего разбирать: нужны ссылки на сайты или фото');
    t.stage = 1;
    const images = [];
    const lines = [];
    sources.forEach((s, i) => {
      if (s.kind === 'site') {
        lines.push(`Источник ${i + 1}: сайт ${s.url} «${s.title || ''}». Палитра (доля площади): ${s.palette.map((c) => c.hex + ' ' + c.share + '%').join(', ')}. Шрифты: ${s.fonts.map((f) => f[0] + ' — ' + f[1] + ' ' + f[2]).join('; ')}. Заголовки: ${(s.heads || []).slice(0, 6).join(' | ')}. Картинки: ${s.shots.length} экрана.`);
        s.shots.forEach((sh) => images.push({ type: 'image/jpeg', data: fs.readFileSync(sh.view).toString('base64') }));
      } else {
        lines.push(`Источник ${i + 1}: фото ${s.name}.`);
        if (s.view) images.push({ type: 'image/jpeg', data: fs.readFileSync(s.view).toString('base64') });
      }
    });
    const prompt = [`Андрий просит: ${t.text.replace(/https?:\/\/\S+/g, '').trim() || 'сделай гайды: палитры, шрифты, сетки, приёмы'}`, lines.join('\n'), 'Картинки идут в порядке источников. В поле source укажи адрес сайта или имя фото.'].join('\n\n');
    const r = await this.agent('curator', t, { system: P.curator, prompt, images: images.slice(0, 10), cwd: t.dir, tools: [], schema: P.GUIDE_SCHEMA, maxTurns: 4, maxUsd: 2, status: 'пишет гайды' });
    const v = r.structured || parseJson(r.text) || {};
    const guides = Array.isArray(v.guides) ? v.guides : [];
    let n = 0;
    for (const g of guides) {
      const src = sources.find((s) => (s.url && String(g.source || '').includes(hostOf(s.url))) || (s.name && String(g.source || '').includes(s.name))) || sources[n] || sources[0];
      let thumb = '';
      const thumbFile = src.kind === 'site' ? (src.shots[0] && src.shots[0].thumb) : src.thumb;
      if (thumbFile) {
        try {
          const name = 'assets/' + slug(g.title || 'gid') + '-' + Date.now().toString(36) + n + '.jpg';
          fs.copyFileSync(thumbFile, path.join(this.library.root, 'guides', name));
          thumb = 'guides/' + name;
        } catch (e) { /* без превью */ }
      }
      const pal = (g.palette || []).filter((c) => /^#[0-9a-f]{3,8}$/i.test(c.hex));
      const body = [
        g.summary || '',
        pal.length ? '**Палитра:** ' + pal.map((c) => `${c.hex} — ${c.role}`).join('; ') : '',
        (g.fonts || []).length ? '**Шрифты:** ' + g.fonts.map((f) => `${f.family} — ${f.use}`).join('; ') : '',
        g.grid ? '**Сетка и ритм:** ' + g.grid : '',
        (g.ideas || []).length ? '**Что взять:**\n' + g.ideas.map((x) => '- ' + x).join('\n') : '',
        'Источник: ' + (src.url || src.name)
      ].filter(Boolean).join('\n\n');
      this.library.add('guides', { title: String(g.title || 'Гайд').slice(0, 80), body, tags: g.tags || [], source: src.url ? hostOf(src.url) : 'фото', palette: pal.map((c) => c.hex), fonts: (g.fonts || []).map((f) => f.family), thumb });
      n++;
    }
    t.stage = 4;
    t.status = 'done';
    t.doneAt = Date.now();
    this.log(`Куратор: ${n} ${plural(n, 'гайд', 'гайда', 'гайдов')} из «${short(t.title)}»`);
    this.toast('compass', n ? `Куратор добавил ${n} ${plural(n, 'гайд', 'гайда', 'гайдов')} в библиотеку` : 'Куратор не нашёл, что взять', 'rose');
  }

  /* ---------- решения ---------- */
  async decide(id, action, comment = '') {
    const S = this.S;
    const d = S.decisions.find((x) => x.id === id);
    if (!d) return;
    const t = this.task(d.taskId);
    comment = String(comment || '').trim().slice(0, 2000);
    if (d.kind === 'pc') {
      const res = this.pending.get(d.id);
      let out = { denied: 'Андрий отказал в доступе — работай без этих файлов.' };
      if (action === 'yes' && t) {
        const picked = await this.ui.pickFiles({ folder: !!(d.data && d.data.folder), title: d.text || d.title });
        if (!picked.length) return; // окно выбора закрыли — решение остаётся
        const dest = ensureDir(path.join(t.dir, 'inputs', 'pc'));
        const files = [];
        for (const p of picked) {
          try {
            if (fs.statSync(p).isDirectory()) { const n = copyTree(p, path.join(dest, path.basename(p))); files.push(`inputs/pc/${path.basename(p)}/ (${n} файлов)`); } else files.push('inputs/pc/' + path.basename(copyInto(p, dest)));
            S.access.unshift({ path: p, at: Date.now(), task: t.title });
          } catch (e) { /* пропускаем недоступное */ }
        }
        S.access.length = Math.min(S.access.length, 40);
        out = files.length ? { files } : out;
        this.log('Ты дал файлы с ПК: ' + files.length);
      } else this.log('Ты отказал в доступе к ПК');
      S.decisions = S.decisions.filter((x) => x.id !== id);
      if (res) { this.pending.delete(d.id); res(out); }
      this.changed();
      return;
    }
    S.decisions = S.decisions.filter((x) => x.id !== id);
    if (d.kind === 'result' && t) {
      if (action === 'yes') { await this.deliver(t); this.librarian(t, 'принял работу', comment); } else {
        if (!comment) { S.decisions.push(d); throw new Error('Напиши, что доработать'); }
        t.feedback.push(comment);
        t.attempt = 1;
        this.log('Вернул на доработку: ' + t.title);
        this.requeue(t, true);
        this.librarian(t, 'вернул на доработку', comment);
      }
    } else if (d.kind === 'help' && t) {
      if (action === 'retry') { if (comment) t.feedback.push(comment); t.attempt = 1; this.requeue(t, true); } else if (action === 'accept') { await this.deliver(t); } else { t.status = 'stopped'; }
    } else if (d.kind === 'lesson') {
      if (action === 'yes') {
        this.library.add(d.data.shelf || 'lessons', { title: d.title, body: d.text || d.title, tags: d.data.tags || [], source: d.data.who || 'офис' });
        S.stats.lessons++;
        this.toast('bulb', 'Урок в библиотеке', 'peach');
      }
    }
    this.changed();
    this.kick();
  }

  /* ---------- ночная смена ---------- */
  setNight(on) {
    const n = this.S.night;
    if (on && !n.on) {
      Object.assign(n, { on: true, startedAt: Date.now(), done: 0, chief: 0 });
      this.log('Ночная смена началась');
      this.toast('moon', `Ночная смена до ${this.cfg.night.until} — агенты решают сами по правилам`, 'lav');
    } else if (!on && n.on) {
      n.on = false;
      const waiting = this.S.decisions.filter((d) => d.morning).length;
      this.S.decisions.forEach((d) => { delete d.morning; });
      this.log('Ночная смена окончена');
      this.toast('check', waiting ? `Доброе утро: ${waiting} ${plural(waiting, 'решение ждёт', 'решения ждут', 'решений ждут')} тебя` : 'Доброе утро — ночная смена окончена', 'mint');
    }
    this.changed();
    this.kick();
  }
  tickNight() {
    const n = this.S.night;
    if (!n.on) return;
    const [hh, mm] = String(this.cfg.night.until).split(':').map(Number);
    const end = new Date(n.startedAt);
    end.setHours(hh || 8, mm || 0, 0, 0);
    if (end.getTime() <= n.startedAt) end.setDate(end.getDate() + 1);
    if (Date.now() >= end.getTime()) this.setNight(false);
  }

  busy() { return this.runs.size > 0; }
  shutdown() { this.closing = true; clearInterval(this.nightTimer); for (const r of this.runs.values()) r.ac.abort(); this.store.save(true); }
}

module.exports = { Office, unzipTo, copyTree, parseJson };
