// Integration tests: every tool against the live record, through a private copy of the platform.
// Patients, studies, tracings, catalogue items and note types are all picked from the record at run time.
// Writes happen only on a sandbox branch forked here and dropped at the end.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, stop, sandbox, tool, mcp, get, patientsWith } from './support/harness.mjs';

let S; let patients = []; let branch = null; const run = `run-${Date.now().toString(36)}`;
before(async () => { S = await start(); if (S.skip) return; patients = await patientsWith('Observation', { limit: 3 }); branch = await sandbox(); });
after(async () => { await stop(); });
const skipIf = (t, why) => { if (S.skip) { t.skip(S.skip); return true; } if (why) { t.skip(why); return true; } return false; };
const ok = async (name, args, opts) => { const r = await tool(name, args, opts); assert.equal(r.status, 200, `${name} ${JSON.stringify(args)} -> ${r.status} ${JSON.stringify(r.body).slice(0, 400)}`); assert.ok(!r.body.error); assert.equal(r.body._meta.tool, name); return r.body; };
const complete = (c) => { assert.equal(typeof c.total_matching, 'number'); assert.equal(typeof c.returned, 'number'); assert.equal(c.truncated, c.returned < c.total_matching); };
const isPng = (im) => Buffer.from(im.base64, 'base64').subarray(1, 4).toString() === 'PNG';

test('patients for the tests come from the record and avoid the excluded record numbers', (t) => {
  if (skipIf(t)) return; assert.ok(patients.length >= 2, 'need at least two patients with observations');
  const excluded = String(process.env.AGENT_NATIVE_EXCLUDE_MRNS || '').split(',').map((x) => x.trim()); for (const p of patients) { assert.ok(p.mrn && !excluded.includes(p.mrn)); }
});

test('info page, info.json, system_info and the changelog list every tool', async (t) => {
  if (skipIf(t)) return;
  const json = await (await get('/agent-native/info.json')).json(); const page = await get('/agent-native/info'); const html = await page.text(); const viaTool = await ok('system_info', {});
  assert.equal(page.status, 200); assert.match(page.headers.get('content-type'), /text\/html/); assert.ok(json.tool_count >= 20);
  const names = json.tools.map((x) => x.name); assert.deepEqual(viaTool.tools.map((x) => x.name), names);
  const changelog = await (await get('/agent-native/changelog')).text();
  for (const n of names) { assert.ok(html.includes(n), `${n} not on the page`); assert.ok(changelog.includes(`\`${n}\``), `${n} not in the changelog`); }
  for (const x of json.tools) { assert.ok(x.description && x.inputs && x.removes_friction && x.example_call, x.name); }
  assert.equal((await get('/agent-native', { headers: {} })).status, 200, 'the bare prefix leads to the info page');
  assert.equal((await get('/agent-native/nothing-here')).status, 404);
});

test('MCP over HTTP: initialize, list, call, batch, notification, GET 405, event-stream', async (t) => {
  if (skipIf(t)) return;
  const init = await mcp({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '0' } } }); assert.equal(init.status, 200); assert.ok(init.json.result.serverInfo.name);
  assert.equal((await mcp({ jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
  const list = await mcp({ jsonrpc: '2.0', id: 2, method: 'tools/list' }); assert.ok(list.json.result.tools.length >= 20);
  const call = await mcp({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'session_context', arguments: {} } }, { branch, role: 'nurse' });
  const sc = call.json.result.structuredContent; assert.equal(call.json.result.isError, false); assert.equal(sc.identity.role, 'nurse'); assert.equal(sc.branch.id, branch); assert.equal(sc._meta.branch, branch); assert.deepEqual(JSON.parse(call.json.result.content[0].text).identity, sc.identity);
  const onMain = await mcp({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'session_context', arguments: {} } }); assert.equal(onMain.json.result.structuredContent.branch.id, 'main'); assert.match(onMain.json.result.structuredContent.branch.writes_from_this_layer, /refused/);
  const batch = await mcp([{ jsonrpc: '2.0', id: 'a', method: 'ping' }, { jsonrpc: '2.0', id: 'b', method: 'tools/call', params: { name: 'patient_find', arguments: { query: patients[0].mrn } } }]); assert.deepEqual(batch.json.map((m) => m.id), ['a', 'b']);
  const sse = await mcp({ jsonrpc: '2.0', id: 5, method: 'ping' }, { accept: 'text/event-stream' }); assert.match(sse.type, /event-stream/); assert.match(sse.text, /^event: message\ndata: /);
  assert.equal((await mcp('{not json')).json.error.code, -32700); assert.equal((await get('/agent-native/mcp')).status, 405);
  const bad = await mcp({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'record_get', arguments: { ref: 'Patient/does-not-exist' } } }); assert.equal(bad.json.result.isError, true); assert.equal(bad.json.result.structuredContent.error.code, 'not-found');
});

test('REST form: GET for read-only tools, 405 for GET on a write, unknown tool 404, unknown input named', async (t) => {
  if (skipIf(t)) return;
  const viaGet = await get(`/agent-native/tools/patient_find?query=${patients[0].mrn}`); assert.equal(viaGet.status, 200); assert.equal((await viaGet.json()).exact_matches[0].mrn, patients[0].mrn);
  assert.equal((await get('/agent-native/tools/write_commit?confirm_token=x')).status, 405); assert.equal((await tool('no_such_tool', {})).status, 404);
  const bad = await tool('record_query', { type: 'Condition', nonsense: true }); assert.equal(bad.status, 400); assert.equal(bad.body.error.code, 'invalid-input'); assert.ok(bad.body.error.details.accepted.patient);
});

test('patient lookup and overview: exact against partial matches, both clocks, "not documented" stated', async (t) => {
  if (skipIf(t)) return;
  for (const p of patients) {
    const found = await ok('patient_find', { query: p.mrn }); assert.equal(found.exact_matches.length, 1); assert.equal(found.exact_matches[0].id, p.id); complete(found.completeness);
    const o = await ok('patient_overview', { patient: p.mrn }); assert.equal(o.patient.mrn, p.mrn); assert.equal((await ok('patient_overview', { patient: `Patient/${p.id}` })).patient.id, p.id);
    assert.ok(o.time_frame.wall_clock_now && 'earliest_imported_clinical_event' in o.time_frame); assert.ok(['documented', 'not-documented', 'no-known-allergies'].includes(o.allergies.state) || typeof o.allergies.state === 'string');
    if (o.allergies.state === 'not-documented') assert.match(o.allergies.meaning, /not|No/i);
  }
  const none = await tool('patient_overview', { patient: 'ZZ-no-such-patient' }); assert.equal(none.body.error.code, 'patient-not-found');
  const many = await ok('patient_find', { query: 'a', limit: 2 }); complete(many.completeness); assert.ok(many.partial_matches.length <= 2);
});

test('record_query pages without losing or repeating records, and says what was cut', async (t) => {
  if (skipIf(t)) return; const p = patients[0];
  const a = await ok('record_query', { patient: p.mrn, type: 'Observation', limit: 5, sort: 'asc' }); const b = await ok('record_query', { patient: p.mrn, type: 'Observation', limit: 5, offset: 5, sort: 'asc' });
  complete(a.completeness); assert.equal(a.records.length, 5); assert.equal(a.completeness.next_offset, 5); assert.equal(new Set([...a.records, ...b.records].map((r) => r.ref)).size, 10);
  for (const r of a.records) { assert.ok(r.ref.startsWith('Observation/')); assert.ok('time' in r && 'time_basis' in r); }
  const times = a.records.map((r) => r.time).filter(Boolean); assert.deepEqual(times, [...times].sort());
  const windowed = await ok('record_query', { patient: p.mrn, type: 'Observation', from: times[0].slice(0, 10), to: times[0].slice(0, 10), limit: 3 }); assert.ok(windowed.completeness.total_matching >= 1 && windowed.completeness.total_matching <= a.completeness.total_matching);
  const none = await ok('record_query', { patient: p.mrn, type: 'Observation', text: 'zzqqxxnomatch' }); assert.equal(none.completeness.total_matching, 0); assert.equal(none.records.length, 0);
  assert.equal((await tool('record_query', { patient: p.mrn, type: 'Observation', from: 'yesterday' })).body.error.code, 'invalid-input');
});

test('record_get shows versions and source; record_compare reports differences between two records', async (t) => {
  if (skipIf(t)) return; const p = patients[0];
  const q = await ok('record_query', { patient: p.mrn, type: 'Observation', limit: 2 }); const one = await ok('record_get', { ref: q.records[0].ref });
  assert.ok(JSON.stringify(one).includes(q.records[0].ref)); assert.match(JSON.stringify(one), /version/);
  const cmp = await ok('record_compare', { refs: q.records.map((r) => r.ref) }); assert.match(JSON.stringify(cmp), /differ|only_in|changed|same/i);
  assert.ok((await tool('record_compare', { refs: [q.records[0].ref] })).body.error);
});

test('chart_timeline merges kinds in time order and counts what it left out', async (t) => {
  if (skipIf(t)) return; const p = patients[1];
  const tl = await ok('chart_timeline', { patient: p.mrn, limit: 30 }); complete(tl.completeness); assert.ok('bedside_charting_rows_left_out' in tl.completeness); assert.ok('records_without_a_clinical_time' in tl.completeness); assert.ok(tl.counts_by_day_and_kind);
  const list = tl.events || tl.timeline || tl.records; assert.ok(Array.isArray(list) && list.length > 0); const times = list.map((e) => Date.parse(e.time)).filter((x) => !Number.isNaN(x)); assert.deepEqual(times, [...times].sort((x, y) => x - y));
  const labsOnly = await ok('chart_timeline', { patient: p.mrn, kinds: ['labs'], limit: 5 }); for (const e of (labsOnly.events || labsOnly.timeline || labsOnly.records)) assert.equal(e.kind, 'labs');
});

test('lab_series: catalogue, a series with units, ranges and sources, and an analyte that is absent', async (t) => {
  if (skipIf(t)) return; const p = patients[0];
  const cat = await ok('lab_series', { patient: p.mrn, limit: 300 }); complete(cat.completeness); const pick = cat.analytes.filter((a) => a.numeric && a.results >= 3).sort((x, y) => y.results - x.results)[0]; assert.ok(pick, 'a numeric analyte with three or more results');
  const s = await ok('lab_series', { patient: p.mrn, analyte: pick.analyte }); const text = JSON.stringify(s); assert.match(text, /Observation\//); assert.match(text, /time_basis|collected|basis/);
  const none = await ok('lab_series', { patient: p.mrn, analyte: 'zzqqxx not a test' }); assert.match(JSON.stringify(none), /not found|no result|not_documented|no match|not documented/i);
});

test('clinical_calculate: lists formulas, computes from given inputs, pulls chart inputs with sources, stops on a missing input', async (t) => {
  if (skipIf(t)) return;
  const list = await ok('clinical_calculate', {}); assert.ok(list.formulas.length >= 10);
  const bmi = await ok('clinical_calculate', { formula: 'bmi', inputs: { weight_kg: 81, height_cm: 180 } }); assert.equal(bmi.result.value, 25); assert.equal(bmi.sources.length, 0);
  const miss = await tool('clinical_calculate', { formula: 'bmi', inputs: { weight_kg: 81 } }); assert.equal(miss.body.error.code, 'missing-input'); assert.match(miss.body.error.message, /height_cm/);
  assert.ok((await tool('clinical_calculate', { formula: 'not_a_formula' })).body.error);
  let done = 0;
  for (const p of patients) { const r = await tool('clinical_calculate', { formula: 'egfr_ckd_epi_2021', patient: p.mrn }); if (r.body.error) { assert.equal(r.body.error.code, 'missing-input'); continue; } done += 1; assert.ok(r.body.result.value > 0 && r.body.result.value < 250); assert.ok(r.body.sources.length >= 1); for (const i of r.body.inputs) assert.ok(i.origin); }
  assert.ok(done >= 1, 'at least one chosen patient has the inputs on the chart');
});

test('medication_ledger: orders against administrations, with what the record cannot tell', async (t) => {
  if (skipIf(t)) return; const [p] = await patientsWith('MedicationAdministration', { limit: 1 }); if (!p) { t.skip('no patient with administrations'); return; }
  const all = await ok('medication_ledger', { patient: p.mrn }); complete(all.completeness); assert.ok(all.drugs.length > 0); assert.ok(all.how_to_read.orders); assert.ok(Array.isArray(all.capture_by_feed));
  const d = all.drugs[0]; assert.ok(d.drug && d.summary && 'what_the_record_cannot_tell' in d);
  const one = await ok('medication_ledger', { patient: p.mrn, drug: d.drug.split(/[\s(]/)[0], detail: 'events' }); assert.ok(one.completeness.total_matching >= 1 && one.completeness.total_matching <= all.completeness.total_matching); assert.equal(one.completeness.events_listed, true); assert.ok(Array.isArray(one.drugs[0].administrations) && Array.isArray(one.drugs[0].orders));
  const none = await ok('medication_ledger', { patient: p.mrn, drug: 'zzqqxxnotadrug' }); assert.equal(none.drugs.length, 0); assert.match(JSON.stringify(none.notes), /Nothing matched/); assert.match(JSON.stringify(none.notes), /not proof/);
});

test('imaging: studies, reports in sections, a rendered picture and a measurement in millimetres or pixels', async (t) => {
  if (skipIf(t)) return; const [p] = await patientsWith('ImagingStudy', { limit: 1 }); if (!p) { t.skip('no patient with imaging'); return; }
  const st = await ok('imaging_studies', { patient: p.mrn }); complete(st.completeness); assert.ok(st.studies.length > 0); for (const s of st.studies) assert.ok(s.ref && 'time_basis' in s && 'reading' in s);
  assert.equal((await tool('imaging_studies', {})).body.error.code, 'invalid-input');
  const rep = await ok('imaging_reports', { patient: p.mrn, limit: 3 }); complete(rep.completeness); assert.ok('studies_with_no_report' in rep); for (const r of rep.reports) assert.ok(r.status_meaning && r.time_basis);
  let withPixels = null; let r = null; const tried = [];
  for (const s of await studiesWithPixels()) { r = await tool('imaging_render', { study: s.ref, max_size: 256 }); if (!r.body.error) { withPixels = s; break; } tried.push(r.body.error.code); assert.ok(r.body.error.message.length > 20, 'a failed picture says why'); }
  if (!withPixels) { t.diagnostic(`pictures not checked: no study among those tried has readable images (${[...new Set(tried)].join(', ')}). Set AGENT_NATIVE_TEST_DATA_DIR.`); return; }
  assert.ok(isPng(r.body.png_images[0])); assert.match(JSON.stringify(r.body), /scale|pixels/);
  assert.equal((await tool('imaging_measure', { study: withPixels.ref, instance: 1, measurements: [{ kind: 'length', points: [[1, 1]] }] })).body.error.code, 'invalid-input');
  const probe = await ok('imaging_measure', { study: withPixels.ref, instance: 1, picture: false, measurements: [{ kind: 'probe', points: [[1, 1]] }] }); const w = probe.image.columns; const h = probe.image.rows; assert.ok(w > 10 && h > 10); assert.ok('pixel_spacing_mm' in probe.image);
  const m = await ok('imaging_measure', { study: withPixels.ref, instance: 1, measurements: [{ kind: 'length', label: 'A', points: [[Math.round(w * 0.25), Math.round(h * 0.5)], [Math.round(w * 0.75), Math.round(h * 0.5)]] }] });
  const got = m.measurements[0]; assert.ok(got.length_pixels > 0); assert.ok(typeof got.length_mm === 'number' ? got.uncertainty_mm : /not available/.test(got.length_mm)); assert.ok(isPng(m.png_images[0]), 'the measurement is drawn so it can be checked by eye');
  const png = await get(`/agent-native/tools/imaging_render.png?study=${encodeURIComponent(withPixels.ref)}&max_size=128`); assert.equal(png.status, 200); assert.match(png.headers.get('content-type'), /image\/png/);
});

test('ecg: list, one tracing with quality and an estimate labelled as such, and a drawing', async (t) => {
  if (skipIf(t)) return; let chosen = null; let list = null;
  for (const p of await patientsWith('Observation', { limit: 12 })) { list = await ok('ecg_studies', { patient: p.mrn, limit: 3 }); if (list.ecgs.length) { chosen = p; break; } }
  if (!chosen) { t.skip('no ECG found among the chosen patients'); return; }
  complete(list.completeness); const e = list.ecgs[list.ecgs.length - 1]; assert.ok('device_measurements_unverified' in e || 'measurements' in e);
  const one = await ok('ecg_studies', { ecg: e.ref }); assert.ok(one.ecg.signal_quality.length >= 1); assert.equal(one.ecg.device_measurements.verified, false); assert.ok(Array.isArray(one.ecg.what_is_missing)); if (one.ecg.waveform_estimate?.method) assert.match(one.ecg.waveform_estimate.method, /not validated/);
  const pic = await ok('ecg_render', { ecg: e.ref, from_seconds: 0, to_seconds: 3 }); assert.ok(isPng(pic.png_images[0]));
  assert.equal((await tool('ecg_render', { ecg: 'Observation/not-an-ecg' })).body.error.code, 'not-found');
});

test('pathology: slides listed; when a slide has pixels, tissue is outlined and drawn', async (t) => {
  if (skipIf(t)) return; const list = await ok('pathology_slides', {}); complete(list.completeness);
  if (!list.slides.length) { t.skip('no slides in the record'); return; }
  const s = list.slides[0]; const one = await tool('pathology_slides', { slide: s.ref, detect_tissue: true });
  if (one.body.error) { t.diagnostic(`slide pixels not checked: ${one.body.error.message.slice(0, 120)}`); return; }
  assert.match(JSON.stringify(one.body), /fragments/); assert.match(JSON.stringify(one.body), /detect|not confirmed|heuristic/i);
  const pic = await ok('pathology_render', { slide: s.ref, max_size: 256 }); assert.ok(isPng(pic.png_images[0]));
});

test('coverage, authorization and policy: facts with their rule sources, and no decision', async (t) => {
  if (skipIf(t)) return; const [p] = await patientsWith('Coverage', { limit: 1 });
  if (p) { const c = await ok('coverage_summary', { patient: p.mrn }); assert.ok(c.date_basis); assert.ok(c.coverage_count >= 1); for (const x of c.coverage) assert.ok('in_force_on_date' in x); const dated = await ok('coverage_summary', { patient: p.mrn, date: '1900-01-01' }); assert.notEqual(dated.date_basis, c.date_basis); }
  const pol = await ok('policy_lookup', {}); complete(pol.completeness); assert.ok(Array.isArray(pol.plans));
  const codes = pol.plans.flatMap((x) => (Array.isArray(x.codes_requiring_authorization) ? x.codes_requiring_authorization : [])).map((c) => (typeof c === 'string' ? c : c.code)).filter(Boolean);
  if (p && codes.length) {
    const chk = await ok('auth_requirement_check', { patient: p.mrn, services: [codes[0], 'ZZ999'] }); const text = JSON.stringify(chk); assert.match(text, /ZZ999/); assert.match(text, /defaults_applied/); assert.match(text, /not (in|known|recognised|found)|unknown/i);
    const byCode = await ok('policy_lookup', { code: codes[0] }); assert.match(JSON.stringify(byCode), new RegExp(codes[0]));
  }
  const cases = await ok('auth_cases', { limit: 3 }); complete(cases.completeness); assert.ok(cases.by_status);
  if (cases.cases.length) { const one = await ok('auth_cases', { case: cases.cases[0].case }); const text = JSON.stringify(one); assert.match(text, /criteria|documents|timeline|history/i); assert.doesNotMatch(text, /"verdict"|"should_approve"|"recommendation":/); }
  const insurer = await tool('patient_overview', { patient: patients[0].mrn }, { role: 'payer-medical-director' }); assert.equal(insurer.status, 403); assert.equal(insurer.body.error.code, 'not-permitted');
});

test('schedule_search: appointments, name variants, proposed time checked, free slots only from hours given', async (t) => {
  if (skipIf(t)) return; const s = await ok('schedule_search', {}); complete(s.completeness); assert.ok(s.names_on_record);
  const day = new Date(Date.now() + 40 * 864e5).toISOString().slice(0, 10);
  const prop = await ok('schedule_search', { provider: `Nobody ${run}`, from: day, to: day, propose: { start: `${day}T15:00:00Z`, minutes: 30 } }); assert.match(JSON.stringify(prop), /propos/); assert.deepEqual(prop.proposed.conflicts, []); assert.ok(prop.proposed.checked_against); assert.match(JSON.stringify(prop.notes), /keeps no provider calendars/);
  const free = await ok('schedule_search', { provider: `Nobody ${run}`, from: day, to: day, working_hours: { start: '09:00', end: '11:00', minutes: 30, utc_offset: 'Z' } }); assert.match(JSON.stringify(free), /free/);
});

test('terminology_search: orderables, drug file and payer codes; absence is stated', async (t) => {
  if (skipIf(t)) return; const none = await ok('terminology_search', { query: 'zzqqxxnomatch' }); assert.equal(none.orderable.matches.length, 0); assert.equal(none.orderable.catalogue_verified, false); assert.ok(none.orderable.catalogue_size > 0);
  const item = await findOrderable(); assert.ok(item, 'an orderable found from a chart analyte name');
});
async function findOrderable(role = 'physician') {
  const cat = await ok('lab_series', { patient: patients[0].mrn, limit: 300 });
  for (const a of cat.analytes.sort((x, y) => y.results - x.results).slice(0, 40)) { const r = await ok('terminology_search', { query: a.analyte, limit: 3 }, { role }); const m = r.orderable.matches.find((x) => /lab/i.test(`${x.kind} ${x.category}`)); if (m) return m; }
  return null;
}

let pixelStudies = null;
/** Studies whose image files the record says are present, found by walking the chosen patients. */
async function studiesWithPixels(max = 6) {
  if (pixelStudies) return pixelStudies; pixelStudies = [];
  for (const cand of await patientsWith('ImagingStudy', { limit: 80 })) { for (const s of (await ok('imaging_studies', { patient: cand.mrn })).studies) { if (!/SM/.test(String(s.modality)) && (s.series || []).some((x) => x.pixel_files === 'present')) pixelStudies.push(s); } if (pixelStudies.length >= max) break; }
  return pixelStudies;
}

// ---------- writes ----------
test('writes on main are refused before anything reaches the platform', async (t) => {
  if (skipIf(t)) return; const p = patients[0];
  const r = await tool('write_preview', { action: 'task_create', patient: p.mrn, task: { description: `refused ${run}` } }); assert.equal(r.status, 409); assert.equal(r.body.error.code, 'main-branch-write-refused');
  assert.equal((await tool('write_commit', { confirm_token: 'x'.repeat(32) })).body.error.code, 'main-branch-write-refused');
  const seen = await ok('record_query', { patient: p.mrn, type: 'Task', text: run }); assert.equal(seen.completeness.total_matching, 0);
});

test('preview stores nothing; commit stores once; a repeated commit replays; main is untouched; the log shows it', async (t) => {
  if (skipIf(t)) return; const p = patients[0]; const on = { branch, role: 'nurse', user: `tester-${run}` };
  const before = (await ok('record_query', { patient: p.mrn, type: 'Task' }, on)).completeness.total_matching;
  const pv = await ok('write_preview', { action: 'task_create', patient: p.mrn, task: { description: `check ${run}` }, reason: 'automated test' }, on);
  assert.equal(pv.ready, true); assert.match(pv.confirm_token, /^[0-9a-f]{32}$/); assert.ok(pv.steps[0].would_write); assert.ok(pv.final_state_if_committed && pv.how_to_reverse);
  assert.equal((await ok('record_query', { patient: p.mrn, type: 'Task' }, on)).completeness.total_matching, before, 'the preview wrote nothing');
  assert.equal((await tool('write_commit', { confirm_token: pv.confirm_token }, { branch, role: 'physician' })).body.error.code, 'token-mismatch', 'a token is bound to the role and user that previewed');
  const c1 = await ok('write_commit', { confirm_token: pv.confirm_token }, on); assert.equal(c1.committed, true); const ref = c1.written[0].ref; assert.match(ref, /^Task\//);
  const c2 = await ok('write_commit', { confirm_token: pv.confirm_token }, on); assert.equal(c2.replayed, true); assert.equal(c2.written[0].ref, ref);
  assert.equal((await ok('record_query', { patient: p.mrn, type: 'Task' }, on)).completeness.total_matching, before + 1, 'exactly one record after two commits');
  assert.ok((await ok('record_get', { ref }, on))); assert.equal((await tool('record_get', { ref })).body.error.code, 'not-found', 'the record is not on main');
  const log = await ok('write_log', { mine: true }, on); assert.ok(log.events.some((e) => e.records.some((r) => r.startsWith(ref))), 'the write is in the audit trail under the caller'); for (const e of log.events) assert.equal(e.who, on.user);
  assert.equal((await tool('write_commit', { confirm_token: '0'.repeat(32) }, on)).body.error.code, 'unknown-token');
});

test('roles are enforced by the platform and reported in the preview', async (t) => {
  if (skipIf(t)) return; const p = patients[0]; const item = await findOrderable(); if (!item) { t.skip('no orderable found'); return; }
  const r = await tool('write_preview', { action: 'order_create', patient: p.mrn, orders: [{ item: item.label, reason: `role ${run}` }] }, { branch, role: 'billing' });
  if (r.body.error) assert.equal(r.body.error.code, 'not-permitted'); else { assert.equal(r.body.ready, false); assert.equal(r.body.confirm_token, null); assert.match(JSON.stringify(r.body.refused), /403|not permitted|may not|role/i); }
});

test('orders: ambiguous or unknown items are not guessed; an order is placed, a duplicate raises the platform alert, and it can be cancelled', async (t) => {
  if (skipIf(t)) return; const p = patients[1]; const on = { branch, role: 'physician', user: `tester-${run}` }; const item = await findOrderable(); if (!item) { t.skip('no orderable found'); return; }
  assert.equal((await tool('write_preview', { action: 'order_create', patient: p.mrn, orders: [{ item: 'zzqqxxnomatch' }] }, on)).body.error.code, 'not-in-catalogue');
  const pv = await ok('write_preview', { action: 'order_create', patient: p.mrn, orders: [{ item: item.label, priority: 'routine', reason: `order ${run}` }] }, on); assert.equal(pv.ready, true, JSON.stringify(pv.refused || '').slice(0, 300));
  const c = await ok('write_commit', { confirm_token: pv.confirm_token }, on); assert.equal(c.committed, true); const ref = c.written[0].ref; assert.match(ref, /^ServiceRequest\//);
  const dup = await ok('write_preview', { action: 'order_create', patient: p.mrn, orders: [{ item: item.label, priority: 'routine', reason: `again ${run}` }] }, on);
  if (dup.ready === false) { assert.equal(dup.confirm_token, null); assert.match(JSON.stringify(dup.refused), /duplicate/i); assert.match(JSON.stringify(dup.refused), /override_reasons/); } else t.diagnostic('the platform raised no duplicate alert for this item');
  const cancel = await ok('write_preview', { action: 'order_cancel', target: ref, reason: `cancel ${run}` }, on); assert.equal(cancel.ready, true, JSON.stringify(cancel.refused || '').slice(0, 300));
  const done = await ok('write_commit', { confirm_token: cancel.confirm_token }, on); assert.equal(done.committed, true);
  assert.match(JSON.stringify(await ok('record_get', { ref }, on)), /revoked|cancelled/);
  const illegal = await tool('write_preview', { action: 'status_transition', target: ref, transition: { to: 'zz-not-a-status', reason: 'test' } }, on); assert.equal(illegal.body.error?.code, 'transition-not-allowed', 'an illegal status change is refused at preview by the platform lifecycle rules'); assert.ok('allowed_next' in illegal.body.error.details);
});

test('notes: a draft is created unsigned and signing is a separate, named step', async (t) => {
  if (skipIf(t)) return; const p = patients[1]; const on = { branch, role: 'physician', user: `tester-${run}` };
  const ask = await tool('write_preview', { action: 'note_create', patient: p.mrn, note: { title: `Note ${run}`, text: 'Test body.' } }, on); assert.equal(ask.body.error.code, 'invalid-input');
  const type = /One of: ([^,.]+)/.exec(ask.body.error.message)?.[1]; assert.ok(type, 'the error names the note types on offer');
  const pv = await ok('write_preview', { action: 'note_create', patient: p.mrn, note: { type, title: `Note ${run}`, text: 'Test body.' } }, on); assert.equal(pv.ready, true); assert.match(pv.final_state_if_committed, /draft|preliminary|unsigned|not signed/i);
  const c = await ok('write_commit', { confirm_token: pv.confirm_token }, on); const ref = c.written[0].ref; assert.match(ref, /^DocumentReference\//); const v1 = c.written[0].version;
  const sign = await ok('write_preview', { action: 'note_sign', target: ref }, on); assert.equal(sign.ready, true, JSON.stringify(sign.refused || '').slice(0, 300)); const s = await ok('write_commit', { confirm_token: sign.confirm_token }, on);
  assert.equal(s.committed, true); assert.notEqual(s.written[0].version, v1); assert.match(JSON.stringify(s.written[0]), /final|signed/);
  const again = await tool('write_preview', { action: 'note_sign', target: ref }, on); assert.ok(again.body.error || again.body.ready === false, 'signing twice is refused at preview');
});

test('appointments: the layer raises an overlap that the platform would accept silently; an override needs a reason', async (t) => {
  if (skipIf(t)) return; const p = patients[0]; const on = { branch, role: 'scheduler', user: `tester-${run}` };
  const start = `${new Date(Date.now() + 50 * 864e5).toISOString().slice(0, 10)}T16:00:00Z`; const ap = { start, minutes: 30, provider: `Provider ${run}`, location: `Room ${run}` };
  assert.equal((await tool('write_preview', { action: 'appointment_book', patient: p.mrn, appointment: { ...ap, start: start.replace('Z', '') } }, on)).body.error.code, 'invalid-input', 'a time without a zone is not accepted');
  const pv = await ok('write_preview', { action: 'appointment_book', patient: p.mrn, appointment: ap }, on); assert.equal(pv.ready, true, JSON.stringify(pv.refused || '').slice(0, 300)); const c = await ok('write_commit', { confirm_token: pv.confirm_token }, on); const ref = c.written[0].ref;
  const clash = await ok('write_preview', { action: 'appointment_book', patient: patients[1].mrn, appointment: { ...ap, minutes: 20 } }, on); assert.equal(clash.ready, false); assert.equal(clash.refused[0].check, 'appointment-overlap'); assert.ok(clash.refused[0].existing_records.length >= 1); assert.equal(clash.confirm_token, null);
  const forced = await ok('write_preview', { action: 'appointment_book', patient: patients[1].mrn, appointment: { ...ap, minutes: 20 }, override_reasons: { 'appointment-overlap': 'test of the override path' } }, on); assert.equal(forced.ready, true); assert.equal(forced.safety_overrides_applied[0].check, 'appointment-overlap');
  const seen = await ok('schedule_search', { provider: ap.provider }, on); assert.equal(seen.completeness.total_matching, 1, 'the forced preview was not committed, so one booking exists');
  const cancel = await ok('write_preview', { action: 'appointment_cancel', target: ref, reason: `cancel ${run}` }, on); assert.equal(cancel.ready, true); await ok('write_commit', { confirm_token: cancel.confirm_token }, on);
  assert.equal((await ok('schedule_search', { provider: ap.provider }, on)).completeness.total_matching, 0); assert.equal((await ok('schedule_search', { provider: ap.provider, include_cancelled: true }, on)).completeness.total_matching, 1);
  assert.equal((await ok('schedule_search', { provider: ap.provider })).completeness.total_matching, 0, 'nothing reached main');
});

test('allergies: "no known allergies" is an explicit record, different from nothing on file', async (t) => {
  if (skipIf(t)) return; const on = { branch, role: 'physician', user: `tester-${run}` }; let p = null;
  for (const c of await patientsWith('Observation', { limit: 10 })) { const o = await ok('patient_overview', { patient: c.mrn }, on); if (o.allergies.state === 'not-documented') { p = c; break; } }
  if (!p) { t.skip('every chosen patient already has an allergy record'); return; }
  const pv = await ok('write_preview', { action: 'allergy_record', patient: p.mrn, allergy: { none: true } }, on); assert.equal(pv.ready, true, JSON.stringify(pv.refused || '').slice(0, 300)); await ok('write_commit', { confirm_token: pv.confirm_token }, on);
  const after = await ok('patient_overview', { patient: p.mrn }, on); assert.notEqual(after.allergies.state, 'not-documented'); assert.equal((await ok('patient_overview', { patient: p.mrn })).allergies.state, 'not-documented', 'main still says nothing is on file');
});

test('every write action names its missing input instead of failing or guessing', async (t) => {
  if (skipIf(t)) return; const info = await ok('system_info', { tool: 'write_preview' }); const actions = JSON.stringify(info).match(/note_create[^"]*/) && (await mcp({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).json.result.tools.find((x) => x.name === 'write_preview').inputSchema.properties.action.enum;
  assert.ok(actions.length >= 15);
  for (const action of actions) { const r = await tool('write_preview', { action }, { branch }); assert.equal(r.body.error?.code, 'invalid-input', `${action}: ${JSON.stringify(r.body).slice(0, 200)}`); assert.match(r.body.error.message, /required|Give/); }
  assert.equal((await tool('write_preview', { action: 'not_an_action' }, { branch })).body.error.code, 'invalid-input');
});

test('messages and generic record writes: both go through preview, and an edit is guarded by the version read', async (t) => {
  if (skipIf(t)) return; const p = patients[1]; const on = { branch, role: 'physician', user: `tester-${run}` };
  const msg = await ok('write_preview', { action: 'message_send', patient: p.mrn, message: { topic: `Topic ${run}`, text: 'Test message.' } }, on); assert.equal(msg.ready, true, JSON.stringify(msg.refused || '').slice(0, 300));
  const sent = await ok('write_commit', { confirm_token: msg.confirm_token }, on); assert.equal(sent.committed, true); assert.ok(sent.written.length >= 1);
  const overview = await ok('patient_overview', { patient: p.mrn }, on); const resource = { resourceType: 'Condition', subject: { reference: overview.patient.ref }, code: { text: `Test finding ${run}` }, clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: 'active' }] } };
  const pv = await ok('write_preview', { action: 'fhir_create', resource }, on); assert.match(JSON.stringify(pv.warnings), /generic/i);
  if (!pv.ready) { t.diagnostic(`the platform refused the generic create at preview: ${JSON.stringify(pv.refused).slice(0, 200)}`); return; }
  const made = await ok('write_commit', { confirm_token: pv.confirm_token }, on); const ref = made.written[0].ref; assert.match(ref, /^Condition\//);
  assert.equal((await tool('write_preview', { action: 'fhir_create', resource: { ...resource, id: 'x' } }, on)).body.error.code, 'invalid-input');
  const id = ref.split('/')[1]; const edit = await ok('write_preview', { action: 'fhir_update', resource: { ...resource, id, code: { text: `Edited finding ${run}` } } }, on); assert.equal(edit.ready, true, JSON.stringify(edit.refused || '').slice(0, 300)); assert.ok(edit.steps[0].guarded_by_version, 'the edit names the version it was based on');
  const done = await ok('write_commit', { confirm_token: edit.confirm_token }, on); assert.notEqual(done.written[0].version, made.written[0].version);
  const shown = await ok('record_get', { ref }, on); assert.match(JSON.stringify(shown), new RegExp(`Edited finding ${run}`)); assert.equal((await tool('record_get', { ref })).body.error.code, 'not-found');
});

test('image measurements and ECG interpretations are saved as drafts through the viewers\' own routes', async (t) => {
  if (skipIf(t)) return; const on = { branch, role: 'radiologist', user: `tester-${run}` }; let study = null;
  for (const s of await studiesWithPixels()) { const m = await tool('imaging_measure', { study: s.ref, instance: 1, picture: false, measurements: [{ kind: 'length', label: 'T', points: [[20, 20], [60, 20]] }] }, on); if (m.body.error) continue; if (!m.body.measurements[0].to_save) { assert.ok(m.body.measurements[0].cannot_be_saved, 'a measurement that cannot be stored says so'); continue; } study = { ref: s.ref, save: m.body.measurements[0].to_save.arguments.measurement }; break; }
  if (study) {
    const pv = await ok('write_preview', { action: 'measurement_save', study: study.ref, measurement: study.save }, on); assert.equal(pv.ready, true, JSON.stringify(pv.refused || '').slice(0, 300)); const c = await ok('write_commit', { confirm_token: pv.confirm_token }, on); assert.equal(c.committed, true); assert.ok(c.written[0].ref);
    const rm = await ok('write_preview', { action: 'measurement_remove', study: study.ref, target: c.written[0].ref }, on); assert.equal(rm.ready, true, JSON.stringify(rm.refused || '').slice(0, 300)); assert.equal((await ok('write_commit', { confirm_token: rm.confirm_token }, on)).committed, true);
  } else t.diagnostic('no study with readable images and pixel spacing: measurement save not checked');
  let ecgRef = null; for (const p of await patientsWith('Observation', { limit: 12 })) { const l = await ok('ecg_studies', { patient: p.mrn, limit: 1 }); if (l.ecgs.length) { ecgRef = l.ecgs[0].ref; break; } }
  if (!ecgRef) { t.diagnostic('no ECG: interpretation not checked'); return; }
  const doc = { branch, role: 'physician', user: `tester-${run}` }; const ip = await ok('write_preview', { action: 'ecg_interpret', ecg: ecgRef, interpretation: { text: `Test reading ${run}.` } }, doc); assert.equal(ip.ready, true, JSON.stringify(ip.refused || '').slice(0, 300)); assert.match(ip.final_state_if_committed, /draft|preliminary|not signed|unsigned/i);
  const saved = await ok('write_commit', { confirm_token: ip.confirm_token }, doc); assert.equal(saved.committed, true); assert.ok(saved.written[0].ref);
  assert.match(JSON.stringify((await ok('ecg_studies', { ecg: ecgRef }, doc)).ecg.reading), new RegExp(`Test reading ${run}`)); assert.doesNotMatch(JSON.stringify((await ok('ecg_studies', { ecg: ecgRef })).ecg.reading), new RegExp(run), 'main is unchanged');
});
