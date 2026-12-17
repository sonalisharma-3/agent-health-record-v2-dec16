// End-to-end automated test suite for the Agent-Native Hospital Layer.
// Runs against the live platform server (ephemeral port) using an isolated sandbox branch
// for all write tests (never mutates main) and dynamically selects non-practice patients.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore, createApp } from '../../../server/index.mjs';

let store;
let server;
let baseUrl;
let sandboxBranch;
let samplePatient;
let sampleEcgId = null;
let samplePacsStudyId = null;
let sampleSlideStudyId = null;
let sampleReportId = null;

async function mcpCall(method, params = {}, { branch = sandboxBranch, role = 'physician', sessionId = null } = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-Role': role,
    'X-User-Id': `test-${role}`,
    ...(sessionId ? { 'Mcp-Session-Id': sessionId } : {}),
  };
  const res = await fetch(`${baseUrl}/agent-native/mcp?branch=${encodeURIComponent(branch)}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const json = await res.json();
  return { status: res.status, sessionId: res.headers.get('mcp-session-id'), json };
}

async function callTool(name, args = {}, opts = {}) {
  const { status, json } = await mcpCall('tools/call', { name, arguments: args }, opts);
  assert.equal(status, 200, `HTTP 200 expected for ${name}`);
  assert.ok(json.result, `JSON-RPC result expected for ${name}: ${JSON.stringify(json)}`);
  return {
    isError: Boolean(json.result.isError),
    data: json.result.structuredContent || JSON.parse(json.result.content[0].text),
  };
}

test.before(async () => {
  store = await openStore();
  sandboxBranch = await store.fork({ parentBranch: 'main', kind: 'sandbox' });
  server = createApp({ store, auth: { demo: true } });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;

  // Dynamically discover a real patient with clinical data (preferring non-practice patients)
  const patients = await store.query('Patient', {}, { branch: sandboxBranch });
  assert.ok(patients.length > 0, 'Database must contain at least one patient');
  // Pick a patient from the middle/end of the list to avoid practice-task bias
  const sorted = [...patients].sort((a, b) => a.id.localeCompare(b.id));
  for (const pt of sorted.slice(Math.floor(sorted.length / 2))) {
    const obs = await store.query('Observation', { patient: `Patient/${pt.id}` }, { branch: sandboxBranch });
    if (obs.length >= 10) {
      samplePatient = pt;
      break;
    }
  }
  samplePatient ||= sorted[0];

  // Discover sample ImagingStudy (PACS & WSI), ECG Observation, and DiagnosticReport
  const studies = await store.query('ImagingStudy', {}, { branch: sandboxBranch });
  const pacsStudy = studies.find((s) => !(s.modality || []).some((m) => m.code === 'SM'));
  const slideStudy = studies.find((s) => (s.modality || []).some((m) => m.code === 'SM'));
  if (pacsStudy) samplePacsStudyId = pacsStudy.id;
  if (slideStudy) sampleSlideStudyId = slideStudy.id;

  const reports = await store.query('DiagnosticReport', { patient: `Patient/${samplePatient.id}` }, { branch: sandboxBranch });
  if (reports.length) sampleReportId = reports[0].id;

  // Find an ECG across first few patients if samplePatient has none
  const checkObs = await store.query('Observation', { patient: `Patient/${samplePatient.id}` }, { branch: sandboxBranch });
  const ecgHit = checkObs.find((o) => (o.component || []).some((c) => c.valueSampledData));
  if (ecgHit) sampleEcgId = ecgHit.id;
});

test.after(async () => {
  if (sandboxBranch) {
    try { await store.dropBranch(sandboxBranch); } catch { /* ignore */ }
  }
  if (server) await new Promise((resolve) => server.close(resolve));
  if (store) await store.close();
});

test('1. Discoverability: /agent-native/info serves JSON and HTML catalog with 49 tools', async () => {
  const resJson = await fetch(`${baseUrl}/agent-native/info?branch=${encodeURIComponent(sandboxBranch)}&format=json`);
  assert.equal(resJson.status, 200);
  const info = await resJson.json();
  assert.equal(info.totalTools, 49, `Expected 49 tools, got ${info.totalTools}`);
  assert.ok(info.namespaces.length >= 11);
  assert.equal(info.branch, sandboxBranch);

  const resHtml = await fetch(`${baseUrl}/agent-native/info?branch=${encodeURIComponent(sandboxBranch)}`, {
    headers: { Accept: 'text/html' },
  });
  assert.equal(resHtml.status, 200);
  const html = await resHtml.text();
  assert.match(html, /Healthcare InSilico Agent-Native Hospital MCP Server/);
  assert.match(html, /patient\.resolve/);
});

test('2. MCP Streamable HTTP lifecycle: initialize, ping, tools/list, resources/read', async () => {
  const init = await mcpCall('initialize', { protocolVersion: '2025-03-26', clientInfo: { name: 'test-client', version: '1.0' } });
  assert.equal(init.status, 200);
  assert.ok(init.sessionId, 'Mcp-Session-Id header returned');
  assert.equal(init.json.result.serverInfo.name, 'healthcare-insilico-agent-native');
  assert.equal(init.json.result._meta.branch, sandboxBranch);

  const ping = await mcpCall('ping', {}, { sessionId: init.sessionId });
  assert.equal(ping.json.result.ok, true);

  const list = await mcpCall('tools/list', {}, { sessionId: init.sessionId });
  assert.equal(list.json.result.tools.length, 49);

  const resRead = await mcpCall('resources/read', { uri: 'agent-native://info' }, { sessionId: init.sessionId });
  assert.equal(resRead.json.result.contents[0].mimeType, 'application/json');
});

test('3. Namespace: patient (resolve, census_search, chart_snapshot, problems_reconcile, state_diff)', async () => {
  const r1 = await callTool('patient.resolve', { identifier: samplePatient.id });
  assert.equal(r1.isError, false);
  assert.equal(r1.data.resolved, true);
  assert.equal(r1.data.patient.id, samplePatient.id);
  assert.ok(r1.data.inventory);

  const r2 = await callTool('patient.census_search', { limit: 10 });
  assert.equal(r2.isError, false);
  assert.ok(r2.data.patients.length > 0);
  assert.ok(Array.isArray(r2.data.normalizedUnits));

  const r3 = await callTool('patient.chart_snapshot', { patient: samplePatient.id, detail: 'standard' });
  assert.equal(r3.isError, false);
  assert.ok(r3.data.temporalAnchor);
  assert.ok(Array.isArray(r3.data.missingness));

  const r4 = await callTool('patient.problems_reconcile', { patient: samplePatient.id });
  assert.equal(r4.isError, false);
  assert.ok(typeof r4.data.rawCount === 'number');
  assert.ok(r4.data.deduplicatedCount <= r4.data.rawCount);

  const r5 = await callTool('patient.state_diff', { patient: samplePatient.id });
  assert.equal(r5.isError, false);
});

test('4. Namespace: timeline (compile, med_response, encounter_movements, shift_handoff)', async () => {
  const t1 = await callTool('timeline.compile', { patient: samplePatient.id, limit: 40 });
  assert.equal(t1.isError, false);
  assert.ok(Array.isArray(t1.data.events));

  const t2 = await callTool('timeline.med_response', { patient: samplePatient.id, medication: 'a', targetMetric: 'Creatinine' });
  assert.equal(t2.isError, false);
  assert.ok(Array.isArray(t2.data.pairs));

  const t3 = await callTool('timeline.encounter_movements', { patient: samplePatient.id });
  assert.equal(t3.isError, false);
  assert.ok(Array.isArray(t3.data.encounters));

  const t4 = await callTool('timeline.shift_handoff', { patient: samplePatient.id });
  assert.equal(t4.isError, false);
  assert.ok(t4.data.news2);
});

test('5. Namespace: labs (query, trend_analyze, panel_grid, renal_hepatic_profile)', async () => {
  const l1 = await callTool('labs.query', { patient: samplePatient.id, limit: 25 });
  assert.equal(l1.isError, false);
  assert.ok(Array.isArray(l1.data.results));
  for (const row of l1.data.results) {
    assert.notEqual(row.displayValue, 'undefined', 'Lab displayValue must never be literal "undefined"');
  }

  const l2 = await callTool('labs.trend_analyze', { patient: samplePatient.id, analyte: 'Creatinine' });
  assert.equal(l2.isError, false);

  const l3 = await callTool('labs.panel_grid', { patient: samplePatient.id, panel: 'CMP' });
  assert.equal(l3.isError, false);
  assert.ok(Array.isArray(l3.data.rows));

  const l4 = await callTool('labs.renal_hepatic_profile', { patient: samplePatient.id });
  assert.equal(l4.isError, false);
  assert.ok(l4.data.renal && l4.data.hepatic);
});

test('6. Namespace: meds (reconcile, exposure_summary, mar_history, safety_screen, dispense_audit)', async () => {
  const m1 = await callTool('meds.reconcile', { patient: samplePatient.id });
  assert.equal(m1.isError, false);
  assert.ok(Array.isArray(m1.data.reconciled));

  const m2 = await callTool('meds.exposure_summary', { patient: samplePatient.id });
  assert.equal(m2.isError, false);
  assert.ok(Array.isArray(m2.data.exposures));

  const m3 = await callTool('meds.mar_history', { patient: samplePatient.id });
  assert.equal(m3.isError, false);
  assert.ok(Array.isArray(m3.data.days));

  const m4 = await callTool('meds.safety_screen', { patient: samplePatient.id, proposedMedication: 'Vancomycin' });
  assert.equal(m4.isError, false);
  assert.ok(m4.data.allergyStatus);

  const m5 = await callTool('meds.dispense_audit', { patient: samplePatient.id });
  assert.equal(m5.isError, false);
  assert.ok(Array.isArray(m5.data.dispenses));
});

test('7. Namespace: pacs & visual compositor render endpoint', async () => {
  const p1 = await callTool('pacs.search_studies', { status: 'all', limit: 15 });
  assert.equal(p1.isError, false);
  assert.ok(p1.data.counts);

  if (samplePacsStudyId) {
    const p2 = await callTool('pacs.inspect_dicom', { studyId: samplePacsStudyId });
    assert.equal(p2.isError, false);
    assert.equal(p2.data.studyId, samplePacsStudyId);

    const p3 = await callTool('pacs.measure_geometry', {
      studyId: samplePacsStudyId,
      segments: [
        { label: 'Cardiac width', points: [[150, 260], [280, 260]] },
        { label: 'Thoracic width', points: [[90, 270], [350, 270]] },
      ],
      computeRatio: { numeratorIndex: 0, denominatorIndex: 1, name: 'CTR' },
    });
    assert.equal(p3.isError, false);
    assert.equal(p3.data.computedRatio.name, 'CTR');
    assert.equal(p3.data.computedRatio.value, 0.5);

    const p4 = await callTool('pacs.render_composite', { studyIds: [samplePacsStudyId], windowPreset: 'cta_pe' });
    assert.equal(p4.isError, false);
    assert.match(p4.data.svg, /<svg/);

    const p5 = await callTool('pacs.worklist_triage', { studyId: samplePacsStudyId });
    assert.equal(p5.isError, false);
    assert.ok(p5.data.ehrClinicalContext);

    const svgRes = await fetch(`${baseUrl}/agent-native/render/pacs/${samplePacsStudyId}?branch=${encodeURIComponent(sandboxBranch)}`);
    assert.equal(svgRes.status, 200);
    assert.match(svgRes.headers.get('content-type') || '', /image\/svg\+xml/);
  }
});

test('8. Namespace: ecg & pathology', async () => {
  const e1 = await callTool('ecg.list_and_triage', { patient: samplePatient.id });
  assert.equal(e1.isError, false);
  assert.ok(Array.isArray(e1.data.ecgs));

  if (sampleEcgId) {
    const e2 = await callTool('ecg.analyze_intervals', { ecgId: sampleEcgId });
    assert.equal(e2.isError, false);
    assert.ok(e2.data.qtcMultiFormula);

    const e3 = await callTool('ecg.render_strip', { ecgId: sampleEcgId });
    assert.equal(e3.isError, false);
    assert.match(e3.data.svg, /<svg/);
  }

  const pa1 = await callTool('pathology.inventory', {});
  assert.equal(pa1.isError, false);
  assert.ok(Array.isArray(pa1.data.slidesWithoutCase));

  if (sampleSlideStudyId) {
    const pa2 = await callTool('pathology.inspect_pyramid', { slideStudyId: sampleSlideStudyId });
    assert.equal(pa2.isError, false);

    const pa3 = await callTool('pathology.measure_annotations', {
      slideStudyId: sampleSlideStudyId,
      adHocPolylines: [{ label: 'Curved biopsy core', kind: 'line', points: [[1000, 1000], [2000, 1500], [3000, 1200]] }],
    });
    assert.equal(pa3.isError, false);
    assert.equal(pa3.data.adHocMeasurements.length, 1);
    assert.ok(pa3.data.adHocMeasurements[0].lengthPx > 2000);

    const pa4 = await callTool('pathology.tile_locator', { slideStudyId: sampleSlideStudyId });
    assert.equal(pa4.isError, false);
    assert.match(pa4.data.svg, /<svg/);
  }
});

test('9. Namespaces: docs, terminology, payer, ops', async () => {
  const d1 = await callTool('docs.search_chart', { patient: samplePatient.id, query: 'the|patient|chest|normal' });
  assert.equal(d1.isError, false);
  assert.ok(Array.isArray(d1.data.hits));

  if (sampleReportId) {
    const d2 = await callTool('docs.parse_and_diff_reports', { reportId: sampleReportId });
    assert.equal(d2.isError, false);
    assert.ok(d2.data.primary);
  }

  const d3 = await callTool('docs.portal_communications', { patient: samplePatient.id });
  assert.equal(d3.isError, false);

  const tm1 = await callTool('terminology.resolve_orderable', { query: 'hepatic function panel' });
  assert.equal(tm1.isError, false);
  assert.ok(tm1.data.matchCount > 0);
  assert.ok(tm1.data.catalogNote);

  const tm2 = await callTool('terminology.crosswalk', { codes: ['HYDR2', 'HEPA5I', '50912'] });
  assert.equal(tm2.isError, false);
  assert.equal(tm2.data.resolvedCount, 3);

  const tm3 = await callTool('terminology.reference_lookup', { query: '71275' });
  assert.equal(tm3.isError, false);
  assert.ok(tm3.data.referenceTablesStatus);

  const py1 = await callTool('payer.coverage_and_policy_explorer', { patient: samplePatient.id });
  assert.equal(py1.isError, false);

  const py2 = await callTool('payer.pa_requirement_check', { patient: samplePatient.id, serviceCodes: ['71275'] });
  assert.equal(py2.isError, false);
  assert.equal(py2.data.readOnly, true);

  const py3 = await callTool('payer.evidence_to_criteria', {
    patient: samplePatient.id,
    customCriteria: ['Emergency department admission', 'Elevated creatinine'],
  });
  assert.equal(py3.isError, false);
  assert.equal(py3.data.criteriaMapped, 2);

  const py4 = await callTool('payer.auth_claim_forensics', { limit: 10 });
  assert.equal(py4.isError, false);

  const py5 = await callTool('payer.billing_queue_search', { queue: 'coding', limit: 10 });
  assert.equal(py5.isError, false);

  const op1 = await callTool('ops.schedule_find_slots', { patient: samplePatient.id, startDate: '2026-12-20', days: 7 });
  assert.equal(op1.isError, false);
  assert.ok(op1.data.openSlotsFound > 0);

  const op2 = await callTool('ops.role_permission_advisor', { role: 'physician', resourceType: 'DocumentReference', interaction: 'sign' });
  assert.equal(op2.isError, false);
  assert.equal(op2.data.actionCheck.allowed, true);
});

test('10. Namespace: agent (discover, batch, provenance_trace, safe_write + branch isolation + role boundary)', async () => {
  // Discover & recommend
  const disc = await callTool('agent.discover', { task: 'Check serial creatinine trend and medication safety' });
  assert.equal(disc.isError, false);
  assert.ok(disc.data.recommendedTools.length > 0);

  // Batch parallel reads + reject write tool inside batch
  const batch = await callTool('agent.batch', {
    calls: [
      { id: 'c1', tool: 'patient.resolve', arguments: { identifier: samplePatient.id } },
      { id: 'c2', tool: 'terminology.crosswalk', arguments: { codes: ['HYDR2'] } },
      { id: 'c3', tool: 'agent.safe_write', arguments: { action: 'create_and_sign_note', payload: {} } },
    ],
  });
  assert.equal(batch.isError, false);
  assert.equal(batch.data.succeeded, 2);
  assert.equal(batch.data.failed, 1);

  // Safe write dry_run -> commit on sandbox branch, verify NOT on main
  const dry = await callTool('agent.safe_write', {
    mode: 'dry_run',
    action: 'create_and_sign_note',
    patient: samplePatient.id,
    payload: { title: 'Agent-Native Test Note', text: 'Verified via automated test on sandbox branch.', sign: true },
  });
  assert.equal(dry.isError, false);
  assert.equal(dry.data.mode, 'dry_run');

  const commit = await callTool('agent.safe_write', {
    mode: 'commit',
    action: 'create_and_sign_note',
    patient: samplePatient.id,
    payload: { title: 'Agent-Native Test Note', text: 'Verified via automated test on sandbox branch.', sign: true },
  });
  assert.equal(commit.isError, false);
  assert.equal(commit.data.mode, 'commit');
  assert.equal(commit.data.receipt.docStatus, 'final');

  const noteId = commit.data.receipt.id;
  const onSandbox = await store.get('DocumentReference', noteId, { branch: sandboxBranch });
  const onMain = await store.get('DocumentReference', noteId, { branch: 'main' });
  assert.ok(onSandbox, 'Note must exist on sandbox branch');
  assert.equal(onMain, null, 'Note MUST NOT leak onto main branch');

  // Provenance trace on newly written signed note
  const prov = await callTool('agent.provenance_trace', { refs: [`DocumentReference/${noteId}`] });
  assert.equal(prov.isError, false);
  assert.equal(prov.data.traces[0].found, true);
  assert.ok(prov.data.traces[0].versionHistory.length >= 2, 'Draft + signed version history tracked');

  // Role boundary: insurer role refused hospital-chart tools
  const refused = await callTool('patient.chart_snapshot', { patient: samplePatient.id }, { role: 'payer-medical-director' });
  assert.equal(refused.isError, true);
  assert.equal(refused.data.status, 403);

  // BLOCK_MAIN_WRITES guard
  const prevBlock = process.env.BLOCK_MAIN_WRITES;
  process.env.BLOCK_MAIN_WRITES = '1';
  try {
    const blocked = await callTool('agent.safe_write', {
      mode: 'commit',
      action: 'send_patient_message',
      patient: samplePatient.id,
      payload: { subject: 'Blocked', body: 'Should never write to main' },
    }, { branch: 'main' });
    assert.equal(blocked.isError, true);
    assert.equal(blocked.data.status, 403);
  } finally {
    if (prevBlock === undefined) delete process.env.BLOCK_MAIN_WRITES;
    else process.env.BLOCK_MAIN_WRITES = prevBlock;
  }
});
