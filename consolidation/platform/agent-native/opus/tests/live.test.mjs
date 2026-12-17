// Live-data end-to-end tests: the real server (node server/index.mjs) against the database configured in the
// environment (DB_BACKEND / DATABASE_URL / DATA_DIR, as for `npm start`). Patients, studies, slides, ECGs and payer
// cases are CHOSEN AT RUN TIME from what the database holds, never named in this file. Reads run on main; every write
// runs on a practice branch forked for this run and dropped at the end, and the test checks main did not receive them.
// Skips cleanly when no database is configured (set AGENT_NATIVE_LIVE=0 to skip explicitly).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { mcpClient, isPng } from './support.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const enabled = process.env.AGENT_NATIVE_LIVE !== '0' && Boolean(process.env.DATABASE_URL || process.env.DB_FILE || process.env.DATA_DIR);
const opt = { skip: !enabled && 'no live database configured (set DB_BACKEND/DATABASE_URL or DATA_DIR)', concurrency: false };

let child; let base; let mcp; let store; let adapter; let sandbox; const pick = {}; const created = [];
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const mrnOf = (p) => (p.identifier || []).find((i) => i.type?.coding?.some((c) => c.code === 'MR'))?.value ?? null;

test.before(async () => {
  if (!enabled) return;
  const port = await freePort();
  child = spawn(process.execPath, ['server/index.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(port), WARM_UP: 'false', DEMO_MODE: process.env.DEMO_MODE ?? 'true' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
  base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 120; i += 1) { try { const r = await fetch(`${base}/agent-native/healthz`); if (r.ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 500)); if (i === 119) throw new Error(`server did not start:\n${log.slice(-2000)}`); }
  mcp = mcpClient(base);
  const { openAdapter, dbConfig, applyDataDir } = await import('../../../server/db/index.mjs'); applyDataDir?.();
  const { createStore } = await import('../../../server/store.mjs');
  adapter = await openAdapter(dbConfig()); store = createStore({ adapter });
  sandbox = await store.fork({ kind: 'sandbox' });
  // ---- choose subjects from the data ----
  const patients = await store.query('Patient', {}, { branch: 'main' });
  const count = async (type, where = '') => (await adapter.all(`SELECT patient, COUNT(*) AS n FROM resource_versions WHERE resource_type = ? AND branch = 'main' AND patient IS NOT NULL ${where} GROUP BY patient ORDER BY n DESC LIMIT 25`, [type])).map((r) => ({ patient: r.patient, n: Number(r.n) }));
  const byRef = new Map(patients.map((p) => [`Patient/${p.id}`, p]));
  pick.labs = byRef.get((await count('Observation'))[0]?.patient);
  pick.meds = byRef.get((await count('MedicationAdministration'))[0]?.patient);
  pick.ecg = byRef.get((await count('Observation', "AND id LIKE 'ecg-%'"))[0]?.patient);
  pick.noMrn = patients.find((p) => !mrnOf(p)) || null;
  pick.imagingCandidates = (await count('ImagingStudy')).map((r) => byRef.get(r.patient)).filter(Boolean);
  const covs = await store.query('InsCoverage', {}, { branch: 'main' }); pick.covered = byRef.get(`Patient/${covs.find((c) => c.status === 'active' && c.type !== 'self-pay')?.patient}`) || null;
  const auths = await store.query('InsAuth', {}, { branch: 'main' }); pick.auth = auths[0]?.id ?? null;
  pick.mainCountsBefore = Object.fromEntries(await Promise.all(['ServiceRequest', 'Appointment', 'Communication'].map(async (t) => [t, (await store.query(t, {}, { branch: 'main' })).length])));
});
test.after(async () => {
  if (!enabled) return;
  try { if (sandbox) await store.dropBranch(sandbox); } catch { /* best effort */ }
  try { await store?.close?.(); } catch { /* */ }
  child?.kill();
});

const idOf = (p) => (mrnOf(p) || p.id);

test('live: patient resolution by MRN, by id, and for a patient without an MRN', opt, async () => {
  assert.ok(pick.labs, 'a patient with observations exists');
  const a = await mcp.call('patient_resolve', { patient: idOf(pick.labs) }); assert.equal(a.ok, true, JSON.stringify(a.result));
  assert.ok(JSON.stringify(a.result).includes(pick.labs.id));
  if (pick.noMrn) { const b = await mcp.call('patient_resolve', { patient: pick.noMrn.id }); assert.equal(b.ok, true, JSON.stringify(b.result)); }
  const s = await mcp.call('patient_snapshot', { patient: idOf(pick.labs) }); assert.equal(s.ok, true);
  const e = await mcp.call('encounter_list', { patient: idOf(pick.labs) }); assert.equal(e.ok, true);
});

test('live: every lab point links to a record that exists; kidney, grid, abnormal scan, vitals', opt, async () => {
  const p = idOf(pick.labs);
  const se = await mcp.call('labs_search', { patient: p, query: 'creatinine' }); assert.equal(se.ok, true);
  const tr = await mcp.call('labs_trend', { patient: p, analytes: ['creatinine'] }); assert.equal(tr.ok, true, JSON.stringify(tr.result));
  const refs = [...JSON.stringify(tr.result).matchAll(/Observation\/[A-Za-z0-9-]+/g)].map((m) => m[0]).slice(0, 5);
  for (const r of refs) assert.ok(await store.get('Observation', r.split('/')[1], { branch: 'main' }), `${r} exists`);
  for (const [tool, args] of [['labs_kidney', {}], ['labs_panel_grid', { panel: 'bmp' }], ['labs_abnormal_scan', {}], ['vitals_summary', {}], ['problems_consolidate', {}], ['timeline_state_diff', {}]]) {
    const r = await mcp.call(tool, { patient: p, ...args }); assert.equal(r.ok, true, `${tool}: ${JSON.stringify(r.result).slice(0, 400)}`);
  }
  const tl = await mcp.call('timeline_compile', { patient: p, limit: 100 }); const ts = tl.result.events.map((e) => Date.parse(e.t)).filter(Number.isFinite);
  for (let i = 1; i < ts.length; i += 1) assert.ok(ts[i] >= ts[i - 1]);
});

test('live: MAR tools agree with each other', opt, async () => {
  const p = idOf(pick.meds);
  const adm = await mcp.call('meds_administrations', { patient: p, limit: 500 }); assert.equal(adm.ok, true, JSON.stringify(adm.result).slice(0, 400));
  const rec = await mcp.call('meds_reconcile', { patient: p }); assert.equal(rec.ok, true);
  const top = Object.keys(adm.result.countsByDrug || {})[0] ?? adm.result.administrations?.[0]?.drug;
  if (top) {
    const listed = await mcp.call('meds_administrations', { patient: p, drug: top, limit: 1000, includeNotGiven: false });
    const tot = await mcp.call('meds_dose_totals', { patient: p, drug: top, groupBy: 'none' }); assert.equal(tot.ok, true);
    const n = Object.values(tot.result.totals).reduce((s, t) => s + t.doses + t.infusionSegments, 0);
    assert.equal(n, listed.result.total ?? listed.result.administrations.length, 'dose totals cover exactly the listed administrations');
  }
  const res = await mcp.call('meds_resolve', { query: String(top || 'a').slice(0, 6) }); assert.equal(res.ok, true);
});

test('live: imaging inventory, render, DICOM calibration and calibrated measurement', opt, async (t) => {
  let study = null; let pat = null;
  for (const p of pick.imagingCandidates.slice(0, 40)) { const r = await mcp.call('imaging_studies', { patient: p.id }); if (r.ok && r.result.withPixels > 0) { study = r.result.studies.find((s) => s.pixelsAvailable); pat = p; break; } }
  if (!study) { t.skip('no study with pixels on disk in this archive'); return; }
  const ins = await mcp.call('imaging_dicom_inspect', { study: study.id }); assert.equal(ins.ok, true);
  const r = await mcp.call('imaging_render', { study: study.id, size: 256 }); assert.equal(r.ok, true, JSON.stringify(r.result)); assert.ok(isPng(r.images[0].data));
  const m = await mcp.call('imaging_measure', { study: study.id, segments: [{ points: [[10, 10], [110, 10]] }] }); assert.equal(m.ok, true);
  const seg = m.result.segments[0]; const sp = m.result.calibration.spacingMm;
  if (sp) assert.ok(Math.abs(seg.lengthMm - 100 * sp.column) < 0.05); else assert.equal(seg.lengthMm ?? null, null, 'uncalibrated images never report mm as anatomical');
  const prior = await mcp.call('imaging_select_prior', { study: study.id }); assert.equal(prior.ok, true);
  const diff = await mcp.call('imaging_report_diff', { patient: pat.id }); assert.equal(diff.ok, true);
  const save = await mcp.call('imaging_save_measurement', { study: study.id, kind: 'length', points: [[10, 10], [110, 10]], label: 'agent-native live test', commit: true }, { branch: sandbox });
  assert.equal(save.result.committed, true, JSON.stringify(save.result)); created.push(['Observation', save.result.response?.id || save.result.readBack?.id]);
});

test('live: ECG analysis agrees with the device on most tracings; compare and render work', opt, async (t) => {
  if (!pick.ecg) { t.skip('no ECGs in this database'); return; }
  const l = await mcp.call('ecg_list', { patient: pick.ecg.id }); assert.equal(l.ok, true); assert.ok(l.result.total >= 1);
  let agree = 0; let checked = 0;
  for (const e of l.result.ecgs.slice(-6)) { const a = await mcp.call('ecg_analyze', { ecg: e.id }); assert.equal(a.ok, true); if (a.result.agreement.rate) { checked += 1; if (a.result.agreement.rate.agrees) agree += 1; } }
  if (checked) assert.ok(agree / checked >= 0.5, `computed rate agrees with device on ${agree}/${checked}`);
  const c = await mcp.call('ecg_compare', { patient: pick.ecg.id }); assert.equal(c.ok, true);
  const r = await mcp.call('ecg_render', { ecg: l.result.ecgs.at(-1).id }); assert.ok(isPng(r.images[0].data));
});

test('live: pathology slides, tissue map, region render and calibrated ruler', opt, async (t) => {
  const s = await mcp.call('pathology_slides', {}); assert.equal(s.ok, true);
  const slide = s.result.slides.find((x) => x.imageAvailable); if (!slide) { t.skip('no slide image files on this server'); return; }
  const tm = await mcp.call('pathology_tissue_map', { slide: slide.id, maxPieces: 3 }); assert.equal(tm.ok, true, JSON.stringify(tm.result));
  assert.ok(tm.result.tissueFraction > 0 && tm.result.tissueFraction < 1);
  const piece = tm.result.pieces[0];
  const r = await mcp.call('pathology_render_region', { slide: slide.id, region: { x: piece.centroid[0] - 500, y: piece.centroid[1] - 500, w: 1000, h: 1000 }, maxPixels: 250000 }); assert.equal(r.ok, true); assert.ok(isPng(r.images[0].data));
  const m = await mcp.call('pathology_measure', { slide: slide.id, rulers: [{ points: [[0, 0], [1000, 0]] }] }); assert.equal(m.ok, true);
  if (slide.calibration.mppLevel0) assert.ok(Math.abs(m.result.rulers[0].microns - 1000 * slide.calibration.mppLevel0) < 0.05);
  const save = await mcp.call('pathology_save_annotation', { slide: slide.id, kind: 'ruler', points: [[0, 0], [1000, 0]], label: 'agent-native live test', commit: true }, { branch: sandbox });
  assert.equal(save.result.committed, true, JSON.stringify(save.result)); assert.ok(save.result.readBack);
});

test('live: payer coverage, PA check, policies, evidence map and case forensics (read-only)', opt, async (t) => {
  if (!pick.covered) { t.skip('no insured patient'); return; }
  const c = await mcp.call('payer_coverage', { patient: pick.covered.id }); assert.equal(c.ok, true, JSON.stringify(c.result)); assert.equal(c.result.status, 'insured');
  const code = c.result.coverages[0]?.plan?.authRequired?.[0];
  if (!code) t.diagnostic('plan lists no prior-auth codes: PA checks not exercised');
  if (code) {
    const pa = await mcp.call('payer_pa_check', { patient: pick.covered.id, code }); assert.equal(pa.ok, true); assert.equal(pa.result.needed, true);
    const er = await mcp.call('payer_pa_check', { patient: pick.covered.id, code, setting: '23' }); assert.equal(er.result.needed, false, 'emergency setting never needs auth');
    const pol = await mcp.call('payer_policy_explorer', { code }); assert.equal(pol.ok, true);
    const ev = await mcp.call('payer_evidence_map', { patient: pick.covered.id, code }); assert.equal(ev.ok, true, JSON.stringify(ev.result).slice(0, 400));
    const pv = await mcp.call('payer_auth_submit', { patient: pick.covered.id, code }, { branch: sandbox }); assert.equal(pv.result.committed, false);
  }
  if (pick.auth) { const f = await mcp.call('payer_case_forensics', { auth: pick.auth }); assert.equal(f.ok, true); assert.equal(f.result.cases[0].id, pick.auth); }
});

test('live: sandbox writes (order, appointment, message, transition) never reach main', opt, async () => {
  const p = pick.labs;
  const order = await mcp.call('orders_place', { patient: p.id, item: '58410-2', reason: 'agent-native live test', commit: true }, { branch: sandbox });
  if (order.result.committed) created.push(['ServiceRequest', order.result.ref.split('/')[1]]); else assert.equal(order.result.preview.dryRunStatus, 409, JSON.stringify(order.result));
  const slots = await mcp.call('schedule_find_slots', { from: new Date(Date.now() + 30 * 864e5).toISOString(), to: new Date(Date.now() + 37 * 864e5).toISOString(), minutes: 30, provider: 'agent-native-live-test', patient: p.id, limit: 1 }, { branch: sandbox });
  const book = await mcp.call('schedule_book', { patient: p.id, start: slots.result.slots[0].start, minutes: 30, provider: 'agent-native-live-test', location: 'agent-native-live-test', commit: true }, { branch: sandbox });
  assert.equal(book.result.committed, true, JSON.stringify(book.result)); created.push(['Appointment', book.result.appointment.ref.split('/')[1]]);
  const msg = await mcp.call('messages_send', { patient: p.id, topic: 'Test', text: 'This is an automated practice-copy test message. Please call us with questions.', commit: true }, { branch: sandbox });
  assert.equal(msg.result.committed, true, JSON.stringify(msg.result)); created.push(['Communication', msg.result.ref.split('/')[1]]);
  if (order.result.committed) { const t = await mcp.call('write_commit', { ref: order.result.ref, operation: '$transition', body: { to: 'revoked', reason: 'live test cleanup' } }, { branch: sandbox }); assert.equal(t.result.committed, true); assert.ok(t.result.receipt.length >= 1); }
  for (const [type, id] of created.filter(([, id]) => id)) assert.equal(await store.get(type, id, { branch: 'main' }), null, `${type}/${id} must not be on main`);
  for (const [t, n] of Object.entries(pick.mainCountsBefore)) assert.ok((await store.query(t, {}, { branch: 'main' })).length >= n);
  const refused = await mcp.call('orders_place', { patient: p.id, item: '58410-2', commit: true }); assert.equal(refused.isError, true, 'main refuses');
});
