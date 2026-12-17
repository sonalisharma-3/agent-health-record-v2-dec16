// The combined endpoint: one MCP server over the four builds, exposing exactly the curated selection.
// Needs a live database (DATABASE_URL) like the builds' own live tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SELECTION = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/agent-native/selection.json'), 'utf8'));
const enabled = Boolean(process.env.DATABASE_URL);
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

let child; let base; let branch;
test.before(async () => {
  if (!enabled) return;
  const port = await freePort();
  const env = { ...process.env, PORT: String(port), WARM_UP: 'false', DEMO_MODE: 'true', ROLE_MAP: 'detailed', BLOCK_MAIN_WRITES: '1' };
  delete env.AHR_SINGLE_BUILD;
  child = spawn(process.execPath, ['server/index.mjs'], { cwd: ROOT, env, stdio: 'ignore' });
  base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) { try { await fetch(`${base}/`); break; } catch { await new Promise((r) => setTimeout(r, 500)); } }
  branch = `sandbox-combined-test-${Date.now()}`; const now = new Date().toISOString();
  execFileSync('psql', [process.env.DATABASE_URL, '-XAtq', '-c', `insert into branches(id, parent_branch, forked_at, kind, created_at) values ('${branch}', 'main', '${now}', 'sandbox', '${now}')`]);
});
test.after(() => child?.kill());

async function mcp(calls) {
  let sid = null; const out = [];
  for (const [method, params] of calls) {
    const r = await fetch(`${base}/agent-native/mcp?branch=${branch}`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'x-role': 'physician', ...(sid ? { 'mcp-session-id': sid } : {}) }, body: JSON.stringify({ jsonrpc: '2.0', id: out.length + 1, method, params }) });
    sid = r.headers.get('mcp-session-id') || sid; out.push(await r.json());
  }
  return out;
}

test('tools/list is exactly the curated selection, with no build-internal names', { skip: !enabled && 'set DATABASE_URL' }, async () => {
  assert.ok(branch, 'sandbox branch created');
  const [, list] = await mcp([['initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } }], ['tools/list', {}]]);
  const names = list.result.tools.map((t) => t.name);
  assert.equal(names.length, SELECTION.groups.length, 'only the tools the models built');
  assert.ok(!names.includes('batch'));
  for (const t of list.result.tools) assert.ok(!t.inputSchema?.properties?.variant, `${t.name} has one version only`);
  assert.equal(new Set(names).size, names.length);
  for (const n of names) assert.match(n, /^[A-Za-z0-9_-]{1,64}$/);
  for (const t of list.result.tools) assert.ok(!t.inputSchema?.properties?.branch, `${t.name} must not ask for a branch`);
});

test('a call reaches each of the four builds', { skip: !enabled && 'set DATABASE_URL' }, async () => {
  const init = ['initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } }];
  const rows = await mcp([init,
    ['tools/call', { name: 'patient_census_search', arguments: { limit: 1 } }],          // neon
    ['tools/call', { name: 'write_log', arguments: { limit: 1 } }],                     // fable
    ['tools/call', { name: 'agent_context', arguments: {} }],                             // opus
    ['tools/call', { name: 'workspace_read', arguments: { view: 'catalog', limit: 1 } }],   // astra
  ]);
  for (const r of rows.slice(1)) { assert.ok(r.result, JSON.stringify(r).slice(0, 300)); assert.ok(!r.result.isError, JSON.stringify(r.result).slice(0, 300)); }
  assert.ok(JSON.stringify(rows[2].result).includes(branch), 'fable saw the sandbox branch');
});

test('the per-build routes are not reachable from outside', { skip: !enabled && 'set DATABASE_URL' }, async () => {
  for (const b of ['opus', 'neon', 'astra', 'fable']) {
    const r = await fetch(`${base}/agent-native/_b/${b}/mcp?branch=${branch}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-role': 'physician' }, body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' });
    assert.equal(r.status, 404, `${b} internal route must be hidden`);
  }
});

test('one tool per job, all 146 built tools accounted for', { skip: !enabled && 'set DATABASE_URL' }, async () => {
  const inside = SELECTION.groups.flatMap((g) => g.combined ? g.parts : Object.values(g.variants));
  assert.equal(new Set(inside).size, inside.length, 'no tool is in two groups');
  assert.equal(inside.length + Object.values(SELECTION.absorbs).flat().length + Object.keys(SELECTION.dropped).length, 146, 'all 146 built tools accounted for');
  const init = ['initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } }];
  const text = (r) => JSON.parse(r.result.content[0].text);
  const [, bad] = await mcp([init,
    ['tools/call', { name: 'patient_resolve', arguments: { variant: 'nope' } }],
  ]);
  assert.ok(bad.result.isError, 'a removed version cannot be called');
  const [, , both, gated] = await mcp([init,
    ['tools/call', { name: 'terminology_resolve', arguments: { term: 'CBC', limit: 2 } }],
    ['tools/call', { name: 'labs_query', arguments: { patient: 'N931731', abnormalOnly: true, limit: 2 } }],
    ['tools/call', { name: 'write_commit', arguments: { dryRun: true, resourceType: 'ServiceRequest', method: 'POST', body: { resourceType: 'ServiceRequest', status: 'active', intent: 'order', subject: { reference: 'Patient/23069939-0c4c-517b-a3ec-baae0d4e3988' }, code: { text: 'CBC' } } } }],
  ]);
  const b = text(both); assert.ok(b.results && !b.results.error && b.abnormalScan && !b.abnormalScan.error, 'labs_query runs both parts');
  const g = text(gated); assert.equal(g.written, false); assert.equal(g.check?.roleCheck?.allowed, true);
  const info = await (await fetch(`${base}/agent-native/info?branch=${branch}`, { headers: { 'x-role': 'physician' } })).json();
  assert.equal(info.toolsInside, inside.length);
});
