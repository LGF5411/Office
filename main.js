'use strict';
const { app, BrowserWindow, shell, ipcMain, dialog, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');
const { createStore, ROLES } = require('./engine/store');
const { Library, SHELVES } = require('./engine/library');
const { Office } = require('./engine/office');
const render = require('./engine/render');
const { inside } = require('./engine/util');

const MOCK = process.env.AGENT_OFFICE_MOCK === '1';
const claude = MOCK ? require('./test/mock-claude') : require('./engine/claude');
if (process.env.AGENT_OFFICE_USERDATA) app.setPath('userData', process.env.AGENT_OFFICE_USERDATA);
app.setAppUserModelId('com.lgf.agentoffice');

let win = null, office = null, quitting = false;

function send(ch, data) { if (win && !win.isDestroyed()) win.webContents.send(ch, data); }

function createWindow() {
  win = new BrowserWindow({
    width: 1320, height: 860, minWidth: 980, minHeight: 640, show: false,
    title: 'Офис агентов', backgroundColor: '#F5F3FA', autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) { e.preventDefault(); if (/^https:\/\//i.test(url)) shell.openExternal(url); } });
  win.on('close', (e) => {
    if (quitting || !office || !office.busy()) return;
    const r = dialog.showMessageBoxSync(win, {
      type: 'question', buttons: ['Закрыть', 'Остаться'], defaultId: 1, cancelId: 1, title: 'Офис агентов',
      message: 'Агенты сейчас работают', detail: 'Текущий шаг прервётся, а задача вернётся в очередь и продолжится при следующем запуске.'
    });
    if (r === 1) e.preventDefault();
  });
}

async function pickFiles({ folder, title }) {
  const r = await dialog.showOpenDialog(win, { title: title ? 'Агент просит: ' + String(title).slice(0, 90) : 'Выбери файлы', properties: folder ? ['openDirectory'] : ['openFile', 'multiSelections'] });
  return r.canceled ? [] : r.filePaths;
}

function setConfig(p) {
  const cfg = office.cfg;
  const pick = (v, list) => (list.includes(v) ? v : null);
  if (p.models) for (const r of ROLES) { const m = pick(p.models[r], Object.keys(claude.MODELS)); if (m) cfg.models[r] = m; }
  if (p.weeklyBudget != null) cfg.weeklyBudget = Math.max(100, Math.min(100000, Math.round(+p.weeklyBudget) || cfg.weeklyBudget));
  if (p.planStop != null && [70, 80, 90, 95, 100].includes(+p.planStop)) cfg.planStop = +p.planStop;
  if (p.attempts != null) cfg.attempts = Math.max(1, Math.min(3, Math.round(+p.attempts) || cfg.attempts));
  if (p.taskCap != null && [0, 1, 2, 3, 5, 8].includes(+p.taskCap)) cfg.taskCap = +p.taskCap;
  if (p.night) {
    if (/^\d{2}:\d{2}$/.test(p.night.until || '')) cfg.night.until = p.night.until;
    if (p.night.tasks != null) cfg.night.tasks = Math.max(1, Math.min(30, Math.round(+p.night.tasks) || cfg.night.tasks));
    if (p.night.chief != null) cfg.night.chief = Math.max(0, Math.min(10, Math.round(+p.night.chief)));
  }
  office.store.saveConfig();
  office.changed();
  office.kick();
  return true;
}

async function changeWorkspace() {
  if (office.busy()) throw new Error('Сначала дождись агентов или останови задачу');
  const r = await dialog.showOpenDialog(win, { title: 'Рабочая папка офиса', properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths[0]) return false;
  office.cfg.workspace = r.filePaths[0];
  office.store.saveConfig();
  office.open();
  office.changed();
  office.kick();
  return true;
}

function openTarget(t = {}) {
  const ws = office.cfg.workspace;
  if (t.kind === 'workspace') return shell.openPath(ws);
  const p = String(t.path || '');
  if (!p || !inside(p, ws) || !fs.existsSync(p)) throw new Error('Файл не найден');
  if (t.kind === 'show') { shell.showItemInFolder(p); return ''; }
  return shell.openPath(p);
}

async function act(type, p) {
  switch (type) {
    case 'task': return office.addTask(p);
    case 'decide': return office.decide(String(p.id), String(p.action), p.comment, {
      picks: Array.isArray(p.picks) ? p.picks.slice(0, 4) : [],
      answers: Array.isArray(p.answers) ? p.answers.slice(0, 3).map((a) => String(a || '').slice(0, 300)) : [],
      platform: ['static', 'shopify', 'none'].includes(p.platform) ? p.platform : '', url: String(p.url || '').trim().slice(0, 200)
    });
    case 'stop': return office.stop(p.id);
    case 'resume': return office.resume(p.id);
    case 'remove': return office.remove(p.id);
    case 'sos': return office.sos(p.id);
    case 'night': return office.setNight(!!p.on);
    case 'config': return setConfig(p);
    case 'key': office.store.setKey(String(p.value || '').trim()); return office.checkConn();
    case 'login': return claude.openLogin(office.cfg.workspace);
    case 'check': return office.checkConn();
    case 'limits': return office.refreshLimits(true);
    case 'workspace': return changeWorkspace();
    case 'releases': shell.openExternal('https://github.com/LGF5411/Office/releases/latest'); return true;
    case 'open': return openTarget(p);
    case 'adapt': return office.addAdapt(String(p.taskId), String(p.master || ''), Array.isArray(p.sizes) ? p.sizes.slice(0, 12) : []);
    case 'case': return office.addCase(String(p.taskId), ['en', 'ru', 'et'].includes(p.lang) ? p.lang : 'en');
    case 'libAdd': {
      const title = String(p.title || '').trim();
      if (!title) throw new Error('Нужно название');
      const id = office.library.add(SHELVES.includes(p.shelf) ? p.shelf : 'notes', { title: title.slice(0, 100), body: String(p.text || '').slice(0, 20000), source: 'Андрий' });
      office.changed();
      return id;
    }
    case 'libArchive': office.library.archive(String(p.id)); office.changed(); return true;
    case 'libToggle': return office.libToggle(String(p.id), !!p.off);
    case 'libDelete': return office.libDelete(String(p.id));
    case 'libRestore': return office.libRestore(String(p.id));
    case 'palToggle': return office.palToggle(String(p.id));
    case 'palDelete': return office.palDelete(String(p.id));
    case 'palRefresh': return office.palRefresh();
    case 'etude': return office.addEtude(String(p.id));
    case 'etudes': return office.addEtudes(String(p.taskId));
    case 'projectAdd': return office.addProject({ name: p.name, client: p.client, notes: p.notes });
    case 'projectSave': return office.saveProject({ id: String(p.id), name: p.name, client: p.client, notes: p.notes });
    case 'projectRemove': return office.removeProject(String(p.id));
    case 'projectFileDel': return office.removeProjectFile(String(p.id), String(p.name || ''));
    case 'projectFiles': {
      const r = await dialog.showOpenDialog(win, { title: 'Файлы проекта: логотип, шрифты, фото, гайдлайн', properties: ['openFile', 'multiSelections'] });
      if (r.canceled || !r.filePaths.length) return 0;
      return office.addProjectFiles(String(p.id), r.filePaths.slice(0, 30));
    }
    default: throw new Error('Неизвестное действие');
  }
}

function ours(e) { return String((e.senderFrame && e.senderFrame.url) || '').startsWith('file://'); }

function ipc() {
  ipcMain.handle('office:get', (e) => (ours(e) ? office.snapshot() : null));
  ipcMain.handle('office:act', async (e, type, p) => {
    if (!ours(e)) return { ok: false, error: 'нет доступа' };
    try { return { ok: true, data: await act(String(type), p || {}) }; } catch (err) { return { ok: false, error: (err && err.message) || String(err) }; }
  });
  ipcMain.handle('office:pick', async (e, kind) => {
    if (!ours(e)) return [];
    const filters = {
      photo: [{ name: 'Изображения', extensions: ['png', 'jpg', 'jpeg', 'webp', 'avif', 'gif', 'svg'] }],
      archive: [{ name: 'Архивы', extensions: ['zip', 'rar', '7z', 'tar', 'gz'] }]
    }[kind];
    const r = await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'], filters });
    if (r.canceled) return [];
    return r.filePaths.map((p) => ({ kind: ['photo', 'archive'].includes(kind) ? kind : 'file', path: p, name: path.basename(p), size: fs.statSync(p).size }));
  });
  ipcMain.handle('update:install', (e) => {
    if (!ours(e) || office.update.state !== 'ready') return false;
    quitting = true;
    office.shutdown();
    setImmediate(() => autoUpdater.quitAndInstall(true, true));
    return true;
  });
  ipcMain.handle('update:check', (e) => (ours(e) ? checkUpdates() : null));
}

function setUpd(u) { office.update = u; office.changed(); }
async function checkUpdates() {
  if (!app.isPackaged || MOCK) return office.update;
  try { await autoUpdater.checkForUpdates(); } catch (e) { updError(e); }
  return office.update;
}
// Ошибка обновления: причина видна в Настройках и журнале; до двух повторов через 2 минуты
let updRetries = 0, updRetryT = null, updLast = '';
function updError(e) {
  let msg = String((e && e.message) || e).split('\n')[0].replace(/\s+/g, ' ').slice(0, 240);
  // 404 от GitHub — репозиторий закрытый или релиз ещё собирается: без токена программа его не видит
  if (/\b404\b|HttpError: 404|Cannot find latest\.yml|Unable to find latest version/i.test(msg)) msg = 'GitHub не отдаёт релиз (404): репозиторий LGF5411/Office закрытый или релиз ещё собирается. Сделай репозиторий публичным: Settings → General → Danger Zone → Change visibility → Public';
  const phase = office.update && office.update.state === 'downloading' ? 'download' : 'check';
  if (office.update && office.update.state === 'error' && updLast === msg) return; // событие и отказ промиса — одна ошибка
  updLast = msg;
  setUpd({ state: 'error', phase, error: msg, version: office.update && office.update.version });
  office.log((phase === 'download' ? 'Обновление не скачалось: ' : 'Обновление не проверилось: ') + msg.slice(0, 140));
  if (updRetries < 2 && !updRetryT) { updRetries++; updRetryT = setTimeout(() => { updRetryT = null; updLast = ''; checkUpdates(); }, 120000); }
}
function setupUpdater() {
  if (!app.isPackaged || MOCK) { office.update = { state: 'dev' }; return; }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => { if (office.update.state !== 'ready') setUpd({ state: 'checking' }); });
  autoUpdater.on('update-available', (i) => setUpd({ state: 'downloading', version: i.version, percent: 0 }));
  autoUpdater.on('update-not-available', () => setUpd({ state: 'latest', at: Date.now() }));
  autoUpdater.on('download-progress', (p) => setUpd({ ...office.update, state: 'downloading', percent: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', (i) => {
    setUpd({ state: 'ready', version: i.version });
    office.toast('sparkle', 'Обновление ' + i.version + ' готово — установится при перезапуске', 'lav');
  });
  autoUpdater.on('error', updError);
  autoUpdater.on('update-not-available', () => { updRetries = 0; });
  autoUpdater.on('update-downloaded', () => { updRetries = 0; });
  setTimeout(checkUpdates, 8000);
  setInterval(checkUpdates, 3 * 3600 * 1000);
}

function start() {
  if (claude.setVersion) claude.setVersion(app.getVersion());
  const store = createStore({
    userData: app.getPath('userData'),
    defaultWorkspace: path.join(app.getPath('documents'), 'Agent Office'),
    crypt: {
      available: () => safeStorage.isEncryptionAvailable(),
      encrypt: (s) => safeStorage.encryptString(s).toString('base64'),
      decrypt: (b) => safeStorage.decryptString(Buffer.from(b, 'base64'))
    }
  });
  office = new Office({ store, claude, render, Library, version: app.getVersion(), ui: { pickFiles } });
  office.on('state', () => send('office:state', office.snapshot()));
  office.on('toast', (t) => send('office:toast', t));
  ipc();
  createWindow();
  setupUpdater();
  office.checkConn();
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(start);
  app.on('before-quit', () => { quitting = true; if (office) office.shutdown(); });
  app.on('window-all-closed', () => app.quit());
}
