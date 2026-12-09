'use strict';
(() => {
  const $ = (s) => document.querySelector(s);
  const API = window.office;

  /* ---------- Иконки ---------- */
  const P = {
    office: 'M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M8 8h3M8 12h3M8 16h3M3 21h18',
    inbox: 'M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5',
    book: 'M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3zM21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z',
    users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 3.5a4 4 0 0 1 0 7M22 21a7 7 0 0 0-4-6.3',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
    alert: 'M12 3l9.5 17h-19zM12 10v4M12 17.5v.5',
    photo: 'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM21 16l-5-5-9 9M10.5 9.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    box: 'M3 7h18v13H3zM3 7l2-3h14l2 3M10 11h4',
    file: 'M6 3h8l4 4v14H6zM14 3v4h4',
    folder: 'M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
    arrow: 'M5 12h14M13 6l6 6-6 6',
    x: 'M6 6l12 12M18 6L6 18',
    check: 'M5 12.5l4.5 4.5L19 7',
    clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2',
    gauge: 'M4 17a8 8 0 1 1 16 0M12 17l4-5',
    chip: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
    flag: 'M5 21V4h12l-2.5 4 2.5 4H5',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    lock: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3',
    monitor: 'M3 4h18v12H3zM8 20h8M12 16v4',
    star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
    compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z',
    bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z',
    list: 'M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5',
    notebook: 'M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6zM6 3v18M9 8h6M9 12h6',
    sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z',
    plus: 'M12 5v14M5 12h14',
    chevron: 'M9 6l6 6-6 6',
    down: 'M6 9l6 6 6-6',
    shield: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z',
    repeat: 'M4 11a8 8 0 0 1 14-5l2 2M20 13a8 8 0 0 1-14 5l-2-2',
    paint: 'M12 21a9 9 0 1 1 9-9c0 2-1.5 3-3 3h-2a2 2 0 0 0-1 3.7A2 2 0 0 1 12 21zM7.5 11.5h.01M10.5 7.5h.01M15.5 8.5h.01',
    crown: 'M3 18h18M4 18l-1-10 5 4 4-7 4 7 5-4-1 10',
    layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
    play: 'M7 4l13 8-13 8z',
    pause: 'M8 5v14M16 5v14',
    stop: 'M6 6h12v12H6z',
    undo: 'M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3',
    key: 'M15 7a4 4 0 1 1-3.9 5H3v3h3v3h3v-3h2.1A4 4 0 0 1 15 7zM16 10h.01',
    download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    coin: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM9.5 9.5h3.5a1.5 1.5 0 0 1 0 3H11a1.5 1.5 0 0 0 0 3h3.5M12 7.5v1.5M12 15.5V17'
  };
  const ic = (n, s = 18) => `<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n] || P.sparkle}"/></svg>`;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const TONE = {
    mint: '--t-soft:var(--mint-soft);--t-text:var(--mint-text)',
    sky: '--t-soft:var(--sky-soft);--t-text:var(--sky-text)',
    rose: '--t-soft:var(--rose-soft);--t-text:var(--rose-text)',
    lav: '--t-soft:var(--lav-soft);--t-text:var(--pri-text)',
    peach: '--t-soft:var(--peach-soft);--t-text:var(--peach-text)',
    grey: '--t-soft:var(--soft);--t-text:var(--muted)'
  };

  /* ---------- Справочники ---------- */
  const STAGES = [
    { name: 'Бриф', icon: 'flag' }, { name: 'Дизайн', icon: 'paint' }, { name: 'Проверка', icon: 'eye' },
    { name: 'Твоё «да»', icon: 'inbox' }, { name: 'Сдача', icon: 'box' }
  ];
  const GSTAGES = [{ name: 'Источники', icon: 'link' }, { name: 'Разбор', icon: 'eye' }, { name: 'В библиотеке', icon: 'book' }];
  const TEAM = [
    { id: 'designer', name: 'Графический дизайнер', short: 'Дизайнер', ini: 'ГД', tone: 'mint', stage: 1, role: 'Баннеры, визуалы, макеты' },
    { id: 'critic', name: 'Критик', short: 'Критик', ini: 'Кр', tone: 'sky', stage: 1, role: 'Проверяет по канону и урокам' },
    { id: 'curator', name: 'Куратор гайдов', short: 'Куратор', ini: 'Ку', tone: 'rose', stage: 1, role: 'Делает гайды из твоих источников' },
    { id: 'librarian', name: 'Библиотекарь', short: 'Библиотекарь', ini: 'Б', tone: 'lav', stage: 1, role: 'Предлагает уроки после задач' },
    { id: 'chief', name: 'Главный', short: 'Главный', ini: 'Гл', tone: 'peach', stage: 1, role: 'Приходит, когда дела плохи' },
    { id: 'product', name: 'Продуктовый дизайнер', short: 'Продуктовый', ini: 'ПД', tone: 'grey', stage: 2, role: 'UX, потом UI для сайтов' },
    { id: 'pm', name: 'PM', short: 'PM', ini: 'PM', tone: 'grey', stage: 2, role: 'Делит задачи, следит за бюджетом' },
    { id: 'seo', name: 'SEO', short: 'SEO', ini: 'SEO', tone: 'grey', stage: 2, role: 'Структура до, аудит после' },
    { id: 'coder', name: 'Кодер', short: 'Кодер', ini: 'К', tone: 'grey', stage: 3, role: 'Собирает сайты' }
  ];
  const SHELVES = [
    { id: 'canon', name: 'Канон', icon: 'star', tone: 'lav' }, { id: 'guides', name: 'Гайды', icon: 'compass', tone: 'rose' },
    { id: 'lessons', name: 'Уроки', icon: 'bulb', tone: 'peach' }, { id: 'recipes', name: 'Рецепты', icon: 'list', tone: 'mint' },
    { id: 'refs', name: 'Референсы', icon: 'photo', tone: 'sky' }, { id: 'archive', name: 'Архив', icon: 'box', tone: 'grey' },
    { id: 'notes', name: 'Конспекты', icon: 'notebook', tone: 'grey' }
  ];
  const NAV = [
    { id: 'office', name: 'Офис', icon: 'office' }, { id: 'decisions', name: 'Решения', icon: 'inbox' },
    { id: 'library', name: 'Библиотека', icon: 'book' }, { id: 'team', name: 'Команда', icon: 'users' },
    { id: 'settings', name: 'Настройки', icon: 'gear' }
  ];
  const DK = {
    pc: { icon: 'monitor', tone: 'sky', label: 'Доступ к ПК', acts: [['yes', 'Выбрать файлы', 'pri'], ['no', 'Отказать', 'ghost']] },
    lesson: { icon: 'bulb', tone: 'peach', label: 'Урок', acts: [['yes', 'Записать', 'pri'], ['no', 'Отклонить', 'ghost']] },
    result: { icon: 'check', tone: 'mint', label: 'Работа', acts: [['yes', 'Принять работу', 'pri'], ['no', 'На доработку', '']], comment: 'Что доработать — для «На доработку»' },
    help: { icon: 'alert', tone: 'rose', label: 'Подсказка', acts: [['retry', 'Попробовать снова', 'pri'], ['accept', 'Принять как есть', ''], ['stop', 'Остановить', 'ghost']], comment: 'Подсказка агентам: что изменить' }
  };
  const MODELS = [['haiku', 'Haiku 5.5'], ['sonnet', 'Sonnet 5.5'], ['opus', 'Opus 5.5'], ['fable', 'Fable 5.2']];
  const MODEL_HINT = { designer: 'Sonnet — норма, Opus — для сложного', critic: 'Haiku экономит, Sonnet строже', curator: 'Haiku хватает', librarian: 'Haiku хватает', chief: 'Fable, если нет — Opus' };

  /* ---------- Состояние ---------- */
  let S = null;
  const U = { view: 'office', shelf: 'canon', details: false, linkOpen: false, picker: false, mode: 'task', draft: '', atts: [], picks: [], taskId: null, comments: {}, note: null, keyOpen: false, sig: {}, dirty: false };
  try { U.draft = localStorage.getItem('ao.draft') || ''; } catch (e) { /* без черновика */ }

  const member = (id) => TEAM.find((m) => m.id === id);
  const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
  const size = (b) => (b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' МБ' : Math.max(1, Math.round(b / 1024)) + ' КБ');
  const time = (ts) => { const d = new Date(ts); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const ktok = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' млн' : Math.round(n / 1000) + ' тыс.');
  const pct = () => (S ? Math.min(100, Math.round(S.stats.tokens / Math.max(1, S.stats.budget) * 100)) : 0);
  const av = (id, cls = '', dot = '') => { const m = member(id) || member('designer'); return `<span class="av ${cls}" style="${TONE[m.tone]}">${m.ini}${dot !== null ? `<span class="st ${dot}"></span>` : ''}</span>`; };
  const meAv = () => '<span class="av" style="' + TONE.lav + '">Ты</span>';

  async function act(type, payload) {
    const r = await API.act(type, payload || {});
    if (!r || !r.ok) toast('alert', (r && r.error) || 'Не получилось', 'peach');
    return r || { ok: false };
  }

  function curTask() {
    if (!S) return null;
    const ts = S.tasks;
    return ts.find((t) => t.id === U.taskId) || ts.find((t) => t.id === S.current) ||
      [...ts].reverse().find((t) => ['approval', 'waiting'].includes(t.status)) ||
      ts.find((t) => t.status === 'queued') || ts[ts.length - 1] || null;
  }
  const PAUSE = {
    auth: ['alert', 'ждёт подключения Claude'], budget: ['gauge', 'недельный лимит офиса исчерпан'],
    limit: ['clock', 'лимит Claude — продолжу позже'], night: ['moon', 'ночной лимит задач — утром продолжу']
  };
  function statusText(t) {
    if (t.status === 'working') return (t.now && t.now.text) || 'в работе';
    if (t.status === 'queued') return S.pause && PAUSE[S.pause.reason] ? PAUSE[S.pause.reason][1] : 'в очереди';
    if (t.status === 'approval') return S.night.on ? 'решишь утром' : 'ждёт твоё «да»';
    if (t.status === 'waiting') return t.error ? 'сбой — нужна помощь' : 'нужна подсказка';
    if (t.status === 'done') return t.kind === 'guide' ? 'гайды в библиотеке' : 'сдано';
    return 'остановлено';
  }
  const STI = { working: 'play', queued: 'clock', approval: 'inbox', waiting: 'alert', done: 'check', stopped: 'pause' };

  function agentStatus(id) {
    const m = member(id);
    if (m.stage > 1) return { text: 'появится на этапе ' + m.stage, dot: null };
    const a = S && S.agents[id];
    if (a) return { text: a.text, dot: id === 'chief' ? 'alarm' : 'on' };
    if (id === 'librarian' && S.decisions.some((d) => d.kind === 'lesson')) return { text: 'ждёт твоих «да»', dot: '' };
    if (id === 'chief') return { text: 'на связи', dot: '' };
    return { text: 'свободен', dot: '' };
  }

  /* ---------- Рамка ---------- */
  function rail() {
    $('#rail').innerHTML = `<div class="logo" aria-hidden="true">${ic('office', 22)}</div>` +
      NAV.map((n) => `<button class="nav" data-act="go" data-v="${n.id}"${U.view === n.id ? ' aria-current="page"' : ''}>${ic(n.icon, 22)}<span>${n.name}</span>${n.id === 'decisions' ? '<b class="badge" id="badge" hidden></b>' : ''}</button>`).join('') +
      `<div class="spacer"></div><button class="ring" id="ring" data-act="go" data-v="settings" style="--p:0" title="Лимит офиса на неделю"><span id="ringv">0%</span></button><div class="ring-label">лимит<br>недели</div>`;
    railLive();
  }
  function railLive() {
    if (!S) return;
    const b = $('#badge');
    if (b) { b.textContent = S.decisions.length; b.hidden = !S.decisions.length; }
    const r = $('#ring');
    if (r) { r.style.setProperty('--p', pct()); $('#ringv').textContent = pct() + '%'; }
  }
  function chips() {
    const out = [];
    const c = S.conn;
    if (c.checking) out.push(`<span class="chip" style="${TONE.grey}">${ic('clock', 16)}проверяю Claude…</span>`);
    else if (c.ok) out.push(`<span class="chip" style="${TONE.mint}" title="${esc(c.source || '')}">${ic('check', 16)}Claude${c.email ? ' · ' + esc(c.email) : ''}</span>`);
    else out.push(`<button class="chip act" style="${TONE.peach}" data-act="go" data-v="settings">${ic('alert', 16)}Подключи Claude</button>`);
    if (S.pause && S.pause.reason !== 'auth' && PAUSE[S.pause.reason]) out.push(`<button class="chip act" style="${TONE.peach}" data-act="go" data-v="settings">${ic(PAUSE[S.pause.reason][0], 16)}${PAUSE[S.pause.reason][1]}${S.pause.until ? ' · ' + time(S.pause.until) : ''}</button>`);
    const u = S.update || {};
    if (u.state === 'ready') out.push(`<button class="chip act" style="${TONE.lav}" data-act="upinstall">${ic('sparkle', 16)}Обновление ${esc(u.version)} — перезапустить</button>`);
    else if (u.state === 'downloading') out.push(`<span class="chip" style="${TONE.lav}">${ic('download', 16)}обновление ${u.percent || 0}%</span>`);
    return out.join('');
  }
  function top() {
    if (!S) return;
    const t = curTask();
    const canSos = t && t.kind === 'design' && ['working', 'waiting', 'approval'].includes(t.status);
    const chiefOn = !!S.agents.chief;
    const sig = JSON.stringify([U.view, S.conn, S.pause, S.update, S.night.on, chiefOn, canSos, S.access.length]);
    if (U.topSig === sig) return;
    U.topSig = sig;
    $('#top').innerHTML = `<h1>${NAV.find((x) => x.id === U.view).name}</h1>${chips()}
      <div class="sp"></div>
      <button class="iconbtn" data-act="go" data-v="settings" aria-label="Доступ к ПК" title="${S.access.length ? 'ПК: последняя выдача — ' + esc(S.access[0].path) : 'ПК: агенты спросят сами'}">${ic('monitor', 20)}</button>
      <button class="switch" data-act="night" aria-pressed="${S.night.on}">${ic('moon', 18)}Ночная смена<span class="knob"></span></button>
      <button class="sos" data-act="sos" aria-pressed="${chiefOn}"${canSos && !chiefOn ? '' : ' disabled'} title="${canSos ? 'Отдать задачу главному' : 'Нет задачи для главного'}">${ic('alert', 18)}${chiefOn ? 'Главный в деле' : 'SOS'}</button>
      <span class="me" title="Ты — владелец">Ты</span>`;
  }

  /* ---------- Офис ---------- */
  function office() {
    return `<div class="grid">
      <div class="stack">
        <section class="card composer" id="composer">${composer()}</section>
        <section class="card" id="taskCard"></section>
      </div>
      <div class="stack">
        <section class="card" id="decMini"></section>
        <section class="card" id="teamMini"></section>
      </div>
    </div>`;
  }
  function composer() {
    const lib = U.mode === 'guide';
    const atts = U.atts.map((a, i) => `<div class="att">${ic(a.kind === 'link' ? 'link' : a.kind === 'photo' ? 'photo' : a.kind === 'archive' ? 'box' : a.kind === 'card' ? 'book' : 'file', 16)}<b>${esc(a.name)}</b><span class="muted">${esc(a.kind === 'link' ? 'ссылка' : a.kind === 'card' ? 'из библиотеки' : size(a.size || 0))}</span><button class="x" data-act="unatt" data-i="${i}" aria-label="Убрать ${esc(a.name)}">${ic('x', 16)}</button></div>`).join('');
    const cards = (S ? S.library : []).filter((c) => ['guides', 'refs', 'recipes', 'notes'].includes(c.shelf)).slice(0, 8);
    const pick = U.picker ? `<div class="picker">${cards.length ? cards.map((c) => `<button data-act="pickcard" data-id="${esc(c.id)}">${ic(c.shelf === 'guides' ? 'compass' : c.shelf === 'refs' ? 'photo' : 'list', 16)}${esc(c.title)}</button>`).join('') : '<span class="muted">Пока пусто — отдай куратору сайты или фото</span>'}</div>` : '';
    const ready = !!(U.draft.trim() || U.atts.length);
    return `<div class="seg" role="group" aria-label="Куда отправить">
        <button data-act="mode" data-m="task" aria-pressed="${!lib}">${ic('paint', 16)}Задача</button>
        <button data-act="mode" data-m="guide" aria-pressed="${lib}">${ic('compass', 16)}В библиотеку</button>
      </div>
      <label class="sr" for="brief">${lib ? 'Источники для библиотеки' : 'Новая задача'}</label>
      <textarea id="brief" class="ta" rows="2" placeholder="${lib ? 'Скинь сайты или фото и напиши, что взять: палитры, шрифты, сетки' : 'Опиши задачу: что сделать, размеры, тексты. Файлы можно перетащить сюда'}">${esc(U.draft)}</textarea>
      ${atts ? `<div class="atts">${atts}</div>` : ''}
      ${U.linkOpen ? `<div class="linkrow"><input id="linkIn" type="url" placeholder="https://…" aria-label="Ссылка"><button class="btn pri" data-act="addlink">Добавить</button></div>` : ''}
      ${pick}
      ${lib ? `<p class="hint">${ic('sparkle', 16)}Куратор снимет сайты, разберёт палитры, шрифты и сетки и положит гайды на полку</p>` : ''}
      <div class="cbar">
        <button class="tool" data-act="pick" data-k="photo" style="--c:#E58A5F">${ic('photo')}Фото</button>
        <button class="tool" data-act="link" style="--c:#6A5AE0">${ic('link')}Ссылка</button>
        ${lib ? '' : `<button class="tool" data-act="pick" data-k="archive" style="--c:#C79A3C">${ic('box')}Архив</button>
        <button class="tool" data-act="pick" data-k="file">${ic('file')}Файл</button>
        <button class="tool" data-act="picker" style="--c:#3FAE8A" title="Взять из библиотеки">${ic('book')}Библиотека</button>`}
        <button class="send" data-act="send"${ready ? '' : ' disabled'}>${lib ? 'Отдать куратору' : 'Отдать в работу'}${ic('arrow', 16)}</button>
      </div>`;
  }
  function track(t) {
    const guide = t.kind === 'guide';
    const st = guide ? GSTAGES : STAGES;
    const cur = guide ? (t.status === 'done' ? 3 : Math.min(t.stage, 1)) : (t.status === 'done' ? 5 : t.stage || 0);
    const live = ['working', 'approval', 'waiting'].includes(t.status);
    return `<div class="track" style="--n:${st.length}">${st.map((s, i) => {
      const done = i < cur, now = i === cur && live;
      return `<div class="stage ${done ? 'done' : now ? 'cur' : ''}"><div class="bar"><i style="--w:${done ? 100 : now ? 50 : 0}%"></i></div><div class="lbl">${ic(done ? 'check' : s.icon, 14)}${s.name}</div></div>`;
    }).join('')}</div>`;
  }
  function nowLine(t) {
    if (t.status === 'working' && t.now) { const m = member(t.now.who) || member('designer'); return `${av(m.id, '', m.id === 'chief' ? 'alarm' : 'on')}<span><b>${m.short}</b> ${esc(t.now.text)}</span>`; }
    if (t.status === 'working') return `${av(t.kind === 'guide' ? 'curator' : 'designer', '', 'on')}<span>в работе</span>`;
    if (t.status === 'approval') return `${meAv()}<span>${S.night.on ? 'Работа готова — решишь утром' : 'Работа готова — нужен твой взгляд'}</span><button class="btn pri sm push" data-act="go" data-v="decisions">Открыть</button>`;
    if (t.status === 'waiting') return `${meAv()}<span>${t.error ? 'Сбой: ' + esc(t.error) : 'Агенты застряли — нужна подсказка'}</span><button class="btn pri sm push" data-act="go" data-v="decisions">Открыть</button>`;
    if (t.status === 'queued') {
      const p = S.pause && PAUSE[S.pause.reason];
      return p ? `${meAv()}<span>${ic(p[0], 16)} ${p[1]}</span>${S.pause.reason === 'auth' ? '<button class="btn pri sm push" data-act="go" data-v="settings">Подключить</button>' : ''}` : `${av('designer', '', '')}<span>в очереди — скоро возьмут</span>`;
    }
    if (t.status === 'done') return `${av(t.kind === 'guide' ? 'curator' : 'librarian', '', '')}<span>${t.kind === 'guide' ? 'Гайды на полке «Гайды»' : 'Сдано — файлы в папке result'}</span>${t.dir && t.kind !== 'guide' ? `<button class="btn sm push" data-act="openpath" data-p="${esc(t.dir + '/result')}">${ic('folder', 16)}Открыть</button>` : ''}`;
    return `${meAv()}<span>Остановлено</span><button class="btn sm push" data-act="resume" data-id="${t.id}">${ic('play', 16)}Продолжить</button>`;
  }
  function thumbs(list, cls = '') {
    if (!list || !list.length) return '';
    return `<div class="thumbs ${cls}">${list.map((r) => `<button class="th" data-act="openpath" data-p="${esc(r.full)}" title="Открыть ${esc(r.name)}"><img src="${esc(r.url)}" alt="${esc(r.name)}" loading="lazy"><span>${ic('photo', 14)}${esc(r.name)} · ${r.w}×${r.h}</span></button>`).join('')}</div>`;
  }
  function taskCard() {
    const t = curTask();
    const others = S.tasks.filter((x) => x !== t && x.status !== 'done' && x.status !== 'stopped').slice(-5).reverse();
    const recent = S.tasks.filter((x) => x !== t && (x.status === 'done' || x.status === 'stopped')).slice(-3).reverse();
    const list = [...others, ...recent].slice(0, 6);
    const rows = list.length ? `<div class="tq">${list.map((x) => `<button class="tqr" data-act="pickTask" data-id="${x.id}">${ic(STI[x.status] || 'clock', 16)}<b>${esc(x.title)}</b><span class="muted">${esc(statusText(x))}</span></button>`).join('')}</div>` : '';
    if (!t) return `<div class="h">${ic('layers', 18)}<span>Ход задачи</span></div><div class="empty">${ic('sparkle', 28)}<div>Задач пока нет — опиши первую выше</div></div>`;
    const v = t.review;
    const det = U.details ? `<div class="details">
        ${v ? `<div class="drow">${ic('eye', 16)}<b>Критик</b><span class="muted">${v.skipped ? 'не ответил' : v.score + '/10'}</span></div><p class="note">${esc(v.summary)}</p>${(v.issues || []).length ? `<ul class="issues">${v.issues.map((i) => `<li>${ic('alert', 14)}<span><b>${esc(i.file)}</b> ${esc(i.problem)} → ${esc(i.fix)}</span></li>`).join('')}</ul>` : ''}` : `<p class="note muted">Проверок ещё не было</p>`}
        <div class="drow">${ic('coin', 16)}<b>Потрачено</b><span class="muted">${ktok(t.tokens)} токенов</span></div>
        ${t.dir ? `<div class="drow">${ic('folder', 16)}<b>Папка задачи</b><button class="btn ghost sm push" data-act="openpath" data-p="${esc(t.dir)}">Открыть</button></div>` : ''}
      </div>` : '';
    const ctrl = t.status === 'working' || t.status === 'queued' ? `<button class="btn ghost sm" data-act="stop" data-id="${t.id}">${ic('stop', 14)}Стоп</button>` :
      t.status === 'stopped' ? `<button class="btn ghost sm" data-act="remove" data-id="${t.id}">${ic('trash', 14)}Убрать</button>` : '';
    return `<div class="h">${ic(t.kind === 'guide' ? 'compass' : 'layers', 18)}<span>${esc(t.title)}</span>${ctrl}<button class="more" data-act="details">${U.details ? 'Скрыть' : 'Подробнее'}${ic(U.details ? 'down' : 'chevron', 14)}</button></div>
      <div class="meta"><span>${ic(STI[t.status] || 'clock', 16)}<span id="tStatus">${esc(statusText(t))}</span></span>${t.kind === 'design' ? `<span>${ic('repeat', 16)}попытка ${t.attempt}</span>` : ''}${t.chief ? `<span>${ic('crown', 16)}главный ×${t.chief}</span>` : ''}<span>${ic('coin', 16)}<span id="tTok">${ktok(t.tokens)}</span></span></div>
      ${track(t)}
      <div class="now" id="nowLine">${nowLine(t)}</div>
      ${thumbs(t.renders.slice(0, 6), 'sm')}
      ${det}
      ${rows}`;
  }
  function decItem(d, full) {
    const k = DK[d.kind] || DK.help;
    const meta = [k.label, time(d.created), d.data && d.data.who ? d.data.who : '', d.data && d.data.shelf ? 'полка «' + (SHELVES.find((s) => s.id === d.data.shelf) || {}).name + '»' : '', d.morning ? 'до утра' : ''].filter(Boolean).join(' · ');
    const needsComment = full && k.comment;
    const acts = full || d.kind === 'lesson' || d.kind === 'pc'
      ? k.acts.map(([a, label, cls]) => `<button class="btn ${cls}" data-act="decide" data-id="${d.id}" data-a="${a}">${label}</button>`).join('')
      : `<button class="btn pri" data-act="go" data-v="decisions">Открыть</button>`;
    return `<div class="dec"><span class="ico" style="${TONE[k.tone]}">${ic(k.icon, 18)}</span><div class="body">
      <div class="t">${esc(d.title)}</div><div class="m">${esc(meta)}</div>
      ${d.text && (full || d.kind === 'lesson' || d.kind === 'pc') ? `<div class="txt">${esc(full ? d.text : d.text.slice(0, 160))}</div>` : ''}
      ${full ? thumbs(d.thumbs) : ''}
      ${needsComment ? `<textarea class="inp" rows="2" data-comment="${d.id}" placeholder="${esc(k.comment)}">${esc(U.comments[d.id] || '')}</textarea>` : ''}
      <div class="acts">${acts}</div></div></div>`;
  }
  function decMini() {
    const n = S.decisions.length;
    return `<div class="h">${ic('inbox', 18)}<span>Нужно твоё решение</span>${n > 3 ? `<button class="more" data-act="go" data-v="decisions">Все ${n}${ic('chevron', 14)}</button>` : ''}</div>
      ${n ? `<div class="dlist">${S.decisions.slice(0, 3).map((d) => decItem(d, false)).join('')}</div>` : `<div class="empty" style="padding:10px">${ic('check', 24)}<div>Всё решено</div></div>`}`;
  }
  const stat = (i, v, k) => `<div class="stat"><div class="v">${ic(i, 16)}${v}</div><div class="k">${k}</div></div>`;
  function teamMini() {
    return `<div class="h">${ic('users', 18)}<span>Команда</span><button class="more" data-act="go" data-v="team">Все${ic('chevron', 14)}</button></div>
      <div class="team-mini">${TEAM.filter((m) => m.stage === 1).map((m) => { const s = agentStatus(m.id); return `<div class="tm">${av(m.id, '', s.dot)}<div><div class="n">${m.short}</div><div class="s">${esc(s.text)}</div></div></div>`; }).join('')}</div>
      <div class="stats">${stat('gauge', pct() + '%', 'лимита недели')}${stat('bulb', '+' + S.stats.lessons, 'уроков за неделю')}${stat('crown', S.stats.chief, 'вызовов главного')}${stat('repeat', S.stats.repeats, 'возвратов на правку')}</div>`;
  }

  /* ---------- Другие экраны ---------- */
  function decisions() {
    if (!S.decisions.length) return `<section class="card"><div class="empty">${ic('check', 32)}<b>Всё решено</b><div>Новые запросы появятся здесь</div></div></section>`;
    return `<div class="decs">${S.decisions.map((d) => `<section class="card">${decItem(d, true)}</section>`).join('')}</div>`;
  }
  function library() {
    const sh = SHELVES.find((s) => s.id === U.shelf) || SHELVES[0];
    const cards = S.library.filter((c) => c.shelf === sh.id);
    const count = (id) => S.library.filter((c) => c.shelf === id).length;
    const n = U.note;
    const form = n ? `<section class="card noteform"><div class="h">${ic('notebook', 18)}<span>Новая карточка</span></div>
        <div class="row2"><input class="inp" id="noteTitle" placeholder="Название" value="${esc(n.title)}"><select class="inp" id="noteShelf">${SHELVES.filter((s) => s.id !== 'archive').map((s) => `<option value="${s.id}"${s.id === n.shelf ? ' selected' : ''}>${s.name}</option>`).join('')}</select></div>
        <textarea class="inp" id="noteText" rows="5" placeholder="Текст: правило, приём, конспект">${esc(n.text)}</textarea>
        <div class="acts"><button class="btn pri" data-act="noteSave">${ic('check', 16)}Сохранить</button><button class="btn ghost" data-act="noteCancel">Отмена</button></div></section>` : '';
    return `<div><div class="libtop"><div class="shelves" role="group" aria-label="Полки">${SHELVES.map((s) => `<button class="shelf" data-act="shelf" data-s="${s.id}" aria-pressed="${s.id === sh.id}" style="${TONE[s.tone]}">${ic(s.icon, 16)}${s.name}<span class="c">${count(s.id)}</span></button>`).join('')}</div>
      <div class="libbtns"><button class="btn" data-act="noteOpen">${ic('plus', 16)}Карточка</button><button class="btn pri" data-act="addsrc">${ic('compass', 16)}Источники</button></div></div>
      ${form}
      ${cards.length ? `<div class="cards">${cards.map((c) => `<article class="lc">${c.thumb ? `<img class="cover" src="${esc(c.thumb)}" alt="" loading="lazy">` : ''}<div class="top-row"><span class="ico" style="${TONE[sh.tone]}">${ic(sh.icon, 16)}</span><button class="tlink" data-act="openpath" data-p="${esc(c.file)}" title="Открыть карточку">${esc(c.title)}</button>${c.shelf !== 'archive' ? `<button class="icn" data-act="libArchive" data-id="${esc(c.id)}" title="Убрать в архив" aria-label="Убрать в архив">${ic('box', 16)}</button>` : ''}</div>
        ${c.palette.length ? `<div class="swatches">${c.palette.map((x) => `<i style="background:${esc(x)}" title="${esc(x)}"></i>`).join('')}</div>` : ''}
        ${c.fonts.length ? `<div class="d fl">${ic('notebook', 14)}${esc(c.fonts.join(', '))}</div>` : ''}
        <div class="d">${esc(c.excerpt)}</div>
        <div class="f">${c.source ? `<span>${ic('link', 14)}${esc(c.source)}</span>` : ''}<span>${ic('repeat', 14)}применяли ${c.used}</span></div></article>`).join('')}</div>`
        : `<section class="card"><div class="empty">${ic(sh.icon, 28)}<div>Полка пока пустая</div></div></section>`}</div>`;
  }
  function team() {
    const rm = [['Этап 1', 'Баннеры и визуалы', 1], ['Этап 2', 'Сайты и интерфейсы', 2], ['Этап 3', 'Сборка сайтов', 3]];
    const label = (id) => { const m = S.config.models[id]; return (MODELS.find((x) => x[0] === m) || ['', '—'])[1]; };
    return `<div><div class="roadmap">${rm.map(([t, d, n]) => `<div class="rm ${n > 1 ? 'off' : ''}"><span class="ico" style="${n === 1 ? TONE.mint : TONE.grey}">${ic(n === 1 ? 'check' : 'flag', 16)}</span><div><b>${t}</b><span class="d">${d}</span></div></div>`).join('')}</div>
      <div class="agents">${TEAM.map((m) => {
        const off = m.stage > 1, s = agentStatus(m.id), alarm = m.id === 'chief' && !!S.agents.chief;
        return `<article class="ag ${off ? 'off' : ''} ${alarm ? 'alarm' : ''}"><div class="row">${av(m.id, '', s.dot)}<div><div class="n">${m.name}</div><div class="r">${m.role}</div></div></div>
          <div class="meta"><span>${ic('chip', 16)}${off ? '—' : label(m.id)}</span><span>${ic(off ? 'lock' : 'clock', 16)}${esc(s.text)}</span></div>
          ${m.id === 'chief' ? `<button class="sos" data-act="sos" style="align-self:flex-start"${alarm ? ' disabled' : ''}>${ic('alert', 16)}${alarm ? 'Главный в деле' : 'Позвать главного'}</button>` : ''}</article>`;
      }).join('')}</div></div>`;
  }
  function settings() {
    const c = S.conn, cfg = S.config, u = S.update || {};
    const rules = (title, color, icon, items) => `<div><div class="k" style="color:var(${color})">${title}</div><ul>${items.map((x) => `<li>${ic(icon, 16)}${x}</li>`).join('')}</ul></div>`;
    const sel = (id, val, opts, attr) => `<select id="${id}" ${attr}>${opts.map(([v, l]) => `<option value="${v}"${String(v) === String(val) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
    const connText = c.checking ? 'проверяю…' : c.ok ? (c.email || 'подключён') + (c.plan ? ' · ' + c.plan : '') : (c.error ? 'ошибка: ' + c.error : 'не подключён');
    const upText = { dev: 'в режиме разработки', checking: 'проверяю…', latest: 'последняя версия', downloading: 'загружаю ' + (u.version || '') + ' · ' + (u.percent || 0) + '%', ready: 'готово ' + (u.version || '') + ' — перезапусти', error: 'не удалось проверить', idle: '—' }[u.state] || '—';
    return `<div class="set">
      <section class="card"><div class="h">${ic('sparkle', 18)}<span>Claude</span></div>
        <div class="field"><span class="l">${ic(c.ok ? 'check' : 'alert', 16)}Подключение</span><b class="val">${esc(connText)}</b></div>
        <p class="note">${c.ok ? 'Агенты работают от твоей подписки Claude и тратят её недельный лимит.' : 'Нажми «Войти»: откроется окно Claude. Выбери вход по подписке, подтверди в браузере, закрой окно и нажми «Проверить».'}</p>
        <div class="acts"><button class="btn pri" data-act="login">${ic('key', 16)}Войти</button><button class="btn" data-act="check">${ic('repeat', 16)}Проверить</button><button class="btn ghost" data-act="keyToggle">${cfg.hasKey ? 'Ключ сохранён' : 'Ключ или токен'}${ic(U.keyOpen ? 'down' : 'chevron', 14)}</button></div>
        ${U.keyOpen ? `<div class="linkrow"><input id="keyIn" type="password" placeholder="sk-ant-… (API-ключ или токен claude setup-token)" aria-label="Ключ" autocomplete="off"><button class="btn pri" data-act="keySave">Сохранить</button>${cfg.hasKey ? '<button class="btn ghost" data-act="keyDel">Удалить</button>' : ''}</div><p class="note">${ic('lock', 14)} Ключ шифруется средствами Windows и не попадает в файлы проекта.</p>` : ''}
      </section>
      <section class="card"><div class="h">${ic('folder', 18)}<span>Рабочая папка</span></div>
        <div class="field"><span class="l">${ic('folder', 16)}<span class="path" title="${esc(S.workspace)}">${esc(S.workspace)}</span></span></div>
        <p class="note">Здесь задачи (бриф, макеты, результат) и библиотека — обычные файлы, их можно открыть и поправить руками.</p>
        <div class="acts"><button class="btn" data-act="openws">${ic('folder', 16)}Открыть</button><button class="btn ghost" data-act="workspace">Сменить</button></div>
      </section>
      <section class="card"><div class="h">${ic('chip', 18)}<span>Модели</span></div>
        ${TEAM.filter((m) => m.stage === 1).map((m) => `<div class="field"><label for="m-${m.id}">${av(m.id, 'sm', null)}<span>${m.name}<small>${MODEL_HINT[m.id]}</small></span></label>${sel('m-' + m.id, cfg.models[m.id], MODELS, `data-model="${m.id}"`)}</div>`).join('')}
      </section>
      <section class="card"><div class="h">${ic('moon', 18)}<span>Ночная смена</span></div>
        <div class="field"><span class="l">${ic('moon', 16)}Включена</span><button class="switch" data-act="night" aria-pressed="${S.night.on}" aria-label="Ночная смена"><span class="knob"></span></button></div>
        <div class="field"><label for="until">${ic('clock', 16)}До</label>${sel('until', cfg.night.until, ['06:00', '07:00', '08:00', '09:00', '10:00'].map((v) => [v, v]), 'data-cfg="until"')}</div>
        <div class="field"><label for="ntasks">${ic('list', 16)}Задач за ночь</label>${sel('ntasks', cfg.night.tasks, [2, 3, 5, 8, 12].map((v) => [v, v]), 'data-cfg="tasks"')}</div>
        <div class="field"><label for="nchief">${ic('crown', 16)}Главный за ночь</label>${sel('nchief', cfg.night.chief, [0, 1, 2, 3, 5].map((v) => [v, v === 0 ? 'не звать' : 'до ' + v]), 'data-cfg="chief"')}</div>
        <div class="rules">${rules('Решают сами', '--mint-text', 'check', ['Задачи из очереди', 'Правки по замечаниям', 'Главный — в пределах лимита', 'При сомнении — обратимое'])}${rules('Ждёт утра', '--peach-text', 'lock', ['Твоё «да» на работу', 'Доступ к ПК', 'Новые уроки', 'Удаление'])}</div>
      </section>
      <section class="card"><div class="h">${ic('gauge', 18)}<span>Бюджет</span></div>
        <div class="field"><label for="budget">${ic('coin', 16)}Лимит офиса на неделю</label><span class="rng"><input id="budget" type="range" min="250" max="10000" step="250" value="${cfg.weeklyBudget}" data-cfg="budget"><b id="budgetv">${ktok(cfg.weeklyBudget * 1000)}</b></span></div>
        <div class="field"><span class="l">${ic('gauge', 16)}Потрачено за неделю</span><b class="val">${ktok(S.stats.tokens)} · ${pct()}%</b></div>
        <div class="field"><label for="attempts">${ic('repeat', 16)}Попыток до главного</label>${sel('attempts', cfg.attempts, [2, 3, 4, 5].map((v) => [v, v]), 'data-cfg="attempts"')}</div>
        <p class="note">Токены считаются с весом: чтение из кэша — за десятую часть. Лимит защищает твою подписку от перерасхода.</p>
      </section>
      <section class="card"><div class="h">${ic('monitor', 18)}<span>Доступ к ПК</span></div>
        <p class="note">Агенты не видят твой компьютер. Когда нужен файл, приходит запрос — ты сам выбираешь, и агент получает только копию.</p>
        ${S.access.length ? S.access.slice(0, 6).map((a) => `<div class="field"><span class="l">${ic('file', 16)}<span class="path" title="${esc(a.path)}">${esc(a.path)}</span></span><span class="muted sm">${time(a.at)}</span></div>`).join('') : `<div class="field"><span class="l">${ic('shield', 16)}Пока ничего не выдавал</span></div>`}
      </section>
      <section class="card"><div class="h">${ic('download', 18)}<span>Обновления</span></div>
        <div class="field"><span class="l">${ic('sparkle', 16)}Версия ${esc(S.version)}</span><b class="val">${esc(upText)}</b></div>
        <div class="acts">${u.state === 'ready' ? `<button class="btn pri" data-act="upinstall">${ic('repeat', 16)}Перезапустить и обновить</button>` : `<button class="btn" data-act="upcheck">${ic('repeat', 16)}Проверить</button>`}</div>
        <div class="cap">ЖУРНАЛ</div><div class="log">${S.log.slice(0, 8).map((l) => `<div>${esc(l)}</div>`).join('') || '<div>пусто</div>'}</div>
      </section>
    </div>`;
  }

  /* ---------- Отрисовка ---------- */
  const VIEWS = { office, decisions, library, team, settings };
  const editing = () => { const a = document.activeElement; return a && $('#view').contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.id !== 'brief' && a.id !== 'linkIn'; };
  function renderView() {
    if (!S) return;
    $('#view').innerHTML = VIEWS[U.view]();
    U.sig = {};
    U.dirty = false;
    if (U.view === 'office') { autosize(); renderLive(); }
  }
  function renderAll() {
    if (!S) return;
    document.documentElement.toggleAttribute('data-theme', false);
    if (S.night.on) document.documentElement.setAttribute('data-theme', 'night');
    U.topSig = '';
    rail(); top(); animate(); renderView();
  }
  function renderComposer() { const c = $('#composer'); if (c) { c.innerHTML = composer(); autosize(); } }
  function renderLive() {
    railLive();
    if (U.view !== 'office') return;
    const tc = $('#taskCard');
    if (tc) {
      const t = curTask();
      const k = JSON.stringify([t && { ...t, now: !!t.now && t.now.who, tokens: 0 }, U.details, S.pause, S.night.on, S.tasks.map((x) => x.id + x.status)]);
      if (U.sig.task !== k) { U.sig.task = k; tc.innerHTML = taskCard(); } else if (t) {
        const nl = $('#nowLine'), st = $('#tStatus'), tk = $('#tTok');
        if (nl) nl.innerHTML = nowLine(t);
        if (st) st.textContent = statusText(t);
        if (tk) tk.textContent = ktok(t.tokens);
      }
    }
    const ds = JSON.stringify(S.decisions.map((d) => d.id + (d.morning ? 'm' : '')));
    if (U.sig.dec !== ds) { U.sig.dec = ds; $('#decMini').innerHTML = decMini(); }
    const ts = JSON.stringify([S.agents, S.stats, S.config.weeklyBudget, S.decisions.length]);
    if (U.sig.team !== ts) { U.sig.team = ts; $('#teamMini').innerHTML = teamMini(); }
  }
  function onState(s) {
    const nightChanged = S && S.night.on !== s.night.on;
    S = s;
    if (nightChanged) { renderAll(); return; }
    top();
    if (U.view === 'office') { renderLive(); return; }
    const sig = JSON.stringify(U.view === 'decisions' ? S.decisions : U.view === 'library' ? S.library : U.view === 'team' ? [S.agents, S.config.models, S.decisions.length] : [S.conn, S.config, S.update, S.access, S.log.slice(0, 8), S.stats.tokens, S.night, S.workspace]);
    if (U.sig.view === sig) { railLive(); return; }
    if (editing()) { U.dirty = true; railLive(); return; }
    U.sig.view = sig;
    rail();
    $('#view').innerHTML = VIEWS[U.view]();
  }
  function autosize() { const ta = $('#brief'); if (ta) { ta.style.height = 'auto'; ta.style.height = Math.min(220, ta.scrollHeight) + 'px'; } }
  function animate() { const v = $('#view'); v.classList.add('anim'); clearTimeout(U.animT); U.animT = setTimeout(() => v.classList.remove('anim'), 500); }
  function nav(v) { U.view = v; U.linkOpen = false; U.picker = false; U.sig = {}; U.topSig = ''; rail(); top(); animate(); renderView(); $('#view').focus({ preventScroll: true }); window.scrollTo(0, 0); }

  function toast(icon, text, tone) {
    const box = $('#toasts'), el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span class="ico" style="${TONE[tone || 'lav']}">${ic(icon, 16)}</span><span>${esc(text)}</span>`;
    box.appendChild(el);
    while (box.children.length > 3) box.firstElementChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 3800);
  }

  /* ---------- Действия ---------- */
  const saveDraft = () => { try { localStorage.setItem('ao.draft', U.draft); } catch (e) { /* без черновика */ } };
  function addLink() {
    let v = (($('#linkIn') || {}).value || '').trim();
    if (!v) return;
    if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
    let host = v;
    try { host = new URL(v).hostname.replace(/^www\./, ''); } catch (e) { toast('alert', 'Это не похоже на ссылку', 'peach'); return; }
    U.atts.push({ kind: 'link', url: v, name: host });
    U.linkOpen = false;
    renderComposer();
  }
  const kindOf = (name) => (/\.(png|jpe?g|webp|gif|svg)$/i.test(name) ? 'photo' : /\.(zip|rar|7z|tar|gz)$/i.test(name) ? 'archive' : 'file');
  async function send() {
    const text = U.draft.trim();
    if (!text && !U.atts.length) return;
    const r = await act('task', { text, mode: U.mode, attachments: U.atts.filter((a) => a.kind !== 'card'), picks: U.atts.filter((a) => a.kind === 'card').map((a) => a.id) });
    if (!r.ok) return;
    U.draft = ''; U.atts = []; U.taskId = r.data; saveDraft();
    renderComposer();
    toast(U.mode === 'guide' ? 'compass' : 'arrow', U.mode === 'guide' ? 'Куратор взял источники' : 'Задача ушла в работу', U.mode === 'guide' ? 'rose' : 'lav');
  }
  async function decide(id, a) {
    const comment = U.comments[id] || '';
    const r = await act('decide', { id, action: a, comment });
    if (r.ok) {
      delete U.comments[id];
      const d = S.decisions.find((x) => x.id === id);
      if (d && d.kind === 'result') toast(a === 'yes' ? 'check' : 'undo', a === 'yes' ? 'Принято — сдаём' : 'Вернули на доработку', a === 'yes' ? 'mint' : 'peach');
    }
  }
  const H = {
    go: (el) => nav(el.dataset.v),
    mode: (el) => { U.mode = el.dataset.m; U.picker = false; renderComposer(); const ta = $('#brief'); if (ta) ta.focus(); },
    pick: async (el) => { const files = await API.pick(el.dataset.k); if (files && files.length) { U.atts.push(...files); renderComposer(); } },
    link: () => { U.linkOpen = !U.linkOpen; U.picker = false; renderComposer(); const li = $('#linkIn'); if (li) li.focus(); },
    addlink: addLink,
    picker: () => { U.picker = !U.picker; U.linkOpen = false; renderComposer(); },
    pickcard: (el) => { const c = S.library.find((x) => x.id === el.dataset.id); if (c && !U.atts.some((a) => a.id === c.id)) U.atts.push({ kind: 'card', id: c.id, name: c.title }); U.picker = false; renderComposer(); },
    unatt: (el) => { U.atts.splice(+el.dataset.i, 1); renderComposer(); },
    send,
    details: () => { U.details = !U.details; U.sig.task = ''; renderLive(); },
    pickTask: (el) => { U.taskId = el.dataset.id; U.sig.task = ''; renderLive(); top(); },
    decide: (el) => decide(el.dataset.id, el.dataset.a),
    night: () => act('night', { on: !S.night.on }),
    sos: () => { const t = curTask(); act('sos', { id: t ? t.id : null }); },
    stop: (el) => act('stop', { id: el.dataset.id }),
    resume: (el) => act('resume', { id: el.dataset.id }),
    remove: (el) => { act('remove', { id: el.dataset.id }); U.taskId = null; },
    shelf: (el) => { U.shelf = el.dataset.s; U.sig = {}; renderView(); },
    addsrc: () => { U.mode = 'guide'; nav('office'); const ta = $('#brief'); if (ta) ta.focus(); },
    noteOpen: () => { U.note = { title: '', text: '', shelf: U.shelf === 'archive' ? 'notes' : U.shelf }; renderView(); const i = $('#noteTitle'); if (i) i.focus(); },
    noteCancel: () => { U.note = null; renderView(); },
    noteSave: async () => {
      const n = { title: ($('#noteTitle') || {}).value || '', text: ($('#noteText') || {}).value || '', shelf: ($('#noteShelf') || {}).value || 'notes' };
      const r = await act('libAdd', n);
      if (r.ok) { U.note = null; U.shelf = n.shelf; renderView(); toast('book', 'Карточка на полке', 'lav'); }
    },
    libArchive: (el) => act('libArchive', { id: el.dataset.id }),
    openpath: (el) => act('open', { kind: 'path', path: el.dataset.p }),
    openws: () => act('open', { kind: 'workspace' }),
    workspace: () => act('workspace'),
    login: async () => { const r = await act('login'); if (r.ok) toast('key', 'Открыл окно Claude — войди и закрой его, потом «Проверить»', 'lav'); },
    check: () => act('check'),
    keyToggle: () => { U.keyOpen = !U.keyOpen; U.sig = {}; renderView(); },
    keySave: async () => { const v = ($('#keyIn') || {}).value || ''; if (!v.trim()) return; const r = await act('key', { value: v }); if (r.ok) { U.keyOpen = false; toast('lock', 'Ключ сохранён', 'mint'); } },
    keyDel: async () => { const r = await act('key', { value: '' }); if (r.ok) toast('trash', 'Ключ удалён', 'grey'); },
    upinstall: () => {
      if (S.current && !confirm('Агенты работают — перезапуск прервёт шаг, задача продолжится после обновления. Перезапустить?')) return;
      API.updateInstall();
    },
    upcheck: () => API.updateCheck()
  };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const f = H[el.dataset.act];
    if (f) { e.preventDefault(); f(el, e); }
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'brief') {
      U.draft = t.value; autosize(); saveDraft();
      const b = $('#composer .send'); if (b) b.disabled = !(U.draft.trim() || U.atts.length);
    } else if (t.dataset.comment) U.comments[t.dataset.comment] = t.value;
    else if (t.dataset.cfg === 'budget') { const b = $('#budgetv'); if (b) b.textContent = ktok(+t.value * 1000); }
    else if (U.note && /^note/.test(t.id)) U.note[t.id === 'noteTitle' ? 'title' : t.id === 'noteText' ? 'text' : 'shelf'] = t.value;
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.model) act('config', { models: { [t.dataset.model]: t.value } });
    else if (t.dataset.cfg === 'budget') act('config', { weeklyBudget: +t.value });
    else if (t.dataset.cfg === 'attempts') act('config', { attempts: +t.value });
    else if (['until', 'tasks', 'chief'].includes(t.dataset.cfg)) act('config', { night: { [t.dataset.cfg]: t.dataset.cfg === 'until' ? t.value : +t.value } });
  });
  document.addEventListener('focusout', () => { setTimeout(() => { if (U.dirty && !editing()) { U.sig.view = ''; onState(S); } }, 50); });
  document.addEventListener('keydown', (e) => {
    if (e.target.id === 'linkIn' && e.key === 'Enter') { e.preventDefault(); addLink(); }
    if (e.target.id === 'keyIn' && e.key === 'Enter') { e.preventDefault(); H.keySave(); }
    if (e.target.id === 'brief' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); }
  });
  // Перетаскивание файлов в окно — в задачу
  document.addEventListener('dragover', (e) => { e.preventDefault(); const c = $('#composer'); if (c) c.classList.add('drag'); });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) { const c = $('#composer'); if (c) c.classList.remove('drag'); } });
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    const c = $('#composer'); if (c) c.classList.remove('drag');
    const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
    const add = files.map((f) => ({ kind: kindOf(f.name), path: API.pathOf(f), name: f.name, size: f.size })).filter((a) => a.path);
    if (!add.length) return;
    U.atts.push(...add);
    if (U.view !== 'office') nav('office'); else renderComposer();
    toast('file', 'Добавлено: ' + add.length + ' ' + plural(add.length, 'файл', 'файла', 'файлов'), 'lav');
  });

  API.onState(onState);
  API.onToast((t) => toast(t.icon, t.text, t.tone));
  API.get().then((s) => { S = s; renderAll(); });
})();
