'use strict';
// Shopify-тема: проверка официальным Theme Check и предпросмотр на тестовых товарах (liquidjs).
// Предпросмотр — приближение: в магазине тему рендерит Shopify. Ошибки Theme Check — точные, ошибки предпросмотра — «возможно».
const fs = require('fs');
const path = require('path');
const { fileURLToPath } = require('url');
const { ensureDir, slug } = require('./util');

const REQUIRED = ['layout/theme.liquid', 'templates/index.json', 'config/settings_schema.json'];
const PREVIEW = ['index', 'collection', 'product', 'cart', 'page', 'list-collections', 'search', '404'];

const readJsonc = (file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '').replace(/^\s*\/\*[\s\S]*?\*\//, ''));

// Theme Check + структура: { errors: [...], warnings: [...] } — file относительно темы, line с 1
async function checkTheme(dir) {
  const errors = [], warnings = [];
  for (const f of REQUIRED) if (!fs.existsSync(path.join(dir, f))) errors.push({ check: 'Структура', file: f, line: 0, message: 'нет обязательного файла' });
  if (!fs.readdirSync(path.join(dir, 'locales')).some((f) => /\.default\.json$/.test(f))) errors.push({ check: 'Структура', file: 'locales/', line: 0, message: 'нет языка по умолчанию (*.default.json)' });
  let offenses = [];
  try {
    const { check } = require('@shopify/theme-check-node');
    offenses = await check(dir);
  } catch (e) { warnings.push({ check: 'Theme Check', file: '', line: 0, message: 'не запустился: ' + e.message }); }
  for (const o of offenses) {
    let file = '';
    try { file = path.relative(dir, fileURLToPath(o.uri)).replace(/\\/g, '/'); } catch (e) { file = String(o.uri || ''); }
    const item = { check: o.check, file, line: o.start ? o.start.line + 1 : 0, message: String(o.message || '').slice(0, 300) };
    (o.severity === 0 ? errors : o.severity === 1 ? warnings : []).push(item);
  }
  return { errors, warnings };
}

// ---------- предпросмотр ----------
const PH_COLORS = [['#EDE8F7', '#B9AEFF'], ['#FFE9DE', '#F2A27E'], ['#E3F4EC', '#7CC7A4'], ['#FFF6D9', '#E6C35C'], ['#E7EEF8', '#8FAAD6'], ['#F6E6EE', '#D995B4']];
function placeholderSvg(i, label) {
  const [bg, fg] = PH_COLORS[i % PH_COLORS.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1500" viewBox="0 0 1200 1500"><rect width="1200" height="1500" fill="${bg}"/><circle cx="600" cy="640" r="260" fill="${fg}" opacity=".55"/><text x="600" y="1180" font-family="Arial,sans-serif" font-size="56" fill="#4b4660" text-anchor="middle">${String(label || 'Товар').replace(/[<&>]/g, '')}</text></svg>`;
}
const svgTag = (cls) => `<svg class="${cls || 'placeholder-svg'}" viewBox="0 0 525 525" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="525" height="525" fill="#EDEAF3"/><path d="M160 360l90-110 70 80 45-50 80 80z" fill="#C9C2DA"/><circle cx="350" cy="190" r="34" fill="#C9C2DA"/></svg>`;
const cents = (price) => { const m = String(price || '').replace(/\s/g, '').replace(',', '.').match(/\d+(\.\d+)?/); return m ? Math.round(parseFloat(m[0]) * 100) : 2900; };
const named = (args) => { const o = {}; for (const a of args) if (Array.isArray(a) && a.length === 2 && typeof a[0] === 'string') o[a[0]] = a[1]; return o; };

function mockData({ shopName, lang, catalog, photos, pages, mediaDir }) {
  ensureDir(mediaDir);
  const imgs = [];
  const list = (catalog && catalog.length ? catalog : [{ title: 'Товар 1', price: '29' }, { title: 'Товар 2', price: '45' }, { title: 'Товар 3', price: '18' }, { title: 'Товар 4', price: '62' }]).slice(0, 8);
  list.forEach((p, i) => {
    let src;
    const ph = photos[i % (photos.length || 1)];
    if (ph && fs.existsSync(ph)) { const name = 'p' + i + path.extname(ph).toLowerCase(); fs.copyFileSync(ph, path.join(mediaDir, name)); src = 'media/' + name; } else { fs.writeFileSync(path.join(mediaDir, 'p' + i + '.svg'), placeholderSvg(i, p.title)); src = 'media/p' + i + '.svg'; }
    imgs.push(src);
  });
  const image = (src, alt) => ({ src, url: src, alt, width: 1200, height: 1500, aspect_ratio: 0.8, id: imgs.indexOf(src) + 1, media_type: 'image', presentation: { focal_point: '50% 50%' } });
  const products = list.map((p, i) => {
    const img = image(imgs[i], p.title);
    const media = { ...img, preview_image: img, position: 1 };
    const variant = { id: 1000 + i, title: 'Default Title', price: cents(p.price), available: true, inventory_quantity: 10, inventory_management: 'shopify', option1: 'Default Title', options: ['Default Title'], featured_image: img, featured_media: media, url: 'product.html', requires_shipping: true, sku: '', compare_at_price: null, unit_price_measurement: null, selling_plan_allocations: [] };
    return {
      id: 100 + i, title: p.title, handle: slug(p.title), url: 'product.html', price: variant.price, price_min: variant.price, price_max: variant.price, price_varies: false,
      compare_at_price: null, compare_at_price_min: 0, compare_at_price_max: 0, available: true, vendor: shopName, type: '', tags: [],
      description: `<p>${String(p.note || p.title).replace(/[<&>]/g, '')}</p>`, content: `<p>${String(p.note || p.title).replace(/[<&>]/g, '')}</p>`,
      featured_image: img, featured_media: media, images: [img], media: [media], variants: [variant], selected_variant: null, selected_or_first_available_variant: variant, first_available_variant: variant,
      has_only_default_variant: true, options: ['Title'], options_with_values: [{ name: 'Title', position: 1, values: ['Default Title'], selected_value: 'Default Title' }], options_by_name: {},
      requires_selling_plan: false, selling_plan_groups: [], metafields: {}, collections: [], gift_card: false, quantity_price_breaks_configured: false
    };
  });
  const col = { id: 1, title: lang === 'et' ? 'Kõik tooted' : lang === 'ru' ? 'Все товары' : 'All products', handle: 'all', url: 'collection.html', products, products_count: products.length, all_products_count: products.length, description: '', image: null, featured_image: products[0].featured_image, sort_by: 'manual', default_sort_by: 'manual', sort_options: [{ name: 'Featured', value: 'manual' }], filters: [], all_tags: [], tags: [], all_types: [], all_vendors: [shopName] };
  const collections = [col];
  collections.all = col;
  const all_products = {};
  products.forEach((p) => { all_products[p.handle] = p; p.collections = [col]; });
  const line = { id: 1, key: '1:1', title: products[0].title, product: products[0], variant: products[0].variants[0], quantity: 1, price: products[0].price, final_price: products[0].price, original_price: products[0].price, final_line_price: products[0].price, original_line_price: products[0].price, line_price: products[0].price, url: 'product.html', image: products[0].featured_image, line_level_discount_allocations: [], properties: {}, options_with_values: [], unit_price_measurement: null, sku: '', vendor: shopName, discounts: [] };
  const cart = { item_count: 1, items: [line], total_price: line.final_line_price, items_subtotal_price: line.final_line_price, original_total_price: line.final_line_price, total_discount: 0, total_weight: 0, requires_shipping: true, note: '', attributes: {}, cart_level_discount_applications: [], discount_applications: [], currency: { iso_code: 'EUR', symbol: '€' }, empty: false };
  const links = (pages || []).slice(0, 6).map((p, i) => ({ title: p.name, url: i ? 'page.html' : 'index.html', handle: slug(p.id || p.name), active: i === 0, current: i === 0, child_active: false, child_current: false, links: [], levels: 0, type: 'http_link' }));
  links.push({ title: col.title, url: 'collection.html', handle: 'all', active: false, current: false, child_active: false, child_current: false, links: [], levels: 0, type: 'collection_link' });
  const menu = (handle) => ({ title: handle, handle, links, levels: 1 });
  const linklists = new Proxy({ 'main-menu': menu('main-menu'), footer: menu('footer') }, { get: (o, k) => (typeof k === 'string' && !(k in o) ? menu(k) : o[k]) });
  const shop = { name: shopName, email: 'hello@example.com', currency: 'EUR', money_format: '{{amount_with_comma_separator}} €', money_with_currency_format: '{{amount_with_comma_separator}} EUR', url: 'index.html', secure_url: 'index.html', domain: 'example.myshopify.com', locale: lang, description: '', enabled_payment_types: [], products_count: products.length, types: [], vendors: [shopName], brand: { logo: null }, policies: [], accepts_gift_cards: false, customer_accounts_enabled: false };
  return { products, collections, col, all_products, cart, linklists, shop };
}

function makeEngine(dir, ctxBase, errors) {
  const { Liquid, Tag } = require('liquidjs');
  const parts = ['snippets', 'blocks', 'sections'].map((d) => path.join(dir, d)).filter((d) => fs.existsSync(d));
  const engine = new Liquid({ root: parts, partials: parts, extname: '.liquid', strictFilters: false, strictVariables: false, jsTruthy: false, dynamicPartials: true, cache: true, greedy: false });
  const money = (v, fmt) => { const n = (Number(v) || 0) / 100; const s = n.toFixed(2); return fmt === 'cur' ? s.replace('.', ',') + ' EUR' : fmt === 'none' ? s.replace('.', ',') : (fmt === 'trim' ? s.replace(/\.00$/, '') : s).replace('.', ',') + ' €'; };
  const urlOf = (v) => (v == null ? '' : typeof v === 'object' && !(v instanceof String) ? (v.src || v.url || (v.preview_image && v.preview_image.src) || '') : String(v));
  const asStr = (url, img) => Object.assign(new String(url), { alt: img && img.alt, width: img && img.width, height: img && img.height });
  const tr = (key, vars) => {
    const locs = ctxBase.__locales || {};
    const v = String(key || '').split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), locs);
    let s = typeof v === 'string' ? v : typeof v === 'object' && v ? (v.other || v.one || '') : String(key || '').split('.').pop().replace(/_/g, ' ');
    for (const [k, val] of Object.entries(vars || {})) s = s.replace(new RegExp('{{\\s*' + k + '\\s*}}', 'g'), String(val));
    return s;
  };
  const F = {
    asset_url: (n) => ctxBase.__assets + '/' + n, asset_img_url: (n) => ctxBase.__assets + '/' + n, file_url: () => '#', file_img_url: () => '#', global_asset_url: () => '', shopify_asset_url: () => '',
    stylesheet_tag: (u) => `<link rel="stylesheet" href="${u}" media="all">`, script_tag: (u) => `<script src="${u}" defer></script>`, preload_tag: (u) => `<link rel="preload" href="${u}">`,
    image_url: (v) => asStr(urlOf(v), typeof v === 'object' ? v : null), img_url: (v) => urlOf(v), product_img_url: (v) => urlOf(v), collection_img_url: (v) => urlOf(v), article_img_url: (v) => urlOf(v),
    image_tag: (u, ...args) => { const a = named(args); const attrs = Object.entries(a).filter(([k]) => !['widths', 'sizes', 'preload'].includes(k)).map(([k, v]) => `${k}="${String(v).replace(/"/g, '&quot;')}"`).join(' '); return `<img src="${String(u)}" alt="${(a.alt != null ? a.alt : u && u.alt) || ''}"${u && u.width ? ` width="${u.width}" height="${u.height}"` : ''} loading="lazy" ${attrs}>`; },
    placeholder_svg_tag: (name, cls) => svgTag(cls), media_tag: (m) => (m && m.src ? `<img src="${m.src}" alt="${m.alt || ''}" loading="lazy">` : svgTag()), video_tag: () => svgTag(), external_video_tag: () => svgTag(), model_viewer_tag: () => svgTag(),
    money: (v) => money(v), money_with_currency: (v) => money(v, 'cur'), money_without_currency: (v) => money(v, 'none'), money_without_trailing_zeros: (v) => money(v, 'trim'),
    t: (key, ...args) => tr(key, named(args)), link_to: (text, url) => `<a href="${url}">${text}</a>`, url_for_type: () => 'collection.html', url_for_vendor: () => 'collection.html', within: (u) => u,
    default_pagination: () => '', payment_type_svg_tag: () => '', payment_type_img_url: () => '', font_face: () => '', font_url: () => '', font_modify: (f) => f,
    color_to_rgb: (c) => c, color_to_hsl: (c) => c, color_modify: (c) => c, color_lighten: (c) => c, color_darken: (c) => c, color_saturate: (c) => c, color_desaturate: (c) => c, color_mix: (c) => c, color_brightness: () => 128, color_contrast: () => 4.5,
    structured_data: (o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: o && o.title })}</script>`,
    time_tag: (d) => `<time>${d}</time>`, handle: (s) => slug(s), handleize: (s) => slug(s), pluralize: (n, a, b) => (Number(n) === 1 ? a : b), metafield_tag: () => '', metafield_text: () => '',
    highlight: (s) => s, highlight_active_tag: (s) => s, format_address: () => '', avatar: () => '', login_button: () => '', customer_login_link: (t) => t, customer_logout_link: (t) => t, customer_register_link: (t) => t,
    weight_with_unit: () => '', inline_asset_content: (n) => { try { return fs.readFileSync(path.join(dir, 'assets', path.basename(String(n))), 'utf8'); } catch (e) { return ''; } },
    item_count_for_variant: () => 0, line_items_for: () => [], camelize: (s) => s, md5: (s) => s, sha1: (s) => s, sha256: (s) => s, hmac_sha1: (s) => s, hmac_sha256: (s) => s, base64_encode: (s) => s, base64_decode: (s) => s
  };
  for (const [k, f] of Object.entries(F)) engine.registerFilter(k, f);

  // Блочные теги Shopify: schema/doc — пропустить; stylesheet/javascript — как есть; style/form/paginate — отрисовать содержимое
  const raw = (name, wrap) => class extends Tag {
    constructor(token, remain, liquid) {
      super(token, remain, liquid);
      this.text = '';
      for (;;) {
        const tk = remain.shift();
        if (!tk) throw new Error(`тег ${name} не закрыт`);
        if (tk.name === 'end' + name) break;
        this.text += tk.getText();
      }
    }
    * render(ctx, emitter) { if (wrap) emitter.write(wrap[0] + this.text + wrap[1]); }
  };
  engine.registerTag('schema', raw('schema'));
  engine.registerTag('doc', raw('doc'));
  engine.registerTag('stylesheet', raw('stylesheet', ['<style>', '</style>']));
  engine.registerTag('javascript', raw('javascript', ['<script>', '</script>']));
  const block = (name, open, close, scope) => class extends Tag {
    constructor(token, remain, liquid) {
      super(token, remain, liquid);
      this.args = token.args;
      this.tpls = [];
      const stream = liquid.parser.parseStream(remain)
        .on('tag:end' + name, () => stream.stop())
        .on('template', (tpl) => this.tpls.push(tpl))
        .on('end', () => { throw new Error(`тег ${name} не закрыт`); });
      stream.start();
    }
    * render(ctx, emitter) {
      emitter.write(open(this.args));
      if (scope) ctx.push(scope(this.args));
      yield this.liquid.renderer.renderTemplates(this.tpls, ctx, emitter);
      if (scope) ctx.pop();
      emitter.write(close);
    }
  };
  engine.registerTag('style', block('style', () => '<style>', '</style>'));
  engine.registerTag('form', block('form', (a) => { const id = /id:\s*['"]([^'"]+)/.exec(a || ''), cl = /class:\s*['"]([^'"]+)/.exec(a || ''); return `<form method="post" action="#"${id ? ` id="${id[1]}"` : ''}${cl ? ` class="${cl[1]}"` : ''}>`; }, '</form>', () => ({ form: { errors: null, posted_successfully: false, id: 'form' } })));
  engine.registerTag('paginate', block('paginate', () => '', '', () => ({ paginate: { current_page: 1, pages: 1, items: 8, page_size: 12, parts: [], previous: null, next: null, current_offset: 0 } })));
  engine.registerTag('layout', class extends Tag { * render() {} });

  // {% section 'x' %}, {% sections 'group' %}, {% content_for 'blocks' %}
  const nameOf = (args) => (/['"]([^'"]+)['"]/.exec(args || '') || [])[1] || '';
  engine.registerTag('section', class extends Tag {
    constructor(token, remain, liquid) { super(token, remain, liquid); this.n = nameOf(token.args); }
    * render(ctx, emitter) { emitter.write(yield ctxBase.__section(this.n, {}, this.n, 'static')); }
  });
  engine.registerTag('sections', class extends Tag {
    constructor(token, remain, liquid) { super(token, remain, liquid); this.n = nameOf(token.args); }
    * render(ctx, emitter) { emitter.write(yield ctxBase.__group(this.n)); }
  });
  engine.registerTag('content_for', class extends Tag {
    constructor(token, remain, liquid) { super(token, remain, liquid); this.n = nameOf(token.args); }
    * render(ctx, emitter) {
      if (this.n !== 'blocks') return;
      const sec = ctx.get(['section']);
      for (const b of (sec && sec.blocks) || []) {
        const f = path.join(dir, 'blocks', b.type + '.liquid');
        if (!fs.existsSync(f)) continue;
        try { emitter.write(yield engine.parseAndRender(fs.readFileSync(f, 'utf8'), { ...ctxBase, section: sec, block: b })); } catch (e) { errors.push({ file: 'blocks/' + b.type + '.liquid', message: e.message.slice(0, 240) }); }
      }
    }
  });
  return engine;
}

function schemaOf(file) {
  try {
    const m = /{%-?\s*schema\s*-?%}([\s\S]*?){%-?\s*endschema\s*-?%}/.exec(fs.readFileSync(file, 'utf8'));
    return m ? JSON.parse(m[1]) : {};
  } catch (e) { return {}; }
}
const defaults = (settings) => {
  const o = {};
  for (const s of settings || []) {
    if (!s || !s.id) continue;
    let v = s.default !== undefined ? s.default : null;
    if (s.type === 'font_picker' && typeof v === 'string') { const m = /^(.+?)_([ni])(\d)$/.exec(v) || []; v = { family: (m[1] || v).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()), fallback_families: 'sans-serif', weight: (+m[3] || 4) * 100, style: m[2] === 'i' ? 'italic' : 'normal', system: false }; }
    if (s.type === 'checkbox' && v === null) v = false;
    o[s.id] = v;
  }
  return o;
};

// Тема → out/preview/<шаблон>.html на тестовых данных. Возвращает { pages: [{ name, file }], errors: [{ file, message }] }
async function previewTheme(dir, outDir, opts = {}) {
  ensureDir(outDir);
  const errors = [];
  const lang = opts.lang || 'en';
  const data = mockData({ shopName: opts.shopName || 'Магазин', lang, catalog: opts.catalog || [], photos: opts.photos || [], pages: opts.pages || [], mediaDir: path.join(outDir, 'media') });
  let locales = {};
  try {
    const ld = path.join(dir, 'locales');
    const f = fs.readdirSync(ld).find((x) => x === lang + '.json') || fs.readdirSync(ld).find((x) => /\.default\.json$/.test(x));
    if (f) locales = readJsonc(path.join(ld, f));
  } catch (e) { /* без переводов */ }
  let settings = {}, statics = {};
  try {
    for (const g of readJsonc(path.join(dir, 'config', 'settings_schema.json'))) Object.assign(settings, defaults(g.settings));
    const sd = readJsonc(path.join(dir, 'config', 'settings_data.json'));
    const cur = typeof sd.current === 'string' ? (sd.presets || {})[sd.current] : sd.current;
    if (cur && cur.sections) statics = cur.sections;
    if (cur && typeof cur === 'object') for (const [k, v] of Object.entries(cur)) if (k !== 'sections' && k !== 'content_for_index' && k !== 'blocks') settings[k] = settings[k] && typeof settings[k] === 'object' && typeof v === 'string' ? defaults([{ id: k, type: 'font_picker', default: v }])[k] : v;
  } catch (e) { /* настройки по умолчанию */ }
  const rel = path.relative(outDir, path.join(dir, 'assets')).replace(/\\/g, '/');
  const base = {
    __assets: rel, __locales: locales, settings, shop: data.shop, cart: data.cart, collections: data.collections, all_products: data.all_products, linklists: data.linklists,
    routes: { root_url: 'index.html', cart_url: 'cart.html', cart_add_url: '#', cart_change_url: '#', cart_update_url: '#', account_url: '#', account_login_url: '#', account_logout_url: '#', account_register_url: '#', search_url: 'search.html', predictive_search_url: '#', collections_url: 'list-collections.html', all_products_collection_url: 'collection.html', product_recommendations_url: '#' },
    localization: { language: { iso_code: lang, endonym_name: lang, name: lang }, available_languages: [{ iso_code: lang, endonym_name: lang, name: lang }], country: { iso_code: 'EE', name: 'Eesti', currency: { iso_code: 'EUR', symbol: '€' } }, available_countries: [] },
    content_for_header: '', canonical_url: 'https://example.myshopify.com/', powered_by_link: '', customer: null, scripts: {}, images: {}, blogs: {}, articles: {}, pages: {},
    recommendations: { performed: false, products: [], products_count: 0 }, predictive_search: { performed: false, resources: {} }, additional_checkout_buttons: false,
    search: { performed: false, results: [], results_count: 0, terms: '', types: [] }
  };
  const engine = makeEngine(dir, base, errors);
  const sectionHtml = async (type, cfg, key, where, extra) => {
    const file = path.join(dir, 'sections', type + '.liquid');
    if (cfg && cfg.disabled) return '';
    if (!fs.existsSync(file)) { errors.push({ file: 'sections/' + type + '.liquid', message: 'секции нет, а шаблон её подключает' }); return ''; }
    const schema = schemaOf(file);
    const bdef = {};
    for (const b of schema.blocks || []) bdef[b.type] = defaults(b.settings);
    const ids = cfg.block_order || Object.keys(cfg.blocks || {});
    const blocks = ids.map((id) => { const b = (cfg.blocks || {})[id] || {}; return { id, type: b.type, settings: { ...(bdef[b.type] || {}), ...(b.settings || {}) }, shopify_attributes: '' }; }).filter((b) => b.type && !((cfg.blocks || {})[b.id] || {}).disabled);
    const section = { id: key, settings: { ...defaults(schema.settings), ...(cfg.settings || {}) }, blocks, index: 1, location: where };
    try {
      const html = await engine.parseAndRender(fs.readFileSync(file, 'utf8'), { ...base, ...(extra || {}), section });
      return `<div id="shopify-section-${key}" class="shopify-section">${html}</div>`;
    } catch (e) { errors.push({ file: 'sections/' + type + '.liquid', message: e.message.replace(/\s+/g, ' ').slice(0, 240) }); return ''; }
  };
  let cur = {};
  base.__section = (type, cfg, key, where) => sectionHtml(type, statics[key] || cfg, key, where, cur);
  base.__group = async (name) => {
    const f = path.join(dir, 'sections', name + '.json');
    if (!fs.existsSync(f)) return '';
    try {
      const g = readJsonc(f);
      let html = '';
      for (const key of g.order || Object.keys(g.sections || {})) html += await sectionHtml(g.sections[key].type, g.sections[key], key, name, cur);
      return html;
    } catch (e) { errors.push({ file: 'sections/' + name + '.json', message: e.message.slice(0, 240) }); return ''; }
  };
  const pages = [];
  const layout = path.join(dir, 'layout', 'theme.liquid');
  const p0 = data.products[0];
  for (const name of PREVIEW) {
    const tf = path.join(dir, 'templates', name + '.json');
    if (!fs.existsSync(tf)) continue;
    cur = {
      template: { name, suffix: null, directory: null }, request: { page_type: name, locale: { iso_code: lang, primary: true, root_url: '/' }, design_mode: false, visual_preview_mode: false, path: '/', host: 'example.myshopify.com', origin: 'https://example.myshopify.com' },
      page_title: name === 'index' ? data.shop.name : name === 'product' ? p0.title : name === 'collection' ? data.col.title : data.shop.name, page_description: '',
      product: name === 'product' ? p0 : null, collection: ['collection', 'product'].includes(name) ? data.col : null,
      page: name === 'page' ? { title: (opts.pages && opts.pages[1] && opts.pages[1].name) || 'Страница', content: '<p>Текст страницы из админки Shopify.</p>', handle: 'page', url: 'page.html' } : null
    };
    try {
      const tpl = readJsonc(tf);
      let body = '';
      for (const key of tpl.order || Object.keys(tpl.sections || {})) if (tpl.sections[key]) body += await sectionHtml(tpl.sections[key].type, tpl.sections[key], key, 'template', cur);
      let html = body;
      if (tpl.layout !== false && fs.existsSync(layout)) {
        try { html = await engine.parseAndRender(fs.readFileSync(layout, 'utf8'), { ...base, ...cur, content_for_layout: body }); } catch (e) { errors.push({ file: 'layout/theme.liquid', message: e.message.replace(/\s+/g, ' ').slice(0, 240) }); html = `<!doctype html><html><body>${body}</body></html>`; }
      }
      const out = path.join(outDir, name + '.html');
      fs.writeFileSync(out, html, 'utf8');
      pages.push({ name, file: out });
    } catch (e) { errors.push({ file: 'templates/' + name + '.json', message: e.message.slice(0, 240) }); }
  }
  // одинаковые ошибки одной секции — одной строкой
  const seen = new Set();
  return { pages, errors: errors.filter((e) => { const k = e.file + e.message; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 20) };
}

module.exports = { checkTheme, previewTheme, readJsonc };
