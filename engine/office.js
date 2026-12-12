'use strict';
// Офис: очередь задач, этапы, агенты, решения, ночная смена, бюджет.
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { pathToFileURL } = require('url');
const { unzipSync } = require('fflate');
const { slug, ensureDir, hhmm, stamp, uid, inside, copyInto } = require('./util');
const P = require('./prompts');
const C = require('./colors');
const casepage = require('./casepage');
let CLASSICS = []; // заезженные хиты coolors — для замеров цвета

// Замечания критика строками: [важность] файл: проблема → как исправить
const issueLines = (list) => (list || []).map((i) => `- [${i.severity || 'важно'}] ${i.file ? i.file + ': ' : ''}${i.problem} → ${i.fix}`).join('\n');

// Замеры макета одной строкой — для критика
function measureLine(f) {
  if (!f) return 'нет замеров';
  return [
    `самый мелкий текст ${f.minFont} px`, `размеров шрифта ${f.fontSizes}`,
    f.edge != null ? `текст до края ${f.edge} px (${String(f.edgePct).replace('.', ',')}% короткой стороны)` : '',
    f.outside ? `текст за краем макета: ${f.outside}` : '',
    f.longLines ? `строк длиннее 80 знаков: ${f.longLines}` : '',
    f.tight ? `тесный межстрочный: ${f.tight}` : '',
    f.headGap ? `заголовок ближе к чужому блоку: ${f.headGap}` : '',
    `отступов разных ${f.spacingDistinct}, вне шага 4 px ${f.spacingOff} из ${f.spacingTotal}`,
    colorLine(f.colors)
  ].filter(Boolean).join('; ');
}
// Цвета макета по замерам + ИИ-штампы (цвета ИИ по умолчанию, серые шкалы Tailwind, заезженные хиты)
function colorLine(colors) {
  const cols = Array.isArray(colors) ? colors.filter((c) => c && c.hex) : [];
  if (!cols.length) return '';
  const ai = C.aiLine(C.aiCheck(cols, CLASSICS));
  return `цвета: ${cols.slice(0, 6).map((c) => c.hex + ' ' + c.share + '%').join(', ')}${ai ? '; ИИ-штампы: ' + ai : ''}`;
}

const IMG = /\.(png|jpe?g|webp|avif|gif)$/i;
const FRAMES = [0.3, 0.8, 1.4, 2.2]; // раскадровка «Творца», секунды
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
    this.limits = null;
    this.open();
    this.nightTimer = setInterval(() => this.tickNight(), 60000);
    this.limitsTimer = setInterval(() => this.refreshLimits(), 30 * 60000);
  }

  get S() { return this.store.state; }
  get cfg() { return this.store.config; }

  open() {
    const ws = this.cfg.workspace;
    ensureDir(path.join(ws, 'tasks'));
    this.store.loadState();
    this.library = new this.Library(path.join(ws, 'library'));
    this.library.seedIfEmpty();
    this.syncClassics();
    ensureDir(path.join(ws, 'library', 'archive', 'assets'));
  }

  /* ---------- служебное ---------- */
  syncClassics() { try { CLASSICS = this.library.palettes().filter((p) => p.cliche || (p.likes || 0) >= C.CLASSIC_LIKES); } catch (e) { CLASSICS = []; } }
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
  thumbs(t) { return (t.renders || []).slice(0, t.kind === 'site' ? 14 : 8).map((r) => ({ name: r.name, path: r.thumb, full: r.png, w: r.w, h: r.h, html: r.html || '', frames: (r.frames || []).map((f) => f.file) })); }

  snapshot() {
    const S = this.S, cfg = this.cfg;
    const pubThumb = (x) => ({ name: x.name, w: x.w, h: x.h, url: fileUrl(x.path), full: x.full, src: fileUrl(x.full || x.path), html: x.html || '', frames: (x.frames || []).map(fileUrl), tall: x.h > x.w * 1.6 });
    const projects = (S.projects || []).map((p) => {
      const ts = S.tasks.filter((t) => t.project === p.id);
      return { id: p.id, name: p.name, client: p.client || '', dir: p.dir, notes: this.projectNotes(p), files: this.projectFilesList(p).map((f) => ({ name: f.name, path: f.path, url: IMG.test(f.name) ? fileUrl(f.path) : '' })), tasks: ts.length, done: ts.filter((t) => t.status === 'done').length, open: ts.filter((t) => !['done', 'stopped'].includes(t.status)).length, last: Math.max(p.created || 0, ...ts.map((t) => t.doneAt || t.created || 0)) };
    });
    return {
      version: this.version,
      workspace: cfg.workspace,
      conn: this.conn, pause: this.pause, update: this.update, limits: this.limits,
      config: { models: cfg.models, weeklyBudget: cfg.weeklyBudget, planStop: cfg.planStop, attempts: cfg.attempts, taskCap: cfg.taskCap, night: cfg.night, hasKey: !!cfg.key },
      current: this.current,
      tasks: S.tasks.slice(-40).map((t) => ({
        id: t.id, kind: t.kind, title: t.title, status: t.status, stage: t.stage, attempt: t.attempt, created: t.created,
        now: t.now || null, error: t.error || '', tokens: t.tokens || 0, dir: t.dir || '', chief: t.chiefUsed || 0, phase: t.phase || null,
        pct: t.pct != null ? Math.round(t.pct * 10) / 10 : null, spent: t.spentLive != null ? t.spentLive : null, waitWhy: t.waitWhy || '', caseHtml: t.caseHtml || '', report: t.report || '', srcTitle: t.src ? t.src.title || '' : '',
        concepts: t.concepts ? t.concepts.map((c) => ({ title: c.title, file: c.file })) : null,
        renders: (t.renders || []).map((r) => ({ name: r.name, w: r.w, h: r.h, url: fileUrl(r.thumb), full: r.png, src: fileUrl(r.png), html: r.html || '', frames: (r.frames || []).map((f) => fileUrl(f.file)), tall: r.h > r.w * 1.6, vp: r.vp || 0 })),
        review: t.reviews && t.reviews.length ? t.reviews[t.reviews.length - 1] : null,
        project: t.project || null,
        learn: t.learn || null, gallery: t.gallery || null, rest: t.rest || null, note: t.note || '',
        etude: t.etude ? { card: t.etude.card || '', rounds: (t.etude.rounds || []).map((r) => ({ round: r.round, score: r.score, sim: r.sim, simP: r.simP, summary: r.summary, gaps: (r.gaps || []).slice(0, 3).map((g) => g.what) })) } : null, src: t.src && t.kind === 'etude' ? { title: t.src.title, url: t.src.url } : null,
        lp: t.lp ? { planned: !!t.lp.planned, goal: t.lp.goal || '', est: t.lp.est || null, host: t.lp.host, mode: t.lp.mode,
          sections: (t.lp.sections || []).map((x) => ({ name: x.name, decision: x.decision || '', take: x.take || 0, got: x.got != null ? x.got : null, why: x.why || '', focus: x.focus || '' })),
          deepN: t.lp.deep.length, deepDone: t.lp.deep.filter((e) => e.state === 'done').length, promoted: t.lp.deep.filter((e) => e.promoted).length,
          skimN: t.lp.skim.length, skimDone: t.lp.skim.filter((e) => e.state === 'done').length, sheets: t.lp.sheets || 0, rests: t.lp.rests || 0, redo: t.lp.redo || 0, refs: (t.lp.refs || []).length } : null,
        site: t.site ? { phase: t.site.phase, platform: t.site.platform, pages: (t.site.pages || []).map((g) => ({ id: g.id, name: g.name })), live: this.siteLive(t), zip: t.site.zip || '', built: !!t.site.built } : null
      })),
      decisions: S.decisions.map((d) => ({ ...d, thumbs: (d.thumbs || []).map(pubThumb) })),
      projects,
      palettes: this.palettesSnap(),
      library: this.library.list().map((c) => ({ id: c.id, file: c.file, shelf: c.shelf, title: c.title, tags: c.tags, source: c.source, created: c.created, palette: c.palette, fonts: c.fonts, used: c.used, excerpt: c.excerpt, thumb: fileUrl(c.thumb), off: c.off, who: c.who, home: c.home, nframes: c.frames.length, data: !!c.data })),
      stats: { ...S.stats, budget: cfg.weeklyBudget * 1000 },
      night: { ...S.night, until: cfg.night.until },
      agents: this.agents,
      est: this.estimates(),
      log: S.log.slice(0, 30),
      access: S.access.slice(0, 12)
    };
  }

  /* ---------- подключение ---------- */
  async checkConn() {
    this.conn = { ...this.conn, checking: true, error: '' };
    this.changed();
    try {
      const r = await this.claude.check(this.store.getKey());
      if (r.limits) { this.limits = r.limits; this.limitsAt = Date.now(); }
      delete r.limits;
      this.conn = { ...r, checking: false };
    } catch (e) { this.conn = { ok: false, checking: false, error: e.message }; }
    this.changed();
    if (this.conn.ok) this.kick();
    return this.conn;
  }

  /* ---------- лимиты подписки ---------- */
  async refreshLimits(force) {
    if (!this.conn.ok || !this.claude.limits || this.limitsBusy) return;
    if (!force && this.limitsAt && Date.now() - this.limitsAt < 3 * 60000) return;
    this.limitsBusy = true;
    try {
      const l = await this.claude.limits(this.store.getKey());
      if (l) { this.limits = l; this.limitsAt = Date.now(); this.changed(); this.kick(); }
    } catch (e) { /* лимиты — не главное */ } finally { this.limitsBusy = false; }
  }
  onLimitEvent(info) {
    const map = { seven_day: 'week', five_hour: 'session' };
    const key = map[info.rateLimitType];
    if (!key || info.utilization == null) return;
    const pct = Math.round((info.utilization <= 1 ? info.utilization * 100 : info.utilization) * 10) / 10;
    const resetsAt = info.resetsAt ? (info.resetsAt < 1e12 ? info.resetsAt * 1000 : info.resetsAt) : null;
    this.limits = { ...(this.limits || {}), [key]: { pct, resetsAt: resetsAt || (this.limits && this.limits[key] && this.limits[key].resetsAt) || null }, at: Date.now() };
    this.changed();
  }

  /* ---------- агент ---------- */
  async agent(role, t, opts) {
    const model = opts.model || this.cfg.models[role] || 'sonnet';
    if (t && (t.stopReq || (t.sos && ['designer', 'critic'].includes(role)))) throw Object.assign(new Error('Остановлено'), { code: 'abort' });
    // Потолки рассчитаны на Sonnet: дороже модель — выше потолок; после сбоя по потолку «Попробовать снова» удваивает его
    const boost = (t && t.boost) || 1, PRICE = { haiku: 0.5, sonnet: 1, opus: 2, fable: 3 };
    const run = { ...opts, model };
    if (opts.maxUsd) run.maxUsd = Math.round(opts.maxUsd * (PRICE[model] || 1) * boost * 100) / 100;
    if (opts.maxTurns && boost > 1) run.maxTurns = Math.round(opts.maxTurns * Math.min(boost, 2));
    // Одна беседа на роль в задаче: следующий раунд продолжает её (помнит сделанное, повторный контекст дешевле)
    const sk = opts.sess && t ? opts.sess : null;
    if (sk) {
      t.sess = t.sess || {};
      const from = opts.fresh ? null : opts.forkFrom ? t.sess[opts.forkFrom] : t.sess[sk];
      run.keep = true;
      if (from) { run.resume = from; run.fork = !!opts.forkFrom; } else run.prompt = opts.freshPrompt || opts.prompt;
    }
    const keepSess = (sid) => { if (sk && sid) { t.sess[sk] = sid; t.sessAll = [...new Set([...(t.sessAll || []), sid])].slice(-20); } };
    const ac = new AbortController();
    const id = uid('r');
    this.runs.set(id, { role, taskId: t ? t.id : null, ac });
    this.setNow(role, t, opts.status || 'начинает');
    try {
      const r = await this.claude.run({
        ...run, key: this.store.getKey(), signal: ac.signal,
        onEvent: (e) => { if (e.kind === 'tool') this.setNow(role, t, e.text); else if (e.kind === 'limit') this.onLimitEvent(e.info); }
      });
      this.account(t, r);
      keepSess(r.sessionId);
      return r;
    } catch (e) {
      if (e.partial) this.account(t, e.partial);
      keepSess((e.partial && e.partial.sessionId) || e.sessionId);
      if (e.code === 'nosession' && run.resume) {
        this.log(`Прошлая беседа (${role}) не нашлась — начинаю с полного брифа`);
        t.sess[sk] = null;
        return this.agent(role, t, { ...opts, fresh: true });
      }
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
    const wk = this.limits && this.limits.week;
    // Счётчик офиса в токенах — запасной: пока Claude отдаёт настоящий лимит недели, стоп — по нему (planStop), а не по счётчику
    if (!(wk && wk.pct != null) && this.S.stats.tokens >= this.cfg.weeklyBudget * 1000) return { reason: 'budget' };
    if (wk && wk.pct >= (this.cfg.planStop || 100) && (!wk.resetsAt || Date.now() < wk.resetsAt)) {
      clearTimeout(this.planT);
      if (wk.resetsAt) this.planT = setTimeout(() => this.refreshLimits(true), Math.min(2 ** 31 - 1, Math.max(60000, wk.resetsAt - Date.now() + 60000)));
      return { reason: 'plan', until: wk.resetsAt };
    }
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
    const step = this.stepOf(t), tok0 = t.tokens || 0, pct0 = this.weekPct(); // у сайта расход пишется по этапам внутри siteFlow
    t.run0 = pct0;
    this.changed();
    try {
      if (t.kind === 'guide') await this.curate(t);
      else if (t.kind === 'creator') await this.creatorFlow(t);
      else if (t.kind === 'review') await this.reviewFlow(t);
      else if (t.kind === 'case') await this.caseFlow(t);
      else if (t.kind === 'site') await this.siteFlow(t);
      else if (t.kind === 'etude') await this.etudeFlow(t);
      else await this.designFlow(t); // design и adapt
    } catch (e) {
      this.onTaskError(t, e);
    } finally {
      this.current = null;
      t.now = null;
      t.stopReq = false;
      this.changed();
      if (step) this.recordCost(t, t.lp ? 'learn' : step, tok0, pct0).catch(() => {});
    }
  }

  onTaskError(t, e) {
    this.dropDecisions(t.id, ['pc']);
    t.lastErr = e.code || 'error';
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
    if (e.code === 'brake') {
      t.status = 'waiting';
      t.waitWhy = 'brake';
      this.log('Тормоз расхода: «' + short(t.title) + '» — ' + e.message);
      this.addDecision({ kind: 'brake', taskId: t.id, title: 'Тормоз: ' + short(t.title), text: e.message + ((t.renders || []).length ? '. Можно принять то, что уже есть.' : '.'), thumbs: this.thumbs(t), data: { spent: e.spent, cap: e.cap, next: Math.round(e.cap / (t.capX || 1) * ((t.capX || 1) + 1) * 10) / 10, canAccept: !!(t.renders || []).length || !!(t.lp && (t.lp.refs || []).length), learn: !!t.lp } });
      this.toast('gauge', 'Сработал тормоз расхода — реши, что дальше', 'peach');
      return;
    }
    t.status = 'waiting';
    t.waitWhy = 'error';
    t.error = e.message;
    this.log('Сбой в «' + short(t.title) + '»: ' + e.message);
    this.addDecision({ kind: 'help', taskId: t.id, title: 'Сбой: ' + short(t.title), text: e.message, thumbs: this.thumbs(t), data: { failed: true } });
  }

  /* ---------- задачи ---------- */
  addTask({ text, mode, attachments = [], picks = [], project = null }) {
    text = String(text || '').trim().slice(0, 8000);
    const atts = [];
    for (const a of attachments.slice(0, 40)) {
      if (a.kind === 'link' && /^https?:\/\/\S+$/i.test(a.url || '')) atts.push({ kind: 'link', url: a.url, name: hostOf(a.url) });
      else if (a.path && fs.existsSync(a.path) && fs.statSync(a.path).isFile()) atts.push({ kind: a.kind || 'file', path: a.path, name: path.basename(a.path), size: fs.statSync(a.path).size });
    }
    for (const u of text.match(/https?:\/\/[^\s<>"')]+/g) || []) if (!atts.some((a) => a.url === u)) atts.push({ kind: 'link', url: u, name: hostOf(u) });
    if (!text && !atts.length) throw new Error('Опиши задачу или прикрепи файлы');
    const kind = { guide: 'guide', creator: 'creator', review: 'review', site: 'site' }[mode] || 'design';
    if (kind === 'review' && !atts.some((a) => a.kind === 'link' || IMG.test(a.path || ''))) throw new Error('Для разбора дай ссылку на сайт или картинки макета (PNG, JPG)');
    const firstLine = text.replace(/https?:\/\/\S+/g, '').split('\n').map((s) => s.trim()).find(Boolean) || '';
    const link = atts.find((a) => a.kind === 'link');
    const title = (firstLine || (kind === 'guide' ? 'Гайд: ' + (link ? link.name : 'фото') : kind === 'review' ? (link ? link.name : 'макет') : kind === 'site' ? 'Новый сайт' : 'Новая задача')).slice(0, 70);
    const t = {
      id: uid('t'), kind, title, text, created: Date.now(), queuedAt: Date.now(), status: 'queued', stage: 0, attempt: 1,
      attachments: atts, picks: picks.filter((p) => typeof p === 'string').slice(0, 10), feedback: [], reviews: [], renders: [], tokens: 0, cost: 0,
      project: project && this.project(project) ? project : null
    };
    if (kind === 'site') t.site = { phase: 'pm', platform: null, pages: [], answers: [] };
    this.S.tasks.push(t);
    if (this.S.tasks.length > 200) this.S.tasks.splice(0, this.S.tasks.length - 200);
    this.log(({ guide: 'Куратору: ', creator: 'Творцу: ', review: 'На разбор: ', site: 'Новый сайт: ' }[kind] || 'Новая задача: ') + title);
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
    if (t.status === 'working') { t.stopReq = true; this.abortTask(id); } else if (['queued', 'waiting', 'approval', 'choose'].includes(t.status)) {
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
    this.dropSessions(t);
    this.dropDecisions(id);
    this.S.tasks = this.S.tasks.filter((x) => x.id !== id);
    this.changed();
  }
  sos(id) {
    const t = this.task(id || this.current) || [...this.S.tasks].reverse().find((x) => (x.kind === 'design' || x.kind === 'adapt' || x.phase === 'build') && ['waiting', 'approval'].includes(x.status));
    if (!t || !(t.kind === 'design' || t.kind === 'adapt' || (t.kind === 'creator' && t.phase === 'build'))) throw new Error('Сейчас нет задачи, которую можно отдать главному');
    if (this.S.night.on && this.S.night.chief >= this.cfg.night.chief) throw new Error('Ночной лимит главного исчерпан');
    t.sos = true;
    if (t.status === 'working') this.abortTask(t.id, ['designer', 'critic']);
    else { this.dropDecisions(t.id); this.requeue(t, true); }
    this.toast('crown', 'Главный идёт: ' + short(t.title), 'peach');
    this.changed();
  }

  /* ---------- дизайн ---------- */
  async designFlow(t) {
    if (!t.prepared) { t.stage = 0; await (t.kind === 'adapt' ? this.prepareAdapt(t) : this.prepare(t)); t.prepared = true; }
    for (;;) {
      if (t.sos || t.wantChief) {
        const why = t.sos ? 'Андрий нажал SOS' : 'Андрий позвал главного';
        t.sos = false;
        t.wantChief = false;
        if (await this.chief(t, why)) break;
        return this.askHelp(t, { stuck: true, noChief: true });
      }
      if (t.next !== 'critic') {
        t.stage = 1;
        this.changed();
        try { await this.designer(t); } catch (e) {
          if (e.code === 'abort' && t.sos && !t.stopReq) continue;
          if (!['turns', 'budget'].includes(e.code)) throw e;
          this.log('Дизайнер не уложился в лимит шагов — смотрим, что успел');
        }
        await this.renderAll(t);
        await this.checkBrake(t, 'critic');
      }
      t.next = null;
      t.stage = 2;
      t.round = (t.round || 0) + 1;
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
      // Не больше заданного числа раундов; дальше решает Андрий (главный — по его согласию; ночью — в пределах ночного лимита)
      const cap = t.roundsCap || Math.max(1, Math.min(3, +this.cfg.attempts || 2));
      if (t.round >= cap) {
        if (this.S.night.on && !t.chiefUsed) {
          if (await this.chief(t, `${t.round} ${plural(t.round, 'раунд', 'раунда', 'раундов')} проверки не сошлись (ночная смена)`)) break;
          return this.askHelp(t, { stuck: true, noChief: true });
        }
        return this.askHelp(t, { stuck: true });
      }
      await this.checkBrake(t, 'designer');
      t.attempt++;
      this.log(`Критик вернул «${short(t.title)}» на правку (${v.score}/10)`);
    }
    this.askApproval(t);
  }

  async prepare(t, role = 'designer') {
    const ws = this.cfg.workspace;
    let dir = path.join(ws, 'tasks', stamp() + '-' + slug(t.title)), i = 2;
    while (fs.existsSync(dir)) dir = path.join(ws, 'tasks', stamp() + '-' + slug(t.title) + '-' + (i++));
    t.dir = dir;
    const inputs = ensureDir(path.join(dir, 'inputs'));
    ensureDir(path.join(dir, 'out'));
    ensureDir(path.join(dir, 'renders'));
    this.setNow(role, t, 'читает бриф');
    const notes = [];
    for (const a of t.attachments.filter((x) => x.kind !== 'link')) {
      try {
        if (/\.zip$/i.test(a.path)) notes.push(`архив ${a.name}: распаковано ${unzipTo(a.path, path.join(inputs, slug(path.basename(a.path, '.zip'))))} файлов`);
        else await this.normImage(copyInto(a.path, inputs));
        if (/\.(rar|7z|tar|gz)$/i.test(a.path)) notes.push(`архив ${a.name} не распакован (умею только zip) — лежит как есть`);
      } catch (e) { notes.push(`не удалось взять ${a.name}: ${e.message}`); }
    }
    const refs = [];
    for (const a of t.attachments.filter((x) => x.kind === 'link').slice(0, 4)) {
      this.setNow(role, t, 'открывает ' + a.name);
      try { refs.push(await this.render.captureSite(a.url, path.join(inputs, 'refs'), slug(a.name))); } catch (e) { notes.push(`сайт ${a.url} не открылся: ${e.message}`); }
    }
    const all = this.library.list();
    const picked = t.picks.map((id) => all.find((c) => c.id === id)).filter(Boolean);
    const found = this.library.search(t.text, 5, ['guides', 'lessons', 'recipes', 'refs', 'notes']).filter((c) => !picked.includes(c));
    t.usedCards = [...picked, ...found].map((c) => c.id);
    const rel = (p) => path.relative(dir, p).replace(/\\/g, '/');
    const proj = this.projectBrief(t, inputs);
    const files = listFiles(inputs).filter((p) => !inside(p, path.join(inputs, 'refs')));
    const brief = [
      '# Задача', t.text || '(без текста — смотри входные файлы)', '',
      proj,
      this.colorBrief(t),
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
            const r = await this.render.renderHtml(f, path.join(t.dir, 'renders'), { ...this.framesOpt(t), anatomy: t.kind === 'etude' });
            const story = r.frames && r.frames.length ? `; раскадровка: ${r.frames.map((x) => 'renders/' + path.basename(x.file)).join(', ')}` : (t.kind === 'creator' ? '; анимаций не найдено — в режиме «Творец» движение обязательно' : '');
            const content = [{ type: 'text', text: `Финальный кадр renders/${path.basename(r.png)} (${r.w}×${r.h})${story}\nЗамеры офиса: ${measureLine(r.facts)}` }, { type: 'image', data: fs.readFileSync(r.view).toString('base64'), mimeType: 'image/jpeg' }];
            if (t.kind === 'etude') {
              const ph = await this.render.renderPage(f, path.join(t.dir, 'renders'), path.basename(f, '.html') + '-390', { w: 390, h: 844 }, { screens: 1, anatomy: true }).catch(() => null);
              const diff = this.etudeDiff(t.orig && t.orig.anat, r.anatomy, ph && ph.anatomy);
              content[0].text += `\nТелефон 390 — вторая картинка.${diff.length ? '\nРасхождения с оригиналом (оригинал → этюд): ' + diff.join('; ') : '\nЧисла близки к оригиналу.'}`;
              if (ph && ph.screens[0]) content.push({ type: 'image', data: fs.readFileSync(ph.screens[0]).toString('base64'), mimeType: 'image/jpeg' });
            }
            return { content };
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
    const cr = t.kind === 'creator', ad = t.kind === 'adapt';
    const files = cr ? (t.concepts || []).map((c) => `out/${c.file}.html («${c.title}»)`).join(', ') : '';
    const parts = [fresh && ad ? `Новая задача: адаптация. Прочитай brief.md, посмотри мастер inputs/master/${t.src.name}.png и сделай файлы: ${t.sizes.map(([w, h]) => `out/${t.src.base}-${w}x${h}.html`).join(', ')}.` : fresh ? (cr ? `Новая задача в режиме «Творец». Прочитай brief.md и concepts.md и сделай по файлу на каждый концепт: ${files}.` : 'Новая задача. Прочитай brief.md и сделай макеты в out/.') : `Попытка ${t.attempt}. Исправь макеты в out/ — не переделывай с нуля без нужды.` + (cr ? ' Концепты — в concepts.md.' : '')];
    const notes = last && !last.pass ? `Замечания критика (${last.score}/10): ${last.summary}\n` + issueLines(last.issues) : '';
    if (notes) parts.push(notes);
    if (t.feedback.length) parts.push('Андрий сказал: «' + t.feedback[t.feedback.length - 1] + '»');
    // Продолжение своей же беседы: только что изменилось
    const delta = [];
    if (notes) delta.push(`Критик посмотрел твою версию (${last.score}/10). Исправь это — остальное не трогай:\n` + issueLines(last.issues.filter((i) => i.severity !== 'мелочь')));
    if (t.feedback.length && t.fbSeen !== t.feedback.length) delta.push('Андрий посмотрел и просит: «' + t.feedback[t.feedback.length - 1] + '». Исправь это, остальное не трогай.');
    if (!delta.length) delta.push('Продолжай: доведи макеты до сдачи.');
    delta.push('Потом сделай render изменённых файлов и проверь замеры.');
    const r = await this.agent('designer', t, {
      system: P.designer(this.library.canonText()) + (cr ? P.creatorBuild : ad ? P.adaptBuild(t.src.motion) : '') + P.SELF_CHECK, prompt: delta.join('\n\n'), freshPrompt: parts.join('\n\n'), sess: 'designer', cwd: t.dir,
      read: [this.library.root], write: [path.join(t.dir, 'out')],
      tools: ['Read', 'Write', 'Edit', 'Glob', 'Grep'], mcp: await this.tools(t),
      maxTurns: cr ? 70 : ad ? 30 + 6 * t.sizes.length : 45, maxUsd: cr ? 8 : ad ? 2 + t.sizes.length : 5, status: fresh ? 'читает бриф' : 'исправляет'
    });
    t.designNote = String(r.text || '').slice(0, 1200);
    t.fbSeen = t.feedback.length;
  }

  async renderAll(t) {
    const out = path.join(t.dir, 'out');
    let names = [];
    try { names = fs.readdirSync(out).filter((n) => /\.html?$/i.test(n) && !n.startsWith('_')).sort().slice(0, 12); } catch (e) { /* пусто */ }
    this.setNow('designer', t, 'снимает макеты');
    const renders = [];
    for (const n of names) {
      try { renders.push({ name: n.replace(/\.html?$/i, ''), ...(await this.render.renderHtml(path.join(out, n), path.join(t.dir, 'renders'), this.framesOpt(t))) }); } catch (e) { this.log('Не снялся макет ' + n + ': ' + e.message); }
    }
    t.renders = renders;
    this.setNow('designer', t, null);
  }

  async critic(t) {
    const files = t.renders || [];
    if (!files.length) return { pass: false, score: 0, summary: 'В out/ нет ни одного макета — дизайнер ничего не сохранил.', issues: [{ file: 'out/', problem: 'нет макетов', fix: 'Сохрани макеты как out/<имя>.html с meta office-size' }] };
    if (t.kind === 'creator') return this.creatorCritic(t, files);
    const ad = t.kind === 'adapt';
    const master = ad && t.src.png && fs.existsSync(t.src.png) ? this.render.imageFit(t.src.png, 1568) : null;
    const images = [...(master ? [{ type: 'image/jpeg', data: master.toString('base64') }] : []), ...files.slice(0, ad ? 10 : 6).map((r) => ({ type: 'image/jpeg', data: fs.readFileSync(r.view).toString('base64') }))];
    const lessons = this.library.search(t.text, 6, ['lessons']).map((c) => `• ${c.title}: ${c.body.slice(0, 200)}`).join('\n');
    const prompt = [
      'Задача: ' + (t.text || t.title),
      t.feedback.length ? 'Андрий просил: ' + t.feedback.join(' / ') : '',
      master ? 'Первая картинка — мастер-макет, дальше — адаптации. Проверь: сохранены ли стиль, тексты и иерархия мастера; перекомпоновано ли под формат, а не растянуто; читаемость и поля в каждом размере.' : '',
      'Макеты по порядку картинок: ' + files.slice(0, ad ? 10 : 6).map((r, i) => `${i + 1}) ${r.name} ${r.w}×${r.h}`).join('; '),
      'Канон:\n' + this.library.canonText(2000),
      lessons ? 'Уроки:\n' + lessons : '',
      'Замеры офиса (факты из макетов):\n' + files.slice(0, ad ? 10 : 6).map((r) => `- ${r.name}: ${measureLine(r.facts)}`).join('\n')
    ].filter(Boolean).join('\n\n');
    const again = [
      'Дизайнер исправил макеты по твоим замечаниям. Новые снимки — на картинках: ' + files.slice(0, ad ? 10 : 6).map((r, i) => `${i + 1}) ${r.name}`).join('; '),
      master ? 'Первая картинка — мастер-макет, дальше — адаптации.' : '',
      t.feedback.length && t.fbSeen ? 'Андрий просил: ' + t.feedback[t.feedback.length - 1] : '',
      'Замеры офиса:\n' + files.slice(0, ad ? 10 : 6).map((r) => `- ${r.name}: ${measureLine(r.facts)}`).join('\n'),
      'Сначала проверь каждое своё прошлое замечание: исправлено или нет. Новые замечания — только критичные.'
    ].filter(Boolean).join('\n\n');
    const r = await this.agent('critic', t, { system: P.critic + P.SEVERITY + P.checkRules(this.library.checkText()), prompt: again, freshPrompt: prompt, sess: 'critic', images, cwd: t.dir, tools: [], schema: P.CRITIC_SCHEMA, maxTurns: 4, maxUsd: 1.5, status: 'проверяет по канону' });
    return this.judge(r, t);
  }

  // Вердикт по важности: 1-й раунд — без критичного и важного; со 2-го — достаточно без критичного (иначе круг не сходится)
  judge(r, t) {
    const v = r.structured || parseJson(r.text) || {};
    const score = clamp(Math.round(+v.score || 0), 0, 10);
    const SEV = ['критично', 'важно', 'мелочь'];
    const issues = (Array.isArray(v.issues) ? v.issues : []).slice(0, 8).map((i) => ({ file: String(i.file || ''), problem: String(i.problem || ''), fix: String(i.fix || ''), severity: SEV.includes(i.severity) ? i.severity : 'важно' }));
    const crit = issues.filter((i) => i.severity === 'критично').length, imp = issues.filter((i) => i.severity === 'важно').length;
    const round = t.round || 1;
    const pass = round >= 2 ? crit === 0 : crit + imp === 0;
    t.hints = pass ? issues.filter((i) => i.severity !== 'критично').slice(0, 4) : [];
    return { pass, score, summary: String(v.summary || 'без пояснений').slice(0, 500), issues, round, said: !!v.pass };
  }

  // Тормоз расхода на задачу: % недели с начала задачи; при превышении — пауза и вопрос Андрию
  async checkBrake(t, next) {
    const cap = (+this.cfg.taskCap || 0) * (t.kind === 'creator' || t.kind === 'etude' ? 2 : t.kind === 'site' ? 5 : 1) * (t.capX || 1); // сайт — целый проект: ×5
    if (!cap || t.run0 == null || !this.conn.ok) return;
    await this.refreshLimits(true);
    const now = this.weekPct();
    if (now == null || now < t.run0) return; // неделя сбросилась — замер не годится
    const spent = Math.round(((t.pct || 0) + (now - t.run0)) * 10) / 10;
    t.spentLive = spent;
    this.changed();
    if (spent >= cap) { t.next = next; throw Object.assign(new Error(`Задача потратила ≈ ${String(spent).replace('.', ',')}% недели — сработал тормоз ${cap}%`), { code: 'brake', spent, cap }); }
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
        system: P.chief(this.library.canonText()) + (t.kind === 'creator' ? P.creatorBuild + '\nКонцепты — в concepts.md.' : ''),
        prompt: [`Почему позвали: ${reason}.`, history ? 'История проверок:\n' + history : '', last && last.issues && last.issues.length ? 'Последние замечания:\n' + last.issues.map((i) => `- ${i.file}: ${i.problem} → ${i.fix}`).join('\n') : '', t.feedback.length ? 'Андрий сказал: «' + t.feedback.join(' / ') + '»' : ''].filter(Boolean).join('\n\n'),
        cwd: t.dir, read: [this.library.root], write: [path.join(t.dir, 'out')], sess: 'chief', forkFrom: 'designer',
        tools: ['Read', 'Write', 'Edit', 'Glob', 'Grep'], mcp: await this.tools(t), maxTurns: 50, maxUsd: 8, status: 'разбирает дело'
      });
      if (t.sess && t.sess.chief) t.sess.designer = t.sess.chief; // дальше дизайнер продолжает с того места, где закончил главный
    } catch (e) {
      if (HARD.includes(e.code)) throw e;
      this.log('Главный не справился: ' + e.message);
      return false;
    }
    t.chiefNote = String(r.text || '').slice(0, 1500);
    await this.renderAll(t);
    t.stage = 2;
    t.round = Math.max(2, (t.round || 0) + 1);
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

  askHelp(t, o = {}) {
    t.status = 'waiting';
    t.waitWhy = o.stuck ? 'stuck' : 'help';
    const last = t.reviews[t.reviews.length - 1];
    const text = [
      last ? `Критик (${last.score}/10): ${last.summary}` : '',
      last && last.issues && last.issues.length ? 'Осталось:\n' + issueLines(last.issues.slice(0, 4)) : '',
      t.chiefNote ? 'Главный: ' + t.chiefNote.split('\n').filter(Boolean).slice(0, 3).join(' ') : ''
    ].filter(Boolean).join('\n');
    this.addDecision({ kind: 'help', taskId: t.id, title: (o.stuck ? 'Не сошлось: ' : 'Нужна подсказка: ') + short(t.title), text, thumbs: this.thumbs(t), data: { stuck: !!o.stuck, chief: !!o.stuck && !o.noChief && !t.chiefUsed } });
    if (this.S.night.on) this.S.night.done++;
    this.toast('alert', this.S.night.on ? 'Задача ждёт утра: нужна подсказка' : 'Нужна твоя подсказка', 'peach');
  }

  askApproval(t) {
    t.status = 'approval';
    t.stage = 3;
    const last = t.reviews[t.reviews.length - 1];
    const hints = (t.hints || []).length ? 'Мелочи на твой взгляд:\n' + issueLines(t.hints) : '';
    const text = [last ? (last.skipped ? last.summary : `Критик: ${last.score}/10 — ${last.summary}`) : '', hints, t.designNote || ''].filter(Boolean).join('\n\n');
    this.addDecision({ kind: 'result', taskId: t.id, title: 'Принять работу: ' + short(t.title), text, thumbs: this.thumbs(t) });
    if (this.S.night.on) this.S.night.done++;
    this.log('Готово к проверке: ' + t.title);
    this.toast('check', this.S.night.on ? 'Работа готова — решишь утром' : 'Работа готова — нужен твой взгляд', 'mint');
  }

  async deliver(t) {
    t.stage = 4;
    this.learnPalette(t);
    this.changed();
    const res = ensureDir(path.join(t.dir, 'result'));
    for (const r of t.renders || []) {
      try {
        fs.copyFileSync(r.png, path.join(res, path.basename(r.png)));
        if (t.kind === 'creator' || (r.frames && r.frames.length)) {
          if (r.html) fs.copyFileSync(r.html, path.join(res, path.basename(r.html)));
          for (const f of r.frames || []) fs.copyFileSync(f.file, path.join(res, path.basename(f.file)));
        }
      } catch (e) { /* файл мог пропасть */ }
    }
    if (t.kind === 'creator') this.saveConcepts(t);
    t.status = 'done';
    this.dropSessions(t);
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

  // .avif и .webp агенты не открывают — переводим в PNG (Chromium офиса их читает)
  async normImage(p) {
    if (!p || !/\.(avif|webp)$/i.test(p) || !this.render.toPng) return p;
    const out = p.replace(/\.(avif|webp)$/i, '.png');
    try { await this.render.toPng(p, out); fs.unlinkSync(p); return out; } catch (e) { this.log('Не перевёл в PNG: ' + path.basename(p)); return p; }
  }

  // Беседы задачи больше не нужны (сдана или удалена) — убираем их файлы
  dropSessions(t) {
    if (!t || !(t.sessAll || []).length || !this.claude.removeSessions) return;
    try { this.claude.removeSessions(t.sessAll); } catch (e) { /* не страшно */ }
    t.sessAll = [];
    t.sess = {};
  }

  /* ---------- карточки библиотеки ---------- */
  libCard(id) { const c = this.library.list().find((x) => x.id === id); if (!c) throw new Error('Карточки уже нет'); return c; }
  libToggle(id, off) { const c = this.libCard(id); this.library.setOff(id, off); this.log((off ? 'Выключена карточка: ' : 'Включена карточка: ') + c.title); this.changed(); return true; }
  libDelete(id) { const c = this.libCard(id); this.library.remove(id); this.log('Удалена карточка: ' + c.title); this.changed(); return true; }
  libRestore(id) { const c = this.libCard(id); const home = this.library.restore(id); this.log('Из архива вернулась: ' + c.title); this.changed(); return home; }

  /* ---------- расход и оценка ---------- */
  stepOf(t) { return t.kind === 'site' ? null : t.kind === 'creator' ? (t.concepts && t.concepts.length ? 'build' : 'ideas') : t.kind; }
  unitsOf(t, step) {
    if (step === 'learn') return Math.max(1, (t.lp.deep || []).filter((e) => e.state === 'done').length + (t.lp.sheets || 0) * 0.45); // на изученный сайт
    return step === 'build' ? (t.concepts || []).length || 1 : step === 'adapt' ? (t.sizes || []).length || 1 : 1;
  }
  weekPct() { const w = this.limits && this.limits.week; return w && w.pct != null ? w.pct : null; }
  framesOpt(t) { return t.kind === 'creator' || (t.kind === 'adapt' && t.src && t.src.motion) ? { frames: FRAMES } : {}; }

  async recordCost(t, step, tok0, pct0) {
    const tok = (t.tokens || 0) - tok0;
    if (tok < 800) return;
    let dPct = null;
    if (pct0 != null && this.conn.ok) {
      const at0 = Date.now();
      for (let i = 0; i < 20 && this.limitsBusy; i++) await new Promise((r) => setTimeout(r, 500));
      await this.refreshLimits(true);
      const p1 = this.weekPct();
      // свежий замер и неделя не сбросилась между замерами — иначе пропускаем
      if (this.limitsAt >= at0 && p1 != null && p1 >= pct0) dPct = p1 - pct0;
    }
    const units = this.unitsOf(t, step);
    this.S.costs = [{ step, tok: Math.round(tok / units), pct: dPct == null ? null : dPct / units, at: Date.now() }, ...(this.S.costs || [])].slice(0, 80);
    if (dPct != null) t.pct = (t.pct || 0) + dPct;
    t.spentLive = null;
    this.changed();
  }

  estimates() {
    const DEF = { learn: 9000, etude: 120000, chief: 150000, design: 150000, ideas: 40000, build: 140000, guide: 30000, review: 70000, adapt: 45000, case: 35000, pm: 40000, ux: 130000, ui: 220000, seo: 20000, code: 300000, check: 60000 };
    const med = (a) => { if (!a.length) return null; const x = [...a].sort((p, q) => p - q); return x[Math.floor(x.length / 2)]; };
    const costs = this.S.costs || [];
    const tok = {};
    for (const k of Object.keys(DEF)) tok[k] = med(costs.filter((c) => c.step === k).slice(0, 8).map((c) => c.tok)) || DEF[k];
    // % недели на токен: сумма по последним замерам — так целые проценты не обнуляют оценку
    const m = costs.filter((c) => c.pct != null && c.tok > 5000).slice(0, 24);
    const sumTok = m.reduce((a, c) => a + c.tok * 1, 0), sumPct = m.reduce((a, c) => a + c.pct, 0);
    return { tok, ratio: m.length >= 3 && sumPct >= 2 ? sumPct / sumTok : null, n: costs.length }; // от 2% в сумме — целые проценты уже не врут
  }

  newTask(kind, title, text) {
    return { id: uid('t'), kind, title: String(title).slice(0, 70), text, created: Date.now(), queuedAt: Date.now(), status: 'queued', stage: 0, attempt: 1, attachments: [], picks: [], feedback: [], reviews: [], renders: [], tokens: 0, cost: 0 };
  }
  pushTask(t) {
    this.S.tasks.push(t);
    if (this.S.tasks.length > 200) this.S.tasks.splice(0, this.S.tasks.length - 200);
    this.log(t.title);
    this.changed();
    this.kick();
    return t.id;
  }

  /* ---------- набор размеров ---------- */
  addAdapt(srcId, master, sizes) {
    const src = this.task(srcId);
    if (!src || src.status !== 'done' || !(src.renders || []).length) throw new Error('Набор размеров делается из сданной работы');
    const r = src.renders.find((x) => x.name === master) || src.renders[0];
    const list = [];
    for (const z of sizes) {
      const w = Math.round(+(z && z[0])), h = Math.round(+(z && z[1]));
      if (w >= 50 && h >= 50 && w <= 6000 && h <= 6000 && !(w === r.w && h === r.h) && !list.some((x) => x[0] === w && x[1] === h)) list.push([w, h]);
    }
    if (!list.length) throw new Error('Выбери хотя бы один новый размер');
    const t = this.newTask('adapt', 'Размеры: ' + short(src.title, 50), `Адаптация «${r.name}» (${r.w}×${r.h}) под ${list.slice(0, 12).map((x) => x.join('×')).join(', ')}`);
    const base = r.name.replace(/[-_ ]?\d{2,5}[x×]\d{2,5}$/i, '') || 'maket';
    t.src = { id: src.id, title: src.title, dir: src.dir, name: r.name, base, html: r.html, png: r.png, w: r.w, h: r.h, motion: !!(r.frames && r.frames.length) };
    t.sizes = list.slice(0, 12);
    t.project = src.project || null;
    return this.pushTask(t);
  }

  async prepareAdapt(t) {
    let dir = path.join(this.cfg.workspace, 'tasks', stamp() + '-razmery-' + slug(t.src.title)), i = 2;
    while (fs.existsSync(dir)) dir = path.join(this.cfg.workspace, 'tasks', stamp() + '-razmery-' + slug(t.src.title) + '-' + (i++));
    t.dir = dir;
    ensureDir(path.join(dir, 'out'));
    ensureDir(path.join(dir, 'renders'));
    const inputs = ensureDir(path.join(dir, 'inputs'));
    this.setNow('designer', t, 'берёт мастер-макет');
    const srcIn = path.join(t.src.dir, 'inputs'), srcOut = path.join(t.src.dir, 'out');
    if (fs.existsSync(srcIn)) copyTree(srcIn, inputs);
    const m = ensureDir(path.join(inputs, 'master'));
    if (fs.existsSync(srcOut)) copyTree(srcOut, m);
    if (t.src.png && fs.existsSync(t.src.png)) fs.copyFileSync(t.src.png, path.join(m, t.src.name + '.png'));
    fs.writeFileSync(path.join(dir, 'brief.md'), [
      '# Адаптация мастер-макета',
      `Мастер: inputs/master/${t.src.name}.html (снимок inputs/master/${t.src.name}.png, ${t.src.w}×${t.src.h}). Исходная задача: «${t.src.title}».`, '',
      '## Нужные размеры', ...t.sizes.map(([w, h]) => `- ${w}×${h} → out/${t.src.base}-${w}x${h}.html`), '',
      t.src.motion ? 'У мастера есть анимация — сохрани её характер в каждом размере.' : ''
    ].join('\n'), 'utf8');
  }

  /* ---------- разбор сайта или макета ---------- */
  auditFacts(d, ph) {
    const f = [];
    const yes = (b) => (b ? 'да' : 'нет');
    if (d && d.title !== undefined) {
      const m = d.m || {};
      f.push(['ПК: CSS-анимаций найдено', String(d.anims || 0) + (d.anims ? '' : ' (или они на JS)')]);
      if (d.m) {
        f.push(['ПК: длинных строк (больше 80 знаков)', `${m.longLines}${m.lineMax ? ' · самая длинная ≈ ' + m.lineMax : ''}`]);
        f.push(['ПК: тесный межстрочный (меньше 1,3)', String(m.tight)]);
        f.push(['Заголовки ближе к чужому блоку, чем к своему', String(m.headGap)]);
        f.push(['Отступы: разных значений · вне шага 4 px', `${m.spacingDistinct} · ${m.spacingOff} из ${m.spacingTotal}`]);
      }
      f.push(['prefers-reduced-motion гасит анимации', yes(d.reducedMotionOff)]);
      f.push(['ПК: самый мелкий текст', (d.minFont || 0) + ' px']);
      f.push(['Разных размеров шрифта', String(d.fontSizes || 0)]);
      f.push(['Шрифты', (d.fonts || []).join(', ') || '—']);
      f.push(['H1 на странице', String(d.h1 || 0)]);
      f.push(['Картинки без alt', `${d.imgNoAlt || 0} из ${d.images || 0}`]);
      f.push(['Загрузка', `${d.loadMs || 0} мс · ${d.requests || 0} запросов · ${d.kb || 0} КБ`]);
      f.push(['Язык страницы', d.lang || 'не указан']);
      f.push(['Описание для поиска', d.desc ? 'есть' : 'нет']);
    }
    if (ph && ph.title !== undefined) {
      f.push(['Телефон: прокрутка вбок', yes(ph.overflowX)]);
      f.push(['Телефон: кнопок и ссылок меньше 44 px', String(ph.smallTargets || 0)]);
      if (ph.m) f.push(['Телефон: текст ближе 12 px к краю экрана', String(ph.m.nearEdge)]);
      if (ph.m) f.push(['Телефон: длинных строк (больше 80 знаков)', String(ph.m.longLines)]);
      f.push(['Телефон: полей с шрифтом меньше 16 px', String(ph.smallInputs || 0)]);
      f.push(['Телефон: самый мелкий текст', (ph.minFont || 0) + ' px']);
      f.push(['Телефон: CSS-анимаций найдено', String(ph.anims || 0)]);
    }
    return f;
  }

  async reviewFlow(t) {
    if (!t.dir) t.dir = ensureDir(path.join(this.cfg.workspace, 'tasks', stamp() + '-razbor-' + slug(t.title)));
    t.stage = 0;
    const sources = [];
    for (const a of t.attachments.filter((x) => x.kind === 'link').slice(0, 2)) {
      this.setNow('reviewer', t, 'снимает ' + a.name + ' на ПК и телефоне');
      try { sources.push({ kind: 'site', ...(await this.render.auditSite(a.url, path.join(t.dir, 'shots'), slug(a.name))) }); } catch (e) { this.log('Сайт не открылся: ' + a.url); }
    }
    for (const a of t.attachments.filter((x) => x.kind !== 'link' && IMG.test(x.path)).slice(0, 8)) {
      const dest = await this.normImage(copyInto(a.path, ensureDir(path.join(t.dir, 'inputs'))));
      if (this.render.imageFit(dest, 1568, dest + '.view.jpg')) {
        const th = this.render.imageFit(dest, 480, dest + '.thumb.jpg');
        sources.push({ kind: 'image', name: path.basename(dest), file: dest, view: dest + '.view.jpg', thumb: th ? dest + '.thumb.jpg' : dest + '.view.jpg' });
      }
    }
    if (!sources.length) throw new Error('Для разбора нужна ссылка на сайт или картинки макета (PNG или JPG)');
    t.stage = 1;
    const read = (f) => fs.readFileSync(f).toString('base64');
    const images = [], lines = [], thumbs = [];
    let facts = [];
    for (const src of sources) {
      if (src.kind === 'site') {
        const d = src.desktop || {}, ph = src.phone || {};
        const f = this.auditFacts(d, ph);
        facts = facts.concat(f);
        lines.push(`Сайт ${src.url} «${d.title || ''}». Снимки: ПК 1920 — ${(d.shots || []).length} экрана, телефон 390 — ${(ph.shots || []).length}.`);
        lines.push('Автопроверки:\n' + f.map(([k, v]) => `- ${k}: ${v}`).join('\n'));
        if ((d.ctas || []).length) lines.push('Кнопки и ссылки на первом экране: ' + d.ctas.join(' · '));
        (d.shots || []).forEach((x, i) => { images.push({ type: 'image/jpeg', data: read(x.view) }); thumbs.push({ name: 'ПК ' + (i + 1), path: x.thumb, full: x.png, w: x.w, h: x.h }); });
        (ph.shots || []).forEach((x, i) => { images.push({ type: 'image/jpeg', data: read(x.view) }); thumbs.push({ name: 'Телефон ' + (i + 1), path: x.thumb, full: x.png, w: x.w, h: x.h }); });
      } else {
        lines.push(`Макет ${src.name}.`);
        images.push({ type: 'image/jpeg', data: read(src.view) });
        thumbs.push({ name: src.name, path: src.thumb, full: src.file, w: 0, h: 0 });
      }
    }
    const prompt = [`Андрий просит разобрать: ${t.text.replace(/https?:\/\/\S+/g, '').trim() || 'дизайн и UX'}`, lines.join('\n'), 'Картинки по порядку: снимки ПК, потом телефона, потом макеты.'].join('\n\n');
    const r = await this.agent('reviewer', t, { system: P.reviewer(this.library.canonText()) + P.checkRules(this.library.checkText()), prompt, images: images.slice(0, 14), cwd: t.dir, tools: [], schema: P.REVIEW_SCHEMA, maxTurns: 4, maxUsd: 4, status: 'разбирает дизайн и UX' });
    const v = r.structured || parseJson(r.text) || {};
    const txt = (x, n) => String(x == null ? '' : x).slice(0, n);
    const arr = (x) => (Array.isArray(x) ? x : []);
    const AREAS = ['UX', 'визуал', 'типографика', 'адаптив', 'анимации', 'текст', 'доступность', 'скорость'], SEV = ['критично', 'важно', 'мелочь'];
    const rv = {
      score: clamp(Math.round(+v.score || 0), 0, 10), summary: txt(v.summary, 600),
      strengths: arr(v.strengths).slice(0, 5).map((x) => txt(x, 240)),
      issues: arr(v.issues).slice(0, 14).map((i) => ({ area: AREAS.includes(i.area) ? i.area : 'визуал', severity: SEV.includes(i.severity) ? i.severity : 'важно', where: txt(i.where, 120), problem: txt(i.problem, 400), fix: txt(i.fix, 400), principle: txt(i.principle, 200) }))
        .sort((a, b) => SEV.indexOf(a.severity) - SEV.indexOf(b.severity)),
      top: arr(v.top).slice(0, 3).map((x) => txt(x, 240)),
      lessons: arr(v.lessons).slice(0, 3).map((l) => ({ title: txt(l && l.title, 90), text: txt(l && l.text, 400) })).filter((l) => l.title),
      facts
    };
    const md = [`# Разбор: ${t.title}`, `Оценка: ${rv.score}/10`, '', rv.summary, '',
      '## Сильные стороны', ...rv.strengths.map((x) => '- ' + x), '',
      '## Главное исправить', ...rv.top.map((x, i) => `${i + 1}. ${x}`), '',
      '## Проблемы', ...rv.issues.map((i) => `- **${i.severity}** · ${i.area} · ${i.where}: ${i.problem} → ${i.fix}${i.principle ? ` _(${i.principle})_` : ''}`), '',
      facts.length ? '## Автопроверки\n' + facts.map(([k, val]) => `- ${k}: ${val}`).join('\n') : ''].join('\n');
    t.report = path.join(t.dir, 'report.md');
    fs.writeFileSync(t.report, md, 'utf8');
    t.stage = 2;
    t.status = 'approval';
    this.addDecision({ kind: 'review', taskId: t.id, title: 'Разбор: ' + short(t.title), text: '', thumbs: thumbs.slice(0, 10), data: rv });
    this.toast('eye', 'Разбор готов', 'sky');
  }

  /* ---------- кейс для портфолио ---------- */
  addCase(srcId, lang) {
    const src = this.task(srcId);
    if (!src || src.status !== 'done' || !['design', 'creator', 'adapt', 'site'].includes(src.kind) || !(src.renders || []).length) throw new Error('Кейс собирается из сданной работы с макетами');
    const shots = (src.site && src.site.uiRenders && src.site.uiRenders.length ? src.site.uiRenders : src.renders);
    const t = this.newTask('case', 'Кейс: ' + short(src.title, 50), 'Кейс для портфолио из задачи «' + src.title + '»');
    t.lang = lang;
    t.src = { id: src.id, title: src.title };
    t.srcData = {
      title: src.title, text: src.text, kind: src.kind, ideas: src.ideas || null, cliches: src.cliches || null,
      concepts: (src.concepts || []).map((c) => ({ title: c.title, file: c.file })),
      reviews: (src.reviews || []).map((x) => ({ attempt: x.attempt, score: x.score, summary: x.summary, by: x.by || '' })),
      chiefNote: src.chiefNote || '', feedback: src.feedback || [], designNote: src.designNote || '', doneAt: src.doneAt,
      renders: shots.map((x) => ({ name: x.name, view: x.view, w: x.w, h: x.h, frames: (x.frames || []).map((f) => f.file) })),
      site: src.site ? { platform: src.site.platform, pages: (src.site.pages || []).map((g) => g.name), plan: src.site.plan ? src.site.plan.summary : '' } : null
    };
    t.project = src.project || null;
    return this.pushTask(t);
  }

  async caseFlow(t) {
    const d = t.srcData;
    if (!t.dir) t.dir = ensureDir(path.join(this.cfg.workspace, 'tasks', stamp() + '-keys-' + slug(d.title)));
    const site = ensureDir(path.join(t.dir, 'case')), img = ensureDir(path.join(site, 'img'));
    t.stage = 0;
    this.setNow('writer', t, 'собирает материалы');
    const results = [];
    for (const r of d.renders.slice(0, 6)) {
      try {
        const name = slug(r.name) || 'maket';
        fs.copyFileSync(r.view, path.join(img, name + '.jpg'));
        const frames = (r.frames || []).slice(0, 4).map((f, i) => { const fn = `${name}-f${i + 1}.jpg`; fs.copyFileSync(f, path.join(img, fn)); return 'img/' + fn; });
        results.push({ name: r.name, img: 'img/' + name + '.jpg', w: r.w, h: r.h, frames });
      } catch (e) { /* файл мог пропасть */ }
    }
    if (!results.length) throw new Error('Не нашёл макетов исходной задачи — папку могли удалить');
    t.stage = 1;
    const chosen = new Set((d.concepts || []).map((c) => c.title));
    const prompt = [
      'Задача: ' + (d.text || d.title),
      d.site ? `Это сайт (${d.site.platform === 'shopify' ? 'Shopify-магазин' : d.site.platform === 'static' ? 'сайт на GitHub Pages' : 'макеты страниц'}): ${d.site.plan} Страницы: ${d.site.pages.join(', ')}. Путь: PM → структура (вайрфреймы, утвердил Андрий) → дизайн (утвердил Андрий) → SEO → сборка → проверка на 1920, 1440 и 390.` : '',
      d.ideas ? 'Идеи Творца:\n' + d.ideas.map((x) => `- «${x.title}»${chosen.has(x.title) ? ' (выбрано)' : ''}: ${x.idea} Новизна ${x.novelty}/10.`).join('\n') : '',
      d.cliches && d.cliches.length ? 'Клише, от которых отказались: ' + d.cliches.join('; ') : '',
      d.reviews.length ? 'Проверки критика:\n' + d.reviews.map((x) => `- попытка ${x.attempt}${x.by ? ' (' + x.by + ')' : ''}: ${x.score}/10 — ${x.summary}`).join('\n') : '',
      d.feedback.length ? 'Отзывы Андрия: ' + d.feedback.join(' / ') : '',
      d.chiefNote ? 'Главный: ' + d.chiefNote.slice(0, 600) : '',
      d.designNote ? 'Дизайнер: ' + d.designNote.slice(0, 400) : '',
      'Итоговые макеты: ' + results.map((r) => `${r.name} ${r.w}×${r.h}${r.frames.length ? ' с анимацией' : ''}`).join('; ')
    ].filter(Boolean).join('\n\n');
    const images = results.slice(0, 3).map((r) => ({ type: 'image/jpeg', data: fs.readFileSync(path.join(site, r.img)).toString('base64') }));
    const r = await this.agent('writer', t, { system: P.caseWriter(t.lang), prompt, images, cwd: t.dir, tools: [], schema: P.CASE_SCHEMA, maxTurns: 4, maxUsd: 2, status: 'пишет кейс' });
    const v = r.structured || parseJson(r.text) || {};
    const txt = (x, n) => String(x == null ? '' : x).slice(0, n);
    const arr = (x) => (Array.isArray(x) ? x : []);
    const data = {
      title: txt(v.title || d.title, 120), subtitle: txt(v.subtitle, 300), role: txt(v.role, 160), problem: txt(v.problem, 1500), approach: txt(v.approach, 1500), result: txt(v.result, 1500),
      process: arr(v.process).slice(0, 6).map((x) => ({ title: txt(x && x.title, 120), text: txt(x && x.text, 600) })),
      decisions: arr(v.decisions).slice(0, 5).map((x) => txt(x, 300)), learned: arr(v.learned).slice(0, 4).map((x) => txt(x, 300))
    };
    const ideas = d.ideas ? d.ideas.map((x) => ({ title: x.title, idea: x.idea, palette: x.palette, chosen: chosen.has(x.title) })) : [];
    const pick = ideas.find((x) => x.chosen && x.palette && x.palette.length);
    t.stage = 2;
    fs.writeFileSync(path.join(site, 'index.html'), casepage.build({ lang: t.lang, data, results, ideas, cliches: d.cliches || [], year: new Date(d.doneAt || Date.now()).getFullYear(), accent: pick ? pick.palette[0].hex : '#6A5AE0' }), 'utf8');
    t.caseHtml = path.join(site, 'index.html');
    t.status = 'done';
    t.doneAt = Date.now();
    this.log('Кейс готов: ' + d.title);
    this.toast('notebook', 'Кейс для портфолио готов', 'lav');
  }

  /* ---------- «Творец» ---------- */
  async creatorFlow(t) {
    if (!t.prepared) { t.phase = 'ideas'; t.stage = 0; await this.prepare(t); t.prepared = true; }
    if (!t.concepts || !t.concepts.length) {
      if (!t.ideas || !t.ideas.length || t.regen) { t.phase = 'ideas'; this.changed(); await this.ideate(t); t.regen = false; }
      if (this.S.night.on) {
        const best = t.ideas.map((x, i) => [x.novelty, i]).sort((a, b) => b[0] - a[0]).slice(0, 2).map((x) => x[1]);
        this.pickConcepts(t, best);
        this.log('Ночью Творец выбрал сам: ' + t.concepts.map((c) => c.title).join(', '));
      } else {
        t.phase = 'choose';
        t.status = 'choose';
        this.addDecision({ kind: 'concepts', taskId: t.id, title: 'Выбери идеи: ' + short(t.title), text: '', data: { ideas: t.ideas, cliches: t.cliches || [] } });
        this.toast('sparkle', 'Творец придумал ' + t.ideas.length + ' ' + plural(t.ideas.length, 'идею', 'идеи', 'идей') + ' — выбери, что рисовать', 'lav');
        return;
      }
    }
    t.phase = 'build';
    this.writeConcepts(t);
    await this.designFlow(t);
  }

  pickConcepts(t, picks) {
    const used = new Set();
    t.concepts = picks.map((i) => {
      const c = t.ideas[i];
      let f = slug(c.title) || 'koncept', k = 2;
      while (used.has(f)) f = (slug(c.title) || 'koncept') + '-' + (k++);
      used.add(f);
      return { ...c, file: f };
    });
    t.attempt = 1;
  }

  async ideate(t) {
    const shifts = P.pickShifts(4);
    const inDir = path.join(t.dir, 'inputs');
    const photos = fs.existsSync(inDir) ? fs.readdirSync(inDir).filter((f) => /\.(png|jpe?g)$/i.test(f) && !/\.(view|thumb)\.jpg$/i.test(f)).slice(0, 3).map((f) => path.join(inDir, f)) : [];
    const seen = [
      ...this.library.list().filter((c) => c.shelf === 'concepts' && !c.off).slice(0, 20).map((c) => `${c.title} — ${c.excerpt.slice(0, 100)}`),
      ...(this.S.ideasSeen || []).slice(0, 30).map((x) => `${x.title} — ${x.idea}`)
    ].slice(0, 40);
    const banned = (t.ideasOld || []).map((x) => `${x.title} — ${x.idea}`);
    const prompt = [
      'Задача Андрия: ' + (t.text || t.title),
      'Сдвиги для концептов (по одному на концепт, по порядку):\n' + shifts.map((x, i) => `${i + 1}. ${x.kind}: ${x.value}`).join('\n'),
      seen.length ? 'Уже было в офисе — не повторяй:\n' + seen.map((x) => '• ' + x).join('\n') : '',
      banned.length ? 'Андрий попросил другие идеи. Эти он уже видел — не повторяй ни их, ни их приёмы:\n' + banned.map((x) => '• ' + x).join('\n') : '',
      photos.length ? `Фото из inputs/ (${photos.map((p) => path.basename(p)).join(', ')}) уже приложены к этому сообщению — не открывай их через Read.` : '',
      'Бриф — в brief.md. Верни 4 концепта.'
    ].filter(Boolean).join('\n\n');
    const images = photos.map((p) => this.render.imageFit(p, 1200)).filter(Boolean).map((b) => ({ type: 'image/jpeg', data: b.toString('base64') }));
    const r = await this.agent('creator', t, { system: P.creator(this.library.canonText()), prompt, images, cwd: t.dir, read: [this.library.root], tools: ['Read', 'Glob'], schema: P.IDEAS_SCHEMA, maxTurns: 8, maxUsd: 3, status: 'выписывает клише' });
    const v = r.structured || parseJson(r.text) || {};
    const txt = (x, n) => String(x == null ? '' : x).slice(0, n);
    const ideas = (Array.isArray(v.ideas) ? v.ideas : []).slice(0, 4).map((x, i) => ({
      id: i, title: txt(x.title || 'Идея ' + (i + 1), 80), idea: txt(x.idea, 400), why: txt(x.why, 300),
      shift: txt(x.shift || (shifts[i] ? shifts[i].value : ''), 120), composition: txt(x.composition, 400), motion: txt(x.motion, 400), risk: txt(x.risk, 300),
      palette: (Array.isArray(x.palette) ? x.palette : []).filter((c) => /^#[0-9a-f]{3,8}$/i.test(c && c.hex)).slice(0, 6).map((c) => ({ hex: c.hex, role: txt(c.role, 40) })),
      fonts: (Array.isArray(x.fonts) ? x.fonts : []).slice(0, 3).map((f) => ({ family: txt(f && f.family, 40), use: txt(f && f.use, 60) })),
      avoids: (Array.isArray(x.avoids) ? x.avoids : []).slice(0, 5).map((a) => txt(a, 80)),
      novelty: clamp(Math.round(+x.novelty || 5), 1, 10)
    }));
    if (ideas.length < 2) throw new Error('Творец не смог придумать идеи — переформулируй задачу');
    t.ideas = ideas;
    t.cliches = (Array.isArray(v.cliches) ? v.cliches : []).slice(0, 16).map((c) => txt(c, 120));
    this.S.ideasSeen = [...ideas.map((x) => ({ title: x.title, idea: x.idea.slice(0, 140), at: Date.now() })), ...(this.S.ideasSeen || [])].slice(0, 60);
    this.log(`Творец: ${ideas.length} ${plural(ideas.length, 'идея', 'идеи', 'идей')} для «${short(t.title)}»`);
  }

  conceptText(c, i) {
    return [
      `### ${i + 1}. ${c.title} → out/${c.file}.html`,
      'Идея: ' + c.idea, c.why ? 'Почему подходит: ' + c.why : '', 'Сдвиг: ' + c.shift,
      'Палитра: ' + c.palette.map((p) => `${p.hex} — ${p.role}`).join('; '),
      'Шрифты: ' + c.fonts.map((f) => `${f.family} — ${f.use}`).join('; '),
      'Композиция: ' + c.composition, 'Движение: ' + c.motion,
      c.avoids.length ? 'Не классика (обходит): ' + c.avoids.join('; ') : '', c.risk ? 'Риск: ' + c.risk : ''
    ].filter(Boolean).join('\n');
  }

  writeConcepts(t) {
    const md = ['# Выбранные концепты (режим «Творец»)', '', t.concepts.map((c, i) => this.conceptText(c, i)).join('\n\n'), '',
      '## Кладбище клише этой задачи — запрещено', (t.cliches || []).map((c) => '- ' + c).join('\n') || '- (нет)', '',
      '## Затёрто везде — тоже запрещено', [...P.GLOBAL_CLICHES, ...(this.S.cliches || []).slice(-12)].map((c) => '- ' + c).join('\n')].join('\n');
    fs.writeFileSync(path.join(t.dir, 'concepts.md'), md, 'utf8');
  }

  async creatorCritic(t, files) {
    const images = [];
    const order = [];
    for (const r of files.slice(0, 4)) {
      images.push({ type: 'image/jpeg', data: fs.readFileSync(r.view).toString('base64') });
      const fr = (r.frames || []).slice(0, 4);
      fr.forEach((f) => images.push({ type: 'image/jpeg', data: fs.readFileSync(f.file).toString('base64') }));
      order.push(`${r.name} ${r.w}×${r.h}: постер${fr.length ? ' + ' + fr.length + ' кадра движения' : ' (анимаций нет!)'}`);
    }
    const seen = (this.S.ideasSeen || []).slice(t.ideas ? t.ideas.length : 0, 30).map((x) => x.title).join('; ');
    const prompt = [
      'Задача: ' + (t.text || t.title),
      t.feedback.length ? 'Андрий просил: ' + t.feedback.join(' / ') : '',
      'Концепты:\n' + (t.concepts || []).map((c, i) => this.conceptText(c, i)).join('\n\n'),
      t.cliches && t.cliches.length ? 'Клише категории (запрещено): ' + t.cliches.join('; ') : '',
      seen ? 'Уже было в офисе: ' + seen : '',
      'Картинки по порядку: ' + order.join(' | '),
      'Канон:\n' + this.library.canonText(1800),
      'Замеры офиса (факты из макетов):\n' + files.map((r) => `- ${r.name}: ${measureLine(r.facts)}`).join('\n')
    ].filter(Boolean).join('\n\n');
    const again = ['Дизайнер исправил концепты по твоим замечаниям. Новые постеры и кадры — на картинках: ' + order.join(' | '), 'Замеры офиса:\n' + files.map((r) => `- ${r.name}: ${measureLine(r.facts)}`).join('\n'), 'Сначала проверь каждое своё прошлое замечание: исправлено или нет. Новые замечания — только критичные.'].join('\n\n');
    const r = await this.agent('critic', t, { system: P.creatorCritic + P.SEVERITY + P.checkRules(this.library.checkText()), prompt: again, freshPrompt: prompt, sess: 'critic', images: images.slice(0, 20), cwd: t.dir, tools: [], schema: P.CRITIC_SCHEMA, maxTurns: 4, maxUsd: 2, status: 'проверяет новизну и ремесло' });
    return this.judge(r, t);
  }

  saveConcepts(t) {
    for (const c of t.concepts || []) {
      const r = (t.renders || []).find((x) => x.name === c.file) || null;
      let thumb = '';
      if (r) {
        try {
          const name = 'assets/' + c.file + '-' + Date.now().toString(36) + '.jpg';
          fs.copyFileSync(r.thumb, path.join(this.library.root, 'concepts', name));
          thumb = 'concepts/' + name;
        } catch (e) { /* без превью */ }
      }
      this.library.add('concepts', {
        title: c.title,
        body: [c.idea, '**Палитра:** ' + c.palette.map((p) => `${p.hex} — ${p.role}`).join('; '), '**Шрифты:** ' + c.fonts.map((f) => `${f.family} — ${f.use}`).join('; '),
          '**Композиция:** ' + c.composition, '**Движение:** ' + c.motion, '**Сдвиг:** ' + c.shift, c.avoids.length ? '**Не классика:** ' + c.avoids.join('; ') : '',
          'Задача: ' + t.title + (r && r.html ? '\nЖивой макет: ' + path.join(t.dir, 'result', path.basename(r.html)) : '')].filter(Boolean).join('\n\n'),
        tags: ['творец'], source: 'Творец', palette: c.palette.map((p) => p.hex), fonts: c.fonts.map((f) => f.family), thumb
      });
    }
  }

  /* ---------- куратор ---------- */
  async curate(t) {
    const ws = this.cfg.workspace;
    if (!t.dir) t.dir = ensureDir(path.join(ws, 'tasks', stamp() + '-gaid-' + slug(t.title)));
    t.stage = 0;
    this.setNow('curator', t, 'открывает источники');
    const atts = await this.curateSources(t); // палитры и галереи агенты разбирают сами; null — уже всё сделано
    if (!atts) return;
    const sources = [];
    for (const a of atts) {
      if (a.kind === 'link') {
        this.setNow('curator', t, 'снимает ' + a.name);
        try { sources.push({ kind: 'site', ...(await this.render.captureSite(a.url, path.join(t.dir, 'shots'), slug(a.name))) }); } catch (e) { this.log('Сайт не открылся: ' + a.url); }
      } else if (IMG.test(a.path)) {
        const dest = await this.normImage(copyInto(a.path, ensureDir(path.join(t.dir, 'photos'))));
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
  async decide(id, action, comment = '', extra = {}) {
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
    if (t && t.kind === 'site' && ['ask', 'approve', 'help'].includes(d.kind)) {
      await this.siteDecide(d, t, action, comment, extra);
    } else if (d.kind === 'result' && t) {
      if (action === 'yes') { await (t.kind === 'site' ? this.deliverSite(t) : this.deliver(t)); this.librarian(t, 'принял работу', comment); } else {
        if (!comment) { S.decisions.push(d); throw new Error('Напиши, что доработать'); }
        t.feedback.push(comment);
        if (t.kind === 'site') t.site.phase = 'build';
        t.attempt = 1;
        t.round = 0;
        t.roundsCap = null;
        this.log('Вернул на доработку: ' + t.title);
        this.requeue(t, true);
        this.librarian(t, 'вернул на доработку', comment);
      }
    } else if (d.kind === 'help' && t) {
      if (action === 'accept' && !(t.renders || []).length) { S.decisions.push(d); throw new Error('Принимать нечего — макетов нет'); }
      const stuck = !!(d.data && d.data.stuck);
      if (action === 'chief') { if (comment) t.feedback.push(comment); t.wantChief = true; this.requeue(t, true); }
      else if (action === 'retry') {
        if (['budget', 'turns'].includes(t.lastErr)) t.boost = Math.min(4, (t.boost || 1) * 2);
        if (comment) t.feedback.push(comment);
        if (stuck) { t.roundsCap = (t.round || 0) + 1; t.attempt++; } else t.attempt = 1; // «не сошлось» — ещё один раунд в той же беседе
        this.requeue(t, true);
      } else if (action === 'accept') { await this.deliver(t); } else { t.status = 'stopped'; }
    } else if (d.kind === 'concepts' && t) {
      if (action === 'draw') {
        const picks = [...new Set((extra.picks || []).map(Number))].filter((i) => t.ideas && t.ideas[i]);
        if (!picks.length) { S.decisions.push(d); throw new Error('Выбери хотя бы одну идею'); }
        this.pickConcepts(t, picks);
        this.log('Рисуем: ' + t.concepts.map((c) => c.title).join(', '));
        this.requeue(t, true);
      } else if (action === 'more') {
        t.ideasOld = [...(t.ideasOld || []), ...(t.ideas || [])].slice(-12);
        t.regen = true;
        this.log('Творец ищет другие идеи: ' + t.title);
        this.requeue(t, true);
      } else t.status = 'stopped';
    } else if (d.kind === 'brake' && t) {
      if (action === 'more') { t.capX = (t.capX || 1) + 1; this.log('Тормоз поднят для «' + short(t.title) + '»'); this.requeue(t, true); }
      else if (action === 'accept' && t.lp) { t.lp.finish = true; this.log('«' + short(t.title) + '»: хватит — куратор делает выводы из изученного'); this.requeue(t, true); }
      else if (action === 'accept') {
        if (!(t.renders || []).length) { S.decisions.push(d); throw new Error('Принимать нечего — макетов нет'); }
        await (t.kind === 'site' ? this.deliverSite(t) : this.deliver(t));
      } else t.status = 'stopped';
    } else if (d.kind === 'review' && t) {
      let n = 0;
      if (action === 'lessons') {
        for (const l of (d.data && d.data.lessons) || []) {
          if (this.library.list().some((c) => c.title.toLowerCase() === l.title.toLowerCase())) continue;
          this.library.add('lessons', { title: l.title, body: l.text, tags: ['разбор'], source: 'Ревьюер' });
          n++;
        }
        S.stats.lessons += n;
      }
      const rv = d.data || {};
      this.library.add('notes', { title: 'Разбор: ' + t.title, body: [`Оценка ${rv.score}/10. ${rv.summary || ''}`, (rv.top || []).length ? 'Главное исправить:\n' + rv.top.map((x, i) => `${i + 1}. ${x}`).join('\n') : '', t.report ? 'Отчёт: ' + t.report : ''].filter(Boolean).join('\n\n'), tags: ['разбор'], source: 'Ревьюер' });
      t.status = 'done';
      t.stage = 3;
      t.doneAt = Date.now();
      this.toast('book', n ? `Разбор в «Конспектах», уроков записано: ${n}` : 'Разбор сохранён в «Конспектах»', 'sky');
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
  shutdown() { this.closing = true; clearInterval(this.nightTimer); clearInterval(this.limitsTimer); for (const r of this.runs.values()) r.ac.abort(); this.store.save(true); }
}

// Этапы 2–3 (сайты) и проекты по клиентам — отдельным модулем
Object.assign(Office.prototype, require('./site')({ issueLines, measureLine, short, parseJson, clamp, plural, HARD }));
Object.assign(Office.prototype, require('./taste')({ parseJson, short, plural, hostOf }));
Object.assign(Office.prototype, require('./learn')({ parseJson, short, plural, hostOf }));
Object.assign(Office.prototype, require('./etude')({ parseJson, short, plural, hostOf }));

module.exports = { Office, unzipTo, copyTree, parseJson };
