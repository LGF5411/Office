'use strict';
const fs = require('fs');
const path = require('path');

const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', õ: 'o', ä: 'a', ö: 'o', ü: 'u', š: 's', ž: 'z' };

function slug(text, max = 40) {
  const s = String(text || '').toLowerCase().split('').map((c) => (TR[c] !== undefined ? TR[c] : c)).join('')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return (s || 'zadacha').slice(0, max).replace(/-+$/, '');
}

function ensureDir(dir) { fs.mkdirSync(dir, { recursive: true }); return dir; }

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; }
}

function writeJson(file, data) {
  ensureDir(path.dirname(file));
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return t.getUTCFullYear() + '-W' + String(Math.ceil(((t - y0) / 86400000 + 1) / 7)).padStart(2, '0');
}

const hhmm = (d = new Date()) => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
const stamp = (d = new Date()) => d.toISOString().slice(0, 10) + '-' + hhmm(d).replace(':', '');
const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function inside(child, parent) {
  const r = path.relative(path.resolve(parent), path.resolve(child));
  return r === '' || (!r.startsWith('..') && !path.isAbsolute(r));
}

function copyInto(src, dir) {
  ensureDir(dir);
  let name = path.basename(src), dest = path.join(dir, name), i = 1;
  while (fs.existsSync(dest)) { const ext = path.extname(name); dest = path.join(dir, path.basename(name, ext) + '-' + (i++) + ext); }
  fs.copyFileSync(src, dest);
  return dest;
}

module.exports = { slug, ensureDir, readJson, writeJson, isoWeek, hhmm, stamp, uid, inside, copyInto };
