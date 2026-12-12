'use strict';
// Связь с Claude через Claude Agent SDK. Каждый агент — отдельный запуск встроенного claude.exe.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { inside } = require('./util');

const MODELS = {
  fable: { id: 'claude-fable-5-2', name: 'Fable 5.2' },
  opus: { id: 'claude-opus-5-5', name: 'Opus 5.5' },
  sonnet: { id: 'claude-sonnet-5-5', name: 'Sonnet 5.5' },
  haiku: { id: 'claude-haiku-5-5', name: 'Haiku 5.5' }
};

class OfficeError extends Error {
  constructor(code, message, extra) { super(message); this.code = code; Object.assign(this, extra); }
}

let sdkP = null, zodP = null;
const sdk = () => (sdkP ||= import('@anthropic-ai/claude-agent-sdk'));
const zod = () => (zodP ||= import('zod'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let appVersion = '0';

function binaryPath() {
  const name = `@anthropic-ai/claude-agent-sdk-${process.platform}-${process.arch}/claude${process.platform === 'win32' ? '.exe' : ''}`;
  try {
    const p = require.resolve(name).replace(/app\.asar(?=[\\/])/, 'app.asar.unpacked');
    return fs.existsSync(p) ? p : null;
  } catch (e) { return null; }
}

function buildEnv(key) {
  const env = { ...process.env, CLAUDE_AGENT_SDK_CLIENT_APP: 'agent-office/' + appVersion, DISABLE_AUTOUPDATER: '1' };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.NODE_OPTIONS;
  if (key) {
    if (/^sk-ant-oat/i.test(key)) { env.CLAUDE_CODE_OAUTH_TOKEN = key; delete env.ANTHROPIC_API_KEY; } else env.ANTHROPIC_API_KEY = key;
  }
  return env;
}

function classify(msg) {
  const s = String(msg || '');
  if (/not logged in|\/login|invalid api key|authentication|unauthori[sz]ed|\b401\b|oauth token|credit balance/i.test(s)) return new OfficeError('auth', 'Claude не подключён: войди в настройках');
  if (/usage limit|rate.?limit|\b429\b|limit (?:reached|exceeded)|overloaded|\b529\b/i.test(s)) {
    const m = /\|(\d{10})\b/.exec(s);
    return new OfficeError('limit', 'Лимит Claude исчерпан', { until: m ? +m[1] * 1000 : Date.now() + 30 * 60000 });
  }
  if (/model.{0,60}(not.{0,12}(found|available|supported|exist)|invalid|access)/i.test(s)) return new OfficeError('model', 'Модель недоступна на твоём плане');
  if (/no conversation found|session.{0,30}not found/i.test(s)) return new OfficeError('nosession', 'Прошлая беседа агента не нашлась');
  if (/max(?:imum)?\b.{0,20}turns/i.test(s)) return new OfficeError('turns', 'Агент упёрся в лимит шагов. «Попробовать снова» даст ему вдвое больше шагов.');
  if (/max(?:imum)?\b.{0,12}budget/i.test(s)) {
    return new OfficeError('budget', 'Шаг упёрся в свой потолок расхода — это страховка от зависшего агента, денег она не тратит. «Попробовать снова» поднимет потолок для этой задачи вдвое.');
  }
  return new OfficeError('error', s.replace(/\s+/g, ' ').trim().slice(0, 300) || 'Ошибка Claude');
}

// Песочница: читать — папка задачи и библиотека, писать — только разрешённые папки.
function sandbox({ cwd, read = [], write = [] }) {
  const abs = (p) => path.resolve(cwd, String(p));
  const ok = (p, dirs) => dirs.some((d) => inside(abs(p), d));
  const allow = (input) => ({ behavior: 'allow', updatedInput: input });
  const deny = (message) => ({ behavior: 'deny', message });
  const FILE_READ = ['Read', 'Glob', 'Grep', 'LS'];
  const FILE_WRITE = ['Write', 'Edit', 'MultiEdit', 'NotebookEdit'];
  return async (name, input = {}) => {
    const p = input.file_path ?? input.path ?? input.notebook_path;
    if (FILE_READ.includes(name)) {
      const pat = name === 'Glob' && input.pattern && path.isAbsolute(String(input.pattern)) ? String(input.pattern).split(/[*?[{]/)[0] : null;
      if ((p == null || ok(p, [cwd, ...read, ...write])) && (pat == null || ok(pat, [cwd, ...read, ...write]))) return allow(input);
      return deny('Читать можно только папку задачи и библиотеку офиса.');
    }
    if (FILE_WRITE.includes(name)) {
      if (p != null && ok(p, write)) return allow(input);
      return deny('Писать можно только в папку out этой задачи.');
    }
    if (/^(Bash|PowerShell|WebFetch|WebSearch|Task|Agent|KillShell|BashOutput)$/.test(name)) return deny('Этот инструмент в офисе закрыт.');
    return allow(input); // свои инструменты офиса и служебные (структурный ответ)
  };
}

function describeTool(name, input) {
  const base = (p) => path.basename(String(p || ''));
  const f = input.file_path || input.path || '';
  switch (name) {
    case 'Read': return /\.(png|jpe?g|webp|gif)$/i.test(f) ? 'смотрит ' + base(f) : 'читает ' + base(f);
    case 'Write': return 'пишет ' + base(f);
    case 'Edit': case 'MultiEdit': return 'правит ' + base(f);
    case 'Glob': case 'Grep': return 'ищет файлы';
    case 'mcp__office__render': return 'смотрит рендер ' + base(input.file);
    case 'mcp__office__library_search': return 'ищет в библиотеке: ' + String(input.query || '').slice(0, 40);
    case 'mcp__office__request_files': return 'просит файлы с ПК';
    default: return 'думает';
  }
}

async function run(o) {
  const { query } = await sdk();
  if (o.signal && o.signal.aborted) throw new OfficeError('abort', 'Остановлено');
  const ac = new AbortController();
  const onAbort = () => ac.abort();
  if (o.signal) o.signal.addEventListener('abort', onAbort, { once: true });

  let finish;
  const done = new Promise((r) => { finish = r; });
  const prompt = o.images && o.images.length
    ? (async function* () {
      yield {
        type: 'user', parent_tool_use_id: null,
        message: { role: 'user', content: [{ type: 'text', text: o.prompt }, ...o.images.map((im) => ({ type: 'image', source: { type: 'base64', media_type: im.type || 'image/jpeg', data: im.data } }))] }
      };
      await done;
    })()
    : o.prompt;

  let tail = '';
  const options = {
    cwd: o.cwd,
    model: (MODELS[o.model] || MODELS.sonnet).id,
    fallbackModel: o.model === 'fable' ? MODELS.opus.id : undefined,
    systemPrompt: o.system,
    tools: o.tools || [],
    disallowedTools: ['Bash', 'WebFetch', 'WebSearch', 'Task', 'NotebookEdit'],
    permissionMode: 'default',
    canUseTool: sandbox({ cwd: o.cwd, read: o.read, write: o.write }),
    settingSources: [],
    persistSession: !!(o.keep || o.resume),
    resume: o.resume || undefined,
    forkSession: o.resume && o.fork ? true : undefined,
    additionalDirectories: o.read && o.read.length ? o.read : undefined,
    mcpServers: o.mcp ? { office: o.mcp } : undefined,
    outputFormat: o.schema ? { type: 'json_schema', schema: o.schema } : undefined,
    maxTurns: o.maxTurns || 30,
    maxBudgetUsd: o.maxUsd || undefined,
    abortController: ac,
    env: buildEnv(o.key),
    pathToClaudeCodeExecutable: binaryPath() || undefined,
    stderr: (d) => { tail = (tail + d).slice(-3000); }
  };

  let result = null, model = options.model, lastText = '', sid = null;
  try {
    for await (const m of query({ prompt, options })) {
      if (m.session_id) sid = m.session_id;
      if (m.type === 'system' && m.subtype === 'init') model = m.model || model;
      else if (m.type === 'rate_limit_event' && o.onEvent) o.onEvent({ kind: 'limit', info: m.rate_limit_info || {} });
      else if (m.type === 'assistant') {
        for (const b of (m.message && m.message.content) || []) {
          if (b.type === 'text' && b.text && b.text.trim()) { lastText = b.text; if (o.onEvent) o.onEvent({ kind: 'text', text: b.text }); }
          else if (b.type === 'tool_use' && o.onEvent) o.onEvent({ kind: 'tool', text: describeTool(b.name, b.input || {}) });
        }
      } else if (m.type === 'result') { result = m; finish(); }
    }
  } catch (e) {
    if (ac.signal.aborted) throw Object.assign(new OfficeError('abort', 'Остановлено'), { sessionId: sid });
    throw Object.assign(classify((e && e.message) + '\n' + tail), { sessionId: sid });
  } finally {
    finish();
    if (o.signal) o.signal.removeEventListener('abort', onAbort);
  }
  if (ac.signal.aborted) throw new OfficeError('abort', 'Остановлено');
  if (!result) throw classify('Claude не вернул результат. ' + tail);

  const us = result.usage || {};
  const usage = { input: us.input_tokens || 0, output: us.output_tokens || 0, cacheWrite: us.cache_creation_input_tokens || 0, cacheRead: us.cache_read_input_tokens || 0 };
  const out = {
    text: (typeof result.result === 'string' && result.result) || lastText || '',
    structured: result.structured_output == null ? null : result.structured_output,
    usage, weighted: usage.input + usage.output + usage.cacheWrite + Math.round(usage.cacheRead / 10),
    cost: result.total_cost_usd || 0, model, turns: result.num_turns || 0, sessionId: sid
  };
  if (result.subtype !== 'success' || result.is_error) {
    const err = classify([result.subtype, result.result, ...(result.errors || [])].filter(Boolean).join(' '));
    err.partial = out;
    throw err;
  }
  return out;
}

// Лимиты подписки Claude (5 часов и неделя) — без траты токенов. API в SDK пока экспериментальный.
const USAGE_FN = ['usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET', 'getUsage'];
function limitsFrom(u) {
  const r = u && u.rate_limits;
  if (!r) return null;
  const pick = (w) => (w && w.utilization != null ? { pct: Math.round((w.utilization_precise != null ? w.utilization_precise : w.utilization) * 10) / 10, resetsAt: w.resets_at ? Date.parse(w.resets_at) : null } : null);
  const out = { week: pick(r.seven_day), session: pick(r.five_hour), at: Date.now() };
  return out.week || out.session ? out : null;
}
async function readLimits(q) {
  const name = USAGE_FN.find((n) => typeof q[n] === 'function');
  if (!name) return null;
  try { return limitsFrom(await Promise.race([q[name]({ skipBehaviors: true }), sleep(20000).then(() => null)])); } catch (e) { return null; }
}

// Проверка входа без траты токенов: спрашиваем у Claude Code данные аккаунта и лимиты.
async function check(key) {
  const { query } = await sdk();
  const ac = new AbortController();
  let release;
  const hold = new Promise((r) => { release = r; });
  const q = query({
    prompt: (async function* () { await hold; })(),
    options: { abortController: ac, env: buildEnv(key), pathToClaudeCodeExecutable: binaryPath() || undefined, settingSources: [], persistSession: false, tools: [], permissionMode: 'default', cwd: os.tmpdir() }
  });
  const drain = (async () => { try { for await (const m of q) { void m; } } catch (e) { /* закрыли сами */ } })();
  try {
    const info = await Promise.race([q.accountInfo(), sleep(30000).then(() => { throw new Error('Claude не отвечает'); })]);
    const src = (info && (info.apiKeySource !== 'none' && info.apiKeySource)) || (info && info.tokenSource !== 'none' && info.tokenSource) || '';
    const ok = !!(info && (info.email || src));
    return { ok, email: (info && info.email) || '', plan: (info && info.subscriptionType) || '', source: src || (info && info.email ? 'claude.ai' : ''), limits: ok ? await readLimits(q) : null };
  } catch (e) {
    const err = classify(e && e.message);
    return { ok: false, error: err.code === 'auth' ? '' : err.message };
  } finally {
    release();
    ac.abort();
    await Promise.race([drain, sleep(2000)]);
  }
}

async function limits(key) {
  const { query } = await sdk();
  const ac = new AbortController();
  let release;
  const hold = new Promise((r) => { release = r; });
  const q = query({ prompt: (async function* () { await hold; })(), options: { abortController: ac, env: buildEnv(key), pathToClaudeCodeExecutable: binaryPath() || undefined, settingSources: [], persistSession: false, tools: [], permissionMode: 'default', cwd: os.tmpdir() } });
  const drain = (async () => { try { for await (const m of q) { void m; } } catch (e) { /* закрыли сами */ } })();
  try { return await readLimits(q); } finally { release(); ac.abort(); await Promise.race([drain, sleep(2000)]); }
}

function openLogin(cwd) {
  const bin = binaryPath();
  if (!bin) throw new Error('Не найден встроенный Claude — переустанови программу');
  const env = buildEnv('');
  if (process.platform === 'win32') {
    spawn('cmd.exe', ['/d', '/s', '/c', `"start "Claude" "${bin}""`], { cwd, env, detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).unref();
  } else {
    const c = spawn('x-terminal-emulator', ['-e', bin], { cwd, env, detached: true, stdio: 'ignore' });
    c.on('error', () => {});
    c.unref();
  }
}

// Свои инструменты офиса для агентов: defs(z) → [[имя, описание, схема, обработчик], …]
async function mcpServer(defs) {
  const s = await sdk();
  const { z } = await zod();
  return s.createSdkMcpServer({
    name: 'office', version: '1.0.0', alwaysLoad: true, timeout: 40 * 60000,
    tools: defs(z).map(([name, desc, shape, handler]) => s.tool(name, desc, shape, handler))
  });
}

// Беседы агентов лежат в ~/.claude/projects/<папка>/<id>.jsonl. После сдачи задачи удаляем свои — только по точному id
function removeSessions(ids) {
  const base = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');
  const list = [...new Set(ids || [])].filter((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id)));
  if (!list.length || !fs.existsSync(base)) return 0;
  let n = 0;
  for (const d of fs.readdirSync(base)) {
    for (const id of list) {
      const f = path.join(base, d, id + '.jsonl');
      try { if (fs.existsSync(f)) { fs.unlinkSync(f); n++; } } catch (e) { /* занято — не страшно */ }
      const dir = path.join(base, d, id);
      try { if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* не страшно */ }
    }
  }
  return n;
}

module.exports = {
  removeSessions,
  MODELS, OfficeError, run, check, limits, limitsFrom, openLogin, mcpServer, binaryPath, classify, sandbox, describeTool,
  setVersion(v) { appVersion = v; }
};
