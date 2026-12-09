'use strict';
(() => {
  const KEY = 'agent-office.v1';
  const $ = (s) => document.querySelector(s);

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
    code: 'M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
    crown: 'M3 18h18M4 18l-1-10 5 4 4-7 4 7 5-4-1 10',
    layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
    play: 'M7 4l13 8-13 8z',
    undo: 'M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3'
  };
  const ic = (n, s = 18) => `<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;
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
    { name: 'Бриф', icon: 'flag', at: 0 },
    { name: 'Дизайн', icon: 'paint', at: 12 },
    { name: 'Проверка', icon: 'eye', at: 55 },
    { name: 'Твоё «да»', icon: 'inbox', at: 82 },
    { name: 'Сдача', icon: 'box', at: 96 }
  ];
  const TEAM = [
    { id: 'designer', name: 'Графический дизайнер', short: 'Дизайнер', ini: 'ГД', tone: 'mint', stage: 1, role: 'Баннеры, визуалы, макеты' },
    { id: 'critic', name: 'Критик', short: 'Критик', ini: 'Кр', tone: 'sky', stage: 1, role: 'Проверяет по канону и урокам' },
    { id: 'curator', name: 'Куратор гайдов', short: 'Куратор', ini: 'Ку', tone: 'rose', stage: 1, role: 'Делает гайды из твоих источников' },
    { id: 'librarian', name: 'Библиотекарь', short: 'Библиотекарь', ini: 'Б', tone: 'lav', stage: 1, role: 'Раскладывает уроки по полкам' },
    { id: 'chief', name: 'Главный', short: 'Главный', ini: 'Гл', tone: 'peach', stage: 1, role: 'Приходит, когда дела плохи' },
    { id: 'product', name: 'Продуктовый дизайнер', short: 'Продуктовый', ini: 'ПД', tone: 'grey', stage: 2, role: 'UX, потом UI для сайтов' },
    { id: 'pm', name: 'PM', short: 'PM', ini: 'PM', tone: 'grey', stage: 2, role: 'Делит задачи, следит за бюджетом' },
    { id: 'seo', name: 'SEO', short: 'SEO', ini: 'SEO', tone: 'grey', stage: 2, role: 'Структура до, аудит после' },
    { id: 'coder', name: 'Кодер', short: 'Кодер', ini: 'К', tone: 'grey', stage: 3, role: 'Собирает сайты' }
  ];
  const SHELVES = [
    { id: 'canon', name: 'Канон', icon: 'star', tone: 'lav' },
    { id: 'guides', name: 'Гайды', icon: 'compass', tone: 'rose' },
    { id: 'lessons', name: 'Уроки', icon: 'bulb', tone: 'peach' },
    { id: 'recipes', name: 'Рецепты', icon: 'list', tone: 'mint' },
    { id: 'refs', name: 'Референсы', icon: 'photo', tone: 'sky' },
    { id: 'archive', name: 'Архив', icon: 'box', tone: 'grey' },
    { id: 'notes', name: 'Конспекты', icon: 'notebook', tone: 'grey' }
  ];
  const NAV = [
    { id: 'office', name: 'Офис', icon: 'office' },
    { id: 'decisions', name: 'Решения', icon: 'inbox' },
    { id: 'library', name: 'Библиотека', icon: 'book' },
    { id: 'team', name: 'Команда', icon: 'users' },
    { id: 'settings', name: 'Настройки', icon: 'gear' }
  ];
  const DK = {
    pc: { icon: 'monitor', tone: 'sky', acts: [['yes', 'Разрешить', 'pri'], ['no', 'Отказать', 'ghost']] },
    lesson: { icon: 'bulb', tone: 'peach', acts: [['yes', 'Принять', 'pri'], ['no', 'Отклонить', 'ghost']] },
    result: { icon: 'check', tone: 'mint', acts: [['yes', 'Принять работу', 'pri'], ['no', 'На доработку', 'ghost']] }
  };
  const PALETTES = [
    ['#B9AEFF', '#BFE8D6', '#FFD9C7', '#2A2638'],
    ['#9CC5A1', '#F6C9A8', '#FFF6E9', '#3E5A47'],
    ['#A7C7E7', '#F7E1D7', '#E8D5F2', '#2E3A4F']
  ];

  const seed = () => ({
    v: 1,
    night: false, nightUntil: '08:00', nightBudget: 20,
    alarm: false, limit: 62, mode: 'task', draft: '', atts: [],
    active: 't1',
    tasks: [{ id: 't1', title: 'Кофейня «Сад» · 6 баннеров', progress: 62, status: 'work', attempt: 2 }],
    decisions: [
      { id: 'd1', type: 'pc', title: 'Доступ к папке «Загрузки / Сад»', meta: 'Дизайнер · только чтение · до конца задачи', text: 'Нужны исходники логотипа', folder: 'Загрузки / Сад' },
      { id: 'd2', type: 'lesson', title: 'Фото на светлом фоне — мягкая тень', meta: 'Критик · 728×90 · полка «Уроки»' },
      { id: 'd3', type: 'lesson', title: 'Заголовок длиннее 4 слов — в две строки', meta: 'Главный · разбор 300×250' }
    ],
    access: [],
    log: ['09:58 · Критик вернул 300×250 на правку', '09:41 · Автопроверки: вес и контраст — ок', '09:12 · Дизайнер: нарисованы 6 из 6'],
    stats: { lessons: 5, chief: 1, repeats: 0 },
    models: { designer: 'Opus', critic: 'Opus', curator: 'Opus', librarian: 'Haiku', chief: 'Fable', product: 'Opus', pm: 'Sonnet', seo: 'Sonnet', coder: 'Sonnet' },
    lib: {
      canon: [
        { t: 'Иконка у каждого значения', d: 'Цифры и термины всегда с иконкой', used: 24 },
        { t: 'Без коробок и «таблеток» везде', d: 'Меньше контейнеров, больше воздуха', used: 19 },
        { t: 'Сдержанные размеры текста', d: 'Крупный текст спорит за внимание', used: 15 },
        { t: 'Анимации — и на ПК, и на телефоне', d: 'Проверять оба экрана перед сдачей', used: 12 }
      ],
      guides: [
        { t: 'Палитра «Утренний сад»', d: 'Шалфей, персик, сливки', sw: PALETTES[1], src: 'kohviksad.ee', used: 3 },
        { t: 'Нежный лавандовый интерфейс', d: 'Мягкие тени, лаванда и мята', sw: PALETTES[0], src: 'твой референс', used: 5 },
        { t: 'Крупное фото и тонкий шрифт', d: 'Герой на весь экран, текст 14–16 px', src: '3 сайта кофеен', used: 2 }
      ],
      lessons: [
        { t: 'Логотип не ближе 12 px к краю', d: 'Баннеры всех размеров', used: 9 },
        { t: 'На 160×600 текст не мельче 14 px', d: 'Иначе не читается', used: 6 },
        { t: 'Кнопка на узких форматах — в одну строку', d: 'Перенос ломает композицию', used: 4 }
      ],
      recipes: [
        { t: 'Набор баннеров из одного мастера', d: '6 размеров за один проход', used: 7 },
        { t: 'Ресайз без потери композиции', d: 'Сетка 8 px и безопасные поля', used: 5 }
      ],
      refs: [
        { t: 'kohviksad.ee', d: 'Сайт кафе: фото и тон', src: 'ссылка', used: 3 },
        { t: 'Фото от клиента', d: '24 файла из brand-kit.zip', src: 'архив', used: 2 }
      ],
      archive: [
        { t: 'Кофейня «Сад» · баннеры v1', d: 'Сдано, 6 размеров', used: 1 },
        { t: 'Студия йоги · лендинг', d: 'Пример для этапа 2', used: 0 }
      ],
      notes: [{ t: 'Типографика: размер и ритм', d: 'Конспект книги', used: 2 }]
    }
  });

  /* ---------- Состояние ---------- */
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const d = JSON.parse(raw); if (d && d.v === 1) return d; }
    } catch (e) { /* хранилище недоступно — работаем в памяти */ }
    return seed();
  }
  let S = load();
  S.alarm = false;
  const U = { view: 'office', shelf: 'canon', details: false, linkOpen: false, picker: false, curating: false, sig: {} };
  let saveT;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* нет места */ } }, 200); };

  const member = (id) => TEAM.find((m) => m.id === id);
  const curTask = () => S.tasks.find((t) => t.id === S.active);
  const queued = () => S.tasks.filter((t) => t.status === 'queue').length;
  const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
  const size = (b) => b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' МБ' : Math.max(1, Math.round(b / 1024)) + ' КБ';
  const clock = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const log = (text) => { S.log.unshift(clock() + ' · ' + text); S.log = S.log.slice(0, 30); };

  function stageOf(p) { let i = 0; STAGES.forEach((s, k) => { if (p >= s.at) i = k; }); return i; }
  function stageW(t, i) {
    if (t.status === 'done') return 100;
    const s = STAGES[i], next = STAGES[i + 1] ? STAGES[i + 1].at : 100;
    if (t.progress >= next) return 100;
    if (t.progress < s.at) return 0;
    if (t.status === 'wait' && i === 3) return 50;
    return Math.max(5, (t.progress - s.at) / (next - s.at) * 100);
  }
  function eta(t) {
    if (t.status === 'wait') return S.night ? 'ждёт утра' : 'ждёт тебя';
    if (t.status === 'done') return 'сдано';
    if (t.status === 'queue') return 'в очереди';
    return '≈ ' + Math.max(1, Math.round((100 - t.progress) / 1.6 * 1.5 / 60)) + ' мин';
  }
  function status(id) {
    const m = member(id), t = curTask(), si = t ? stageOf(t.progress) : -1;
    if (m.stage > 1) return { text: 'этап ' + m.stage, dot: '' };
    if (id === 'chief') return S.alarm ? { text: 'разбирает дело', dot: 'alarm' } : { text: 'на связи', dot: '' };
    if (id === 'curator') return U.curating ? { text: 'разбирает источники', dot: 'on' } : { text: 'свободен', dot: '' };
    if (id === 'librarian') return S.decisions.some((d) => d.type === 'lesson') ? { text: 'ждёт твоих «да»', dot: '' } : { text: 'раскладывает полки', dot: 'on' };
    if (!t || t.status !== 'work') return { text: t && t.status === 'wait' ? 'ждёт тебя' : 'свободен', dot: '' };
    if (id === 'designer') return si <= 1 ? { text: t.attempt > 1 ? 'исправляет' : 'рисует', dot: 'on' } : { text: 'ждёт проверку', dot: '' };
    if (id === 'critic') return si === 2 ? { text: 'проверяет', dot: 'on' } : { text: 'ждёт работу', dot: '' };
    return { text: 'свободен', dot: '' };
  }
  const av = (id, cls = '', dot = '') => { const m = member(id); return `<span class="av ${cls}" style="${TONE[m.tone]}">${m.ini}${dot !== null ? `<span class="st ${dot}"></span>` : ''}</span>`; };
  const meAv = () => `<span class="av" style="${TONE.lav}">Ты</span>`;

  /* ---------- Рамка ---------- */
  function rail() {
    const p = Math.round(S.limit);
    $('#rail').innerHTML = `<div class="logo" aria-hidden="true">${ic('office', 22)}</div>` +
      NAV.map((n) => `<button class="nav" data-act="go" data-v="${n.id}"${U.view === n.id ? ' aria-current="page"' : ''}>${ic(n.icon, 22)}<span>${n.name}</span>${n.id === 'decisions' ? '<b class="badge" id="badge"></b>' : ''}</button>`).join('') +
      `<div class="spacer"></div><div class="ring" id="ring" style="--p:${p}" title="Лимит недели"><span id="ringv">${p}%</span></div><div class="ring-label">лимит<br>недели</div>`;
    railLive();
  }
  function railLive() {
    const b = $('#badge'); if (b) { b.textContent = S.decisions.length; b.hidden = !S.decisions.length; }
    const p = Math.round(S.limit), r = $('#ring'); if (r) { r.style.setProperty('--p', p); $('#ringv').textContent = p + '%'; }
  }
  function top() {
    const n = S.access.length;
    $('#top').innerHTML = `<h1>${NAV.find((x) => x.id === U.view).name}</h1>
      <span class="demo" title="Агенты ещё не подключены к Claude — всё работает на примерах">${ic('play', 14)}демо</span>
      <div class="sp"></div>
      <button class="iconbtn" data-act="go" data-v="settings" aria-label="Доступ к ПК" title="${n ? 'ПК: открыто доступов — ' + n : 'ПК: доступ закрыт'}">${ic('monitor', 20)}${n ? '<span class="dot"></span>' : ''}</button>
      <button class="switch" data-act="night" aria-pressed="${S.night}">${ic('moon', 18)}Ночная смена<span class="knob"></span></button>
      <button class="sos" data-act="sos" aria-pressed="${S.alarm}">${ic('alert', 18)}${S.alarm ? 'Главный в деле' : 'SOS'}</button>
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
    const lib = S.mode === 'library';
    const atts = S.atts.map((a, i) => `<div class="att">${ic(a.icon, 16)}<b>${esc(a.name)}</b><span class="muted">${esc(a.meta)}</span><button class="x" data-act="unatt" data-i="${i}" aria-label="Убрать ${esc(a.name)}">${ic('x', 16)}</button></div>`).join('');
    const pick = U.picker ? `<div class="picker">${[...S.lib.guides, ...S.lib.refs].slice(0, 6).map((c) => `<button data-act="pickcard" data-t="${esc(c.t)}">${ic(c.sw ? 'compass' : 'photo', 16)}${esc(c.t)}</button>`).join('')}</div>` : '';
    const ready = !!(S.draft.trim() || S.atts.length);
    return `<div class="seg" role="group" aria-label="Куда отправить">
        <button data-act="mode" data-m="task" aria-pressed="${!lib}">${ic('paint', 16)}Задача</button>
        <button data-act="mode" data-m="library" aria-pressed="${lib}">${ic('compass', 16)}В библиотеку</button>
      </div>
      <label class="sr" for="brief">${lib ? 'Источники для библиотеки' : 'Новая задача'}</label>
      <textarea id="brief" class="ta" rows="2" placeholder="${lib ? 'Скинь сайты или фото и напиши, что взять: палитры, шрифты, сетки' : 'Опиши задачу: что сделать, для кого и к какому сроку'}">${esc(S.draft)}</textarea>
      ${atts ? `<div class="atts">${atts}</div>` : ''}
      ${U.linkOpen ? `<div class="linkrow"><input id="linkIn" type="url" placeholder="https://…" aria-label="Ссылка"><button class="btn pri" data-act="addlink">Добавить</button></div>` : ''}
      ${pick}
      ${lib ? `<p class="hint">${ic('sparkle', 16)}Куратор разберёт палитры, шрифты и сетки и сохранит гайды</p>` : ''}
      <div class="cbar">
        <button class="tool" data-act="pick" data-k="Photo" style="--c:#E58A5F">${ic('photo')}Фото</button>
        <button class="tool" data-act="link" style="--c:#6A5AE0">${ic('link')}Ссылка</button>
        <button class="tool" data-act="pick" data-k="Archive" style="--c:#C79A3C">${ic('box')}Архив</button>
        <button class="tool" data-act="pick" data-k="File">${ic('file')}Файл</button>
        <button class="tool" data-act="picker" style="--c:#3FAE8A" title="Взять из библиотеки">${ic('book')}Библиотека</button>
        <button class="send" data-act="send"${ready ? '' : ' disabled'}>${lib ? 'Отдать куратору' : 'Отдать в работу'}${ic('arrow', 16)}</button>
      </div>`;
  }
  function taskCard() {
    const t = curTask(), q = queued();
    if (!t || t.status === 'done') {
      return `<div class="h">${ic('layers', 18)}<span>Ход задачи</span></div><div class="empty">${ic('sparkle', 28)}<div>Сейчас задач нет — опиши новую выше</div>${q ? `<div>В очереди: ${q}</div>` : ''}</div>`;
    }
    const si = stageOf(t.progress);
    const track = STAGES.map((s, i) => {
      const w = stageW(t, i), done = w >= 100, cur = !done && w > 0;
      return `<div class="stage ${done ? 'done' : cur ? 'cur' : ''}"><div class="bar"><i style="--w:${w}%"></i></div><div class="lbl">${ic(done ? 'check' : s.icon, 14)}${s.name}</div></div>`;
    }).join('');
    return `<div class="h">${ic('layers', 18)}<span>${esc(t.title)}</span><button class="more" data-act="details">${U.details ? 'Скрыть' : 'Подробнее'}${ic(U.details ? 'down' : 'chevron', 14)}</button></div>
      <div class="meta"><span>${ic('gauge', 16)}<b data-pct>${Math.round(t.progress)}%</b></span><span>${ic('clock', 16)}<span data-eta>${eta(t)}</span></span><span>${ic('repeat', 16)}попытка ${t.attempt}</span>${q ? `<span>${ic('list', 16)}в очереди ${q}</span>` : ''}</div>
      <div class="track">${track}</div>
      <div class="now">${nowLine(t, si)}</div>
      ${U.details ? details(t) : ''}`;
  }
  function nowLine(t, si) {
    if (S.alarm) return `${av('chief', '', 'alarm')}<span><b>Главный</b> разбирает дело</span>`;
    if (t.status === 'wait') return `${meAv()}<span>${S.night ? 'Работа готова — решишь утром' : 'Работа готова — нужен твой взгляд'}</span><button class="btn pri" data-act="go" data-v="decisions" style="margin-left:auto">Открыть</button>`;
    const map = [['designer', 'читает бриф'], ['designer', t.attempt > 1 ? 'исправляет по замечаниям' : 'рисует варианты'], ['critic', 'проверяет по канону'], ['designer', ''], ['librarian', 'собирает файлы и уроки']];
    const [id, text] = map[si];
    return `${av(id, '', 'on')}<span><b>${member(id).short}</b> ${text}</span>`;
  }
  function details(t) {
    const who = ['designer', 'designer', 'critic', null, 'librarian'];
    return `<div class="details">${STAGES.map((s, i) => {
      const w = stageW(t, i);
      return `<div class="drow">${ic(s.icon, 16)}<b>${s.name}</b><span class="muted">${who[i] ? member(who[i]).short : 'ты'}</span><span class="s">${w >= 100 ? 'готово' : w > 0 ? 'сейчас' : '—'}</span></div>`;
    }).join('')}</div>`;
  }
  function decItem(d, full) {
    const k = DK[d.type];
    return `<div class="dec"><span class="ico" style="${TONE[k.tone]}">${ic(k.icon, 18)}</span><div class="body">
      <div class="t">${esc(d.title)}</div><div class="m">${esc(d.meta)}${d.morning ? ' · до утра' : ''}</div>
      ${full && d.text ? `<div class="m">${esc(d.text)}</div>` : ''}
      <div class="acts">${k.acts.map(([a, label, cls]) => `<button class="btn ${cls}" data-act="decide" data-id="${d.id}" data-a="${a}">${label}</button>`).join('')}</div></div></div>`;
  }
  function decMini() {
    const n = S.decisions.length;
    return `<div class="h">${ic('inbox', 18)}<span>Нужно твоё решение</span>${n > 3 ? `<button class="more" data-act="go" data-v="decisions">Все ${n}${ic('chevron', 14)}</button>` : ''}</div>
      ${n ? `<div class="dlist">${S.decisions.slice(0, 3).map((d) => decItem(d, false)).join('')}</div>` : `<div class="empty" style="padding:10px">${ic('check', 24)}<div>Всё решено</div></div>`}`;
  }
  const stat = (i, v, k) => `<div class="stat"><div class="v">${ic(i, 16)}${v}</div><div class="k">${k}</div></div>`;
  function teamMini() {
    return `<div class="h">${ic('users', 18)}<span>Команда</span><button class="more" data-act="go" data-v="team">Все${ic('chevron', 14)}</button></div>
      <div class="team-mini">${TEAM.filter((m) => m.stage === 1).map((m) => { const s = status(m.id); return `<div class="tm">${av(m.id, '', s.dot)}<div><div class="n">${m.short}</div><div class="s">${s.text}</div></div></div>`; }).join('')}</div>
      <div class="stats">${stat('bulb', '+' + S.stats.lessons, 'уроков за неделю')}${stat('crown', S.stats.chief, 'вызовов главного')}${stat('repeat', S.stats.repeats, 'повторов ошибок')}</div>`;
  }

  /* ---------- Другие экраны ---------- */
  function decisions() {
    if (!S.decisions.length) return `<section class="card"><div class="empty">${ic('check', 32)}<b>Всё решено</b><div>Новые запросы появятся здесь</div></div></section>`;
    return `<div class="decs">${S.decisions.map((d) => `<section class="card">${decItem(d, true)}</section>`).join('')}</div>`;
  }
  function library() {
    const sh = SHELVES.find((s) => s.id === U.shelf) || SHELVES[0];
    const cards = S.lib[sh.id] || [];
    return `<div><div class="libtop"><div class="shelves" role="group" aria-label="Полки">${SHELVES.map((s) => `<button class="shelf" data-act="shelf" data-s="${s.id}" aria-pressed="${s.id === sh.id}" style="${TONE[s.tone]}">${ic(s.icon, 16)}${s.name}<span class="c">${(S.lib[s.id] || []).length}</span></button>`).join('')}</div>
      <button class="btn pri" data-act="addsrc">${ic('plus', 16)}Источники</button></div>
      ${cards.length ? `<div class="cards">${cards.map((c) => `<article class="lc"><div class="top-row"><span class="ico" style="${TONE[sh.tone]}">${ic(sh.icon, 16)}</span><div class="t">${esc(c.t)}</div></div>
        ${c.sw ? `<div class="swatches">${c.sw.map((x) => `<i style="background:${esc(x)}" title="${esc(x)}"></i>`).join('')}</div>` : ''}
        <div class="d">${esc(c.d)}</div>
        <div class="f">${c.src ? `<span>${ic('link', 14)}${esc(c.src)}</span>` : ''}<span>${ic('repeat', 14)}применяли ${c.used}</span></div></article>`).join('')}</div>` : `<section class="card"><div class="empty">${ic(sh.icon, 28)}<div>Полка пока пустая</div></div></section>`}</div>`;
  }
  function team() {
    const rm = [['Этап 1', 'Баннеры и визуалы', 1], ['Этап 2', 'Сайты и интерфейсы', 2], ['Этап 3', 'Сборка сайтов', 3]];
    return `<div><div class="roadmap">${rm.map(([t, d, n]) => `<div class="rm ${n > 1 ? 'off' : ''}"><span class="ico" style="${n === 1 ? TONE.mint : TONE.grey}">${ic(n === 1 ? 'check' : 'flag', 16)}</span><div><b>${t}</b><span class="d">${d}</span></div></div>`).join('')}</div>
      <div class="agents">${TEAM.map((m) => {
        const off = m.stage > 1, s = off ? { text: 'появится на этапе ' + m.stage, dot: null } : status(m.id), alarm = m.id === 'chief' && S.alarm;
        return `<article class="ag ${off ? 'off' : ''} ${alarm ? 'alarm' : ''}"><div class="row">${av(m.id, '', s.dot)}<div><div class="n">${m.name}</div><div class="r">${m.role}</div></div></div>
          <div class="meta"><span>${ic('chip', 16)}${S.models[m.id]}</span><span>${ic(off ? 'lock' : 'clock', 16)}${s.text}</span></div>
          ${m.id === 'chief' ? `<button class="sos" data-act="sos" aria-pressed="${S.alarm}" style="align-self:flex-start">${ic('alert', 16)}${S.alarm ? 'Отбой' : 'Позвать главного'}</button>` : ''}</article>`;
      }).join('')}</div></div>`;
  }
  function settings() {
    const rules = (title, color, icon, items) => `<div><div class="k" style="color:var(${color})">${title}</div><ul>${items.map((x) => `<li>${ic(icon, 16)}${x}</li>`).join('')}</ul></div>`;
    return `<div class="set">
      <section class="card"><div class="h">${ic('moon', 18)}<span>Ночная смена</span></div>
        <div class="field"><span class="l">${ic('moon', 16)}Включена</span><button class="switch" data-act="night" aria-pressed="${S.night}" aria-label="Ночная смена"><span class="knob"></span></button></div>
        <div class="field"><label for="until">${ic('clock', 16)}До</label><select id="until" data-set="nightUntil">${['06:00', '07:00', '08:00', '09:00'].map((v) => `<option${v === S.nightUntil ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="field"><label for="nb">${ic('gauge', 16)}Бюджет ночи</label><span style="display:flex;align-items:center;gap:10px"><input id="nb" type="range" min="5" max="40" step="5" value="${S.nightBudget}" data-set="nightBudget"><b id="nbv">${S.nightBudget}%</b></span></div>
        <div class="rules">${rules('Решают сами', '--mint-text', 'check', ['Задачи из очереди', 'Правки по замечаниям', 'Главный — до 2 раз', 'При сомнении — обратимое'])}${rules('Ждёт утра', '--peach-text', 'lock', ['Публикация и удаление', 'Новый доступ к ПК', 'Новые уроки и канон', 'Оплаты'])}</div>
      </section>
      <section class="card"><div class="h">${ic('monitor', 18)}<span>Доступ к ПК</span></div>
        ${S.access.length ? S.access.map((a, i) => `<div class="field"><span class="l">${ic('lock', 16)}${esc(a.folder)}</span><span class="muted" style="font-size:12.5px">${esc(a.mode)} · ${esc(a.until)}</span><button class="btn ghost" data-act="revoke" data-i="${i}">Закрыть</button></div>`).join('') : `<div class="field"><span class="l">${ic('shield', 16)}Всё закрыто</span><span class="muted" style="font-size:12.5px">агенты спросят сами</span></div>`}
        <div class="cap">ЖУРНАЛ</div><div class="log">${S.log.slice(0, 6).map((l) => `<div>${esc(l)}</div>`).join('')}</div>
      </section>
      <section class="card"><div class="h">${ic('chip', 18)}<span>Модели</span></div>
        ${TEAM.map((m) => `<div class="field"><label for="m-${m.id}">${av(m.id, 'sm', null)}${m.name}</label><select id="m-${m.id}" data-model="${m.id}">${['Haiku', 'Sonnet', 'Opus', 'Fable'].map((v) => `<option${v === S.models[m.id] ? ' selected' : ''}>${v}</option>`).join('')}</select></div>`).join('')}
      </section>
      <section class="card"><div class="h">${ic('sparkle', 18)}<span>Подключение к Claude</span></div>
        <div class="field"><span class="l">${ic('play', 16)}Режим</span><b>демо</b></div>
        <p class="muted" style="margin:6px 0 14px;font-size:13px">Агенты пока работают на примерах. Подключение настоящих агентов — следующий шаг.</p>
        <button class="btn" data-act="reset">${ic('undo', 16)}Сбросить демо</button>
      </section>
    </div>`;
  }

  /* ---------- Отрисовка ---------- */
  const VIEWS = { office, decisions, library, team, settings };
  const decSig = () => S.decisions.map((d) => d.id + (d.morning ? 'm' : '')).join(',');
  const teamSig = () => TEAM.map((m) => status(m.id).text).join(',') + JSON.stringify(S.stats) + S.alarm;
  function renderView() {
    $('#view').innerHTML = VIEWS[U.view]();
    U.sig = {};
    if (U.view === 'office') { autosize(); renderLive(); }
  }
  function renderAll() { document.documentElement.toggleAttribute('data-theme', false); if (S.night) document.documentElement.setAttribute('data-theme', 'night'); rail(); top(); renderView(); }
  function renderComposer() { const c = $('#composer'); if (c) { c.innerHTML = composer(); autosize(); } }
  function renderLive() {
    railLive();
    if (U.view === 'office') {
      updateTask();
      const ds = decSig(); if (U.sig.dec !== ds) { U.sig.dec = ds; $('#decMini').innerHTML = decMini(); }
      const ts = teamSig(); if (U.sig.team !== ts) { U.sig.team = ts; $('#teamMini').innerHTML = teamMini(); }
    } else if (U.view === 'team') {
      const ts = teamSig(); if (U.sig.team !== ts) { U.sig.team = ts; $('#view').innerHTML = team(); }
    } else if (U.view === 'decisions') {
      const ds = decSig(); if (U.sig.dec !== ds) { U.sig.dec = ds; $('#view').innerHTML = decisions(); }
    }
  }
  function updateTask() {
    const el = $('#taskCard'); if (!el) return;
    const t = curTask();
    const key = t ? [t.id, stageOf(t.progress), t.status, t.attempt, U.details, S.alarm, S.night, queued()].join('|') : 'none' + queued();
    if (el.dataset.key !== key) { el.innerHTML = taskCard(); el.dataset.key = key; return; }
    if (!t || t.status === 'done') return;
    el.querySelectorAll('.stage').forEach((st, i) => { const bar = st.querySelector('.bar i'); if (bar) bar.style.setProperty('--w', stageW(t, i) + '%'); });
    const pc = el.querySelector('[data-pct]'); if (pc) pc.textContent = Math.round(t.progress) + '%';
    const et = el.querySelector('[data-eta]'); if (et) et.textContent = eta(t);
  }
  function autosize() { const ta = $('#brief'); if (ta) { ta.style.height = 'auto'; ta.style.height = Math.min(220, ta.scrollHeight) + 'px'; } }
  function nav(v) { U.view = v; U.linkOpen = false; U.picker = false; rail(); top(); renderView(); $('#view').focus({ preventScroll: true }); window.scrollTo(0, 0); }

  function toast(icon, text, tone) {
    const box = $('#toasts'), el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span class="ico" style="${TONE[tone || 'lav']}">${ic(icon, 16)}</span><span>${esc(text)}</span>`;
    box.appendChild(el);
    while (box.children.length > 3) box.firstElementChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 3400);
  }

  /* ---------- Действия ---------- */
  function addLink() {
    const v = (($('#linkIn') || {}).value || '').trim(); if (!v) return;
    let host = v; try { host = new URL(/^https?:/i.test(v) ? v : 'https://' + v).hostname; } catch (e) { /* оставим как есть */ }
    S.atts.push({ icon: 'link', name: host, meta: 'ссылка' });
    U.linkOpen = false; save(); renderComposer();
  }
  function send() {
    const text = S.draft.trim(); if (!text && !S.atts.length) return;
    if (S.mode === 'library') {
      const n = Math.max(1, S.atts.length), link = S.atts.find((a) => a.icon === 'link'), src = link ? link.name : 'твои источники';
      U.curating = true; S.draft = ''; S.atts = []; save(); renderComposer(); renderLive();
      toast('sparkle', `Куратор взял ${n} ${plural(n, 'источник', 'источника', 'источников')}`, 'rose');
      setTimeout(() => {
        U.curating = false;
        S.lib.guides.unshift({ t: 'Гайд: ' + src, d: text.replace(/https?:\/\/\S+/g, '').trim().slice(0, 70) || 'Палитра, шрифты и сетка', sw: PALETTES[Math.floor(Math.random() * PALETTES.length)], src, used: 0 });
        log('Куратор: новый гайд «' + src + '»'); save(); renderLive();
        if (U.view === 'library') renderView();
        toast('compass', 'Новый гайд в библиотеке', 'rose');
      }, 6000);
      return;
    }
    const t = { id: 't' + Date.now(), title: (text.split('\n')[0] || 'Новая задача').slice(0, 60), progress: 0, status: 'work', attempt: 1 };
    const busy = S.tasks.some((x) => x.id === S.active && (x.status === 'work' || x.status === 'wait' || x.status === 'deliver'));
    if (busy) t.status = 'queue'; else S.active = t.id;
    S.tasks.push(t); S.draft = ''; S.atts = []; save(); renderComposer(); renderLive();
    toast('arrow', busy ? 'Задача встала в очередь' : 'Задача ушла в работу', 'lav');
  }
  function decide(id, a) {
    const i = S.decisions.findIndex((d) => d.id === id); if (i < 0) return;
    const d = S.decisions.splice(i, 1)[0];
    if (d.type === 'pc') {
      if (a === 'yes') { S.access.push({ folder: d.folder, mode: 'чтение', until: 'до конца задачи' }); log('Ты открыл доступ: ' + d.folder); toast('monitor', 'Доступ открыт: ' + d.folder, 'sky'); }
      else { log('Ты отказал в доступе: ' + d.folder); toast('lock', 'В доступе отказано', 'grey'); }
    } else if (d.type === 'lesson') {
      if (a === 'yes') { S.lib.lessons.unshift({ t: d.title, d: d.meta, used: 0 }); S.stats.lessons++; log('Урок принят: ' + d.title); toast('bulb', 'Урок в библиотеке', 'peach'); }
      else toast('x', 'Урок отклонён', 'grey');
    } else if (d.type === 'result') {
      const t = S.tasks.find((x) => x.id === d.task);
      if (t && a === 'yes') { t.status = 'deliver'; t.progress = 96; log('Ты принял работу: ' + t.title); toast('check', 'Принято — сдаём', 'mint'); }
      else if (t) { t.status = 'work'; t.progress = 40; t.attempt++; log('Вернул на доработку: ' + t.title); toast('undo', 'Вернули на доработку', 'peach'); }
    }
    save(); rail(); top(); renderView();
  }
  function toggleNight() {
    S.night = !S.night;
    if (!S.night) {
      const m = S.decisions.filter((d) => d.morning).length;
      S.decisions.forEach((d) => { delete d.morning; });
      toast('check', m ? `Доброе утро: ${m} ${plural(m, 'решение ждёт', 'решения ждут', 'решений ждут')} тебя` : 'Доброе утро — ночная смена окончена', 'mint');
    } else toast('moon', `Ночная смена до ${S.nightUntil} — агенты решают сами по правилам`, 'lav');
    save(); renderAll();
  }
  function toggleSos() {
    clearTimeout(U.sosT);
    if (S.alarm) { S.alarm = false; save(); renderAll(); toast('check', 'Отбой — главный вернулся в кабинет', 'grey'); return; }
    S.alarm = true; S.stats.chief++; log('Вызван главный'); save(); renderAll(); toast('alert', 'Главный разбирает дело', 'peach');
    U.sosT = setTimeout(() => {
      S.alarm = false;
      S.decisions.push({ id: 'd' + Date.now(), type: 'lesson', title: 'Сложный фон: сначала упростить, потом текст', meta: 'Главный · разбор', morning: S.night || undefined });
      log('Главный: разбор готов, урок ждёт «да»'); save(); renderAll();
      toast('crown', 'Главный разобрался — урок ждёт твоего «да»', 'peach');
    }, 7000);
  }

  /* ---------- Демо-симуляция работы агентов ---------- */
  function tick() {
    const t = curTask();
    if (t && !S.alarm) {
      if (t.status === 'work') {
        const si = stageOf(t.progress);
        t.progress = Math.min(82, t.progress + [3, 1.6, 1.4, 0, 0][si]);
        S.limit = Math.min(100, S.limit + 0.04);
        if (t.progress >= 70 && !t.lesson) {
          t.lesson = true;
          S.decisions.push({ id: 'd' + Date.now(), type: 'lesson', title: 'Подписи на 300×250 — не мельче 12 px', meta: 'Критик · проверка', morning: S.night || undefined });
        }
        if (t.progress >= 82) {
          t.status = 'wait';
          S.decisions.unshift({ id: 'r' + t.id, type: 'result', title: 'Принять работу: ' + t.title, meta: 'Проверка пройдена · ' + t.attempt + '-я попытка', task: t.id, morning: S.night || undefined });
          log('Работа готова: ' + t.title);
          toast('check', S.night ? 'Работа готова — решишь утром' : 'Работа готова — нужен твой взгляд', 'mint');
          rail();
        }
        save();
      } else if (t.status === 'deliver') {
        t.progress = Math.min(100, t.progress + 2);
        if (t.progress >= 100) {
          t.status = 'done'; log('Сдано: ' + t.title); toast('box', 'Задача сдана, файлы в архиве', 'mint');
          S.lib.archive.unshift({ t: t.title, d: 'Сдано · ' + t.attempt + '-я попытка', used: 0 });
          const next = S.tasks.find((x) => x.status === 'queue');
          if (next) { next.status = 'work'; S.active = next.id; }
        }
        save();
      }
    }
    renderLive();
  }

  /* ---------- События ---------- */
  const H = {
    go: (el) => nav(el.dataset.v),
    mode: (el) => { S.mode = el.dataset.m; save(); renderComposer(); const ta = $('#brief'); if (ta) ta.focus(); },
    pick: (el) => { const inp = $('#pick' + el.dataset.k); if (inp) inp.click(); },
    link: () => { U.linkOpen = !U.linkOpen; U.picker = false; renderComposer(); const li = $('#linkIn'); if (li) li.focus(); },
    addlink: addLink,
    picker: () => { U.picker = !U.picker; U.linkOpen = false; renderComposer(); },
    pickcard: (el) => { S.atts.push({ icon: 'book', name: el.dataset.t, meta: 'из библиотеки' }); U.picker = false; save(); renderComposer(); },
    unatt: (el) => { S.atts.splice(+el.dataset.i, 1); save(); renderComposer(); },
    send,
    details: () => { U.details = !U.details; updateTask(); },
    decide: (el) => decide(el.dataset.id, el.dataset.a),
    night: toggleNight,
    sos: toggleSos,
    shelf: (el) => { U.shelf = el.dataset.s; renderView(); },
    addsrc: () => { S.mode = 'library'; save(); nav('office'); const ta = $('#brief'); if (ta) ta.focus(); },
    revoke: (el) => { const a = S.access.splice(+el.dataset.i, 1)[0]; if (a) log('Ты закрыл доступ: ' + a.folder); save(); top(); renderView(); toast('lock', 'Доступ закрыт', 'grey'); },
    reset: () => { clearTimeout(U.sosT); S = seed(); U.view = 'office'; save(); renderAll(); toast('undo', 'Демо-данные сброшены', 'lav'); }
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
      S.draft = t.value; autosize();
      const b = $('#composer .send'); if (b) b.disabled = !(S.draft.trim() || S.atts.length);
      save();
    } else if (t.dataset.set === 'nightBudget') { S.nightBudget = +t.value; $('#nbv').textContent = t.value + '%'; save(); }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.set === 'nightUntil') { S.nightUntil = t.value; save(); }
    else if (t.dataset.model) { S.models[t.dataset.model] = t.value; save(); toast('chip', member(t.dataset.model).name + ': ' + t.value, 'lav'); }
    else if (t.type === 'file' && t.files && t.files.length) {
      const icon = t.id === 'pickPhoto' ? 'photo' : t.id === 'pickArchive' ? 'box' : 'file';
      Array.from(t.files).forEach((f) => S.atts.push({ icon, name: f.name, meta: size(f.size) }));
      t.value = ''; save(); renderComposer();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.id === 'linkIn' && e.key === 'Enter') { e.preventDefault(); addLink(); }
    if (e.target.id === 'brief' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); }
  });

  renderAll();
  setInterval(tick, 1500);
})();
