// Combined Agent Health Record: the Phase 2 tool layers of four models side by side behind one MCP endpoint.
//   opus/   Claude Opus 5.5  (updated-glassbox-opus)
//   neon/   Gemini 4 Neon    (updated-glassbox-neon)
//   astra/  GPT 6.2 Astra    (updated-glassbox-astra)
//   fable/  Claude Fable 5.2 (updated-glassbox-fable)
// Each build's code is unchanged apart from relative import paths. This file only routes: the agent sees one
// MCP server whose tool list is the curated union in selection.json; each call goes to the build that owns the tool.
//
//   POST /agent-native/mcp?branch=<sandbox>   combined MCP (JSON-RPC 2.0, JSON or SSE response)
//   GET  /agent-native/info                   what is exposed, from which build, and what each tool absorbed
//   /agent-native/_b/<build>/...              internal only (loopback + per-process key): one build's own routes
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mountAgentNative } from './opus/index.mjs';
import { createAgentNative as createNeon } from './neon/index.mjs';
import { handleAgent as astraHandle } from './astra/index.mjs';
import { agentNative as fableAgent } from './fable/index.mjs';
import { COMBINED } from './combined-tools.mjs';

const SELECTION = JSON.parse(readFileSync(new URL('./selection.json', import.meta.url), 'utf8'));
export const BUILDS = ['opus', 'neon', 'astra', 'fable'];
const KEY = randomBytes(24).toString('hex');
const PROTOCOL = '2025-06-18';
const textResult = (obj, isError = false) => ({ ...(isError ? { isError: true } : {}), content: [{ type: 'text', text: JSON.stringify(obj) }] });
const MODEL = { opus: 'Claude Opus 5.5', neon: 'Gemini 4 Neon', astra: 'GPT 6.2 Astra', fable: 'Claude Fable 5.2' };
const META = []; // only tools the models built are listed
const META_NAMES = new Set(META.map((m) => m.name));
const exposedName = (build, name) => SELECTION.rename?.[`${build}:${name}`] || name.replace(/[^A-Za-z0-9_-]/g, '_');

export function createCombined(deps) {
  const { store, fhir, routeApi, send } = deps;
  const opus = mountAgentNative({ store, fhir, routeApi });
  const neon = createNeon(deps);
  const fable = fableAgent(store);
  const handlers = {
    opus: (req, res, url, cors, ctx) => opus.handle(req, res, url, ctx, cors),
    neon: async (req, res, url, cors) => { const out = await neon.handle(req, url); return send(res, out.status, out.body, { ...cors, ...(out.headers || {}) }); },
    astra: (req, res, url, cors, ctx) => astraHandle(req, res, url, cors, { store, ctx, routeApi, slideRoutes: deps.slideRoutes, allowed: deps.allowed, publicOrigins: deps.publicOrigins }),
    fable: (req, res, url, cors) => fable.handle(req, res, url, cors),
  };

  // ---------- loopback calls to one build ----------
  const sessions = new Map(); // `${frontSession}|${build}` -> build session id
  function fwdHeaders(req) {
    const h = {};
    for (const [k, v] of Object.entries(req.headers)) if (!['host', 'content-length', 'mcp-session-id', 'accept', 'content-type', 'connection', 'transfer-encoding'].includes(k)) h[k] = v;
    return { ...h, 'x-combined-key': KEY, accept: 'application/json, text/event-stream', 'content-type': 'application/json' };
  }
  const base = (req, build, rest, branch) => `http://127.0.0.1:${req.socket.localPort}/agent-native/_b/${build}/${rest}${branch ? `?branch=${encodeURIComponent(branch)}` : ''}`;
  async function rpc(req, build, branch, sid, method, params, id = 1) {
    const h = { ...fwdHeaders(req), ...(sid ? { 'mcp-session-id': sid } : {}), 'mcp-protocol-version': PROTOCOL };
    const r = await fetch(base(req, build, 'mcp', branch), { method: 'POST', headers: h, body: JSON.stringify({ jsonrpc: '2.0', ...(id == null ? {} : { id }), method, ...(params ? { params } : {}) }) });
    const text = await r.text();
    const newSid = r.headers.get('mcp-session-id');
    if (id == null) return { sid: newSid };
    const data = text.includes('data:') ? text.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).filter(Boolean).pop() : text;
    let msg; try { msg = JSON.parse(data); } catch { msg = { error: { code: -32603, message: `${build} returned HTTP ${r.status}: ${text.slice(0, 300)}` } }; }
    return { msg, sid: newSid };
  }
  async function session(req, build, branch, front) {
    const k = `${front}|${build}|${branch}`;
    if (sessions.has(k)) return sessions.get(k);
    const init = await rpc(req, build, branch, null, 'initialize', { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'agent-health-record-combined', version: '1.0.0' } });
    const sid = init.sid || null;
    await rpc(req, build, branch, sid, 'notifications/initialized', undefined, null);
    sessions.set(k, sid);
    return sid;
  }

  // ---------- the curated union ----------
  let catalog = null; // exposed name -> { build, name, tool }
  async function loadCatalog(req, branch) {
    if (catalog) return catalog;
    const all = {};
    for (const b of BUILDS) {
      const sid = await session(req, b, branch, 'catalog');
      const { msg } = await rpc(req, b, branch, sid, 'tools/list', {});
      if (!msg.result) throw new Error(`${b} tools/list failed: ${JSON.stringify(msg.error || msg).slice(0, 300)}`);
      for (const t of msg.result.tools) all[`${b}:${t.name}`] = { build: b, name: t.name, tool: t };
    }
    const exposeAll = process.env.AHR_EXPOSE === 'all'; // 'all': every tool of every build on its own (tests only)
    const groups = exposeAll
      ? Object.keys(all).map((k) => ({ name: exposedName(all[k].build, all[k].name), default: all[k].build, variants: { [all[k].build]: k } }))
      : SELECTION.groups;
    for (const g of groups) if (g.combined && (!COMBINED[g.name] || JSON.stringify([...g.parts].sort()) !== JSON.stringify([...COMBINED[g.name].parts].sort()))) throw new Error(`combined tool ${g.name}: selection.json parts differ from combined-tools.mjs`);
    const missing = groups.flatMap((g) => g.combined ? g.parts : Object.values(g.variants)).filter((k) => !all[k]);
    if (missing.length) throw new Error(`selection.json names tools no build has: ${missing.join(', ')}`);
    const POINT = Object.entries(SELECTION.pointers || {});
    const repoint = (txt) => POINT.reduce((t, [from, to]) => t.replace(new RegExp(`(?<![A-Za-z_.])${from}(?![A-Za-z_])`, 'g'), to), txt);
    const clean = (sch) => { const x = structuredClone(sch || { type: 'object', properties: {} }); if (x.properties) delete x.properties.branch; if (Array.isArray(x.required)) x.required = x.required.filter((r) => r !== 'branch'); return x; };
    const argList = (sch) => Object.keys(sch.properties || {}).filter((p) => !['budget', 'reason'].includes(p)).map((p) => (sch.required || []).includes(p) ? `${p}*` : p).join(', ');
    const out = {};
    for (const g of groups) {
      let name = g.name; if (out[name] && exposeAll) name = `${name}__${g.default}`;
      if (out[name] || META_NAMES.has(name)) throw new Error(`two tools would both be called ${name}`);
      if (g.combined) {
        const C = COMBINED[name]; const absorbed = g.parts.flatMap((k) => SELECTION.absorbs?.[k] || []);
        out[name] = { combined: C, parts: g.parts, variants: {}, absorbed, tool: { name, title: name, description: repoint(C.description + (absorbed.length ? ` (Also covers: ${absorbed.join(', ')}.)` : '')), inputSchema: C.inputSchema } };
        continue;
      }
      const variants = {};
      for (const [v, k] of Object.entries(g.variants)) variants[v] = { key: k, build: all[k].build, name: all[k].name, tool: all[k].tool, schema: clean(all[k].tool.inputSchema) };
      const d = variants[g.default]; const others = Object.entries(variants).filter(([v]) => v !== g.default);
      const absorbed = Object.values(g.variants).flatMap((k) => SELECTION.absorbs?.[k] || []);
      let schema = d.schema; let description = d.tool.description || d.tool.title || '';
      if (absorbed.length) description += ` (Also covers: ${absorbed.join(', ')}.)`;
      if (others.length) {
        const props = { variant: { type: 'string', enum: Object.keys(variants), description: `Which version runs. Default "${g.default}". The others are listed in the description, each with its own arguments.` } };
        for (const v of Object.values(variants)) for (const [p, def] of Object.entries(v.schema.properties || {})) if (!(p in props)) props[p] = def;
        schema = { type: 'object', properties: props, required: [] };
        description += `\n\nDefault (${MODEL[d.build]}) arguments: ${argList(d.schema)}.\nOther versions, chosen with "variant" (* = required for that version):` + others.map(([v, x]) => `\n- "${v}": ${MODEL[x.build]}'s ${x.name}. ${String(x.tool.description || x.tool.title || '').replace(/\s+/g, ' ').slice(0, 260)} Arguments: ${argList(x.schema)}.`).join('');
      }
      description = repoint(description); schema = JSON.parse(repoint(JSON.stringify(schema)));
      out[name] = { default: g.default, variants, absorbed, tool: { name, title: d.tool.title, description, inputSchema: schema, ...(d.tool.annotations && !others.length ? { annotations: d.tool.annotations } : {}) } };
    }
    catalog = { all, out };
    return catalog;
  }


  async function rawCall(req, branch, front, c, key, argsIn, id) {
    const e = c.all[key]; const args = { ...argsIn };
    if (e.tool.inputSchema?.properties?.branch && branch) args.branch = branch;
    const sid = await session(req, e.build, branch, front);
    let r = await rpc(req, e.build, branch, sid, 'tools/call', { name: e.name, arguments: args }, id ?? 1);
    if (r.msg.error && /session/i.test(r.msg.error.message || '')) { sessions.delete(`${front}|${e.build}|${branch}`); r = await rpc(req, e.build, branch, await session(req, e.build, branch, front), 'tools/call', { name: e.name, arguments: args }, id ?? 1); }
    return r.msg;
  }
  const parsed = (msg) => {
    if (msg.error) return { error: msg.error.message };
    const text = (msg.result?.content || []).filter((x) => x.type === 'text').map((x) => x.text).join('\n');
    let v; try { v = JSON.parse(text); } catch { v = { text }; }
    return msg.result?.isError ? { error: v?.error || v, ...(typeof v === 'object' ? v : {}) } : v;
  };

  async function callTool(req, branch, front, c, name, argsIn, id) {
    const g = c.out[name];
    if (g.combined) {
      const args = { ...argsIn }; delete args.branch;
      try {
        const out = await g.combined.run(async (key, a) => parsed(await rawCall(req, branch, front, c, key, a, id)), args);
        return { jsonrpc: '2.0', result: textResult({ tool: name, combines: g.parts, ...out }) };
      } catch (err) { return { jsonrpc: '2.0', result: textResult({ error: String(err.message || err) }, true) }; }
    }
    const v = argsIn.variant ?? g.default; const e = g.variants[v];
    if (!e) return { result: textResult({ error: `${name} has no variant "${v}"`, variants: Object.keys(g.variants) }, true) };
    const args = { ...argsIn }; delete args.branch; delete args.variant;
    if (e.tool.inputSchema?.properties?.branch && branch) args.branch = branch;
    const sid = await session(req, e.build, branch, front);
    let r = await rpc(req, e.build, branch, sid, 'tools/call', { name: e.name, arguments: args }, id ?? 1);
    if (r.msg.error && /session/i.test(r.msg.error.message || '')) { sessions.delete(`${front}|${e.build}|${branch}`); r = await rpc(req, e.build, branch, await session(req, e.build, branch, front), 'tools/call', { name: e.name, arguments: args }, id ?? 1); }
    return r.msg;
  }

  // ---------- combined MCP ----------
  async function mcp(req, res, url, cors) {
    const reply = (status, body, extra = {}) => send(res, status, body, { ...cors, 'Content-Type': 'application/json', ...extra });
    if (req.method !== 'POST') return reply(405, { error: 'POST JSON-RPC 2.0 to this endpoint' });
    let msg; try { msg = JSON.parse(await readBody(req)); } catch { return reply(400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
    const branch = url.searchParams.get('branch') || url.searchParams.get('_branch') || '';
    const front = req.headers['mcp-session-id'] || randomUUID();
    const ok = (result) => reply(200, { jsonrpc: '2.0', id: msg.id, result }, { 'mcp-session-id': front });
    const fail = (code, message) => reply(200, { jsonrpc: '2.0', id: msg.id, error: { code, message } }, { 'mcp-session-id': front });
    if (msg.id === undefined || msg.id === null) return send(res, 202, '', { ...cors, 'mcp-session-id': front });
    try {
      if (msg.method === 'initialize') return ok({ protocolVersion: PROTOCOL_VERSIONS.includes(msg.params?.protocolVersion) ? msg.params.protocolVersion : PROTOCOL, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'agent-health-record', version: '1.0.0' }, instructions: 'Agent Health Record: the combined tool layers of four models. Pass ?branch=<your sandbox> on this URL; every read and write stays on that branch.' });
      if (msg.method === 'ping') return ok({});
      if (msg.method === 'tools/list') { const c = await loadCatalog(req, branch); return ok({ tools: [...Object.values(c.out).map((e) => e.tool), ...META] }); }
      if (msg.method === 'tools/call') {
        const c = await loadCatalog(req, branch);
        const name = msg.params?.name; const args = msg.params?.arguments || {};
        if (!c.out[name]) return ok(textResult({ error: `Unknown tool ${name}`, hint: 'tools/list shows the tools of this server' }, true));
        const r = await callTool(req, branch, front, c, name, args, msg.id);
        return reply(200, { ...r, id: msg.id }, { 'mcp-session-id': front });
      }
      if (msg.method === 'resources/list') return ok({ resources: [] });
      if (msg.method === 'prompts/list') return ok({ prompts: [] });
      return fail(-32601, `Method not found: ${msg.method}`);
    } catch (err) { return fail(-32603, String(err.message || err)); }
  }

  async function info(req, res, url, cors) {
    const branch = url.searchParams.get('branch') || '';
    const c = await loadCatalog(req, branch);
    const tools = Object.entries(c.out).map(([name, e]) => e.combined ? ({ name, combines: e.parts, absorbs: e.absorbed }) : ({ name, default: e.default, variants: Object.fromEntries(Object.entries(e.variants).map(([v, x]) => [v, `${x.build}:${x.name}`])), absorbs: e.absorbed }));
    const inside = tools.flatMap((t) => t.combines || Object.values(t.variants));
    const byBuild = Object.fromEntries(BUILDS.map((b) => [b, { built: Object.values(c.all).filter((x) => x.build === b).length, reachable: inside.filter((k) => k.startsWith(b + ':')).length }]));
    return send(res, 200, { name: 'Agent Health Record v2', mcp: '/agent-native/mcp?branch=<sandbox>', toolCount: tools.length + META.length, mergedTools: tools.length, toolsInside: inside.length, builds: byBuild, combinedTools: META.map((m) => m.name), tools, coverage: SELECTION.coverage || {}, dropped: SELECTION.dropped || {} }, { ...cors, 'Content-Type': 'application/json' });
  }

  return {
    async handle(req, res, url, cors, ctx) {
      try { return await this.route(req, res, url, cors, ctx); } catch (err) { if (!res.headersSent) return send(res, 500, { error: String(err.message || err) }, cors); }
    },
    async route(req, res, url, cors, ctx) {
      const p = url.pathname;
      const single = process.env.AHR_SINGLE_BUILD; // tests of one build only
      if (single && handlers[single] && !p.startsWith('/agent-native/_b/')) return handlers[single](req, res, url, cors, ctx);
      const m = p.match(/^\/agent-native\/_b\/(opus|neon|astra|fable)(\/.*)?$/);
      if (m) {
        const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
        if (!local || req.headers['x-combined-key'] !== KEY) return send(res, 404, { error: 'Not found' }, cors);
        const inner = new URL(url.href); inner.pathname = `/agent-native${m[2] || ''}`;
        req.url = inner.pathname + inner.search;
        return handlers[m[1]](req, res, inner, cors, ctx);
      }
      if (p === '/agent-native/mcp') return mcp(req, res, url, cors);
      if (p === '/agent-native' || p === '/agent-native/' || p === '/agent-native/info') return info(req, res, url, cors);
      // Anything else (rendered images and other links tools return): the first build that serves it.
      if (req.method === 'GET') {
        for (const b of BUILDS) {
          const r = await fetch(`http://127.0.0.1:${req.socket.localPort}/agent-native/_b/${b}${p.slice('/agent-native'.length)}${url.search}`, { headers: fwdHeaders(req) });
          if (r.status !== 404) { const body = Buffer.from(await r.arrayBuffer()); res.writeHead(r.status, { ...cors, 'Content-Type': r.headers.get('content-type') || 'application/octet-stream' }); return res.end(body); }
        }
      }
      return send(res, 404, { error: 'Not found' }, cors);
    },
  };
}

const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
function readBody(req) { return new Promise((resolve, reject) => { let s = ''; req.setEncoding('utf8'); req.on('data', (d) => { s += d; }); req.on('end', () => resolve(s)); req.on('error', reject); }); }
