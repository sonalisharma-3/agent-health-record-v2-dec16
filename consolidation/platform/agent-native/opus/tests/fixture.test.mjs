// End-to-end tests of the agent-native layer on a fresh, empty store seeded with GENERATED patients (no practice
// data, no practice MRNs). Runs the real platform server in-process (createApp) with the one-line mount, and talks
// to it only over HTTP: MCP JSON-RPC at /agent-native/mcp, /agent-native/info, /agent-native/render.
import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from '../../../tests/support/helpers.mjs';
import { LABS } from '../../../server/lib/catalog.mjs';
import { mcpClient, isPng, rid, synthPatient, synthEncounter, synthLab, synthMed, synthOrder, synthEcg, synthReport, synthStudy } from './support.mjs';

const H = 3600e3; const D = 24 * H;
const strip = (d) => Object.fromEntries(Object.entries(d).filter(([k]) => !k.startsWith('_')));
let srv; let mcp; let P; let Q; let sandbox; const T0 = Date.parse('2031-03-01T08:00:00Z'); // generated epoch, not a practice date
const ids = {};
// Two orderable lab codes picked from the platform catalogue at run time (no codes written into the test).
const pick = () => LABS[Math.floor(Math.random() * LABS.length)].code;
const LAB1 = pick(); let LAB2 = pick(); while (LAB2 === LAB1) LAB2 = pick();

test.before(async () => {
  srv = await startTestServer();
  mcp = mcpClient(srv.base);
  const s = srv.store;
  P = synthPatient(); Q = synthPatient({ withMrn: false, birthYear: 1980 });
  await s.save('Patient', strip(P)); await s.save('Patient', strip(Q));
  const enc = synthEncounter(P.id, T0, 96); ids.enc = enc.id; await s.save('Encounter', enc);
  // Creatinine rising then falling (AKI-like), potassium, and one lab with no range.
  const cr = [0.9, 1.0, 1.6, 2.1, 1.7, 1.2]; ids.cr = [];
  for (const [i, v] of cr.entries()) { const o = synthLab(P.id, { code: 'cr', display: 'Creatinine', unit: 'mg/dL', value: v, at: T0 + i * 12 * H, low: 0.5, high: 1.2, encounter: enc.id }); ids.cr.push(o.id); await s.save('Observation', o); }
  for (const [i, v] of [4.1, 5.6, 4.4].entries()) await s.save('Observation', synthLab(P.id, { code: 'k', display: 'Potassium', unit: 'mEq/L', value: v, at: T0 + i * 24 * H, low: 3.5, high: 5.1, encounter: enc.id }));
  // Medications: an order given twice, an order never given, and a dose without an order.
  const drugA = `Drugname${rid(2)}`; const drugB = `Othername${rid(2)}`; ids.drugA = drugA; ids.drugB = drugB;
  const o1 = synthOrder(P.id, { name: drugA, at: T0, dose: 5 }); const o2 = synthOrder(P.id, { name: drugB, at: T0 + H, status: 'completed' });
  await s.save('MedicationRequest', o1); await s.save('MedicationRequest', o2);
  await s.save('MedicationAdministration', synthMed(P.id, { name: drugA, at: T0 + 2 * H, dose: 5, request: o1.id }));
  await s.save('MedicationAdministration', synthMed(P.id, { name: drugA, at: T0 + 26 * H, dose: 5, request: o1.id }));
  await s.save('MedicationAdministration', synthMed(P.id, { name: drugA, at: T0 + 50 * H, dose: 2.5 }));
  // Two ECGs: baseline, then faster with inferior ST elevation.
  const e1 = synthEcg(P.id, { at: T0 + H, rate: 75 }); const e2 = synthEcg(P.id, { at: T0 + 30 * H, rate: 100, stMv: { II: 0.25, III: 0.25, aVF: 0.25 } });
  ids.ecg1 = e1.id; ids.ecg2 = e2.id; await s.save('Observation', strip(e1)); await s.save('Observation', strip(e2));
  // Two imaging studies with reports (report-only: no pixels on disk).
  const st1 = synthStudy(P.id, { at: T0 + 3 * H }); const st2 = synthStudy(P.id, { at: T0 + 40 * H }); ids.st2 = st2.id;
  await s.save('ImagingStudy', st1); await s.save('ImagingStudy', st2);
  await s.save('DiagnosticReport', synthReport(P.id, { at: T0 + 3 * H, study: st1.id, conclusion: 'Small left effusion.', findings: 'There is a small left pleural effusion. No pneumothorax.' }));
  await s.save('DiagnosticReport', synthReport(P.id, { at: T0 + 40 * H, study: st2.id, conclusion: 'Effusion has resolved.', findings: 'No pleural effusion. No pneumothorax. New right basilar opacity.' }));
  await s.save('Appointment', { resourceType: 'Appointment', status: 'booked', start: new Date(T0 + 200 * H).toISOString(), end: new Date(T0 + 200.5 * H).toISOString(), minutesDuration: 30, participant: [{ actor: { reference: `Patient/${P.id}` }, status: 'accepted' }, { type: [{ text: 'provider' }], actor: { display: 'Provider Synthetic' }, status: 'accepted' }, { type: [{ text: 'location' }], actor: { display: 'Room Synthetic' }, status: 'accepted' }] });
  sandbox = await s.fork({ kind: 'sandbox' });
});
test.after(async () => { try { await srv.store.dropBranch(sandbox); } catch { /* already */ } await srv?.close(); });

// ---------------- protocol & discoverability ----------------
test('MCP initialize, tools/list, resources, prompts, errors and batching follow the protocol', async () => {
  const init = await mcp.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } }, { raw: true });
  assert.equal(init.status, 200); assert.ok(init.headers.get('mcp-session-id'));
  assert.match(init.json.result.serverInfo.name, /agent-native/); assert.ok(init.json.result.capabilities.tools);
  const list = (await mcp.rpc('tools/list')).result.tools;
  assert.ok(list.length >= 25, `expected >= 25 tools, got ${list.length}`);
  assert.equal(new Set(list.map((t) => t.name)).size, list.length, 'unique names');
  for (const t of list) { assert.match(t.name, /^[a-z]+_[a-z_]+$/); assert.equal(t.inputSchema.type, 'object'); assert.ok(t.description.length > 30, t.name); assert.equal(typeof t.annotations.readOnlyHint, 'boolean'); }
  const writes = list.filter((t) => !t.annotations.readOnlyHint).map((t) => t.name);
  assert.ok(writes.includes('write_commit') && writes.includes('orders_place'));
  const res = (await mcp.rpc('resources/list')).result.resources.map((r) => r.uri); assert.ok(res.includes('agent-native://changelog'));
  const cl = (await mcp.rpc('resources/read', { uri: 'agent-native://changelog' })).result.contents[0].text; assert.match(cl, /Agent-Native/i);
  assert.ok((await mcp.rpc('prompts/list')).result.prompts.length >= 1);
  const bad = await mcp.rpc('tools/call', { name: 'no_such_tool', arguments: {} }); assert.equal(bad.error.code, -32602);
  const badArgs = await mcp.call('labs_trend', { patient: P._mrn, notAnArg: 1 }); assert.equal(badArgs.isError, true); assert.match(badArgs.result.error, /Unknown argument/);
  const batch = await fetch(`${srv.base}/agent-native/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Role': 'physician' }, body: JSON.stringify([{ jsonrpc: '2.0', id: 1, method: 'ping' }, { jsonrpc: '2.0', id: 2, method: 'tools/list' }]) }).then((r) => r.json());
  assert.equal(batch.length, 2);
  const note = await fetch(`${srv.base}/agent-native/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) }); assert.equal(note.status, 202);
  assert.equal((await fetch(`${srv.base}/agent-native/mcp`)).status, 405);
  // dotted alias works
  const alias = await mcp.call('patient.resolve', { patient: P._mrn }); assert.equal(alias.ok, true);
});

test('info page, changelog and discovery tool describe every tool', async () => {
  const info = await fetch(`${srv.base}/agent-native/info`, { headers: { 'X-Role': 'physician' } }).then((r) => r.json());
  const md = await fetch(`${srv.base}/agent-native/info?format=md`, { headers: { 'X-Role': 'physician' } }).then((r) => r.text());
  const ch = await fetch(`${srv.base}/agent-native/changelog`).then((r) => r.text());
  assert.ok(info.toolCount >= 25); assert.match(md, /# Agent-Native/); assert.match(ch, /CHANGELOG|Changelog/);
  const disc = await mcp.call('agent_discover', { compact: true });
  assert.equal(disc.ok, true); const names = JSON.stringify(disc.result);
  for (const t of info.tools) assert.ok(names.includes(t.name), `agent_discover lists ${t.name}`);
  const rec = await mcp.call('agent_recommend_tools', { task: 'compare the two latest chest x-ray reports and trend the kidney labs' });
  assert.equal(rec.ok, true); const chain = rec.result.steps.map((c) => c.tool);
  assert.ok(chain.some((t) => String(t).startsWith('imaging_')) && chain.some((t) => String(t).startsWith('labs_')));
  for (const t of chain) assert.ok(info.tools.some((x) => x.name === t), `${t} exists`);
});

// ---------------- reads on generated (non-practice) patients ----------------
test('patient_resolve works by MRN, by id and for a patient with no MRN at all', async () => {
  const a = await mcp.call('patient_resolve', { patient: P._mrn }); assert.equal(a.ok, true, JSON.stringify(a.result));
  const b = await mcp.call('patient_resolve', { patient: `Patient/${P.id}` }); assert.equal(b.ok, true);
  assert.equal(JSON.stringify(a.result).includes(P.id), true); assert.equal(JSON.stringify(b.result).includes(P.id), true);
  const q = await mcp.call('patient_resolve', { patient: Q.id }); assert.equal(q.ok, true); assert.ok(JSON.stringify(q.result).includes(Q.id));
  const none = await mcp.call('patient_resolve', { patient: 'ZZZ-not-a-patient' }); assert.equal(none.isError, true);
  const snap = await mcp.call('patient_snapshot', { patient: P.id }); assert.equal(snap.ok, true);
  assert.match(JSON.stringify(snap.result), /not-documented/, 'missing allergies are "not documented", not negative');
});

test('labs: trend with provenance, kidney staging, abnormal scan, search by abbreviation', async () => {
  const tr = await mcp.call('labs_trend', { patient: P.id, analytes: ['creatinine'] }); assert.equal(tr.ok, true, JSON.stringify(tr.result));
  const s = JSON.stringify(tr.result); for (const id of ids.cr) assert.ok(s.includes(id), `point ${id} linked to its source`);
  const kid = await mcp.call('labs_kidney', { patient: P.id }); assert.equal(kid.ok, true, JSON.stringify(kid.result));
  assert.match(JSON.stringify(kid.result), /stage|KDIGO/i);
  const ab = await mcp.call('labs_abnormal_scan', { patient: P.id }); assert.equal(ab.ok, true); assert.match(JSON.stringify(ab.result), /Potassium/);
  const se = await mcp.call('labs_search', { patient: P.id, query: 'K' }); assert.equal(se.ok, true); assert.match(JSON.stringify(se.result), /Potassium/);
  const grid = await mcp.call('labs_panel_grid', { patient: P.id, analytes: ['creatinine', 'potassium'] }); assert.equal(grid.ok, true, JSON.stringify(grid.result));
});

test('meds: reconcile flags never-given and order-less doses; totals agree with the administration list', async () => {
  const rec = await mcp.call('meds_reconcile', { patient: P.id }); assert.equal(rec.ok, true, JSON.stringify(rec.result));
  const r = JSON.stringify(rec.result);
  assert.match(r, /completed-without-administration|ordered-never-given/); assert.match(r, /administration-without-order/);
  const adm = await mcp.call('meds_administrations', { patient: P.id, drug: ids.drugA }); assert.equal(adm.ok, true);
  const tot = await mcp.call('meds_dose_totals', { patient: P.id, drug: ids.drugA, groupBy: 'none' }); assert.equal(tot.ok, true, JSON.stringify(tot.result));
  const doses = Object.values(tot.result.totals).reduce((x, t) => x + t.doses, 0);
  assert.equal(doses, 3); assert.equal(Object.values(tot.result.totals)[0].amounts.mg, 12.5);
  const own = await mcp.call('meds_dose_totals', { patient: P.id, drugs: [ids.drugA], groupBy: 'day' }); assert.equal(own.ok, true);
});

test('timeline: ascending merge with anchors and state diff', async () => {
  const tl = await mcp.call('timeline_compile', { patient: P.id, limit: 200 }); assert.equal(tl.ok, true, JSON.stringify(tl.result));
  const t = tl.result.events.map((e) => Date.parse(e.t)).filter(Number.isFinite); for (let i = 1; i < t.length; i += 1) assert.ok(t[i] >= t[i - 1], 'ascending');
  const anc = await mcp.call('timeline_compile', { patient: P.id, anchor: { lastDoseOf: ids.drugA }, hoursBefore: 30, hoursAfter: 1 }); assert.equal(anc.ok, true, JSON.stringify(anc.result));
  const diff = await mcp.call('timeline_state_diff', { patient: P.id, t1: new Date(T0).toISOString(), t2: new Date(T0 + 36 * H).toISOString() }); assert.equal(diff.ok, true);
  assert.match(JSON.stringify(diff.result), /Creatinine/);
});

test('imaging: every study, report sections, serial diff tracks resolved and new findings, prior selection', async () => {
  const st = await mcp.call('imaging_studies', { patient: P.id }); assert.equal(st.ok, true); assert.equal(st.result.total, 2);
  const d = await mcp.call('imaging_report_diff', { patient: P.id }); assert.equal(d.ok, true, JSON.stringify(d.result));
  const s = JSON.stringify(d.result).toLowerCase(); assert.match(s, /opacity/); assert.match(s, /effusion/);
  const pr = await mcp.call('imaging_select_prior', { study: ids.st2 }); assert.equal(pr.ok, true, JSON.stringify(pr.result));
  const rp = await mcp.call('imaging_report', { study: ids.st2 }); assert.equal(rp.ok, true, JSON.stringify(rp.result));
  const r = await mcp.call('imaging_render', { study: ids.st2 }); assert.equal(r.isError, true, 'report-only study has no pixels: explicit error, not a blank image');
});

test('ECG: device vs computed rate agree on a generated tracing; serial compare flags rate change and new inferior ST elevation', async () => {
  const l = await mcp.call('ecg_list', { patient: P.id }); assert.equal(l.ok, true); assert.equal(l.result.total, 2); assert.equal(l.result.unread, 2);
  assert.ok(Date.parse(l.result.ecgs[0].at) < Date.parse(l.result.ecgs[1].at), 'ascending');
  const a1 = await mcp.call('ecg_analyze', { ecg: ids.ecg1 }); assert.equal(a1.ok, true, JSON.stringify(a1.result));
  assert.ok(Math.abs(a1.result.computed.rate - 75) <= 3, `rate ${a1.result.computed.rate}`); assert.equal(a1.result.rhythm.pattern, 'regular');
  const a2 = await mcp.call('ecg_analyze', { ecg: ids.ecg2 }); assert.ok(Math.abs(a2.result.computed.rate - 100) <= 4);
  assert.ok(a2.result.computed.stScreen.some((f) => f.region === 'inferior' && /elevation/.test(f.kind)), JSON.stringify(a2.result.computed.stScreen));
  const c = await mcp.call('ecg_compare', { patient: P.id }); assert.equal(c.ok, true, JSON.stringify(c.result));
  assert.ok(c.result.changePrompts.some((x) => /Rate changed/.test(x))); assert.ok(c.result.changePrompts.some((x) => /inferior/.test(x)));
  const r = await mcp.call('ecg_render', { ecg: ids.ecg2, beats: true }); assert.equal(r.ok, true); assert.ok(isPng(r.images[0].data));
  const url = await fetch(`${srv.base}/agent-native/render/ecg_render?ecg=${ids.ecg1}`, { headers: { 'X-Role': 'physician' } });
  assert.equal(url.status, 200); assert.equal(url.headers.get('content-type'), 'image/png');
});

test('terminology, catalogue, chart search with negation context, notes', async () => {
  const t = await mcp.call('terminology_resolve', { term: 'Cr' }); assert.equal(t.ok, true); assert.match(JSON.stringify(t.result), /Creatinine/);
  const c = await mcp.call('orders_catalog_search', { query: 'basic metabolic panel' }); assert.equal(c.ok, true);
  assert.ok(c.result.panelSubstitute?.closestPanel, 'suggests the closest stocked panel');
  const x = await mcp.call('orders_catalog_search', { query: 'chest x-ray' }); assert.ok(x.result.results.length >= 1);
  const s = await mcp.call('chart_search', { patient: P.id, query: 'pneumothorax' }); assert.equal(s.ok, true);
  assert.ok(s.result.hits.length >= 2 && s.result.hits.every((h) => h.context === 'negated'), JSON.stringify(s.result.hits));
  const n = await mcp.call('notes_read', { patient: P.id, kind: 'reports' }); assert.equal(n.ok, true); assert.equal(n.result.byKind.report, 2);
});

test('scheduling avoids the existing booking; compose check blocks placeholders and other-patient identifiers', async () => {
  const from = new Date(T0 + 199 * H).toISOString(); const to = new Date(T0 + 202 * H).toISOString();
  const f = await mcp.call('schedule_find_slots', { from, to, minutes: 30, provider: 'Provider Synthetic', dayStartHour: 0, dayEndHour: 24, weekdaysOnly: false, limit: 50 }); assert.equal(f.ok, true);
  assert.equal(f.result.conflictsAvoided.length, 1);
  const busy = Date.parse(new Date(T0 + 200 * H).toISOString()); assert.ok(f.result.slots.every((x) => !(Date.parse(x.start) < busy + 30 * 60e3 && busy < Date.parse(x.end))));
  const cc = await mcp.call('messages_compose_check', { patient: P.id, text: `Please see results for ${Q.identifier[0].value} and call [clinic phone].` });
  assert.equal(cc.result.blocked, true); assert.ok(cc.result.issues.some((i) => i.kind === 'placeholder'));
  const cc2 = await mcp.call('messages_compose_check', { patient: P.id, text: `About patient ${P._mrn === null ? '' : 'other'} ${(await (async () => { const o = synthPatient(); await srv.store.save('Patient', strip(o)); return o._mrn; })())}: call us with questions.` });
  assert.ok(cc2.result.issues.some((i) => i.kind === 'other-patient-identifier'), JSON.stringify(cc2.result.issues));
});

test('every patient-scoped read is audited (TraceStep + AuditEvent with the agent-native action)', async () => {
  const before = (await srv.store.query('TraceStep', {}, { branch: 'main' })).filter((t) => t.did?.type === 'agent-native.vitals_summary').length;
  const v = await mcp.call('vitals_summary', { patient: P.id }); assert.equal(v.ok, true);
  const after = (await srv.store.query('TraceStep', {}, { branch: 'main' })).filter((t) => t.did?.type === 'agent-native.vitals_summary');
  assert.equal(after.length, before + 1); assert.equal(after.at(-1).who.role, 'physician');
});

// ---------------- safety: branch, roles, insurer side ----------------
test('main is read-only for agents: write tools refuse and nothing is written', async () => {
  const before = (await srv.store.query('ServiceRequest', {}, { branch: 'main' })).length;
  const r = await mcp.call('orders_place', { patient: P.id, item: LAB1, commit: true }); assert.equal(r.isError, true); assert.match(JSON.stringify(r.result), /main|branch/i);
  const w = await mcp.call('write_commit', { resourceType: 'ServiceRequest', body: { resourceType: 'ServiceRequest', status: 'active', intent: 'order', subject: { reference: `Patient/${P.id}` } } }); assert.equal(w.isError, true);
  assert.equal((await srv.store.query('ServiceRequest', {}, { branch: 'main' })).length, before);
});

test('unknown or dropped branches are refused; insurer and patient roles cannot use clinical tools', async () => {
  const u = await mcp.rpc('tools/call', { name: 'patient_resolve', arguments: { patient: P.id } }, { branch: 'sandbox-does-not-exist', raw: true });
  assert.ok(u.status >= 400 || u.json?.error || u.json?.result?.isError, u.text);
  const ins = await mcp.call('labs_trend', { patient: P.id, analytes: ['creatinine'] }, { roleOverride: 'payer-medical-director' }); assert.equal(ins.isError, true);
  const pat = await mcp.call('labs_trend', { patient: P.id, analytes: ['creatinine'] }, { roleOverride: 'patient' }); assert.equal(pat.isError, true);
});

// ---------------- writes on a practice branch ----------------
test('orders_place: preview by dry-run, commit with readback, duplicate refused, role refusal names who may', async () => {
  const pv = await mcp.call('orders_place', { patient: P.id, item: LAB1, reason: 'generated test' }, { branch: sandbox }); assert.equal(pv.ok, true, JSON.stringify(pv.result));
  assert.equal(pv.result.committed, false); assert.equal(pv.result.preview.dryRunStatus, 200);
  const c = await mcp.call('orders_place', { patient: P.id, item: LAB1, reason: 'generated test', commit: true }, { branch: sandbox }); assert.equal(c.result.committed, true, JSON.stringify(c.result));
  ids.order = c.result.ref;
  const main = await srv.store.get('ServiceRequest', ids.order.split('/')[1], { branch: 'main' }); assert.equal(main, null, 'not on main');
  const dup = await mcp.call('orders_place', { patient: P.id, item: LAB1, commit: true }, { branch: sandbox }); assert.equal(dup.result.committed, false); assert.equal(dup.result.preview.dryRunStatus, 409);
  const sched = await mcp.call('orders_place', { patient: P.id, item: LAB2, commit: true }, { branch: sandbox, roleOverride: 'scheduler' });
  assert.equal(sched.result?.committed ?? false, false);
  const adv = await mcp.call('access_permission_advisor', { goal: 'place-order' }, { branch: sandbox, roleOverride: 'scheduler' }); assert.equal(adv.ok, true, JSON.stringify(adv.result));
  assert.match(JSON.stringify(adv.result), /physician/);
});

test('write_commit: If-Match conflict, transition with receipt, idempotent create; provenance_trace shows versions and audit', async () => {
  const stale = await mcp.call('write_commit', { ref: ids.order, operation: '$transition', body: { to: 'revoked', reason: 'generated test' }, ifMatch: 'W/"999"' }, { branch: sandbox });
  assert.equal(stale.result.committed, false); assert.ok([409, 412].includes(stale.result.status), JSON.stringify(stale.result));
  const pre = await mcp.call('write_preflight', { ref: ids.order, operation: '$transition', body: { to: 'revoked' } }, { branch: sandbox }); assert.equal(pre.result.roleCheck.allowed, true);
  const ok = await mcp.call('write_commit', { ref: ids.order, operation: '$transition', body: { to: 'revoked', reason: 'generated test' }, reason: 'test cleanup' }, { branch: sandbox });
  assert.equal(ok.result.committed, true, JSON.stringify(ok.result)); assert.equal(ok.result.readBack.status, 'revoked');
  assert.ok(ok.result.receipt.length >= 1 && ok.result.receipt.at(-1).traceStep?.why === 'test cleanup');
  const key = `k-${rid()}`; const body = { resourceType: 'Communication', status: 'completed', subject: { reference: `Patient/${P.id}` }, payload: [{ contentString: 'idempotency check' }] };
  const w1 = await mcp.call('write_commit', { resourceType: 'Communication', body, idempotencyKey: key }, { branch: sandbox });
  const w2 = await mcp.call('write_commit', { resourceType: 'Communication', body, idempotencyKey: key }, { branch: sandbox });
  assert.equal(w1.result.committed, true, JSON.stringify(w1.result)); assert.equal(w1.result.ref, w2.result.ref, 'same key -> same record');
  const pt = await mcp.call('provenance_trace', { ref: ids.order }, { branch: sandbox }); assert.equal(pt.ok, true);
  assert.equal(pt.result.versions.length, 2); assert.ok(pt.result.auditTrail.length >= 2);
});

test('schedule_book blocks a double-booking and books a free slot; messages_send threads and reads back', async () => {
  const clash = await mcp.call('schedule_book', { patient: P.id, start: new Date(T0 + 200 * H + 10 * 60e3).toISOString(), minutes: 30, provider: 'Provider Synthetic', location: 'Room Synthetic', commit: true }, { branch: sandbox });
  assert.equal(clash.result.committed, false); assert.equal(clash.result.preview.blocked, true);
  const ok = await mcp.call('schedule_book', { patient: P.id, start: new Date(T0 + 300 * H).toISOString(), minutes: 30, type: 'Follow-up', provider: 'Provider Synthetic', location: 'Room Synthetic', commit: true }, { branch: sandbox });
  assert.equal(ok.result.committed, true, JSON.stringify(ok.result));
  const m = await mcp.call('messages_send', { patient: P.id, topic: 'Follow-up', text: 'Your follow-up visit is booked. Please call us if you have questions.', commit: true }, { branch: sandbox });
  assert.equal(m.result.committed, true, JSON.stringify(m.result)); assert.equal(m.result.thread, m.result.ref.split('/')[1]);
  const th = await mcp.call('messages_thread_status', { patient: P.id }, { branch: sandbox }); assert.ok(th.result.threads >= 1);
  const blocked = await mcp.call('messages_send', { patient: P.id, topic: 'x', text: 'Results are ___ please call [number].', commit: true }, { branch: sandbox }); assert.equal(blocked.result.committed, false);
});

test('ecg_interpret saves a preliminary physician read through the ECG route; agent_batch pipes outputs', async () => {
  const pv = await mcp.call('ecg_interpret', { ecg: ids.ecg2, text: 'Generated test interpretation.' }, { branch: sandbox }); assert.equal(pv.result.committed, false);
  const c = await mcp.call('ecg_interpret', { ecg: ids.ecg2, text: 'Generated test interpretation.', commit: true }, { branch: sandbox });
  assert.equal(c.result.committed, true, JSON.stringify(c.result)); assert.equal(c.result.report.status, 'preliminary');
  const l = await mcp.call('ecg_list', { patient: P.id }, { branch: sandbox }); assert.equal(l.result.unread, 1);
  const b = await mcp.call('agent_batch', { steps: [{ id: 'p', tool: 'patient_resolve', args: { patient: P._mrn } }, { id: 'e', tool: 'ecg_list', args: { patient: '$ref:p.matches.0.id' } }] });
  assert.equal(b.ok, true, JSON.stringify(b.result)); assert.match(JSON.stringify(b.result), /ecgs/);
});
