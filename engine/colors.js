'use strict';
// Цвет: разбор, расстояние ΔE (Lab), «дефолтная ИИ-палитра», заезженные наборы,
// генерация и вариации палитр — чтобы агенты не повторяли цвета ИИ по умолчанию и развивали своё чувство цвета.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function hexOf(c) {
  if (!c) return null;
  const s = String(c).trim();
  let m = /^#?([0-9a-f]{6})$/i.exec(s);
  if (m) return '#' + m[1].toUpperCase();
  m = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s);
  if (m) return ('#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toUpperCase();
  m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(s);
  if (m) return '#' + [m[1], m[2], m[3]].map((x) => clamp(+x, 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  return null;
}
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function lab(h) {
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const [r, g, b] = rgb(h).map(lin);
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047), y = f(r * 0.2126 + g * 0.7152 + b * 0.0722), z = f((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const dE = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
function hsl(h) {
  const [r, g, b] = rgb(h).map((v) => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [hh * 60, s, l];
}
function fromHsl(h, s, l) {
  h = ((h % 360) + 360) % 360; s = clamp(s, 0, 1); l = clamp(l, 0, 1);
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}
function luminance(h) { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const HUE = [[15, 'красный'], [40, 'оранжевый'], [62, 'жёлтый'], [85, 'оливковый'], [150, 'зелёный'], [185, 'бирюзовый'], [215, 'голубой'], [250, 'синий'], [285, 'фиолетовый'], [325, 'сливовый'], [350, 'розовый'], [361, 'красный']];
const hueName = (h) => (HUE.find(([x]) => h < x) || HUE[0])[1];

// Цвета, которые ИИ ставит по умолчанию: Tailwind, Bootstrap, Material, «blurple»
const AI = [
  ['#6366F1', 'индиго Tailwind'], ['#4F46E5', 'индиго Tailwind'], ['#818CF8', 'индиго Tailwind'], ['#4338CA', 'индиго Tailwind'],
  ['#8B5CF6', 'фиолетовый Tailwind'], ['#7C3AED', 'фиолетовый Tailwind'], ['#A78BFA', 'фиолетовый Tailwind'], ['#A855F7', 'пурпурный Tailwind'], ['#9333EA', 'пурпурный Tailwind'],
  ['#3B82F6', 'синий Tailwind'], ['#2563EB', 'синий Tailwind'], ['#60A5FA', 'синий Tailwind'], ['#0EA5E9', 'голубой Tailwind'], ['#06B6D4', 'циан Tailwind'],
  ['#10B981', 'изумрудный Tailwind'], ['#059669', 'изумрудный Tailwind'], ['#14B8A6', 'бирюзовый Tailwind'], ['#22C55E', 'зелёный Tailwind'],
  ['#EC4899', 'розовый Tailwind'], ['#DB2777', 'розовый Tailwind'], ['#F43F5E', 'малиновый Tailwind'], ['#D946EF', 'фуксия Tailwind'],
  ['#F59E0B', 'янтарный Tailwind'], ['#F97316', 'оранжевый Tailwind'], ['#EF4444', 'красный Tailwind'],
  ['#0D6EFD', 'синий Bootstrap'], ['#6200EE', 'фиолетовый Material'], ['#3F51B5', 'индиго Material'], ['#5865F2', '«blurple»']
];
// Серые шкалы Tailwind (slate, gray, zinc) — узнаются, когда их три и больше
const AI_GRAY = ['#F8FAFC', '#F1F5F9', '#E2E8F0', '#CBD5E1', '#94A3B8', '#64748B', '#475569', '#334155', '#1E293B', '#0F172A', '#020617',
  '#F9FAFB', '#F3F4F6', '#E5E7EB', '#D1D5DB', '#9CA3AF', '#6B7280', '#4B5563', '#374151', '#1F2937', '#111827', '#030712',
  '#F4F4F5', '#E4E4E7', '#D4D4D8', '#A1A1AA', '#71717A', '#52525B', '#3F3F46', '#27272A', '#18181B', '#09090B'];
const CLASSIC_LIKES = 40000; // палитры coolors с таким числом лайков — «хиты», ИИ их выучил

const nearAi = (h) => { let best = null; for (const [x, name] of AI) { const d = dE(h, x); if (d < 7 && (!best || d < best.d)) best = { hex: h, near: x, name, d }; } return best; };

// Проверка цветов макета: colors — [{ hex, share }] (доля в %), classics — заезженные наборы [{ name, colors }]
function aiCheck(colors, classics = []) {
  const list = (colors || []).map((c) => ({ hex: hexOf(c.hex || c), share: c.share == null ? 100 : c.share })).filter((c) => c.hex);
  const hits = [];
  for (const c of list) {
    const [, s] = hsl(c.hex);
    if (s < 0.25 || c.share < 0.4) continue;
    const n = nearAi(c.hex);
    if (n && !hits.some((x) => x.near === n.near)) hits.push(n);
  }
  const grays = new Set();
  for (const c of list) if (AI_GRAY.some((g) => dE(c.hex, g) < 2.6)) grays.add(c.hex);
  let classic = null;
  for (const p of classics) {
    const k = p.colors.filter((x) => list.some((c) => dE(c.hex, x) < 5)).length;
    if (k >= 3) { classic = p.name; break; }
  }
  return { hits, grays: grays.size >= 3 ? [...grays] : [], classic };
}
function aiLine(chk) {
  return [
    chk.hits.length ? 'цвета ИИ по умолчанию: ' + chk.hits.map((h) => `${h.hex} ≈ ${h.name}`).join(', ') : '',
    chk.grays.length ? `серая шкала Tailwind (${chk.grays.length} цвета)` : '',
    chk.classic ? `заезженная палитра «${chk.classic}» как есть` : ''
  ].filter(Boolean).join('; ');
}

// ---------- генерация и вариации ----------
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const SCHEMES = [['аналоговая', [0, 32, -28]], ['комплементарная', [0, 180, 24]], ['расщеплённая', [0, 150, 210]], ['триада', [0, 120, 240]], ['моно + акцент', [0, 0, 165]]];
const clean = (cols) => cols.every((c) => !nearAi(c)) && !cols.some((c) => AI_GRAY.some((g) => dE(c, g) < 2.6));

// Своя палитра из теории цвета: фон и текст с подтоном основного тона, основной, второй, акцент
// Неон (кислотный зелёный, ядовитый циан) — не отправная точка: ограничение насыщенности по Lab
const chroma = (c) => { const [, a, b] = lab(c); return Math.hypot(a, b); };
function generate() {
  for (let i = 0; i < 60; i++) {
    const base = rnd(0, 360), [scheme, off] = pick(SCHEMES), dark = Math.random() < 0.3;
    const bg = dark ? fromHsl(base + rnd(-10, 10), rnd(0.18, 0.4), rnd(0.07, 0.12)) : fromHsl(base + rnd(-10, 10), rnd(0.18, 0.45), rnd(0.93, 0.97));
    const ink = dark ? fromHsl(base, rnd(0.15, 0.3), rnd(0.9, 0.95)) : fromHsl(base, rnd(0.2, 0.4), rnd(0.1, 0.17));
    const main = fromHsl(base + off[0], rnd(0.42, 0.72), dark ? rnd(0.55, 0.68) : rnd(0.38, 0.55));
    const second = fromHsl(base + off[1], rnd(0.3, 0.55), dark ? rnd(0.3, 0.45) : rnd(0.68, 0.82));
    const accent = fromHsl(base + off[2], rnd(0.6, 0.85), dark ? rnd(0.6, 0.7) : rnd(0.5, 0.62));
    const colors = [bg, ink, main, second, accent];
    if (contrast(ink, bg) < 7 || contrast(main, bg) < 2.6 || chroma(accent) > 78 || chroma(main) > 72 || !clean(colors)) continue;
    return { name: `${scheme}, ${hueName(((base % 360) + 360) % 360)}${dark ? ', тёмная' : ''}`, colors, kind: 'generated', roles: 'фон · текст · основной · второй · акцент' };
  }
  return { name: 'тёплая бумага и терракота', colors: ['#F6EFE6', '#2A1F1A', '#B5523B', '#E8C9A8', '#2F6F6A'], kind: 'generated', roles: 'фон · текст · основной · второй · акцент' };
}
// Вариация чужой палитры: поворот тона и сдвиг температуры с сохранением светлоты — сырьё, а не копия
function vary(p) {
  for (let i = 0; i < 30; i++) {
    const turn = pick([-1, 1]) * rnd(25, 70), sat = rnd(0.85, 1.12);
    const colors = p.colors.slice(0, 6).map((c) => { const [h, s, l] = hsl(c); return fromHsl(h + turn, s * sat, l); });
    if (clean(colors)) return { name: `вариация «${p.name}» (тон ${turn > 0 ? '+' : '−'}${Math.round(Math.abs(turn))}°)`, colors, kind: 'variation', base: p.id };
  }
  return null;
}
// Три отправные точки на задачу: живая палитра из библиотеки (наши одобренные — в первую очередь), вариация хита, своя сгенерированная
function offers(store) {
  const on = (store || []).filter((p) => !p.off && (p.colors || []).length >= 3);
  const recent = (p) => (p.last ? Math.max(0, 1 - (Date.now() - p.last) / (14 * 864e5)) : 0);
  const weight = (p) => (p.source === 'наша' ? 3 : 1) / (1 + (p.used || 0) * 0.6 + recent(p) * 4) * (clean(p.colors) ? 1 : 0.15);
  const lottery = (list) => { const total = list.reduce((s, p) => s + weight(p), 0); let x = Math.random() * total; for (const p of list) { x -= weight(p); if (x <= 0) return p; } return list[0]; };
  const out = [];
  const live = on.filter((p) => !p.cliche && (p.likes || 0) < CLASSIC_LIKES);
  if (live.length) { const p = lottery(live); out.push({ id: p.id, name: p.name, colors: p.colors.slice(0, 6), kind: p.source === 'наша' ? 'approved' : 'library' }); }
  const bases = on.filter((p) => !out.some((o) => o.id === p.id));
  for (let i = 0; i < 4 && out.length < 2 && bases.length; i++) { const v = vary(lottery(bases)); if (v) out.push(v); }
  while (out.length < 3) out.push(generate());
  return out;
}
const KIND = { approved: 'наша одобренная', library: 'из библиотеки', variation: 'вариация хита coolors', generated: 'сгенерирована офисом' };

module.exports = { hexOf, lab, dE, hsl, fromHsl, contrast, hueName, AI, AI_GRAY, CLASSIC_LIKES, nearAi, aiCheck, aiLine, generate, vary, offers, KIND, clean };
