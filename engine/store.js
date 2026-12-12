'use strict';
const path = require('path');
const { readJson, writeJson, ensureDir, isoWeek } = require('./util');

const ROLES = ['designer', 'critic', 'curator', 'librarian', 'chief', 'creator', 'reviewer', 'writer', 'pm', 'product', 'seo', 'coder'];
const DEFAULT_CONFIG = {
  workspace: '',
  models: { designer: 'sonnet', critic: 'sonnet', curator: 'haiku', librarian: 'haiku', chief: 'opus', creator: 'opus', reviewer: 'opus', writer: 'sonnet', pm: 'sonnet', product: 'sonnet', seo: 'haiku', coder: 'sonnet' },
  weeklyBudget: 1500, // тысяч «весовых» токенов в неделю — свой счётчик офиса
  planStop: 90, // агенты встают, когда недельный лимит подписки Claude дошёл до этого процента
  attempts: 2, // раундов проверки критиком, потом — вопрос Андрию
  restAt: 85, // перерыв длинного обучения: 5-часовой лимит подписки дошёл до этого % — ждём сброса
  taskCap: 3, // тормоз: % недели на одну задачу (Творцу ×2), 0 — без тормоза
  cfgV: 5,
  night: { until: '08:00', tasks: 5, chief: 2 },
  key: '' // ключ или токен Claude, зашифрован средствами Windows (safeStorage)
};

const emptyState = () => ({
  v: 2,
  tasks: [],
  decisions: [],
  stats: { week: isoWeek(), tokens: 0, cost: 0, done: 0, lessons: 0, chief: 0, repeats: 0 },
  night: { on: false, startedAt: 0, done: 0, chief: 0 },
  log: [],
  access: [],
  ideasSeen: [],
  costs: [],
  projects: []
});

function createStore({ userData, defaultWorkspace, crypt }) {
  const cfgFile = path.join(userData, 'config.json');
  const raw = readJson(cfgFile, {});
  const config = {
    ...DEFAULT_CONFIG, ...raw,
    models: { ...DEFAULT_CONFIG.models, ...(raw.models || {}) },
    night: { ...DEFAULT_CONFIG.night, ...(raw.night || {}) }
  };
  if (!config.workspace) config.workspace = defaultWorkspace;
  // 0.5 «команда продолжает»: старые значения по умолчанию → новые (критик Sonnet, главный Opus, 2 раунда, тормоз 3%)
  if ((raw.cfgV || 0) < 5) {
    if (raw.models && raw.models.critic === 'haiku') config.models.critic = 'sonnet';
    if (raw.models && raw.models.chief === 'fable') config.models.chief = 'opus';
    if (raw.attempts == null || raw.attempts === 3 || raw.attempts > 3) config.attempts = 2;
    if (raw.taskCap == null) config.taskCap = 3;
    config.cfgV = 5;
    if (Object.keys(raw).length) { try { writeJson(cfgFile, config); } catch (e) { /* сохранится при следующей правке */ } }
  }

  let state = null, saveT = null;
  const stateFile = () => path.join(config.workspace, 'office.json');

  function loadState() {
    ensureDir(config.workspace);
    const s = readJson(stateFile(), null);
    state = s && s.v === 2 ? { ...emptyState(), ...s, ideasSeen: s.ideasSeen || [], costs: s.costs || [], projects: s.projects || [], stats: { ...emptyState().stats, ...s.stats }, night: { ...emptyState().night, ...s.night } } : emptyState();
    // задачи, прерванные закрытием программы, возвращаем в очередь
    for (const t of state.tasks) if (t.status === 'working') { t.status = 'queued'; t.now = null; }
    return state;
  }

  return {
    ROLES,
    get config() { return config; },
    get state() { return state || loadState(); },
    loadState,
    saveConfig() { writeJson(cfgFile, config); },
    save(now) {
      clearTimeout(saveT);
      const run = () => { try { writeJson(stateFile(), state); } catch (e) { /* диск занят — сохраним в следующий раз */ } };
      if (now) run(); else saveT = setTimeout(run, 300);
    },
    setKey(plain) {
      if (!plain) { config.key = ''; this.saveConfig(); return true; }
      if (!crypt || !crypt.available()) throw new Error('Windows не даёт зашифровать ключ — сохранение отменено');
      config.key = crypt.encrypt(plain); this.saveConfig(); return true;
    },
    getKey() {
      if (!config.key || !crypt) return '';
      try { return crypt.decrypt(config.key); } catch (e) { return ''; }
    },
    weekRoll() {
      const w = isoWeek();
      if (state.stats.week !== w) Object.assign(state.stats, { week: w, tokens: 0, cost: 0, lessons: 0, chief: 0, repeats: 0 });
    }
  };
}

module.exports = { createStore, DEFAULT_CONFIG, ROLES };
