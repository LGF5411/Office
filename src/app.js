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
    ban: 'M21 12a9 9 0 1 1-18 0a9 9 0 0 1 18 0M5.6 5.6l12.8 12.8',
    eyeOff: 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17.6 17.6 0 0 1-2.9 3.7M6.6 6.6C3.8 8.3 2 12 2 12s4 7 10 7c1.9 0 3.6-.6 5.1-1.5M9.9 9.9a3 3 0 0 0 4.2 4.2',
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
    resize: 'M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7',
    phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
    type: 'M5 7V5h14v2M12 5v14M9 19h6',
    zap: 'M13 3L5 13h6l-1 8 8-10h-6z',
    minus: 'M6 12h12',
    globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9c-2.4-2.5-3.6-5.5-3.6-9S9.6 5.5 12 3z',
    target: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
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
    gold: '--t-soft:var(--gold-soft);--t-text:var(--gold-text)',
    grey: '--t-soft:var(--soft);--t-text:var(--muted)'
  };

  /* ---------- Справочники ---------- */
  const STAGES = [
    { name: 'Бриф', icon: 'flag' }, { name: 'Дизайн', icon: 'paint' }, { name: 'Проверка', icon: 'eye' },
    { name: 'Твоё «да»', icon: 'inbox' }, { name: 'Сдача', icon: 'box' }
  ];
  const CSTAGES = [
    { name: 'Идеи', icon: 'sparkle' }, { name: 'Твой выбор', icon: 'inbox' }, { name: 'Макеты', icon: 'paint' },
    { name: 'Проверка', icon: 'eye' }, { name: 'Твоё «да»', icon: 'check' }
  ];
  const GSTAGES = [{ name: 'Источники', icon: 'link' }, { name: 'Разбор', icon: 'eye' }, { name: 'В библиотеке', icon: 'book' }];
  const LSTAGES = [{ name: 'Сбор', icon: 'link' }, { name: 'Кадры', icon: 'photo' }, { name: 'Конспекты', icon: 'notebook' }, { name: 'Выводы', icon: 'bulb' }];
  const ETSTAGES = [{ name: 'Оригинал', icon: 'gauge' }, { name: 'Этюд', icon: 'layers' }, { name: 'Сравнение', icon: 'eye' }, { name: 'Уроки', icon: 'bulb' }];
  const LPSTAGES = [{ name: 'Карта', icon: 'compass' }, { name: 'Отбор', icon: 'list' }, { name: 'Пролистать', icon: 'layers' }, { name: 'Изучить', icon: 'search' }, { name: 'Выводы', icon: 'bulb' }];
  const RSTAGES = [{ name: 'Снимки', icon: 'photo' }, { name: 'Разбор', icon: 'eye' }, { name: 'Твой взгляд', icon: 'inbox' }];
  const KSTAGES = [{ name: 'Материалы', icon: 'photo' }, { name: 'Текст', icon: 'notebook' }, { name: 'Страница', icon: 'file' }];
  const ASTAGES = [{ name: 'Мастер', icon: 'layers' }, { name: 'Размеры', icon: 'resize' }, { name: 'Проверка', icon: 'eye' }, { name: 'Твоё «да»', icon: 'inbox' }, { name: 'Сдача', icon: 'box' }];
  const SSTAGES = [{ name: 'Бриф', icon: 'flag' }, { name: 'Структура', icon: 'layers' }, { name: 'Дизайн', icon: 'paint' }, { name: 'Сборка', icon: 'chip' }, { name: 'Проверка', icon: 'eye' }, { name: 'Сдача', icon: 'box' }];
  const MSTAGES = [SSTAGES[0], SSTAGES[1], SSTAGES[2], SSTAGES[5]];
  const PLATS = [['static', 'Страница на GitHub', 'globe', 'Лендинг, услуги, портфолио — бесплатно на GitHub Pages'], ['shopify', 'Shopify-тема', 'box', 'Магазин: каталог, корзина, оплата'], ['none', 'Только макеты', 'layers', 'Без сборки: страницы и PNG']];
  const SITE_WAIT = { ux: 'утверди структуру', ui: 'утверди дизайн', result: 'проверь сайт' };
  const KIND_IC = { guide: 'compass', creator: 'sparkle', review: 'eye', case: 'notebook', adapt: 'resize', site: 'globe', etude: 'layers' };
  const PRESETS = [
    [1080, 1080, 'квадрат', 'photo'], [1080, 1350, 'пост 4:5', 'photo'], [1080, 1920, 'сторис', 'phone'], [1920, 1080, 'экран 16:9', 'monitor'],
    [2560, 1100, 'шапка сайта', 'monitor'], [1200, 628, 'превью ссылки', 'link'], [300, 250, 'баннер', 'layers'], [728, 90, 'баннер-полоса', 'layers']
  ];
  const AREA = { UX: 'compass', 'визуал': 'paint', 'типографика': 'type', 'адаптив': 'phone', 'анимации': 'play', 'текст': 'file', 'доступность': 'eye', 'скорость': 'zap' };
  const SEVI = { 'критично': ['alert', 'rose'], 'важно': ['flag', 'peach'], 'мелочь': ['minus', 'grey'] };
  const FACTI = [[/к краю/i, 'phone'], [/строк|межстрочн/i, 'type'], [/Заголовки/i, 'flag'], [/Отступы/i, 'resize'], [/анимац/i, 'play'], [/прокрутка/i, 'phone'], [/кнопок|ссылок/i, 'target'], [/полей/i, 'phone'], [/текст|шрифт/i, 'type'], [/H1/, 'flag'], [/Картинки/i, 'photo'], [/Загрузка/i, 'zap'], [/Язык/i, 'globe'], [/Описание/i, 'search']];
  const factIcon = (k) => (FACTI.find(([r]) => r.test(k)) || [0, 'check'])[1];
  const TEAM = [
    { id: 'designer', name: 'Графический дизайнер', short: 'Дизайнер', ini: 'ГД', tone: 'mint', stage: 1, role: 'Баннеры, визуалы, макеты' },
    { id: 'creator', name: 'Творец', short: 'Творец', ini: 'Тв', tone: 'gold', stage: 1, role: 'Придумывает непохожие концепты' },
    { id: 'critic', name: 'Критик', short: 'Критик', ini: 'Кр', tone: 'sky', stage: 1, role: 'Проверяет по канону и урокам' },
    { id: 'curator', name: 'Куратор гайдов', short: 'Куратор', ini: 'Ку', tone: 'rose', stage: 1, role: 'Делает гайды из твоих источников' },
    { id: 'librarian', name: 'Библиотекарь', short: 'Библиотекарь', ini: 'Б', tone: 'lav', stage: 1, role: 'Предлагает уроки после задач' },
    { id: 'reviewer', name: 'Ревьюер', short: 'Ревьюер', ini: 'Рв', tone: 'sky', stage: 1, role: 'Разбирает сайты и макеты: дизайн и UX' },
    { id: 'writer', name: 'Автор кейсов', short: 'Автор', ini: 'Ав', tone: 'lav', stage: 1, role: 'Собирает кейсы для портфолио' },
    { id: 'chief', name: 'Главный', short: 'Главный', ini: 'Гл', tone: 'peach', stage: 1, role: 'Приходит, когда дела плохи' },
    { id: 'pm', name: 'PM', short: 'PM', ini: 'PM', tone: 'sky', stage: 2, role: 'План сайта и вопросы к тебе' },
    { id: 'product', name: 'Продуктовый дизайнер', short: 'Продуктовый', ini: 'ПД', tone: 'mint', stage: 2, role: 'Структура, потом дизайн страниц' },
    { id: 'seo', name: 'SEO', short: 'SEO', ini: 'SEO', tone: 'gold', stage: 2, role: 'Title, description, разметка' },
    { id: 'coder', name: 'Кодер', short: 'Кодер', ini: 'К', tone: 'lav', stage: 3, role: 'Собирает сайт или Shopify-тему' }
  ];
  const SHELVES = [
    { id: 'canon', name: 'Канон', icon: 'star', tone: 'lav' }, { id: 'guides', name: 'Гайды', icon: 'compass', tone: 'rose' },
    { id: 'lessons', name: 'Уроки', icon: 'bulb', tone: 'peach' }, { id: 'recipes', name: 'Рецепты', icon: 'list', tone: 'mint' },
    { id: 'refs', name: 'Референсы', icon: 'photo', tone: 'sky' }, { id: 'palettes', name: 'Палитры', icon: 'paint', tone: 'peach' }, { id: 'concepts', name: 'Концепты', icon: 'sparkle', tone: 'gold' }, { id: 'etudes', name: 'Этюды', icon: 'layers', tone: 'mint' },
    { id: 'notes', name: 'Конспекты', icon: 'notebook', tone: 'grey' },
    { id: 'archive', name: 'Архив', icon: 'box', tone: 'grey' }
  ];
  const NAV = [
    { id: 'office', name: 'Офис', icon: 'office' }, { id: 'decisions', name: 'Решения', icon: 'inbox' },
    { id: 'library', name: 'Библиотека', icon: 'book' }, { id: 'projects', name: 'Проекты', icon: 'folder' }, { id: 'team', name: 'Команда', icon: 'users' },
    { id: 'settings', name: 'Настройки', icon: 'gear' }
  ];
  const DK = {
    pc: { icon: 'monitor', tone: 'sky', label: 'Доступ к ПК', acts: [['yes', 'Выбрать файлы', 'pri'], ['no', 'Отказать', 'ghost']] },
    lesson: { icon: 'bulb', tone: 'peach', label: 'Урок', acts: [['yes', 'Записать', 'pri'], ['no', 'Отклонить', 'ghost']] },
    result: { icon: 'check', tone: 'mint', label: 'Работа', acts: [['yes', 'Принять работу', 'pri'], ['no', 'На доработку', '']], comment: 'Что доработать — для «На доработку»' },
    concepts: { icon: 'sparkle', tone: 'gold', label: 'Идеи Творца', acts: [] },
    review: { icon: 'eye', tone: 'sky', label: 'Разбор', acts: [] },
    ask: { icon: 'compass', tone: 'sky', label: 'Вопросы PM', acts: [] },
    approve: { icon: 'check', tone: 'mint', label: 'Утверждение', acts: [] },
    brake: { icon: 'gauge', tone: 'peach', label: 'Тормоз расхода', acts: [['more', 'Продолжить', 'pri'], ['accept', 'Принять как есть', ''], ['stop', 'Остановить', 'ghost']] },
    help: { icon: 'alert', tone: 'rose', label: 'Подсказка', acts: [['retry', 'Попробовать снова', 'pri'], ['accept', 'Принять как есть', ''], ['chief', 'Позвать главного', ''], ['stop', 'Остановить', 'ghost']], comment: 'Подсказка агентам: что изменить' }
  };
  const MODELS = [['haiku', 'Haiku 5.5'], ['sonnet', 'Sonnet 5.5'], ['opus', 'Opus 5.5'], ['fable', 'Fable 5.2']];
  const MODEL_HINT = { creator: 'Opus — норма, Fable — смелее, Sonnet — дешевле', designer: 'Sonnet — норма, Opus — для сложного', critic: 'Sonnet — точнее, раундов меньше; Haiku — дешевле', curator: 'Haiku хватает', librarian: 'Haiku хватает', chief: 'Opus — норма, Fable — сильнее и дороже', reviewer: 'Opus — глубже, Sonnet — дешевле', writer: 'Sonnet хватает', pm: 'Sonnet хватает', product: 'Sonnet — норма, Opus — смелее и аккуратнее', seo: 'Haiku хватает', coder: 'Sonnet — норма, Opus — для сложных сайтов и Shopify' };

  /* ---------- Состояние ---------- */
  let S = null;
  const U = { project: '', ans: {}, plat: {}, projForm: null, proj: null, projDel: null, panel: null, ideaSel: {}, view: 'office', shelf: 'canon', details: false, linkOpen: false, picker: false, mode: 'task', draft: '', atts: [], picks: [], taskId: null, comments: {}, note: null, keyOpen: false, sig: {}, dirty: false };
  try { U.draft = localStorage.getItem('ao.draft') || ''; U.project = localStorage.getItem('ao.project') || ''; } catch (e) { /* без черновика */ }
  const saveProject = () => { try { localStorage.setItem('ao.project', U.project || ''); } catch (e) { /* без памяти */ } };

  const member = (id) => TEAM.find((m) => m.id === id);
  const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
  const size = (b) => (b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' МБ' : Math.max(1, Math.round(b / 1024)) + ' КБ');
  const time = (ts) => { const d = new Date(ts); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const ktok = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' млн' : Math.round(n / 1000) + ' тыс.');
  const officePct = () => (S ? Math.min(100, Math.round(S.stats.tokens / Math.max(1, S.stats.budget) * 100)) : 0);
  const week = () => (S && S.limits && S.limits.week) || null;
  const pct = () => (week() ? Math.min(100, Math.round(week().pct)) : officePct());
  const pTxt = (v) => String(v).replace('.', ',') + '%';
  const when = (ts) => (ts ? new Date(ts).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
  const ringTitle = () => (week() ? 'Лимит Claude на неделю: ' + pTxt(week().pct) + (week().resetsAt ? ' · сброс ' + when(week().resetsAt) : '') : 'Счётчик офиса на неделю');
  const fmtPct = (p) => (p < 0.95 ? String(Math.max(0.1, Math.round(p * 10) / 10)).replace('.', ',') : String(Math.round(p))) + '%';
  function estSpan(tok, tail = '', cls = '') {
    const e = S && S.est;
    if (!e || !tok) return '';
    const w = week(), p = e.ratio ? tok * e.ratio : null;
    const over = p != null && w && w.pct + p >= (S.config.planStop || 100);
    const text = p != null ? '≈ ' + fmtPct(p) + ' недели' : '≈ ' + ktok(tok) + ' токенов';
    const title = over ? 'Может упереться в порог «стоп» по лимиту недели' : p != null ? 'Оценка по твоим прошлым задачам' : 'Проценты недели появятся после нескольких задач';
    return `<span class="est ${cls}${over ? ' warn' : ''}" title="${title}">${ic(over ? 'alert' : 'gauge', 14)}${text}${tail ? ' ' + tail : ''}</span>`;
  }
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
    limit: ['clock', 'лимит Claude — продолжу позже'], night: ['moon', 'ночной лимит задач — утром продолжу'],
    plan: ['gauge', 'лимит Claude на неделю — жду сброса']
  };
  function statusText(t) {
    if (t.status === 'working') return (t.now && t.now.text) || 'в работе';
    if (t.status === 'queued') return S.pause && PAUSE[S.pause.reason] ? PAUSE[S.pause.reason][1] : 'в очереди';
    if (t.status === 'approval') return S.night.on ? 'решишь утром' : t.kind === 'review' ? 'ждёт твой взгляд' : t.site ? SITE_WAIT[t.site.phase] || 'ждёт твоё «да»' : 'ждёт твоё «да»';
    if (t.status === 'choose') return 'выбери идеи';
    if (t.status === 'waiting') return t.waitWhy === 'ask' ? 'PM ждёт ответов' : t.waitWhy === 'brake' ? 'тормоз расхода — реши' : t.waitWhy === 'stuck' ? 'не сошлось — реши' : t.error ? 'сбой — нужна помощь' : 'нужна подсказка';
    if (t.status === 'done' && t.kind === 'etude' && t.etude) { const r = t.etude.rounds; return `этюд ${r.length > 1 ? r[0].score + ' → ' : ''}${r[r.length - 1].score} из 10`; }
    if (t.status === 'done' && t.kind === 'guide' && t.learn) return t.lp ? 'отобрано, изучено, выводы в библиотеке' : t.gallery ? 'референсы и выводы в библиотеке' : 'палитры и выводы в библиотеке';
    if (t.status === 'done') return { guide: 'гайды в библиотеке', review: 'разбор в «Конспектах»', case: 'кейс готов' }[t.kind] || 'сдано';
    return 'остановлено';
  }
  const STI = { choose: 'sparkle', working: 'play', queued: 'clock', approval: 'inbox', waiting: 'alert', done: 'check', stopped: 'pause' };

  function agentStatus(id) {
    const m = member(id);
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
      `<div class="spacer"></div><button class="ring" id="ring" data-act="go" data-v="settings" style="--p:0" title=""><span id="ringv">0%</span></button><div class="ring-label">лимит<br>недели</div>`;
    railLive();
  }
  function railLive() {
    if (!S) return;
    const b = $('#badge');
    if (b) { b.textContent = S.decisions.length; b.hidden = !S.decisions.length; }
    const r = $('#ring');
    if (r) { r.style.setProperty('--p', pct()); $('#ringv').textContent = pct() + '%'; r.title = ringTitle(); }
  }
  function chips() {
    const out = [];
    const c = S.conn;
    if (c.checking) out.push(`<span class="chip" style="${TONE.grey}">${ic('clock', 16)}проверяю Claude…</span>`);
    else if (c.ok) out.push(`<span class="chip" style="${TONE.mint}" title="${esc(c.source || '')}">${ic('check', 16)}Claude${c.email ? ' · ' + esc(c.email) : ''}</span>`);
    else out.push(`<button class="chip act" style="${TONE.peach}" data-act="go" data-v="settings">${ic('alert', 16)}Подключи Claude</button>`);
    if (S.pause && S.pause.reason !== 'auth' && PAUSE[S.pause.reason]) out.push(`<button class="chip act" style="${TONE.peach}" data-act="go" data-v="settings">${ic(PAUSE[S.pause.reason][0], 16)}${PAUSE[S.pause.reason][1]}${S.pause.until ? ' · ' + (S.pause.reason === 'plan' ? when(S.pause.until) : time(S.pause.until)) : ''}</button>`);
    const u = S.update || {};
    if (u.state === 'ready') out.push(`<button class="chip act" style="${TONE.lav}" data-act="upinstall">${ic('sparkle', 16)}Обновление ${esc(u.version)} — перезапустить</button>`);
    else if (u.state === 'downloading') out.push(`<span class="chip" style="${TONE.lav}">${ic('download', 16)}обновление ${u.percent || 0}%</span>`);
    return out.join('');
  }
  function top() {
    if (!S) return;
    const t = curTask();
    const canSos = t && (t.kind === 'design' || (t.kind === 'creator' && t.phase === 'build')) && ['working', 'waiting', 'approval'].includes(t.status);
    const chiefOn = !!S.agents.chief;
    const projs = S.projects || [];
    if (U.project && !projs.some((p) => p.id === U.project)) { U.project = ''; saveProject(); }
    const sig = JSON.stringify([U.view, S.conn, S.pause, S.update, S.night.on, chiefOn, canSos, S.access.length, projs.map((p) => p.id + p.name), U.project]);
    if (U.topSig === sig) return;
    U.topSig = sig;
    $('#top').innerHTML = `<h1>${NAV.find((x) => x.id === U.view).name}</h1>${chips()}
      <div class="sp"></div>
      ${projs.length ? `<label class="psw" title="Показывать задачи проекта">${ic('folder', 16)}<select id="projTop" aria-label="Проект"><option value="">Все задачи</option>${projs.map((p) => `<option value="${esc(p.id)}"${U.project === p.id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>` : ''}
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
    const lib = U.mode === 'guide', cr = U.mode === 'creator', rv = U.mode === 'review', st = U.mode === 'site';
    const projs = (S && S.projects) || [];
    const atts = U.atts.map((a, i) => `<div class="att">${ic(a.kind === 'link' ? 'link' : a.kind === 'photo' ? 'photo' : a.kind === 'archive' ? 'box' : a.kind === 'card' ? 'book' : 'file', 16)}<b>${esc(a.name)}</b><span class="muted">${esc(a.kind === 'link' ? 'ссылка' : a.kind === 'card' ? 'из библиотеки' : size(a.size || 0))}</span><button class="x" data-act="unatt" data-i="${i}" aria-label="Убрать ${esc(a.name)}">${ic('x', 16)}</button></div>`).join('');
    const cards = (S ? S.library : []).filter((c) => ['guides', 'refs', 'recipes', 'notes'].includes(c.shelf)).slice(0, 8);
    const pick = U.picker ? `<div class="picker">${cards.length ? cards.map((c) => `<button data-act="pickcard" data-id="${esc(c.id)}">${ic(c.shelf === 'guides' ? 'compass' : c.shelf === 'refs' ? 'photo' : 'list', 16)}${esc(c.title)}</button>`).join('') : '<span class="muted">Пока пусто — отдай куратору сайты или фото</span>'}</div>` : '';
    const ready = !!(U.draft.trim() || U.atts.length);
    const projSel = projs.length && !lib && !rv ? `<label class="pchip" title="Проект: агенты получат его заметки и файлы">${ic('folder', 16)}<select id="projPick" aria-label="Проект задачи"><option value="">Без проекта</option>${projs.map((p) => `<option value="${esc(p.id)}"${U.project === p.id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>` : '';
    return `<div class="ctop"><div class="seg" role="group" aria-label="Куда отправить">
        <button data-act="mode" data-m="task" aria-pressed="${!lib && !cr && !rv && !st}">${ic('paint', 16)}Задача</button>
        <button data-act="mode" data-m="creator" aria-pressed="${cr}">${ic('sparkle', 16)}Творец</button>
        <button data-act="mode" data-m="site" aria-pressed="${st}">${ic('globe', 16)}Сайт</button>
        <button data-act="mode" data-m="review" aria-pressed="${rv}">${ic('eye', 16)}Разбор</button>
        <button data-act="mode" data-m="guide" aria-pressed="${lib}">${ic('compass', 16)}В библиотеку</button>
      </div>${projSel}</div>
      <label class="sr" for="brief">${lib ? 'Источники для библиотеки' : cr ? 'Запрос Творцу' : rv ? 'Что разобрать' : st ? 'Бриф сайта' : 'Новая задача'}</label>
      <textarea id="brief" class="ta" rows="2" placeholder="${st ? 'Опиши сайт: что за бизнес, для кого, какие страницы и что должен сделать посетитель. Можно приложить логотип, фото и ссылки на сайты, которые нравятся' : lib ? 'Скинь сайты или фото и напиши, что взять: палитры, шрифты, сетки' : rv ? 'Ссылка на сайт или скриншоты макета. Можно написать, на что смотреть: мобильная версия, корзина, анимации' : cr ? 'Что нужно: «яркий современный дизайн для крема», размер, тексты. Можно приложить фото продукта' : 'Опиши задачу: что сделать, размеры, тексты. Файлы можно перетащить сюда'}">${esc(U.draft)}</textarea>
      ${atts ? `<div class="atts">${atts}</div>` : ''}
      ${U.linkOpen ? `<div class="linkrow"><input id="linkIn" type="url" placeholder="https://…" aria-label="Ссылка"><button class="btn pri" data-act="addlink">Добавить</button></div>` : ''}
      ${pick}
      ${lib ? `<p class="hint">${ic('sparkle', 16)}Агенты учатся сами: сайт → гайд; каталог или галерея (uiuxshowcase.com, motionsites.ai) → куратор решает, что изучить, что пролистать, что пропустить; страница палитр (coolors.co) → «Палитры». Число в тексте — сколько сайтов изучить. В конце — «Чему научились» и уроки на твоё «да»</p>` : ''}
      ${rv ? `<p class="hint">${ic('eye', 16)}Ревьюер снимет сайт на ПК 1920 и телефоне, проверит дизайн и UX до мелочей и предложит уроки для агентов</p>` : ''}
      ${st ? `<p class="hint">${ic('globe', 16)}PM составит план и спросит, как собираем — страница на GitHub или Shopify-тема. Ты утверждаешь структуру и дизайн, кодер собирает, офис проверяет на 1920, 1440 и 390</p>` : ''}
      ${cr ? `<p class="hint">${ic('sparkle', 16)}Творец выпишет клише и запретит их себе, возьмёт случайные «сдвиги» и придумает 4 разные идеи. Рисовать будут только выбранные тобой</p>` : ''}
      <div class="cbar">
        <button class="tool" data-act="pick" data-k="photo" style="--c:#E58A5F">${ic('photo')}Фото</button>
        <button class="tool" data-act="link" style="--c:#6A5AE0">${ic('link')}Ссылка</button>
        ${lib || rv ? '' : `${cr ? '' : `<button class="tool" data-act="pick" data-k="archive" style="--c:#C79A3C">${ic('box')}Архив</button>`}
        <button class="tool" data-act="pick" data-k="file">${ic('file')}Файл</button>
        <button class="tool" data-act="picker" style="--c:#3FAE8A" title="Взять из библиотеки">${ic('book')}Библиотека</button>`}
        ${composerEst()}
        <button class="send" data-act="send"${ready ? '' : ' disabled'}>${lib ? 'Отдать куратору' : cr ? 'Позвать Творца' : rv ? 'Разобрать' : st ? 'Отдать PM' : 'Отдать в работу'}${ic('arrow', 16)}</button>
      </div>`;
  }
  function composerEst() {
    const e = S && S.est;
    if (!e) return '';
    const links = U.atts.filter((a) => a.kind === 'link').length;
    if (U.mode === 'creator') return estSpan(e.tok.ideas, 'на идеи');
    if (U.mode === 'review') return estSpan(e.tok.review * Math.max(1, Math.min(2, links)));
    if (U.mode === 'guide') return estSpan(e.tok.guide);
    if (U.mode === 'site') return estSpan(['pm', 'ux', 'ui', 'seo', 'code', 'check'].reduce((a, k) => a + (e.tok[k] || 0), 0), 'на весь сайт');
    return estSpan(e.tok.design);
  }
  function track(t) {
    const guide = t.kind === 'guide', crt = t.kind === 'creator', k = t.kind;
    const mk = k === 'site' && t.site && t.site.platform === 'none';
    const st = k === 'site' ? (mk ? MSTAGES : SSTAGES) : k === 'etude' ? ETSTAGES : guide && t.lp ? LPSTAGES : guide && t.gallery ? LSTAGES : guide ? GSTAGES : crt ? CSTAGES : k === 'review' ? RSTAGES : k === 'case' ? KSTAGES : k === 'adapt' ? ASTAGES : STAGES;
    const cur = k === 'site' ? (t.status === 'done' ? st.length : mk ? (t.stage >= 5 ? 3 : Math.min(t.stage || 0, 2)) : Math.min(t.stage || 0, 5)) : k === 'etude' ? (t.status === 'done' ? 4 : Math.min(t.stage || 0, 3)) : guide && t.lp ? (t.status === 'done' ? 5 : Math.min(t.stage || 0, 4)) : guide && t.gallery ? (t.status === 'done' ? 4 : Math.min(t.stage || 0, 3)) : guide ? (t.status === 'done' ? 3 : Math.min(t.stage, 1))
      : k === 'review' ? (t.status === 'done' ? 3 : t.status === 'approval' ? 2 : Math.min(t.stage || 0, 1))
      : k === 'case' ? (t.status === 'done' ? 3 : Math.min(t.stage || 0, 2))
      : crt ? (t.status === 'done' ? 5 : t.status === 'choose' || t.phase === 'choose' ? 1 : t.phase !== 'build' ? 0 : t.status === 'approval' ? 4 : t.stage >= 2 ? 3 : 2)
        : (t.status === 'done' ? 5 : t.stage || 0);
    const live = ['working', 'approval', 'waiting', 'choose'].includes(t.status);
    return `<div class="track${st.length > 5 ? ' t6' : ''}" style="--n:${st.length}">${st.map((s, i) => {
      const done = i < cur, now = i === cur && live;
      return `<div class="stage ${done ? 'done' : now ? 'cur' : ''}"><div class="bar"><i style="--w:${done ? 100 : now ? 50 : 0}%"></i></div><div class="lbl">${ic(done ? 'check' : s.icon, 14)}${s.name}</div></div>`;
    }).join('')}</div>`;
  }
  function nowLine(t) {
    if (t.status === 'working' && t.now) { const m = member(t.now.who) || member('designer'); return `${av(m.id, '', m.id === 'chief' ? 'alarm' : 'on')}<span><b>${m.short}</b> ${esc(t.now.text)}</span>`; }
    if (t.status === 'working') return `${av(t.kind === 'guide' ? 'curator' : t.kind === 'review' ? 'reviewer' : t.kind === 'case' ? 'writer' : t.kind === 'site' ? 'pm' : t.kind === 'creator' && t.phase !== 'build' ? 'creator' : 'designer', '', 'on')}<span>в работе</span>`;
    if (t.kind === 'site' && t.status === 'waiting' && t.waitWhy === 'ask') return `${meAv()}<span>PM спрашивает, как собираем сайт</span><button class="btn pri sm push" data-act="go" data-v="decisions">Ответить</button>`;
    if (t.kind === 'site' && t.status === 'approval') return `${meAv()}<span>${S.night.on ? 'Ждёт тебя утром' : { ux: 'Структура готова — утверди или поправь', ui: 'Дизайн готов — утверди и выбери сборку', result: 'Сайт собран и проверен — посмотри' }[t.site.phase] || 'Нужен твой взгляд'}</span><button class="btn pri sm push" data-act="go" data-v="decisions">Открыть</button>`;
    if (t.kind === 'site' && t.status === 'done') return `${av('coder', '', '')}<span>Сдано — ${t.site.platform === 'shopify' ? 'тема для Shopify' : t.site.platform === 'none' ? 'макеты' : 'архив для GitHub'} в папке result</span>${t.dir ? `<button class="btn sm push" data-act="openpath" data-p="${esc(t.dir + '/result')}">${ic('folder', 16)}Открыть</button>` : ''}`;
    if (t.status === 'choose') return `${meAv()}<span>Идеи готовы — выбери, что рисовать</span><button class="btn pri sm push" data-act="go" data-v="decisions">Выбрать</button>`;
    if (t.status === 'approval') return `${meAv()}<span>${S.night.on ? (t.kind === 'review' ? 'Разбор готов — посмотришь утром' : 'Работа готова — решишь утром') : t.kind === 'review' ? 'Разбор готов — посмотри и реши про уроки' : 'Работа готова — нужен твой взгляд'}</span><button class="btn pri sm push" data-act="go" data-v="decisions">Открыть</button>`;
    if (t.status === 'waiting') return `${meAv()}<span>${t.waitWhy === 'brake' ? 'Сработал тормоз расхода — продолжить или принять как есть' : t.waitWhy === 'stuck' ? 'Проверка не сошлась — реши: ещё раунд, принять или главный' : t.error ? 'Сбой: ' + esc(t.error) : 'Агенты застряли — нужна подсказка'}</span><button class="btn pri sm push" data-act="go" data-v="decisions">Открыть</button>`;
    if (t.status === 'queued') {
      const p = S.pause && PAUSE[S.pause.reason];
      return p ? `${meAv()}<span>${ic(p[0], 16)} ${p[1]}</span>${S.pause.reason === 'auth' ? '<button class="btn pri sm push" data-act="go" data-v="settings">Подключить</button>' : ''}` : `${av('designer', '', '')}<span>в очереди — скоро возьмут</span>`;
    }
    if (t.status === 'done' && t.kind === 'etude') return `${av('designer', '', '')}<span>Этюд и разница с оригиналом — на полке «Этюды»</span><button class="btn sm push" data-act="libShelf" data-s="etudes">${ic('book', 16)}Открыть</button>`;
    if (t.status === 'done' && t.kind === 'case') return `${av('writer', '', '')}<span>Кейс готов — страница в папке case</span>${t.caseHtml ? `<button class="btn pri sm push" data-act="openpath" data-p="${esc(t.caseHtml)}">${ic('eye', 16)}Открыть кейс</button>` : ''}`;
    if (t.status === 'done' && t.kind === 'review') return `${av('reviewer', '', '')}<span>Разбор на полке «Конспекты»</span>${t.report ? `<button class="btn sm push" data-act="openpath" data-p="${esc(t.report)}">${ic('file', 16)}Отчёт</button>` : ''}`;
    if (t.status === 'done' && t.kind === 'guide' && (t.gallery || t.learn)) return `${av('curator', '', '')}<span>${t.gallery ? `${t.gallery.done} ${plural(t.gallery.done, 'референс', 'референса', 'референсов')} на полке «Референсы»${t.lp && t.lp.skimN ? ` · пролистано ${t.lp.skimDone}` : ''}` : 'Палитры на полке «Палитры»'}</span><button class="btn sm push" data-act="libShelf" data-s="${t.gallery ? 'refs' : 'palettes'}">${ic('book', 16)}Открыть</button>`;
    if (t.status === 'done') return `${av(t.kind === 'guide' ? 'curator' : 'librarian', '', '')}<span>${t.kind === 'guide' ? 'Гайды на полке «Гайды»' : 'Сдано — файлы в папке result'}</span>${t.dir && t.kind !== 'guide' ? `<button class="btn sm push" data-act="openpath" data-p="${esc(t.dir + '/result')}">${ic('folder', 16)}Открыть</button>` : ''}`;
    return `${meAv()}<span>Остановлено</span><button class="btn sm push" data-act="resume" data-id="${t.id}">${ic('play', 16)}Продолжить</button>`;
  }
  // Текст агентов: `код` и **жирный** без сырых значков; длинное — под «Подробнее»
  const fmt = (x) => esc(x).replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
  function noteText(x) {
    const parts = String(x).trim().split(/\n\s*\n/);
    const head = parts.shift();
    return `<div class="txt">${fmt(head)}</div>${parts.length ? `<details class="more"><summary>${ic('file', 14)}Подробнее</summary><div class="txt">${fmt(parts.join('\n\n'))}</div></details>` : ''}`;
  }
  // Просмотр картинок внутри программы — не зависит от того, чем Windows открывает PNG
  function paintViewer() {
    const v = $('#viewer'), V = U.viewer;
    if (!v) return;
    if (!V) { v.hidden = true; v.innerHTML = ''; return; }
    const it = V.items[V.i], many = V.items.length > 1;
    v.innerHTML = `<div class="vbar"><span>${ic('photo', 16)}${esc(it.name)}${it.size ? ' · ' + esc(it.size) : ''}${many ? ` · ${V.i + 1} из ${V.items.length}` : ''}</span>${it.p ? `<button class="btn sm" data-act="viewShow">${ic('folder', 14)}Показать в папке</button>` : ''}<button class="icn" data-act="viewClose" aria-label="Закрыть просмотр" title="Закрыть (Esc)">${ic('x', 18)}</button></div>
      <div class="vimg${it.tall ? ' tall' : ''}">${many ? `<button class="icn vprev" data-act="viewStep" data-d="-1" aria-label="Предыдущая">${ic('arrow', 18)}</button>` : ''}<img src="${esc(it.src)}" alt="${esc(it.name)}">${many ? `<button class="icn vnext" data-act="viewStep" data-d="1" aria-label="Следующая">${ic('arrow', 18)}</button>` : ''}</div>`;
    v.hidden = false;
  }
  function thumbs(list, cls = '') {
    if (!list || !list.length) return '';
    const motion = (r) => (cls !== 'sm' && r.frames && r.frames.length ? `<div class="frames" title="Раскадровка: 0,3 · 0,8 · 1,4 · 2,2 с">${r.frames.map((f, i) => `<img src="${esc(f)}" alt="кадр ${i + 1}" loading="lazy">`).join('')}</div>${r.html ? `<button class="btn ghost sm" data-act="openpath" data-p="${esc(r.html)}">${ic('play', 14)}Живой макет</button>` : ''}` : '');
    return `<div class="thumbs ${cls}">${list.map((r) => `<div class="thc"><button class="th" data-act="view" data-src="${esc(r.src || r.url)}" data-p="${esc(r.full || '')}" data-name="${esc(r.name)}" data-size="${r.w ? r.w + '×' + r.h : ''}" data-tall="${r.tall ? 1 : ''}" title="Посмотреть ${esc(r.name)}"><img src="${esc(r.url)}" alt="${esc(r.name)}" loading="lazy"><span>${ic(/Телефон/.test(r.name) ? 'phone' : /ПК/.test(r.name) ? 'monitor' : 'photo', 14)}${esc(r.name)}${r.w ? ' · ' + (r.tall ? r.w + ' px' : r.w + '×' + r.h) : ''}</span></button>${motion(r)}</div>`).join('')}</div>`;
  }
  function taskCard() {
    const t = curTask();
    const inP = (x) => !U.project || x.project === U.project;
    const others = S.tasks.filter((x) => x !== t && inP(x) && x.status !== 'done' && x.status !== 'stopped').slice(-5).reverse();
    const recent = S.tasks.filter((x) => x !== t && inP(x) && (x.status === 'done' || x.status === 'stopped')).slice(-3).reverse();
    const list = [...others, ...recent].slice(0, 6);
    const rows = list.length ? `<div class="tq">${list.map((x) => `<button class="tqr" data-act="pickTask" data-id="${x.id}">${ic(STI[x.status] || 'clock', 16)}<b>${esc(x.title)}</b><span class="muted">${esc(statusText(x))}</span></button>`).join('')}</div>` : '';
    if (!t) return `<div class="h">${ic('layers', 18)}<span>Ход задачи</span></div><div class="empty">${ic('sparkle', 28)}<div>Задач пока нет — опиши первую выше</div></div>`;
    const v = t.review;
    const det = U.details ? `<div class="details">
        ${v ? `<div class="drow">${ic('eye', 16)}<b>Критик</b><span class="muted">${v.skipped ? 'не ответил' : v.score + '/10'}</span></div><p class="note">${esc(v.summary)}</p>${(v.issues || []).length ? `<ul class="issues">${v.issues.map((i) => `<li>${ic('alert', 14)}<span><b>${esc(i.file)}</b> ${esc(i.problem)} → ${esc(i.fix)}</span></li>`).join('')}</ul>` : ''}` : `<p class="note muted">Проверок ещё не было</p>`}
        <div class="drow">${ic('coin', 16)}<b>Потрачено</b><span class="muted">${ktok(t.tokens)} токенов</span></div>
        ${t.dir ? `<div class="drow">${ic('folder', 16)}<b>Папка задачи</b><button class="btn ghost sm push" data-act="openpath" data-p="${esc(t.dir)}">Открыть</button></div>` : ''}
      </div>` : '';
    const ctrl = t.status === 'working' || t.status === 'queued' || t.status === 'choose' ? `<button class="btn ghost sm" data-act="stop" data-id="${t.id}">${ic('stop', 14)}Стоп</button>` :
      t.status === 'stopped' ? `<button class="btn ghost sm" data-act="remove" data-id="${t.id}">${ic('trash', 14)}Убрать</button>` : '';
    return `<div class="h">${ic(KIND_IC[t.kind] || 'layers', 18)}<span>${esc(t.title)}</span>${ctrl}<button class="more" data-act="details">${U.details ? 'Скрыть' : 'Подробнее'}${ic(U.details ? 'down' : 'chevron', 14)}</button></div>
      <div class="meta"><span>${ic(t.rest ? 'clock' : STI[t.status] || 'clock', 16)}<span id="tStatus">${esc(statusText(t))}</span></span>${t.kind === 'design' || t.kind === 'adapt' || t.phase === 'build' ? `<span>${ic('repeat', 16)}попытка ${t.attempt}</span>` : ''}${t.chief ? `<span>${ic('crown', 16)}главный ×${t.chief}</span>` : ''}<span>${ic('coin', 16)}<span id="tTok">${ktok(t.tokens)}</span></span>${t.spent != null || t.pct != null ? `<span title="${t.spent != null ? 'Сколько недельного лимита задача тратит сейчас' : 'Столько недельного лимита Claude ушло на задачу'}">${ic('gauge', 16)}${fmtPct(t.spent != null ? t.spent : t.pct)} недели</span>` : ''}</div>
      ${track(t)}
      <div class="now" id="nowLine">${nowLine(t)}</div>
      ${t.note ? `<p class="tnote">${ic('alert', 14)}<span>${esc(t.note)}</span></p>` : ''}
      ${t.lp && t.lp.planned ? planBlock(t) : ''}
      ${t.etude && t.etude.rounds.length ? etudeBlock(t) : ''}
      ${t.learn ? learnBlock(t) : ''}
      ${thumbs(t.renders.slice(0, 6), 'sm')}
      ${t.site && t.site.live && !['working', 'done'].includes(t.status) ? `<div class="acts">${liveBtn(t)}</div>` : ''}
      ${nextActs(t)}
      ${panel(t)}
      ${det}
      ${rows}`;
  }
  const shelfName = (id) => (SHELVES.find((x) => x.id === id) || { name: id }).name;
  function cardActs(c) {
    const del = `<button class="icn" data-act="libDel" data-id="${esc(c.id)}" title="Удалить навсегда" aria-label="Удалить карточку">${ic('trash', 16)}</button>`;
    if (c.shelf === 'archive') return `<div class="lcact">${c.home && c.home !== 'archive' ? `<button class="icn" data-act="libRestore" data-id="${esc(c.id)}" title="Вернуть на полку «${esc(shelfName(c.home))}»" aria-label="Вернуть из архива">${ic('undo', 16)}</button>` : ''}${del}</div>`;
    const et = c.shelf === 'refs' && c.nframes ? `<button class="btn ghost sm" data-act="etude" data-id="${esc(c.id)}" title="Дизайнер повторит первый экран этого сайта, офис сравнит с оригиналом, уроки — на твоё «да»">${ic('layers', 14)}Этюд</button>` : '';
    return `<div class="lcact">${et}<button class="icn" data-act="libToggle" data-id="${esc(c.id)}" data-off="${c.off ? '0' : '1'}" aria-pressed="${c.off}" title="${c.off ? 'Включить — агенты снова будут её видеть' : 'Выключить — агенты перестанут на неё опираться'}" aria-label="${c.off ? 'Включить карточку' : 'Выключить карточку'}">${ic(c.off ? 'eye' : 'eyeOff', 16)}</button><button class="icn" data-act="libArchive" data-id="${esc(c.id)}" title="Убрать в архив" aria-label="Убрать в архив">${ic('box', 16)}</button>${del}</div>`;
  }
  function cardFlags(c) {
    const f = [];
    if (c.off) f.push(`<span class="fo">${ic('eyeOff', 14)}Выключена — агенты её не видят</span>`);
    if (c.who === 'check') f.push(`<span>${ic('eye', 14)}Только для проверки: критик и ревьюер</span>`);
    if (c.shelf === 'archive' && c.home && c.home !== 'archive') f.push(`<span>${ic('undo', 14)}Была на полке «${esc(shelfName(c.home))}»</span>`);
    const conf = U.delArm === c.id ? `<div class="confirm" role="alert">${ic('alert', 16)}<span>Удалить навсегда? Вернуть будет нельзя.</span><button class="btn sm danger" data-act="libDel" data-id="${esc(c.id)}">Удалить</button><button class="btn sm ghost" data-act="libDelCancel">Отмена</button></div>` : '';
    return (f.length ? `<div class="flags">${f.join('')}</div>` : '') + conf;
  }
  function repaintView() { U.sig.view = ''; onState(S); }
  // Отчёт об обучении: что куратор понял, сколько уроков ждут «да», сколько шаблонов ушло в кладбище клише
  // План обучения: что куратор решил изучить, пролистать и пропустить — и почему; ход, перерывы, свежий взгляд
  const planBlock = (t) => {
    const lp = t.lp, g = (k) => lp.sections.filter((s) => s.decision === k), cnt = (s) => (s.got != null ? s.got : s.take);
    const row = (k, icon, label) => {
      const l = g(k);
      if (!l.length) return '';
      const n = k === 'skip' ? l.length : l.reduce((a, s) => a + cnt(s), 0) + (k === 'deep' ? lp.promoted : 0);
      const what = k === 'skip' ? `${n} ${plural(n, 'раздел', 'раздела', 'разделов')}` : `${n} ${plural(n, 'сайт', 'сайта', 'сайтов')}`;
      const parts = l.map((s) => s.name + (k === 'skip' ? '' : ' ' + cnt(s)));
      if (k === 'deep' && lp.promoted) parts.push('поднято при пролистывании ' + lp.promoted);
      return `<div class="lprow">${ic(icon, 16)}<b>${label}</b><span class="lpl" title="${esc(parts.join(' · '))}"><span class="muted">${what} —</span> ${esc(parts.slice(0, 5).join(' · '))}${parts.length > 5 ? ' …' : ''}</span></div>`;
    };
    const sheets = Math.ceil(lp.skimN / 12);
    const why = lp.sections.filter((s) => s.why);
    return `<div class="lplan"><div class="lh">${ic('compass', 16)}<b>План обучения</b>${lp.est ? `<span class="muted" title="Оценка до начала: изучение, листы, выводы">${ic('coin', 14)}≈ ${ktok(lp.est.tok)}${lp.est.pct ? ' · ≈ ' + fmtPct(lp.est.pct) + ' недели' : ''}</span>` : ''}</div>
      ${lp.goal ? `<p>${esc(lp.goal)}</p>` : ''}
      ${row('deep', 'search', 'Изучить')}${row('skim', 'list', 'Пролистать')}${row('skip', 'ban', 'Пропустить')}
      <div class="lf"><span>${ic('search', 14)}изучено ${lp.deepDone} из ${lp.deepN}</span>${sheets ? `<span>${ic('layers', 14)}листов ${lp.sheets} из ${sheets}</span>` : ''}${lp.rests ? `<span title="Пауза до сброса 5-часового лимита Claude">${ic('clock', 14)}перерывов: ${lp.rests}</span>` : ''}${lp.redo ? `<span title="Куратор начал повторяться — партию пересмотрела новая беседа">${ic('repeat', 14)}свежим взглядом: ${lp.redo}</span>` : ''}</div>
      ${why.length ? `<details class="more"><summary>${ic('file', 14)}Почему так</summary><ul>${why.map((s) => `<li><b>${esc(s.name)}</b> — ${{ deep: 'изучить', skim: 'пролистать', skip: 'пропустить' }[s.decision]}: ${esc(s.why)}${s.focus ? ` <span class="muted">Смотреть: ${esc(s.focus)}</span>` : ''}</li>`).join('')}</ul></details>` : ''}</div>`;
  };
  // Этюд: заходы (оценка критика, сходство композиции ПК и телефон), главное, чего не хватает
  const etudeBlock = (t) => {
    const R = t.etude.rounds, last = R[R.length - 1], waiting = S.decisions.filter((d) => d.kind === 'lesson' && d.taskId === t.id).length;
    return `<div class="lplan"><div class="lh">${ic('layers', 16)}<b>Этюд${t.src ? ' по «' + esc(t.src.title) + '»' : ''}</b></div>
      ${R.map((r) => `<div class="lprow">${ic(r.round > 1 ? 'repeat' : 'eye', 16)}<b>Заход ${r.round}</b><span class="lpl">${r.score}/10${r.sim != null ? ` · ПК ${r.sim}%` : ''}${r.simP != null ? ` · телефон ${r.simP}%` : ''}<span class="muted">${r.summary ? ' — ' + esc(r.summary) : ''}</span></span></div>`).join('')}
      ${last.gaps.length ? `<div class="lf"><span>${ic('alert', 14)}не хватает: ${esc(last.gaps.join(' · '))}</span></div>` : ''}
      ${waiting ? `<div class="lf"><button class="btn sm pri" data-act="go" data-v="decisions">${ic('check', 14)}${waiting} ${plural(waiting, 'урок ждёт', 'урока ждут', 'уроков ждут')} твоего «да»</button></div>` : ''}</div>`;
  };
  const learnBlock = (t) => { const l = t.learn, waiting = S.decisions.filter((d) => d.kind === 'lesson' && d.taskId === t.id).length; return `<div class="learn"><div class="lh">${ic('bulb', 16)}<b>Чему научились</b></div><p>${esc(l.summary)}</p><div class="lf">${waiting ? `<button class="btn sm pri" data-act="go" data-v="decisions">${ic('check', 14)}${waiting} ${plural(waiting, 'урок ждёт', 'урока ждут', 'уроков ждут')} твоего «да»</button>` : `<span>${ic('check', 14)}уроков предложено: ${l.lessons}</span>`}${l.cliches ? `<span title="${t.gallery ? 'Агенты больше не повторяют эти приёмы' : 'Их офис не предлагает как есть — только как основу вариаций'}">${ic('ban', 14)}${t.gallery ? 'новых клише' : 'заезженных палитр'}: ${l.cliches}</span>` : ''}<button class="btn sm ghost" data-act="libShelf" data-s="notes">${ic('notebook', 14)}Конспект</button>${(l.etudes || []).length ? `<button class="btn sm ghost" data-act="etudes" data-id="${t.id}" title="Куратор советует повторить эти сайты руками — дизайнер сделает этюды и сравнит с оригиналом">${ic('layers', 14)}Этюды · ${l.etudes.length}${S.est ? ' · ≈ ' + ktok(S.est.tok.etude * l.etudes.length) : ''}</button>` : ''}</div></div>`; };
  const liveBtn = (t) => `<button class="btn sm" data-act="openpath" data-p="${esc(t.site.live)}">${ic('play', 14)}${t.site.built ? (t.site.platform === 'shopify' ? 'Предпросмотр темы' : 'Открыть сайт') : 'Живой макет'} в браузере</button>`;
  function nextActs(t) {
    if (t.status !== 'done' || !['design', 'creator', 'adapt', 'site'].includes(t.kind) || !(t.renders || []).length) return '';
    const on = (k) => U.panel && U.panel.taskId === t.id && U.panel.kind === k;
    return `<div class="acts nx">${t.kind === 'site' ? (t.site && t.site.live ? liveBtn(t) : '') : `<button class="btn sm${on('adapt') ? ' on' : ''}" data-act="panel" data-k="adapt" data-id="${t.id}" aria-expanded="${on('adapt')}">${ic('resize', 14)}Набор размеров</button>`}<button class="btn sm${on('case') ? ' on' : ''}" data-act="panel" data-k="case" data-id="${t.id}" aria-expanded="${on('case')}">${ic('notebook', 14)}Кейс для портфолио</button></div>`;
  }
  function panel(t) {
    const p = U.panel;
    if (!p || p.taskId !== t.id || t.status !== 'done') return '';
    const e = S.est || { tok: {} };
    const head = (icon, title, sub) => `<div class="ph">${ic(icon, 16)}<b>${title}</b><span class="muted">${sub}</span><button class="icn push" data-act="panelClose" aria-label="Закрыть">${ic('x', 16)}</button></div>`;
    if (p.kind === 'case') {
      const L = [['en', 'English'], ['ru', 'Русский'], ['et', 'Eesti']];
      return `<div class="panel">${head('notebook', 'Кейс для портфолио', 'страница из этой задачи')}
        <p class="note">Задача, отвергнутые клише, идеи, решения, проверки и итог. Роли честно: ты — арт-директор, макеты — агенты.</p>
        <div class="seg" role="group" aria-label="Язык кейса">${L.map(([v, l]) => `<button data-act="caseLang" data-l="${v}" aria-pressed="${p.lang === v}">${ic('globe', 16)}${l}</button>`).join('')}</div>
        <div class="acts"><button class="btn pri" data-act="caseGo" data-id="${t.id}">${ic('notebook', 16)}Собрать кейс</button>${estSpan(e.tok.case)}</div></div>`;
    }
    const r = t.renders.find((x) => x.name === p.master) || t.renders[0];
    const list = [...PRESETS.map(([w, h, l, i]) => ({ k: w + 'x' + h, w, h, l, i })), ...p.custom.map((k) => { const [w, h] = k.split('x').map(Number); return { k, w, h, l: 'свой', i: 'resize' }; })].filter((x) => !(x.w === r.w && x.h === r.h));
    const n = p.sizes.filter((k) => list.some((x) => x.k === k)).length;
    return `<div class="panel">${head('resize', 'Набор размеров', 'из мастер-макета, с той же идеей')}
      ${t.renders.length > 1 ? `<div class="field"><label for="adMaster">${ic('layers', 16)}Мастер</label><select id="adMaster">${t.renders.map((x) => `<option value="${esc(x.name)}"${x.name === r.name ? ' selected' : ''}>${esc(x.name)} · ${x.w}×${x.h}</option>`).join('')}</select></div>` : `<div class="field"><span class="l">${ic('layers', 16)}Мастер</span><b class="val">${esc(r.name)} · ${r.w}×${r.h}</b></div>`}
      <div class="sizes">${list.map((x) => { const on = p.sizes.includes(x.k); return `<button class="sz${on ? ' on' : ''}" data-act="sizeToggle" data-s="${x.k}" aria-pressed="${on}">${ic(on ? 'check' : x.i, 16)}<b>${x.w}×${x.h}</b><span>${x.l}</span></button>`; }).join('')}</div>
      <div class="linkrow"><input id="sizeIn" placeholder="Свой размер, например 1500×500" aria-label="Свой размер" value="${esc(p.draft || '')}"><button class="btn" data-act="sizeAdd">${ic('plus', 16)}Добавить</button></div>
      <div class="acts"><button class="btn pri" data-act="adaptGo" data-id="${t.id}"${n ? '' : ' disabled'}>${ic('resize', 16)}Сделать${n ? ' · ' + n : ''}</button>${n ? estSpan(e.tok.adapt * n) : ''}</div></div>`;
  }
  function reviewBlock(d) {
    const v = d.data || {};
    const issues = v.issues || [], areas = [...new Set(issues.map((i) => i.area))];
    const n = (v.lessons || []).length;
    const t = S.tasks.find((x) => x.id === d.taskId);
    const tone = v.score >= 8 ? 'mint' : v.score >= 5 ? 'gold' : 'rose';
    return `<div class="rv">
      <div class="rvh"><span class="score" style="${TONE[tone]}" title="Оценка ревьюера">${ic('star', 16)}${v.score}/10</span><p>${esc(v.summary)}</p></div>
      ${(v.top || []).length ? `<div class="rvs"><div class="k">${ic('flag', 16)}Главное исправить</div><ol class="must">${v.top.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>` : ''}
      <div class="rcols">${areas.map((a) => { const list = issues.filter((i) => i.area === a); return `<div class="rvs"><div class="k">${ic(AREA[a] || 'eye', 16)}${esc(a)}<span class="muted">${list.length}</span></div><ul class="iss">${list.map((i) => { const [si, st] = SEVI[i.severity] || SEVI['важно']; return `<li><div class="sv" style="${TONE[st]}">${ic(si, 14)}${esc(i.severity)}${i.where ? `<span>· ${esc(i.where)}</span>` : ''}</div><div class="pb">${esc(i.problem)}</div><div class="fx">${ic('arrow', 14)}<span>${esc(i.fix)}</span></div>${i.principle ? `<div class="pr">${ic('bulb', 14)}<span>${esc(i.principle)}</span></div>` : ''}</li>`; }).join('')}</ul></div>`; }).join('')}
      ${(v.strengths || []).length ? `<div class="rvs"><div class="k">${ic('check', 16)}Что уже хорошо</div><ul class="good">${v.strengths.map((x) => `<li>${ic('check', 14)}<span>${esc(x)}</span></li>`).join('')}</ul></div>` : ''}</div>
      ${(v.facts || []).length ? `<details class="cl facts"><summary>${ic('gauge', 14)}Автопроверки · ${v.facts.length}</summary><div class="fgrid">${v.facts.map(([k, val]) => `<div class="fr">${ic(factIcon(k), 14)}<span>${esc(k)}</span><b>${esc(val)}</b></div>`).join('')}</div></details>` : ''}
      ${n ? `<div class="rvs"><div class="k">${ic('bulb', 16)}Уроки для агентов<span class="muted">${n}</span></div><ul class="good">${v.lessons.map((l) => `<li>${ic('bulb', 14)}<span><b>${esc(l.title)}.</b> ${esc(l.text)}</span></li>`).join('')}</ul></div>` : ''}
      <div class="acts">${n ? `<button class="btn pri" data-act="decide" data-id="${d.id}" data-a="lessons">${ic('bulb', 16)}Записать уроки · ${n}</button>` : ''}<button class="btn${n ? '' : ' pri'}" data-act="decide" data-id="${d.id}" data-a="done">${ic('check', 16)}${n ? 'Без уроков' : 'Готово'}</button>${t && t.report ? `<button class="btn ghost" data-act="openpath" data-p="${esc(t.report)}">${ic('file', 16)}Отчёт</button>` : ''}</div>
    </div>`;
  }
  // Вопросы PM: платформа (с советом) и 1–3 вопроса с вариантами или своим ответом
  function askBlock(d) {
    const dd = d.data || {}, plat = dd.platform, qs = dd.questions || [];
    const a = U.ans[d.id] || (U.ans[d.id] = { q: {}, platform: plat ? plat.rec : '', url: '' });
    return `<div class="ask">
      ${plat ? `<div class="aq"><div class="k">${ic('chip', 16)}Как собираем сайт</div>
        <div class="plats">${PLATS.map(([v, l, i, sub]) => `<button class="plat${a.platform === v ? ' on' : ''}" data-act="askPlat" data-d="${d.id}" data-v="${v}" aria-pressed="${a.platform === v}">${ic(i, 18)}<b>${l}</b><span>${sub}</span>${plat.rec === v ? `<em>${ic('star', 12)}PM советует</em>` : ''}</button>`).join('')}</div>
        ${plat.why ? `<p class="note">${ic('bulb', 14)}<span>${esc(plat.why)}</span></p>` : ''}
        ${a.platform === 'static' ? `<input class="inp" data-askurl="${d.id}" placeholder="Адрес сайта, если уже есть — для sitemap: https://…" value="${esc(a.url)}" aria-label="Адрес сайта">` : ''}</div>` : ''}
      ${qs.map((q, i) => { const c = a.q[i] || {}; return `<div class="aq"><div class="k">${ic('compass', 16)}${esc(q.q)}</div>
        ${q.options.length ? `<div class="opts">${q.options.map((o, j) => `<button class="opt${c.c === j ? ' on' : ''}" data-act="askOpt" data-d="${d.id}" data-q="${i}" data-o="${j}" aria-pressed="${c.c === j}">${ic(c.c === j ? 'check' : 'plus', 14)}${esc(o)}</button>`).join('')}</div>` : ''}
        <input class="inp" data-askq="${d.id}" data-q="${i}" placeholder="${q.options.length ? 'Или свой ответ' : 'Твой ответ'}" value="${esc(c.t || '')}" aria-label="Ответ: ${esc(q.q)}"></div>`; }).join('')}
      <div class="acts"><button class="btn pri" data-act="askSend" data-id="${d.id}">${ic('check', 16)}Ответить</button><button class="btn" data-act="decide" data-id="${d.id}" data-a="auto" title="PM возьмёт свои допущения и платформу, которую советует">${ic('sparkle', 16)}Пусть решит PM</button><button class="btn ghost" data-act="decide" data-id="${d.id}" data-a="stop">Остановить</button>${S.est ? estSpan(S.est.tok.ux + S.est.tok.ui, 'на структуру и дизайн', 'push') : ''}</div>
    </div>`;
  }
  // Утверждение структуры или дизайна сайта; у дизайна — выбор сборки
  function approveBlock(d) {
    const dd = d.data || {}, ui = dd.stage === 'ui';
    const plat = U.plat[d.id] || dd.platform || 'static';
    const next = !S.est ? '' : ui ? (plat === 'none' ? '' : estSpan(S.est.tok.seo + S.est.tok.code + S.est.tok.check, 'на сборку', 'push')) : estSpan(S.est.tok.ui, 'на дизайн', 'push');
    return `<div class="appr">
      ${dd.live ? `<div class="acts"><button class="btn sm" data-act="openpath" data-p="${esc(dd.live)}">${ic('play', 14)}Живой макет в браузере</button></div>` : ''}
      ${ui ? `<div class="aq"><div class="k">${ic('chip', 16)}Сборка после «да»</div><div class="plats sm">${PLATS.map(([v, l, i]) => `<button class="plat${plat === v ? ' on' : ''}" data-act="apprPlat" data-d="${d.id}" data-v="${v}" aria-pressed="${plat === v}">${ic(i, 16)}<b>${l}</b>${dd.rec === v ? `<em>${ic('star', 12)}PM советует</em>` : ''}</button>`).join('')}</div></div>` : ''}
      <textarea class="inp" rows="2" data-comment="${d.id}" placeholder="${ui ? 'Что поправить в дизайне — для «Поправить». Или пожелание кодеру' : 'Что поправить в структуре — для «Поправить»'}">${esc(U.comments[d.id] || '')}</textarea>
      <div class="acts"><button class="btn pri" data-act="apprYes" data-id="${d.id}">${ic('check', 16)}${ui ? (plat === 'none' ? 'Принять макеты' : 'Утвердить и собрать') : 'Утвердить структуру'}</button><button class="btn" data-act="decide" data-id="${d.id}" data-a="fix">${ic('undo', 16)}Поправить</button><button class="btn ghost" data-act="decide" data-id="${d.id}" data-a="stop">Остановить</button>${next}</div>
    </div>`;
  }
  function ideasBlock(d) {
    const sel = U.ideaSel[d.id] || (U.ideaSel[d.id] = []);
    const ideas = (d.data && d.data.ideas) || [];
    const cl = (d.data && d.data.cliches) || [];
    return `<div class="ideas">${ideas.map((x, i) => {
      const on = sel.includes(i);
      return `<button class="idea${on ? ' on' : ''}" data-act="ideaToggle" data-d="${d.id}" data-i="${i}" aria-pressed="${on}">
        <span class="it">${ic(on ? 'check' : 'sparkle', 16)}<b>${esc(x.title)}</b><span class="nov" title="Новизна по оценке Творца">${ic('star', 14)}${x.novelty}/10</span></span>
        ${x.palette.length ? `<span class="swatches">${x.palette.map((c) => `<i style="background:${esc(c.hex)}" title="${esc(c.hex + ' — ' + c.role)}"></i>`).join('')}</span>` : ''}
        <span class="iv">${esc(x.idea)}</span>
        ${x.fonts.length ? `<span class="ln">${ic('notebook', 14)}${esc(x.fonts.map((f) => f.family).join(', '))}</span>` : ''}
        ${x.motion ? `<span class="ln">${ic('play', 14)}${esc(x.motion)}</span>` : ''}
        ${x.shift ? `<span class="ln">${ic('compass', 14)}сдвиг: ${esc(x.shift)}</span>` : ''}
        ${x.avoids.length ? `<span class="ln">${ic('shield', 14)}обходит: ${esc(x.avoids.join('; '))}</span>` : ''}
      </button>`;
    }).join('')}</div>
    ${cl.length ? `<details class="cl"><summary>${ic('x', 14)}Что Творец себе запретил · ${cl.length}</summary><ul>${cl.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></details>` : ''}
    <div class="acts"><button class="btn pri" data-act="ideasDraw" data-id="${d.id}"${sel.length ? '' : ' disabled'}>${ic('paint', 16)}Рисовать выбранные${sel.length ? ' · ' + sel.length : ''}</button><button class="btn" data-act="decide" data-id="${d.id}" data-a="more">${ic('repeat', 16)}Другие идеи</button><button class="btn ghost" data-act="decide" data-id="${d.id}" data-a="stop">Остановить</button>${sel.length && S.est ? estSpan(S.est.tok.build * sel.length, '', 'push') : ''}</div>`;
  }
  function decItem(d, full) {
    const k = DK[d.kind] || DK.help;
    const meta = [k.label, time(d.created), d.data && d.data.who ? d.data.who : '', d.data && d.data.shelf ? 'полка «' + (SHELVES.find((s) => s.id === d.data.shelf) || {}).name + '»' : '', d.morning ? 'до утра' : ''].filter(Boolean).join(' · ');
    const needsComment = full && k.comment;
    const dt = S.tasks.find((x) => x.id === d.taskId);
    const dd = d.data || {};
    // Главный — только когда проверка не сошлась и его ещё не звали; цена — заранее
    const kAct = k.acts.filter(([a]) => !(a === 'accept' && (d.kind === 'help' || d.kind === 'brake') && dt && !(dt.renders || []).length && !(d.kind === 'brake' && dd.learn && dd.canAccept)) && !(a === 'chief' && !dd.chief));
    const actLabel = (a, label) => d.kind === 'result' && a === 'yes' ? ic('check', 16) + (dd.site ? (/тему/.test(d.title) ? 'Принять тему' : 'Принять сайт') : label) : d.kind === 'result' && a === 'no' ? ic('undo', 16) + label : a === 'chief' ? `${ic('star', 16)}${label}` : a === 'more' && dd.next ? `${label} · тормоз до ${String(dd.next).replace('.', ',')}%` : a === 'retry' && dd.stuck ? 'Ещё раунд' : a === 'accept' && dd.learn ? `${ic('bulb', 16)}Хватит — выводы из изученного` : label;
    const acts = ['concepts', 'review', 'ask', 'approve'].includes(d.kind) && full ? '' : full || d.kind === 'lesson' || d.kind === 'pc'
      ? kAct.map(([a, label, cls]) => `<button class="btn ${cls}" data-act="decide" data-id="${d.id}" data-a="${a}">${actLabel(a, label)}</button>`).join('') + (dd.chief && S.est ? estSpan(S.est.tok.chief, 'на главного', 'push') : '')
      : `<button class="btn pri" data-act="go" data-v="decisions">Открыть</button>`;
    return `<div class="dec"><span class="ico" style="${TONE[k.tone]}">${ic(k.icon, 18)}</span><div class="body">
      <div class="t">${esc(d.title)}</div><div class="m">${esc(meta)}</div>
      ${d.text && (full || d.kind === 'lesson' || d.kind === 'pc') ? (full ? noteText(d.text) : `<div class="txt">${fmt(d.text.slice(0, 160))}</div>`) : ''}
      ${full ? thumbs(d.thumbs) : ''}
      ${full && d.kind === 'concepts' ? ideasBlock(d) : ''}
      ${full && d.kind === 'review' ? reviewBlock(d) : ''}
      ${full && d.kind === 'ask' ? askBlock(d) : ''}
      ${full && d.kind === 'approve' ? approveBlock(d) : ''}
      ${full && d.kind === 'result' && dd.live ? `<div class="acts"><button class="btn sm" data-act="openpath" data-p="${esc(dd.live)}">${ic('play', 14)}${/тему/.test(d.title) ? 'Предпросмотр темы' : 'Открыть сайт'} в браузере</button></div>` : ''}
      ${needsComment ? `<textarea class="inp" rows="2" data-comment="${d.id}" placeholder="${esc(k.comment)}">${esc(U.comments[d.id] || '')}</textarea>` : ''}
      ${acts ? `<div class="acts">${acts}</div>` : ''}</div></div>`;
  }
  function decMini() {
    const n = S.decisions.length;
    return `<div class="h">${ic('inbox', 18)}<span>Нужно твоё решение</span>${n > 3 ? `<button class="more" data-act="go" data-v="decisions">Все ${n}${ic('chevron', 14)}</button>` : ''}</div>
      ${n ? `<div class="dlist">${S.decisions.slice(0, 3).map((d) => decItem(d, false)).join('')}</div>` : `<div class="empty" style="padding:10px">${ic('check', 24)}<div>Всё решено</div></div>`}`;
  }
  const stat = (i, v, k) => `<div class="stat"><div class="v">${ic(i, 16)}${v}</div><div class="k">${k}</div></div>`;
  function teamMini() {
    return `<div class="h">${ic('users', 18)}<span>Команда</span><button class="more" data-act="go" data-v="team">Все${ic('chevron', 14)}</button></div>
      <div class="team-mini">${[...new Set([...TEAM.filter((m) => S.agents[m.id]).map((m) => m.id), 'designer', 'product', 'critic', 'coder', 'creator', 'pm', 'chief', 'curator'])].slice(0, 8).map(member).map((m) => { const s = agentStatus(m.id); return `<div class="tm">${av(m.id, '', s.dot)}<div><div class="n">${m.short}</div><div class="s">${esc(s.text)}</div></div></div>`; }).join('')}</div>
      <div class="stats">${stat('gauge', pct() + '%', 'лимита недели')}${stat('bulb', '+' + S.stats.lessons, 'уроков за неделю')}${stat('crown', S.stats.chief, 'вызовов главного')}${stat('repeat', S.stats.repeats, 'возвратов на правку')}</div>`;
  }

  /* ---------- Другие экраны ---------- */
  function decisions() {
    if (!S.decisions.length) return `<section class="card"><div class="empty">${ic('check', 32)}<b>Всё решено</b><div>Новые запросы появятся здесь</div></div></section>`;
    return `<div class="decs">${S.decisions.map((d) => `<section class="card${['concepts', 'review', 'approve', 'ask'].includes(d.kind) || (d.data && d.data.site) ? ' wide' : ''}">${decItem(d, true)}</section>`).join('')}</div>`;
  }
  function palettesView() {
    const list = (S.palettes || []).slice().sort((a, b) => (b.ours - a.ours) || (a.off - b.off) || (b.used - a.used));
    const flag = (p) => [p.ours ? `<span>${ic('check', 14)}наша — из принятой работы</span>` : '', p.cliche || p.classic ? `<span title="Хит, который ИИ уже видел тысячи раз: как есть офис её не предлагает">${ic('layers', 14)}заезженная — только основа вариаций</span>` : '', p.ai ? `<span class="fo">${ic('alert', 14)}близко к цветам ИИ</span>` : '', p.off ? `<span class="fo">${ic('eyeOff', 14)}выключена</span>` : ''].filter(Boolean).join('');
    return list.length ? `<div class="pals">${list.map((p) => `<article class="pal${p.off ? ' off' : ''}"><div class="sw">${p.colors.map((c) => `<i style="background:${esc(c)}" title="${esc(c)}"></i>`).join('')}</div>
        <div class="pn"><b title="${esc(p.name)}">${esc(p.name)}</b><span class="muted">${esc(p.source)}${p.likes ? ` · ${p.likes >= 1000 ? Math.round(p.likes / 100) / 10 + ' тыс.' : p.likes} лайков` : ''}</span></div>
        <div class="hx">${p.colors.map((c) => `<code>${esc(c)}</code>`).join('')}</div>
        ${flag(p) ? `<div class="flags">${flag(p)}</div>` : ''}
        <div class="f"><span>${ic('repeat', 14)}брали ${p.used}</span><div class="lcact"><button class="icn" data-act="palToggle" data-id="${esc(p.id)}" aria-pressed="${p.off}" title="${p.off ? 'Включить' : 'Выключить — офис не будет её предлагать'}" aria-label="${p.off ? 'Включить палитру' : 'Выключить палитру'}">${ic(p.off ? 'eye' : 'eyeOff', 16)}</button><button class="icn${U.palDel === p.id ? ' armed' : ''}" data-act="palDelete" data-id="${esc(p.id)}" title="${U.palDel === p.id ? 'Нажми ещё раз — удалить' : 'Удалить'}" aria-label="Удалить палитру">${ic(U.palDel === p.id ? 'check' : 'trash', 16)}</button></div></div></article>`).join('')}</div>`
      : `<section class="card"><div class="empty">${ic('paint', 28)}<b>Палитр пока нет</b><div>Дай ссылку на страницу палитр в режиме «В библиотеку» — куратор соберёт их и сам решит, что в них работает, а что заезжено. Принятые тобой работы тоже попадают сюда.</div><button class="btn pri" data-act="palRefresh">${ic('repeat', 16)}Собрать тренды coolors</button></div></section>`;
  }
  function library() {
    const sh = SHELVES.find((s) => s.id === U.shelf) || SHELVES[0];
    const cards = S.library.filter((c) => c.shelf === sh.id);
    const count = (id) => id === 'palettes' ? (S.palettes || []).length : S.library.filter((c) => c.shelf === id).length;
    const n = U.note;
    const form = n ? `<section class="card noteform"><div class="h">${ic('notebook', 18)}<span>Новая карточка</span></div>
        <div class="row2"><input class="inp" id="noteTitle" placeholder="Название" value="${esc(n.title)}"><select class="inp" id="noteShelf">${SHELVES.filter((s) => s.id !== 'archive').map((s) => `<option value="${s.id}"${s.id === n.shelf ? ' selected' : ''}>${s.name}</option>`).join('')}</select></div>
        <textarea class="inp" id="noteText" rows="5" placeholder="Текст: правило, приём, конспект">${esc(n.text)}</textarea>
        <div class="acts"><button class="btn pri" data-act="noteSave">${ic('check', 16)}Сохранить</button><button class="btn ghost" data-act="noteCancel">Отмена</button></div></section>` : '';
    // Архив — значком в конце ряда: полок стало много, а в архив заглядывают редко
    return `<div><div class="libtop"><div class="shelves" role="group" aria-label="Полки">${SHELVES.map((s) => `<button class="shelf${s.id === 'archive' ? ' arch' : ''}" data-act="shelf" data-s="${s.id}" aria-pressed="${s.id === sh.id}" style="${TONE[s.tone]}"${s.id === 'archive' ? ` title="Архив" aria-label="Архив, карточек: ${count(s.id)}"` : ''}>${ic(s.icon, 16)}${s.id === 'archive' ? '' : s.name}<span class="c">${count(s.id)}</span></button>`).join('')}</div>
      <div class="libbtns"><button class="btn" data-act="noteOpen">${ic('plus', 16)}Карточка</button><button class="btn pri" data-act="addsrc">${ic('compass', 16)}Источники</button></div></div>
      ${form}
      ${sh.id === 'palettes' ? palettesView() : cards.length ? `<div class="cards">${cards.map((c) => `<article class="lc${c.off ? ' off' : ''}">${c.thumb ? `<img class="cover" src="${esc(c.thumb)}" alt="" loading="lazy">` : ''}<div class="top-row"><span class="ico" style="${TONE[sh.tone]}">${ic(sh.icon, 16)}</span><button class="tlink" data-act="openpath" data-p="${esc(c.file)}" title="Открыть карточку">${esc(c.title)}</button></div>
        ${cardFlags(c)}
        ${c.palette.length ? `<div class="swatches">${c.palette.map((x) => `<i style="background:${esc(x)}" title="${esc(x)}"></i>`).join('')}</div>` : ''}
        ${c.fonts.length ? `<div class="d fl">${ic('notebook', 14)}${esc(c.fonts.join(', '))}</div>` : ''}
        <div class="d">${esc(c.excerpt)}</div>
        <div class="f">${c.source ? `<span>${ic('link', 14)}${esc(c.source)}</span>` : ''}<span>${ic('repeat', 14)}применяли ${c.used}</span>${cardActs(c)}</div></article>`).join('')}</div>`
        : `<section class="card"><div class="empty">${ic(sh.icon, 28)}<div>Полка пока пустая</div></div></section>`}</div>`;
  }
  function projects() {
    const list = S.projects || [], f = U.projForm;
    const open = U.proj && list.find((p) => p.id === U.proj);
    if (open) return projectView(open);
    const form = f ? `<section class="card noteform"><div class="h">${ic('folder', 18)}<span>Новый проект</span></div>
        <div class="row2"><input class="inp" id="pjName" placeholder="Название: бренд или сайт" value="${esc(f.name)}" aria-label="Название проекта"><input class="inp" id="pjClient" placeholder="Клиент" value="${esc(f.client)}" aria-label="Клиент"></div>
        <textarea class="inp" id="pjNotes" rows="4" placeholder="Заметки бренда: цвета, шрифты, тон, чего нельзя. Агенты прочитают их в каждой задаче проекта">${esc(f.notes)}</textarea>
        <div class="acts"><button class="btn pri" data-act="pjSave">${ic('check', 16)}Создать</button><button class="btn ghost" data-act="pjCancel">Отмена</button></div></section>` : '';
    const card = (p) => `<article class="lc pj"><div class="top-row"><span class="ico" style="${TONE.lav}">${ic('folder', 16)}</span><button class="tlink" data-act="pjOpen" data-id="${esc(p.id)}" title="Открыть проект">${esc(p.name)}</button></div>
        ${p.client ? `<div class="d fl">${ic('users', 14)}${esc(p.client)}</div>` : ''}
        <div class="d">${esc((p.notes || '').split('\n').find((x) => x.trim()) || 'Без заметок')}</div>
        <div class="f"><span>${ic('list', 14)}задач ${p.tasks}</span><span>${ic('check', 14)}сдано ${p.done}</span>${p.open ? `<span>${ic('play', 14)}в работе ${p.open}</span>` : ''}<span>${ic('clock', 14)}${when(p.last)}</span></div></article>`;
    return `<div><div class="libtop"><p class="lead">${ic('folder', 16)}Проект — когда появился клиент: заметки бренда, файлы и все его задачи в одном месте. Агенты держат единый стиль с прошлыми работами.</p><div class="libbtns"><button class="btn pri" data-act="pjNew">${ic('plus', 16)}Новый проект</button></div></div>
      ${form}
      ${list.length ? `<div class="cards">${list.map(card).join('')}</div>` : f ? '' : `<section class="card"><div class="empty">${ic('folder', 28)}<b>Проектов нет</b><div>Без проекта задачи идут общим списком — так и задумано. Проект нужен, когда есть клиент.</div></div></section>`}</div>`;
  }
  function projectView(p) {
    const ts = S.tasks.filter((t) => t.project === p.id).reverse();
    return `<div class="pjv">
      <div class="pjhead"><button class="btn ghost back" data-act="pjBack">${ic('arrow', 16)}Все проекты</button><h2>${esc(p.name)}</h2>${p.client ? `<span class="muted fl">${ic('users', 14)}${esc(p.client)}</span>` : ''}<span class="sp"></span>
        <button class="btn" data-act="pjTask" data-id="${esc(p.id)}" data-m="task">${ic('paint', 16)}Задача в проекте</button><button class="btn pri" data-act="pjTask" data-id="${esc(p.id)}" data-m="site">${ic('globe', 16)}Сайт в проекте</button></div>
      <div class="grid">
        <div class="stack">
          <section class="card"><div class="h">${ic('notebook', 18)}<span>Заметки бренда</span></div>
            <textarea class="inp" id="pjEdit" rows="8" placeholder="Цвета, шрифты, тон, чего нельзя — агенты читают это в каждой задаче проекта">${esc(p.notes)}</textarea>
            <div class="acts"><button class="btn pri" data-act="pjNotes" data-id="${esc(p.id)}">${ic('check', 16)}Сохранить</button></div></section>
          <section class="card"><div class="h">${ic('list', 18)}<span>Задачи проекта</span><span class="muted">${ts.length}</span></div>
            ${ts.length ? `<div class="tq">${ts.map((x) => `<button class="tqr" data-act="pjGo" data-id="${esc(x.id)}">${ic(STI[x.status] || 'clock', 16)}<b>${esc(x.title)}</b><span class="muted">${esc(statusText(x))}</span></button>`).join('')}</div>` : `<p class="note muted">Пока задач нет — начни кнопкой сверху.</p>`}</section>
        </div>
        <div class="stack">
          <section class="card"><div class="h">${ic('folder', 18)}<span>Файлы бренда</span><button class="btn sm push" data-act="pjFiles" data-id="${esc(p.id)}">${ic('plus', 14)}Добавить</button></div>
            ${p.files.length ? `<div class="pjf">${p.files.map((f) => `<div class="pjfi">${f.url ? `<img src="${esc(f.url)}" alt="${esc(f.name)}" loading="lazy">` : `<span class="fic">${ic('file', 22)}</span>`}<b title="${esc(f.name)}">${esc(f.name)}</b><button class="icn" data-act="pjFileDel" data-id="${esc(p.id)}" data-n="${esc(f.name)}" aria-label="Убрать ${esc(f.name)}" title="Убрать из проекта">${ic('x', 14)}</button></div>`).join('')}</div>` : `<p class="note muted">Логотип, шрифты, фото, гайдлайн — агенты получат копии в каждой задаче проекта.</p>`}</section>
          <section class="card"><div class="h">${ic('gear', 18)}<span>Проект</span></div>
            <div class="field"><span class="l grow">${ic('folder', 16)}<span class="path" title="${esc(p.dir)}">${esc(p.dir)}</span></span><button class="btn ghost sm" data-act="openpath" data-p="${esc(p.dir)}">Открыть</button></div>
            ${U.projDel === p.id ? `<div class="confirm" role="alert">${ic('alert', 16)}<span>Убрать проект? Задачи и папка на диске останутся.</span><button class="btn sm danger" data-act="pjRemove" data-id="${esc(p.id)}">Убрать</button><button class="btn sm ghost" data-act="pjRemoveCancel">Отмена</button></div>` : `<div class="acts"><button class="btn ghost" data-act="pjRemove" data-id="${esc(p.id)}">${ic('trash', 16)}Убрать проект</button></div>`}</section>
        </div>
      </div></div>`;
  }
  function team() {
    const rm = [['Этап 1', 'Баннеры и визуалы', 1], ['Этап 2', 'Сайты и интерфейсы', 2], ['Этап 3', 'Сборка сайтов', 3]];
    const label = (id) => { const m = S.config.models[id]; return (MODELS.find((x) => x[0] === m) || ['', '—'])[1]; };
    return `<div><div class="roadmap">${rm.map(([t, d]) => `<div class="rm"><span class="ico" style="${TONE.mint}">${ic('check', 16)}</span><div><b>${t}</b><span class="d">${d}</span></div></div>`).join('')}</div>
      <div class="agents">${TEAM.map((m) => {
        const off = false, s = agentStatus(m.id), alarm = m.id === 'chief' && !!S.agents.chief;
        return `<article class="ag ${off ? 'off' : ''} ${alarm ? 'alarm' : ''}"><div class="row">${av(m.id, '', s.dot)}<div><div class="n">${m.name}</div><div class="r">${m.role}</div></div></div>
          <div class="meta"><span>${ic('chip', 16)}${off ? '—' : label(m.id)}</span><span>${ic(off ? 'lock' : 'clock', 16)}${esc(s.text)}</span></div>
          ${m.id === 'chief' ? `<button class="sos" data-act="sos" style="align-self:flex-start"${alarm ? ' disabled' : ''}>${ic('alert', 16)}${alarm ? 'Главный в деле' : 'Позвать главного'}</button>` : ''}</article>`;
      }).join('')}</div></div>`;
  }
  function settings() {
    const c = S.conn, cfg = S.config, u = S.update || {};
    const rules = (title, color, icon, items) => `<div><div class="k" style="color:var(${color})">${title}</div><ul>${items.map((x) => `<li>${ic(icon, 16)}${x}</li>`).join('')}</ul></div>`;
    const sel = (id, val, opts, attr) => `<select id="${id}" ${attr}>${opts.map(([v, l]) => `<option value="${v}"${String(v) === String(val) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
    const connText = c.checking ? 'проверяю…' : c.ok ? (c.email || 'подключён') : (c.error ? 'ошибка' : 'не подключён');
    const upText = { dev: 'в режиме разработки', checking: 'проверяю…', latest: 'последняя версия', downloading: 'загружаю ' + (u.version || '') + ' · ' + (u.percent || 0) + '%', ready: 'готово ' + (u.version || '') + ' — перезапусти', error: u.phase === 'download' ? 'не скачалось' : 'не удалось проверить', idle: '—' }[u.state] || '—';
    return `<div class="set">
      <section class="card"><div class="h">${ic('sparkle', 18)}<span>Claude</span></div>
        <div class="field"><span class="l">${ic(c.ok ? 'check' : 'alert', 16)}Подключение</span><b class="val" title="${esc(connText)}">${esc(connText)}</b></div>
        <p class="note">${c.ok ? (c.plan ? 'Подписка ' + esc(c.plan) + '. ' : '') + 'Агенты работают от неё и тратят её недельный лимит.' : c.error ? esc(c.error) + '. Нажми «Проверить» ещё раз.' : 'Нажми «Войти»: откроется окно Claude. Выбери вход по подписке, подтверди в браузере, закрой окно и нажми «Проверить».'}</p>
        <div class="acts">${c.ok ? '' : `<button class="btn pri" data-act="login">${ic('key', 16)}Войти</button>`}<button class="btn" data-act="check">${ic('repeat', 16)}Проверить</button>${c.ok ? `<button class="btn ghost" data-act="login" title="Открыть окно Claude, чтобы войти в другой аккаунт">Другой аккаунт</button>` : ''}<button class="btn ghost" data-act="keyToggle">${cfg.hasKey ? 'Ключ сохранён' : 'Ключ или токен'}${ic(U.keyOpen ? 'down' : 'chevron', 14)}</button></div>
        ${U.keyOpen ? `<div class="linkrow"><input id="keyIn" type="password" placeholder="sk-ant-… (API-ключ или токен claude setup-token)" aria-label="Ключ" autocomplete="off"><button class="btn pri" data-act="keySave">Сохранить</button>${cfg.hasKey ? '<button class="btn ghost" data-act="keyDel">Удалить</button>' : ''}</div><p class="note">${ic('lock', 14)} Ключ шифруется средствами Windows и не попадает в файлы проекта.</p>` : ''}
      </section>
      <section class="card"><div class="h">${ic('folder', 18)}<span>Рабочая папка</span></div>
        <div class="field"><span class="l grow">${ic('folder', 16)}<span class="path" title="${esc(S.workspace)}">${esc(S.workspace)}</span></span></div>
        <p class="note">Здесь задачи (бриф, макеты, результат) и библиотека — обычные файлы, их можно открыть и поправить руками.</p>
        <div class="acts"><button class="btn" data-act="openws">${ic('folder', 16)}Открыть</button><button class="btn ghost" data-act="workspace">Сменить</button></div>
      </section>
      <section class="card mcard"><div class="h">${ic('chip', 18)}<span>Модели</span></div>
        <div class="mcols">${[['Баннеры и визуалы', 'photo', TEAM.filter((m) => m.stage === 1)], ['Сайты', 'globe', TEAM.filter((m) => m.stage > 1)]].map(([g, gi, ms]) => `<div><div class="mgrp">${ic(gi, 14)}${g}</div>` + ms.map((m) => `<div class="field mrow"><label for="m-${m.id}">${av(m.id, 'sm', null)}<span>${m.name}<small>${MODEL_HINT[m.id]}</small></span></label>${sel('m-' + m.id, cfg.models[m.id], MODELS, `data-model="${m.id}"`)}</div>`).join('') + '</div>').join('')}</div>
      </section>
      <section class="card"><div class="h">${ic('moon', 18)}<span>Ночная смена</span></div>
        <div class="field"><span class="l">${ic('moon', 16)}Включена</span><button class="switch" data-act="night" aria-pressed="${S.night.on}" aria-label="Ночная смена"><span class="knob"></span></button></div>
        <div class="field"><label for="until">${ic('clock', 16)}До</label>${sel('until', cfg.night.until, ['06:00', '07:00', '08:00', '09:00', '10:00'].map((v) => [v, v]), 'data-cfg="until"')}</div>
        <div class="field"><label for="ntasks">${ic('list', 16)}Задач за ночь</label>${sel('ntasks', cfg.night.tasks, [2, 3, 5, 8, 12].map((v) => [v, v]), 'data-cfg="tasks"')}</div>
        <div class="field"><label for="nchief">${ic('crown', 16)}Главный за ночь</label>${sel('nchief', cfg.night.chief, [0, 1, 2, 3, 5].map((v) => [v, v === 0 ? 'не звать' : 'до ' + v]), 'data-cfg="chief"')}</div>
        <div class="rules">${rules('Решают сами', '--mint-text', 'check', ['Задачи из очереди', 'Правки по замечаниям', 'Главный — в пределах лимита', 'При сомнении — обратимое'])}${rules('Ждёт утра', '--peach-text', 'lock', ['Твоё «да» на работу', 'Доступ к ПК', 'Новые уроки', 'Удаление'])}</div>
      </section>
      <section class="card"><div class="h">${ic('gauge', 18)}<span>Лимиты</span><button class="btn ghost sm" data-act="limits" title="Обновить лимиты Claude">${ic('repeat', 14)}Обновить</button></div>
        <div class="field"><span class="l">${ic('gauge', 16)}Claude за неделю</span><b class="val">${week() ? pTxt(week().pct) + (week().resetsAt ? ' · сброс ' + when(week().resetsAt) : '') : 'нет данных'}</b></div>
        <div class="field"><span class="l">${ic('clock', 16)}Claude за 5 часов</span><b class="val">${S.limits && S.limits.session ? pTxt(S.limits.session.pct) + (S.limits.session.resetsAt ? ' · до ' + time(S.limits.session.resetsAt) : '') : 'нет данных'}</b></div>
        <div class="field"><label for="planStop">${ic('pause', 16)}Агенты встают на</label>${sel('planStop', cfg.planStop || 90, [70, 80, 90, 95, 100].map((v) => [v, v + '% недели']), 'data-cfg="planStop"')}</div>
        <div class="field"><label for="budget">${ic('coin', 16)}Счётчик офиса</label><b class="val" id="budgetv">${ktok(S.stats.tokens)} из ${ktok(cfg.weeklyBudget * 1000)}</b></div>
        <input class="wide-range" id="budget" type="range" min="250" max="50000" step="250" value="${cfg.weeklyBudget}" data-cfg="budget" aria-label="Счётчик офиса на неделю">
        <p class="note">${week() && week().pct != null ? 'Запасной стоп: сейчас Claude отдаёт настоящий лимит недели, и агенты встают по нему. Счётчик сработает, только если лимиты перестанут приходить.' : 'Claude не отдаёт лимит недели — агенты встают по этому счётчику.'}</p>
        <div class="field"><label for="attempts">${ic('repeat', 16)}Раундов проверки</label>${sel('attempts', cfg.attempts, [1, 2, 3].map((v) => [v, v]), 'data-cfg="attempts"')}</div>
        <div class="field"><label for="taskCap">${ic('gauge', 16)}Тормоз на задачу</label>${sel('taskCap', cfg.taskCap == null ? 3 : cfg.taskCap, [[1, '1% недели'], [2, '2% недели'], [3, '3% недели'], [5, '5% недели'], [8, '8% недели'], [0, 'без тормоза']], 'data-cfg="taskCap"')}</div>
        <p class="note">После этих раундов офис спрашивает тебя, а не зовёт главного. Тормоз ставит задачу на паузу на этом % недели, Творцу — вдвое, сайту — ×5 (это целый проект).</p>
        <p class="note">Лимит Claude общий для всего: агентов, чатов и Claude Code. Счётчик офиса считает только агентов (чтение из кэша — за десятую часть).</p>
      </section>
      <section class="card"><div class="h">${ic('monitor', 18)}<span>Доступ к ПК</span></div>
        <p class="note">Агенты не видят твой компьютер. Когда нужен файл, приходит запрос — ты сам выбираешь, и агент получает только копию.</p>
        ${S.access.length ? S.access.slice(0, 6).map((a) => `<div class="field"><span class="l grow">${ic('file', 16)}<span class="path" title="${esc(a.path)}">${esc(a.path)}</span></span><span class="muted sm">${time(a.at)}</span></div>`).join('') : `<div class="field"><span class="l">${ic('shield', 16)}Пока ничего не выдавал</span></div>`}
      </section>
      <section class="card"><div class="h">${ic('download', 18)}<span>Обновления</span></div>
        <div class="field"><span class="l">${ic('sparkle', 16)}Версия ${esc(S.version)}</span><b class="val">${esc(upText)}</b></div>
        ${u.state === 'error' ? `<div class="uperr">${ic('alert', 14)}<span>${esc(u.error || 'причина не пришла')}. Повторю сама через 2 минуты.</span><button class="btn sm ghost" data-act="releases">${ic('download', 14)}Скачать вручную</button></div>` : ''}
        <div class="acts">${u.state === 'ready' ? `<button class="btn pri" data-act="upinstall">${ic('repeat', 16)}Перезапустить и обновить</button>` : `<button class="btn" data-act="upcheck">${ic('repeat', 16)}Проверить</button>`}</div>
        <div class="cap">ЖУРНАЛ</div><div class="log">${S.log.slice(0, 8).map((l) => `<div>${esc(l)}</div>`).join('') || '<div>пусто</div>'}</div>
      </section>
    </div>`;
  }

  /* ---------- Отрисовка ---------- */
  const VIEWS = { office, decisions, library, projects, team, settings };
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
  function repaintTask() { U.sig.task = ''; U.taskDirty = false; renderLive(); }
  function renderComposer() { const c = $('#composer'); if (c) { c.innerHTML = composer(); autosize(); } }
  function renderLive() {
    railLive();
    if (U.view !== 'office') return;
    const tc = $('#taskCard');
    if (tc) {
      const t = curTask();
      const k = JSON.stringify([t && { ...t, now: !!t.now && t.now.who, tokens: 0 }, U.details, S.pause, S.night.on, S.tasks.map((x) => x.id + x.status)]);
      const typing = tc.contains(document.activeElement) && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
      if (U.sig.task !== k && typing) U.taskDirty = true;
      else if (U.sig.task !== k) { U.sig.task = k; tc.innerHTML = taskCard(); } else if (t) {
        const nl = $('#nowLine'), st = $('#tStatus'), tk = $('#tTok');
        if (nl) nl.innerHTML = nowLine(t);
        if (st) st.textContent = statusText(t);
        if (tk) tk.textContent = ktok(t.tokens);
      }
    }
    const ds = JSON.stringify(S.decisions.map((d) => d.id + (d.morning ? 'm' : '')));
    const dm = $('#decMini'), tm = $('#teamMini');
    if (dm && U.sig.dec !== ds) { U.sig.dec = ds; dm.innerHTML = decMini(); }
    const ts = JSON.stringify([S.agents, S.stats, S.config.weeklyBudget, S.decisions.length, S.limits]);
    if (tm && U.sig.team !== ts) { U.sig.team = ts; tm.innerHTML = teamMini(); }
  }
  function onState(s) {
    // Первое состояние может прийти раньше ответа get() — тогда экрана ещё нет, рисуем всё
    const first = !S || !$('#view').firstElementChild, nightChanged = S && S.night.on !== s.night.on;
    S = s;
    if (first || nightChanged) { renderAll(); return; }
    top();
    if (U.view === 'office') { renderLive(); return; }
    const sig = JSON.stringify(U.view === 'decisions' ? [S.decisions, S.est] : U.view === 'projects' ? [S.projects, S.tasks.map((t) => t.id + t.status + (t.project || '') + t.title)] : U.view === 'library' ? [S.library, S.palettes, U.palDel, S.tasks.filter((t) => t.kind === 'guide').map((t) => t.status)] : U.view === 'team' ? [S.agents, S.config.models, S.decisions.length] : [S.conn, S.config, S.update, S.access, S.log.slice(0, 8), S.stats.tokens, S.night, S.workspace, S.limits]);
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
  const kindOf = (name) => (/\.(png|jpe?g|webp|avif|gif|svg)$/i.test(name) ? 'photo' : /\.(zip|rar|7z|tar|gz)$/i.test(name) ? 'archive' : 'file');
  async function send() {
    const text = U.draft.trim();
    if (!text && !U.atts.length) return;
    const r = await act('task', { text, mode: U.mode, attachments: U.atts.filter((a) => a.kind !== 'card'), picks: U.atts.filter((a) => a.kind === 'card').map((a) => a.id), project: ['guide', 'review'].includes(U.mode) ? null : U.project || null });
    if (!r.ok) return;
    U.draft = ''; U.atts = []; U.taskId = r.data; saveDraft();
    renderComposer();
    const TM = { guide: ['compass', 'Куратор взял источники', 'rose'], creator: ['sparkle', 'Творец думает над идеями', 'gold'], review: ['eye', 'Ревьюер взял на разбор', 'sky'], site: ['globe', 'PM читает бриф сайта', 'sky'] }[U.mode] || ['arrow', 'Задача ушла в работу', 'lav'];
    toast(TM[0], TM[1], TM[2]);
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
    ideaToggle: (el) => {
      const id = el.dataset.d, i = +el.dataset.i;
      const sel = U.ideaSel[id] || (U.ideaSel[id] = []);
      const at = sel.indexOf(i);
      if (at >= 0) sel.splice(at, 1); else sel.push(i);
      U.sig.view = '';
      $('#view').innerHTML = VIEWS[U.view]();
    },
    ideasDraw: async (el) => {
      const id = el.dataset.id;
      const r = await act('decide', { id, action: 'draw', picks: U.ideaSel[id] || [] });
      if (r.ok) { delete U.ideaSel[id]; toast('paint', 'Рисуем выбранные идеи', 'gold'); }
    },
    panel: (el) => {
      const t = S.tasks.find((x) => x.id === el.dataset.id);
      if (!t) return;
      U.panel = U.panel && U.panel.taskId === t.id && U.panel.kind === el.dataset.k ? null : { kind: el.dataset.k, taskId: t.id, master: (t.renders[0] || {}).name, sizes: [], custom: [], lang: 'en', draft: '' };
      repaintTask();
    },
    panelClose: () => { U.panel = null; repaintTask(); },
    sizeToggle: (el) => { const a = U.panel.sizes, i = a.indexOf(el.dataset.s); if (i >= 0) a.splice(i, 1); else a.push(el.dataset.s); repaintTask(); },
    sizeAdd: () => {
      const m = String(($('#sizeIn') || {}).value || '').match(/(\d{2,4})\s*[xх×*]\s*(\d{2,4})/i);
      if (!m) { toast('alert', 'Размер в виде 1500×500', 'peach'); return; }
      const w = +m[1], h = +m[2];
      if (w < 50 || h < 50 || w > 6000 || h > 6000) { toast('alert', 'Стороны от 50 до 6000 px', 'peach'); return; }
      const k = w + 'x' + h;
      if (!PRESETS.some(([a, b]) => a + 'x' + b === k) && !U.panel.custom.includes(k)) U.panel.custom.push(k);
      if (!U.panel.sizes.includes(k)) U.panel.sizes.push(k);
      U.panel.draft = '';
      repaintTask();
    },
    caseLang: (el) => { U.panel.lang = el.dataset.l; repaintTask(); },
    adaptGo: async (el) => {
      const p = U.panel;
      const r = await act('adapt', { taskId: el.dataset.id, master: p.master, sizes: p.sizes.map((k) => k.split('x').map(Number)) });
      if (r.ok) { U.panel = null; U.taskId = r.data; repaintTask(); toast('resize', 'Дизайнер делает набор размеров', 'mint'); }
    },
    caseGo: async (el) => {
      const r = await act('case', { taskId: el.dataset.id, lang: U.panel.lang });
      if (r.ok) { U.panel = null; U.taskId = r.data; repaintTask(); toast('notebook', 'Автор собирает кейс', 'lav'); }
    },
    night: () => act('night', { on: !S.night.on }),
    sos: () => { const t = curTask(); act('sos', { id: t ? t.id : null }); },
    stop: (el) => act('stop', { id: el.dataset.id }),
    resume: (el) => act('resume', { id: el.dataset.id }),
    remove: (el) => { act('remove', { id: el.dataset.id }); U.taskId = null; },
    shelf: (el) => { U.shelf = el.dataset.s; U.sig = {}; renderView(); },
    addsrc: () => { U.mode = 'guide'; nav('office'); const ta = $('#brief'); if (ta) ta.focus(); },
    libShelf: (el) => { U.shelf = el.dataset.s; nav('library'); },
    palToggle: (el) => act('palToggle', { id: el.dataset.id }),
    palDelete: async (el) => { if (U.palDel !== el.dataset.id) { U.palDel = el.dataset.id; repaintView(); return; } U.palDel = null; await act('palDelete', { id: el.dataset.id }); },
    etude: async (el) => { const r = await act('etude', { id: el.dataset.id }); if (r.ok) { U.taskId = r.data; toast('layers', 'Этюд в работе — дизайнер повторит первый экран', 'mint'); nav('office'); } },
    etudes: async (el) => { const r = await act('etudes', { taskId: el.dataset.id }); if (r.ok) toast('layers', `Этюдов в очереди: ${r.data}`, 'mint'); },
    palRefresh: async () => { const r = await act('palRefresh'); if (r.ok) { U.taskId = r.data; toast('paint', 'Куратор пошёл на coolors — соберёт палитры и сделает выводы', 'peach'); nav('office'); } },
    noteOpen: () => { U.note = { title: '', text: '', shelf: U.shelf === 'archive' ? 'notes' : U.shelf }; renderView(); const i = $('#noteTitle'); if (i) i.focus(); },
    noteCancel: () => { U.note = null; renderView(); },
    noteSave: async () => {
      const n = { title: ($('#noteTitle') || {}).value || '', text: ($('#noteText') || {}).value || '', shelf: ($('#noteShelf') || {}).value || 'notes' };
      const r = await act('libAdd', n);
      if (r.ok) { U.note = null; U.shelf = n.shelf; renderView(); toast('book', 'Карточка на полке', 'lav'); }
    },
    libArchive: (el) => act('libArchive', { id: el.dataset.id }).then((r) => r.ok && toast('box', 'В архиве — оттуда можно вернуть', 'lav')),
    libToggle: async (el) => {
      const off = el.dataset.off === '1';
      const r = await act('libToggle', { id: el.dataset.id, off });
      if (r.ok) toast(off ? 'eyeOff' : 'eye', off ? 'Выключена — агенты её не видят' : 'Снова включена', 'lav');
    },
    libDel: async (el) => {
      const id = el.dataset.id;
      clearTimeout(U.delT);
      if (U.delArm !== id) { U.delArm = id; U.delT = setTimeout(() => { U.delArm = null; repaintView(); }, 8000); repaintView(); return; }
      U.delArm = null;
      const r = await act('libDelete', { id });
      if (r.ok) toast('trash', 'Карточка удалена', 'rose');
    },
    releases: () => act('releases'),
    askPlat: (el) => { const a = U.ans[el.dataset.d]; if (a) { a.platform = el.dataset.v; repaintView(); } },
    askOpt: (el) => {
      const a = U.ans[el.dataset.d]; if (!a) return;
      const q = a.q[el.dataset.q] || (a.q[el.dataset.q] = {}), j = +el.dataset.o;
      q.c = q.c === j ? undefined : j;
      repaintView();
    },
    askSend: async (el) => {
      const d = S.decisions.find((x) => x.id === el.dataset.id); if (!d) return;
      const a = U.ans[d.id] || { q: {}, platform: '', url: '' };
      const answers = (d.data.questions || []).map((q, i) => { const c = a.q[i] || {}; return (c.t || '').trim() || (c.c != null ? q.options[c.c] : ''); });
      const r = await act('decide', { id: d.id, action: 'answer', answers, platform: a.platform, url: a.url });
      if (r.ok) { delete U.ans[d.id]; toast('compass', 'PM получил ответы', 'sky'); }
    },
    apprPlat: (el) => { U.plat[el.dataset.d] = el.dataset.v; repaintView(); },
    apprYes: async (el) => {
      const d = S.decisions.find((x) => x.id === el.dataset.id); if (!d) return;
      const platform = U.plat[d.id] || d.data.platform || 'static';
      const r = await act('decide', { id: d.id, action: 'yes', comment: U.comments[d.id] || '', platform });
      if (r.ok) { delete U.comments[d.id]; delete U.plat[d.id]; toast('check', d.data.stage === 'ux' ? 'Структура утверждена — дизайнер рисует' : platform === 'none' ? 'Макеты приняты' : 'Дизайн утверждён — SEO и кодер собирают', 'mint'); }
    },
    pjNew: () => { U.projForm = { name: '', client: '', notes: '' }; U.proj = null; repaintView(); const i = $('#pjName'); if (i) i.focus(); },
    pjCancel: () => { U.projForm = null; repaintView(); },
    pjSave: async () => {
      const f = U.projForm; if (!f) return;
      const r = await act('projectAdd', f);
      if (r.ok) { U.projForm = null; U.proj = r.data; repaintView(); toast('folder', 'Проект создан', 'lav'); }
    },
    pjOpen: (el) => { U.proj = el.dataset.id; U.projDel = null; repaintView(); window.scrollTo(0, 0); },
    pjBack: () => { U.proj = null; repaintView(); },
    pjNotes: async (el) => { const r = await act('projectSave', { id: el.dataset.id, notes: ($('#pjEdit') || {}).value || '' }); if (r.ok) toast('notebook', 'Заметки проекта сохранены', 'lav'); },
    pjFiles: async (el) => { const r = await act('projectFiles', { id: el.dataset.id }); if (r.ok && r.data) toast('folder', 'Добавлено файлов: ' + r.data, 'lav'); },
    pjFileDel: (el) => act('projectFileDel', { id: el.dataset.id, name: el.dataset.n }),
    pjRemove: async (el) => {
      if (U.projDel !== el.dataset.id) { U.projDel = el.dataset.id; repaintView(); return; }
      const r = await act('projectRemove', { id: el.dataset.id });
      if (r.ok) { if (U.project === el.dataset.id) { U.project = ''; saveProject(); } U.projDel = null; U.proj = null; repaintView(); toast('folder', 'Проект убран — задачи и папка остались', 'grey'); }
    },
    pjRemoveCancel: () => { U.projDel = null; repaintView(); },
    pjTask: (el) => { U.project = el.dataset.id; saveProject(); U.mode = el.dataset.m; U.topSig = ''; nav('office'); const ta = $('#brief'); if (ta) ta.focus(); },
    pjGo: (el) => { U.taskId = el.dataset.id; nav('office'); },
    view: (el) => {
      const group = el.closest('.thumbs');
      const items = group ? [...group.querySelectorAll('[data-act="view"]')] : [el];
      U.viewer = { items: items.map((b) => ({ src: b.dataset.src, p: b.dataset.p, name: b.dataset.name, size: b.dataset.size, tall: !!b.dataset.tall })), i: Math.max(0, items.indexOf(el)) };
      paintViewer();
    },
    viewStep: (el) => { const V = U.viewer; if (!V) return; V.i = (V.i + (+el.dataset.d || 1) + V.items.length) % V.items.length; paintViewer(); },
    viewClose: () => { U.viewer = null; paintViewer(); },
    viewShow: () => { const it = U.viewer && U.viewer.items[U.viewer.i]; if (it && it.p) act('open', { kind: 'show', path: it.p }); },
    libDelCancel: () => { clearTimeout(U.delT); U.delArm = null; repaintView(); },
    libRestore: async (el) => {
      const r = await act('libRestore', { id: el.dataset.id });
      if (r.ok) toast('undo', 'Вернулась на полку «' + shelfName(r.data) + '»', 'mint');
    },
    openpath: (el) => act('open', { kind: 'path', path: el.dataset.p }),
    openws: () => act('open', { kind: 'workspace' }),
    workspace: () => act('workspace'),
    login: async () => { const r = await act('login'); if (r.ok) toast('key', 'Открыл окно Claude — войди и закрой его, потом «Проверить»', 'lav'); },
    check: () => act('check'),
    limits: async () => { const r = await act('limits'); if (r.ok) toast('gauge', week() ? 'Лимит Claude на неделю: ' + pTxt(week().pct) : 'Лимиты Claude пока не пришли', 'lav'); },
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
    if (U.viewer && (e.target.id === 'viewer' || e.target.classList.contains('vimg'))) { U.viewer = null; paintViewer(); return; }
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
    else if (t.dataset.cfg === 'budget') { const b = $('#budgetv'); if (b) b.textContent = ktok(S.stats.tokens) + ' из ' + ktok(+t.value * 1000); }
    else if (t.id === 'sizeIn' && U.panel) U.panel.draft = t.value;
    else if (U.note && /^note/.test(t.id)) U.note[t.id === 'noteTitle' ? 'title' : t.id === 'noteText' ? 'text' : 'shelf'] = t.value;
    else if (t.dataset.askq && U.ans[t.dataset.askq]) { const q = U.ans[t.dataset.askq].q; (q[t.dataset.q] || (q[t.dataset.q] = {})).t = t.value; }
    else if (t.dataset.askurl && U.ans[t.dataset.askurl]) U.ans[t.dataset.askurl].url = t.value.trim();
    else if (U.projForm && /^pj(Name|Client|Notes)$/.test(t.id)) U.projForm[{ pjName: 'name', pjClient: 'client', pjNotes: 'notes' }[t.id]] = t.value;
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'adMaster' && U.panel) { U.panel.master = t.value; repaintTask(); return; }
    if (t.id === 'projTop' || t.id === 'projPick') { U.project = t.value; saveProject(); U.topSig = ''; top(); U.sig = {}; if (U.view === 'office') { renderComposer(); renderLive(); } else repaintView(); return; }
    if (t.dataset.model) act('config', { models: { [t.dataset.model]: t.value } });
    else if (t.dataset.cfg === 'budget') act('config', { weeklyBudget: +t.value });
    else if (t.dataset.cfg === 'attempts') act('config', { attempts: +t.value });
    else if (t.dataset.cfg === 'taskCap') act('config', { taskCap: +t.value });
    else if (t.dataset.cfg === 'planStop') act('config', { planStop: +t.value });
    else if (['until', 'tasks', 'chief'].includes(t.dataset.cfg)) act('config', { night: { [t.dataset.cfg]: t.dataset.cfg === 'until' ? t.value : +t.value } });
  });
  document.addEventListener('focusout', () => { setTimeout(() => {
    if (U.dirty && !editing()) { U.sig.view = ''; onState(S); }
    const tc = $('#taskCard');
    if (U.taskDirty && !(tc && tc.contains(document.activeElement))) { U.taskDirty = false; U.sig.task = ''; renderLive(); }
  }, 50); });
  document.addEventListener('keydown', (e) => {
    if (U.viewer) {
      if (e.key === 'Escape') { e.preventDefault(); U.viewer = null; paintViewer(); return; }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); H.viewStep({ dataset: { d: e.key === 'ArrowRight' ? 1 : -1 } }); return; }
    }
    if (e.target.id === 'linkIn' && e.key === 'Enter') { e.preventDefault(); addLink(); }
    if (e.target.id === 'keyIn' && e.key === 'Enter') { e.preventDefault(); H.keySave(); }
    if (e.target.id === 'sizeIn' && e.key === 'Enter') { e.preventDefault(); H.sizeAdd(); }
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
