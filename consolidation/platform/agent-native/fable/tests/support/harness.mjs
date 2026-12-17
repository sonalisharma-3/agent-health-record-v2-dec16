// Test harness for the agent-native layer.
//
// Integration tests run against the real hospital record (the PostgreSQL database the platform serves), through a
// private in-process copy of the platform on a free port. Reads use main; every write happens on a sandbox branch
// forked for the run and dropped afterwards. Nothing is ever written to main (BLOCK_MAIN_WRITES=1 is forced).
//
// Settings (all optional):
//   AGENT_NATIVE_TEST_DATABASE_URL  database to read (default: DATABASE_URL, else postgres://localhost/insilico_baseline)
//   AGENT_NATIVE_TEST_DATA_DIR      folder with the image archives (default: DATA_DIR as set for the platform)
//   AGENT_NATIVE_EXCLUDE_MRNS       comma-separated record numbers the tests must not use (the practice patients)
//
// When the database cannot be reached, integration tests are skipped with the reason; unit tests still run.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PLATFORM = path.resolve(HERE, '..', '..', '..', '..');
const DB_URL = process.env.AGENT_NATIVE_TEST_DATABASE_URL || process.env.DATABASE_URL || 'postgres://localhost/insilico_baseline';
Object.assign(process.env, { DB_BACKEND: 'postgres', DATABASE_URL: DB_URL, DEMO_MODE: 'true', ROLE_MAP: 'detailed', BLOCK_MAIN_WRITES: '1', WARM_UP: 'false' });
if (process.env.AGENT_NATIVE_TEST_DATA_DIR) process.env.DATA_DIR = process.env.AGENT_NATIVE_TEST_DATA_DIR;
delete process.env.AGENT_NATIVE_ALLOW_MAIN_WRITES;

let state = null;
/** Starts the platform once per test process. Returns { base, store, skip } where skip is a reason string when the record is unreachable. */
export async function start() {
  if (state) return state;
  try {
    const db = await import(path.join(PLATFORM, 'server/db/index.mjs')); db.applyDataDir?.();
    const { createStore } = await import(path.join(PLATFORM, 'server/store.mjs'));
    const { createApp } = await import(path.join(PLATFORM, 'server/index.mjs'));
    const adapter = await db.openAdapter(db.dbConfig()); const store = createStore({ adapter });
    if ((await store.head('Patient')).length === 0) throw new Error('the database has no patients');
    const server = createApp({ store, auth: { demo: true } }); await new Promise((ok, no) => { server.once('error', no); server.listen(0, '127.0.0.1', ok); });
    state = { base: `http://127.0.0.1:${server.address().port}`, store, server, adapter, branches: [], skip: null };
  } catch (err) { state = { skip: `the hospital record is not reachable (${err.message}); set AGENT_NATIVE_TEST_DATABASE_URL` }; }
  return state;
}
export async function stop() {
  if (!state || state.skip) return;
  for (const b of state.branches) { try { await state.store.dropBranch(b); } catch { /* already dropped */ } }
  await new Promise((ok) => state.server.close(ok)); state.server.closeAllConnections?.(); try { await state.adapter.close?.(); } catch { /* closing twice is fine */ }
  state = null;
}
/** A fresh practice copy of the record for writes. Dropped by stop(). */
export async function sandbox() { const s = await start(); const id = await s.store.fork({ kind: 'sandbox' }); s.branches.push(id); return id; }

/** Calls one tool over REST. Returns { status, body }. */
export async function tool(name, args = {}, { role = 'physician', branch = 'main', user = null } = {}) {
  const s = await start(); const res = await fetch(`${s.base}/agent-native/tools/${name}?branch=${encodeURIComponent(branch)}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-role': role, ...(user ? { 'x-user-id': user } : {}) }, body: JSON.stringify(args) });
  return { status: res.status, body: await res.json() };
}
/** One MCP JSON-RPC call. Returns the parsed response (or null for 202). */
export async function mcp(message, { role = 'physician', branch = null, accept = 'application/json, text/event-stream' } = {}) {
  const s = await start(); const res = await fetch(`${s.base}/agent-native/mcp${branch ? `?branch=${encodeURIComponent(branch)}` : ''}`, { method: 'POST', headers: { 'content-type': 'application/json', accept, 'x-role': role }, body: typeof message === 'string' ? message : JSON.stringify(message) });
  const text = await res.text(); return { status: res.status, type: res.headers.get('content-type') || '', text, json: text && text.trim().startsWith('{') || text.trim().startsWith('[') ? JSON.parse(text) : null };
}
export async function get(pathname, { role = 'physician', headers = {} } = {}) { const s = await start(); return fetch(`${s.base}${pathname}`, { headers: { 'x-role': role, ...headers } }); }

const EXCLUDED = new Set(String(process.env.AGENT_NATIVE_EXCLUDE_MRNS || '').split(',').map((x) => x.trim()).filter(Boolean));
const mrnOf = (p) => p?.identifier?.find((i) => i.type?.coding?.some((c) => c.code === 'MR'))?.value ?? null;
let patientCache = null;
/**
 * Patients chosen from the live record at run time, never by a fixed id: those with the most records of the given
 * type, skipping any record number listed in AGENT_NATIVE_EXCLUDE_MRNS. Returns [{ id, mrn, count }].
 */
export async function patientsWith(type, { limit = 3 } = {}) {
  const s = await start(); patientCache ||= new Map((await s.store.head('Patient')).map((p) => [p.id, mrnOf(p)]));
  const rows = await s.store.raw().all?.('SELECT patient, COUNT(DISTINCT id) AS n FROM resource_versions WHERE branch = ? AND resource_type = ? AND patient IS NOT NULL GROUP BY patient ORDER BY n DESC LIMIT 200', ['main', type]).catch(() => null);
  let ranked = rows ? rows.map((r) => ({ id: String(r.patient).replace(/^Patient\//, ''), count: Number(r.n) })) : null;
  if (!ranked) { const counts = new Map(); for (const r of await s.store.head(type)) { const pid = (r.subject?.reference || r.patient?.reference || '').replace('Patient/', ''); if (pid) counts.set(pid, (counts.get(pid) || 0) + 1); } ranked = [...counts].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count); }
  return ranked.filter((r) => patientCache.has(r.id) && !EXCLUDED.has(patientCache.get(r.id))).slice(0, limit).map((r) => ({ ...r, mrn: patientCache.get(r.id) }));
}

// Command line: `node harness.mjs fork` prints a new sandbox branch id (not dropped); `node harness.mjs drop <id>` retires one.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, id] = process.argv.slice(2); const s = await start(); if (s.skip) { console.error(s.skip); process.exit(1); }
  if (cmd === 'fork') { console.log(await s.store.fork({ kind: 'sandbox' })); } else if (cmd === 'drop' && id) { await s.store.dropBranch(id); console.log(`dropped ${id}`); } else console.error('usage: node harness.mjs fork | drop <branch id>');
  await stop(); process.exit(0);
}
