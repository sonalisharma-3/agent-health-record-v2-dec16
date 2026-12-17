// Unit tests: pure functions on made-up inputs. No database, no patient data.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { PLATFORM } from './support/harness.mjs';

const L = (f) => import(path.join(PLATFORM, 'server/agent-native/fable', f));
const util = await L('util.mjs'); const raster = await L('raster.mjs'); const vocab = await L('vocab.mjs');
const registry = await L('registry.mjs'); const mcp = await L('mcp.mjs');
const labs = await L('tools/labs.mjs'); const imaging = await L('tools/imaging.mjs'); const ecg = await L('tools/ecg.mjs');
const pathology = await L('tools/pathology.mjs'); const schedule = await L('tools/schedule.mjs');

test('date bounds: a bare day is widened so no local time on that day is cut; a timed bound is exact', () => {
  const day = Date.parse('2001-02-03T00:00:00Z');
  assert.equal(util.bound('2001-02-03', 'from'), day - 14 * 3600e3);
  assert.equal(util.bound('2001-02-03', 'to'), day + 36 * 3600e3);
  assert.equal(util.bound('2001-02-03T10:00:00Z', 'from'), Date.parse('2001-02-03T10:00:00Z'));
  assert.ok(util.bound('2001-02', 'to') > Date.parse('2001-02-28T23:59:59Z'));
  assert.ok(util.bound('2001', 'to') > Date.parse('2001-12-31T23:59:59Z'));
  assert.equal(util.bound('', 'from'), null);
  assert.throws(() => util.bound('next tuesday', 'from'), (e) => e.code === 'invalid-input');
  assert.equal(util.precisionOf('2001'), 'year'); assert.equal(util.precisionOf('2001-02'), 'month'); assert.equal(util.precisionOf('2001-02-03'), 'day'); assert.equal(util.precisionOf('2001-02-03T04:05'), 'time');
});

test('numbers: floating-point noise is removed, nothing else is rounded away', () => {
  assert.equal(util.clean(0.1 + 0.2), 0.3); assert.equal(util.clean(12.500000000000002), 12.5); assert.equal(util.clean(-0), 0);
  assert.equal(util.clean(null), null); assert.equal(util.clean('abc'), null); assert.equal(util.round(1.005, 2), 1.01); assert.equal(util.round(undefined), null);
});

test('value text: comparators and trailing words are kept apart from the number; non-numbers stay text', () => {
  assert.deepEqual(util.parseValueText('<0.01'), { comparator: '<', number: 0.01, rest: null, text: '<0.01' });
  assert.equal(util.parseValueText('≥ 60').comparator, '>='); assert.equal(util.parseValueText('12.5 units').rest, 'units');
  assert.equal(util.parseValueText('NEG').number, null); assert.equal(util.parseValueText('1:40').number, null, 'a titre is not a number');
  assert.equal(util.parseValueText('').text, null);
});

test('report sections: headings are found, unknown headings are kept, missing sections are absent (not empty)', () => {
  const r = util.reportSections('EXAMINATION: Two views.\n\nINDICATION: Cough.\n\nFINDINGS: Line one.\nLine two.\n\nODD HEADING: Kept.\n');
  assert.equal(r.byKey.findings, 'Line one.\nLine two.'); assert.ok(r.byKey.indication); assert.equal(r.byKey.impression, undefined);
  assert.ok(r.sections.some((s) => s.heading === 'ODD HEADING' && s.text === 'Kept.'));
  assert.deepEqual(util.reportSections(null), { sections: [], byKey: {} });
});

test('sentence diff ignores case and spacing and keeps order', () => {
  const d = util.diffSentences('Heart is normal. Lungs are clear.', 'heart is  NORMAL. Small effusion.');
  assert.deepEqual(d.in_both, ['Heart is normal.']); assert.deepEqual(d.only_in_first, ['Lungs are clear.']); assert.deepEqual(d.only_in_second, ['Small effusion.']);
});

test('field diff reports changed, added and removed paths', () => {
  const d = util.diffFields({ a: 1, b: { c: 2 }, gone: true }, { a: 1, b: { c: 3 }, added: 'x' });
  const text = JSON.stringify(d); assert.match(text, /b\.c/); assert.match(text, /gone/); assert.match(text, /added/); assert.doesNotMatch(text, /"a"/);
});

test('completeness block always says whether a list was cut', () => {
  assert.deepEqual(util.completeness(10, 4), { total_matching: 10, returned: 4, truncated: true }); assert.equal(util.completeness(3, 3).truncated, false);
  assert.equal(util.intArg('7', 5, 1, 6), 6); assert.equal(util.intArg(undefined, 5, 1, 6), 5); assert.deepEqual(util.listArg('a, b,,c'), ['a', 'b', 'c']);
});

test('PNG encoder writes a valid image of the size drawn', () => {
  const c = new raster.Canvas(40, 20); c.line?.(0, 0, 39, 19, raster.YELLOW); raster.drawTicks(c, { unitsPerPixel: 2 });
  const png = c.png ? c.png() : raster.encodePng(c.data, c.width, c.height); const info = raster.pngInfo(png);
  assert.equal(info.width, 40); assert.equal(info.height, 20); assert.equal(Buffer.from(png).subarray(1, 4).toString(), 'PNG'); assert.equal(raster.pngInfo(Buffer.from('not a png, just text here')), null);
});

test('vocabulary: every table is general, and lookups never return nothing for an unknown word', () => {
  assert.ok(vocab.labAlternatives('zzunknownzz').length >= 1); assert.ok(vocab.drugAlternatives('zzunknownzz').includes('zzunknownzz'));
  assert.deepEqual(vocab.drugClassesOf('zzunknownzz'), []); assert.match(vocab.VOCAB_NOTE, /unverified/);
  for (const [cls, list] of Object.entries(vocab.DRUG_CLASSES)) assert.ok(Array.isArray(list) && list.length, cls);
});

test('formulas: each has an expression, a reference and inputs; published values are reproduced', () => {
  const f = Object.fromEntries(labs.FORMULAS.map((x) => [x.id, x]));
  for (const x of labs.FORMULAS) { assert.ok(x.expression && x.reference && Array.isArray(x.inputs) && typeof x.compute === 'function', x.id); }
  const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
  near(f.egfr_ckd_epi_2021.compute({ creatinine: 1.0, age: 50, sex: 'male' }).value, 92, 1.5);
  near(f.egfr_ckd_epi_2021.compute({ creatinine: 1.0, age: 50, sex: 'female' }).value, 69, 1.5);
  near(f.creatinine_clearance_cockcroft_gault.compute({ creatinine: 1.0, age: 40, sex: 'male', weight_kg: 72 }).value, 100, 0.01);
  near(f.creatinine_clearance_cockcroft_gault.compute({ creatinine: 1.0, age: 40, sex: 'female', weight_kg: 72 }).value, 85, 0.01);
  const ag = f.anion_gap.compute({ sodium: 140, chloride: 100, bicarbonate: 24 }); assert.equal(ag.value, 16); assert.match(String(ag.also.albumin_corrected), /not computed/);
  assert.equal(f.anion_gap.compute({ sodium: 140, chloride: 100, bicarbonate: 24, albumin: 2 }).also.albumin_corrected, 21);
  near(f.corrected_calcium.compute({ calcium: 8, albumin: 2 }).value, 9.6, 1e-9); near(f.bmi.compute({ weight_kg: 81, height_cm: 180 }).value, 25, 1e-9);
  near(f.bsa_mosteller.compute({ weight_kg: 72, height_cm: 180 }).value, 1.897, 0.001); near(f.mean_arterial_pressure.compute({ systolic: 120, diastolic: 60 }).value, 80, 1e-9);
  const q = f.qtc.compute({ qt_ms: 400, heart_rate: 60 }); assert.equal(q.value, 400); assert.equal(q.also.fridericia_ms, 400);
  assert.throws(() => f.qtc.compute({ qt_ms: 400 }), (e) => e.code === 'missing-input'); assert.throws(() => f.ratio.compute({ numerator: 1, denominator: 0 }), (e) => e.code === 'invalid-input');
  assert.throws(() => f.percent_change.compute({ from: 0, to: 1 })); assert.equal(f.percent_change.compute({ from: 2, to: 3 }).value, 50);
});

const fakeImage = ({ spacing = { row: 0.5, column: 0.25, source: 'test' } } = {}) => { const columns = 100; const rows = 80; const data = new Int16Array(columns * rows); for (let y = 0; y < rows; y += 1) for (let x = 0; x < columns; x += 1) data[y * columns + x] = x < 50 ? 10 : 30; return { columns, rows, data, slope: 2, intercept: -5, samples: 1, photometric: 'MONOCHROME2', spacing, unit: 'HU' }; };

test('image measurement: millimetres use row and column spacing separately; no spacing means pixels only, never a guess', () => {
  const im = fakeImage();
  assert.equal(imaging.measure(im, { kind: 'length', points: [[10, 10], [50, 10]] }).length_mm, 10);
  assert.equal(imaging.measure(im, { kind: 'length', points: [[10, 10], [10, 50]] }).length_mm, 20);
  const bare = imaging.measure(fakeImage({ spacing: null }), { kind: 'length', points: [[0, 0], [3, 4]] });
  assert.equal(bare.length_pixels, 5); assert.match(String(bare.length_mm), /not available/); assert.equal(bare.save, null);
  assert.equal(imaging.measure(im, { kind: 'angle', points: [[10, 0], [0, 0], [0, 10]] }).degrees, 90);
  const ratio = imaging.measure(im, { kind: 'ratio', points: [[0, 5], [40, 5], [0, 9], [80, 9]] }); assert.equal(ratio.ratio, 0.5); assert.ok(ratio.uncertainty);
  assert.equal(imaging.measure(im, { kind: 'probe', points: [[10, 10]] }).value, 15); assert.equal(imaging.measure(im, { kind: 'probe', points: [[60, 10]] }).value, 55);
  const roi = imaging.measure(im, { kind: 'roi', points: [[0, 0], [20, 10]] }); assert.equal(roi.area_mm2, 25); assert.equal(roi.values.mean, 15);
  const poly = imaging.measure(im, { kind: 'polygon', points: [[0, 0], [40, 0], [40, 40], [0, 40]] }); assert.equal(poly.area_pixels, 1600); assert.equal(poly.area_mm2, 200);
  assert.match(imaging.measure(im, { kind: 'length', points: [[0, 0], [500, 0]] }).warning, /outside/);
  assert.throws(() => imaging.measure(im, { kind: 'length', points: [[0, 0]] }), (e) => e.code === 'invalid-input');
  assert.throws(() => imaging.measure(im, { kind: 'volume', points: [[0, 0]] }), (e) => e.code === 'invalid-input' && Boolean(e.details.kinds));
});

test('image rendering: output scale is reported and a region is cut where asked', () => {
  const im = fakeImage(); const whole = imaging.renderImage(im, { maxSize: 50, scaleBar: false, labels: false });
  assert.equal(whole.scale, 0.5); assert.equal(Math.max(whole.canvas.width, whole.canvas.height), 50);
  const part = imaging.renderImage(im, { region: { x: 40, y: 0, width: 20, height: 20 }, maxSize: 20, scaleBar: false, labels: false });
  assert.deepEqual([part.region.x, part.region.width], [40, 20]); assert.ok(part.canvas.data[0] < part.canvas.data[(19) * 3], 'left half is darker than right half');
});

const fakeLead = ({ seconds = 10, rate = 60, noise = 0, flat = false, name = 'II' } = {}) => { const periodMs = 2; const n = (seconds * 1000) / periodMs; const mv = new Float64Array(n); if (!flat) { const rr = 60000 / rate; for (let i = 0; i < n; i += 1) { const t = (i * periodMs) % rr; mv[i] = (t >= 300 && t < 320 ? 1 - Math.abs(t - 310) / 10 : 0) + noise * (i % 2 ? 1 : -1); } } return { name, periodMs, mv }; };

test('ECG helpers: samples are scaled, beats are found at the known rate, and poor leads are labelled', () => {
  const sig = ecg.leadSignal({ name: 'I', period: 2, factor: 0.005, origin: 0.1, data: '0 200 x 400' });
  assert.equal(sig.periodMs, 2); assert.ok(Math.abs(sig.mv[1] - 1.1) < 1e-9); assert.ok(Number.isNaN(sig.mv[2]));
  for (const rate of [50, 75, 120]) { const beats = ecg.detectBeats(fakeLead({ rate })); const rr = beats.slice(1).map((b, i) => b - beats[i]); const mean = rr.reduce((a, b) => a + b, 0) / rr.length; assert.ok(Math.abs(60000 / mean - rate) < 2, `rate ${rate} measured as ${60000 / mean}`); }
  assert.deepEqual(ecg.detectBeats(fakeLead({ flat: true })), []);
  assert.match(ecg.leadQuality(fakeLead()).quality, /no problem/); assert.match(ecg.leadQuality(fakeLead({ flat: true })).quality, /flat or absent/); assert.match(ecg.leadQuality(fakeLead({ noise: 0.2 })).quality, /noise/);
  assert.equal(ecg.leadQuality({ name: 'x', periodMs: 2, mv: new Float64Array(0) }).quality, 'no samples');
  const drawn = ecg.drawEcg([fakeLead(), fakeLead({ name: 'V1' })], { toMs: 3000, markersMs: [310] }); const canvas = drawn.canvas || drawn; assert.ok(canvas.width > 100 && canvas.height > 50);
});

test('tissue outlines: pieces on a white slide are found, largest first, with sizes from the stated resolution only', () => {
  const w = 200; const h = 120; const rgb = new Uint8Array(w * h * 3).fill(245);
  const paint = (x0, y0, x1, y1) => { for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) { const i = (y * w + x) * 3; rgb[i] = 170; rgb[i + 1] = 60; rgb[i + 2] = 140; } };
  paint(20, 20, 120, 40); paint(150, 70, 180, 100);
  const out = pathology.tissueFragments(rgb, w, h, { scale: 10, mpp: 0.5 });
  assert.equal(out.fragments.length, 2); const [big, small] = out.fragments; assert.ok(big.area_pixels > small.area_pixels);
  assert.ok(Math.abs(big.area_mm2 - 0.05) < 0.008, `area ${big.area_mm2}`); assert.ok(Math.abs(big.along_its_own_long_axis.length_mm - 0.5) < 0.06); assert.ok(Math.abs(big.along_its_own_long_axis.width_mm - 0.1) < 0.03);
  assert.ok(big.longest_straight_line.mm >= big.along_its_own_long_axis.length_mm - 0.01); assert.ok(Math.abs(big.bounding_box.x - 200) <= 20);
  const noScale = pathology.tissueFragments(rgb, w, h, { scale: 10 }); assert.equal(noScale.fragments[0].area_mm2, null); assert.ok(noScale.fragments[0].area_pixels > 0);
  assert.equal(pathology.tissueFragments(new Uint8Array(w * h * 3).fill(245), w, h, { scale: 1 }).fragments.length, 0);
  const tilted = pathology.principalExtents([[0, 0], [100, 100], [95, 105], [-5, 5]]); assert.ok(Math.abs(tilted.length - Math.hypot(100, 100)) < 1); assert.ok(Math.abs(tilted.width - Math.hypot(5, 5)) < 1);
});

test('schedule helpers: free slots avoid busy time and names are compared without titles', () => {
  const H = 3600e3; const slots = schedule.freeSlots([[1 * H, 2 * H], [1.5 * H, 2.5 * H], [10 * H, 11 * H]], 0, 4 * H, 30);
  assert.deepEqual(slots.map(([s]) => s / H), [0, 0.5, 2.5, 3, 3.5]); assert.deepEqual(schedule.freeSlots([[0, 4 * H]], 0, 4 * H, 30), []);
  assert.equal(schedule.freeSlots([], 0, H, 45).length, 1);
  assert.equal(schedule.personKey('Dr. Ann Example, MD'), schedule.personKey('ann  example')); assert.notEqual(schedule.personKey('Ann Example'), schedule.personKey('Ann Sample'));
});

test('registry: every tool is fully described and no tool is task-shaped', () => {
  const names = new Set();
  for (const t of registry.TOOLS) {
    assert.match(t.name, /^[a-z][a-z0-9_]*$/); assert.ok(!names.has(t.name), `duplicate ${t.name}`); names.add(t.name);
    for (const k of ['namespace', 'title', 'description', 'removes']) assert.ok(typeof t[k] === 'string' && t[k].length >= (k === "namespace" ? 3 : 10), `${t.name}.${k}`);
    assert.equal(typeof t.readOnly, 'boolean'); assert.equal(typeof t.handler, 'function'); assert.ok(t.example && typeof t.example === 'object', `${t.name} example`);
    const schema = registry.inputSchemaOf(t); assert.equal(schema.type, 'object'); assert.equal(schema.additionalProperties, false); assert.ok(schema.properties.reason);
    for (const [k, p] of Object.entries(schema.properties)) assert.ok(p.description, `${t.name}.${k} has no description`);
    for (const r of schema.required || []) assert.ok(schema.properties[r], `${t.name} requires unknown ${r}`);
    if (t.name !== 'write_commit') registry.checkArgs(t, Object.fromEntries(Object.entries(t.example).filter(([k]) => schema.properties[k])));
    for (const k of Object.keys(t.example)) assert.ok(schema.properties[k], `${t.name} example uses unknown input ${k}`);
    assert.doesNotMatch(JSON.stringify(t.example), /\b[A-Z]\d{6}\b/, `${t.name} example holds a record number`);
  }
  assert.deepEqual(registry.TOOLS.filter((t) => !t.readOnly).map((t) => t.name), ['write_commit'], 'exactly one tool stores anything');
});

test('argument checks: unknown inputs are named with what is accepted; mild coercion; required and enum enforced', () => {
  const t = registry.getTool('record_query');
  assert.throws(() => registry.checkArgs(t, { type: 'Condition', nonsense: 1 }), (e) => e.code === 'invalid-input' && 'patient' in e.details.accepted);
  assert.throws(() => registry.checkArgs(t, {}), (e) => /required/.test(e.message)); assert.throws(() => registry.checkArgs(t, { type: 'Condition', sort: 'sideways' }), (e) => /one of/.test(e.message));
  assert.throws(() => registry.checkArgs(t, ['x']), (e) => e.code === 'invalid-input');
  const a = registry.checkArgs(t, { type: 'Condition', limit: '5', include_inactive: 'true', patient: null }); assert.equal(a.limit, 5); assert.equal(a.include_inactive, true); assert.ok(!('patient' in a));
  assert.deepEqual(registry.checkArgs(registry.getTool('record_compare'), { refs: 'A/1, B/2' }).refs, ['A/1', 'B/2']);
});

test('runTool: an unknown tool, a bad argument and a crash inside a tool all come back as words, with _meta', async () => {
  const ctx = { branch: 'main', role: 'physician', calls: 0 };
  const a = await registry.runTool('no_such_tool', {}, ctx); assert.equal(a.ok, false); assert.equal(a.result.error.code, 'unknown-tool'); assert.ok(a.result.error.details.tools.includes('record_query'));
  const b = await registry.runTool('record_get', {}, ctx); assert.equal(b.result.error.code, 'invalid-input'); assert.equal(b.result._meta.tool, 'record_get');
  const c = await registry.runTool('record_get', { ref: 'Observation/x' }, ctx); assert.equal(c.ok, false); assert.equal(c.result.error.code, 'tool-failed', 'a context without platform access makes the handler throw'); assert.doesNotMatch(c.result.error.message, /\n\s+at /);
});

test('info: JSON and HTML list every tool with inputs, friction and an example', () => {
  const full = registry.info({}); const text = JSON.stringify(full); const html = registry.infoHtml({ branch: 'some-branch' });
  assert.equal(full.tool_count, registry.TOOLS.length);
  for (const t of registry.TOOLS) { assert.ok(text.includes(`"${t.name}"`), t.name); assert.ok(html.includes(t.name), `${t.name} missing from the page`); }
  const one = registry.info({ tool: 'lab_series' }); assert.ok(JSON.stringify(one).includes('example_call')); assert.throws(() => registry.info({ tool: 'nope' }), (e) => e.code === 'unknown-tool');
  assert.ok(html.includes('some-branch')); assert.doesNotMatch(html, /<script/i);
});

test('MCP messages: handshake, listing, errors and notifications follow JSON-RPC', async () => {
  const noCtx = () => ({ branch: 'main', role: 'physician', calls: 0 });
  const init = await mcp.handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } }, noCtx);
  assert.equal(init.result.protocolVersion, '2025-03-26'); assert.ok(init.result.capabilities.tools); assert.ok(init.result.serverInfo.version);
  assert.notEqual((await mcp.handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '1999-01-01' } }, noCtx)).result.protocolVersion, '1999-01-01');
  assert.equal(await mcp.handleMessage({ jsonrpc: '2.0', method: 'notifications/initialized' }, noCtx), null);
  const list = await mcp.handleMessage({ jsonrpc: '2.0', id: 'a', method: 'tools/list' }, noCtx); assert.equal(list.id, 'a'); assert.equal(list.result.tools.length, registry.TOOLS.length);
  for (const t of list.result.tools) { assert.equal(t.inputSchema.type, 'object'); assert.equal(typeof t.annotations.readOnlyHint, 'boolean'); }
  assert.equal(list.result.tools.find((t) => t.name === 'write_commit').annotations.readOnlyHint, false);
  assert.equal((await mcp.handleMessage({ jsonrpc: '2.0', id: 2, method: 'nothing/here' }, noCtx)).error.code, -32601);
  assert.equal((await mcp.handleMessage({ id: 2, method: 'ping' }, noCtx)).error.code, -32600); assert.equal((await mcp.handleMessage({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: {} }, noCtx)).error.code, -32602);
  const bad = await mcp.handleMessage({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'no_such_tool', arguments: {} } }, noCtx); assert.equal(bad.result.isError, true); assert.equal(bad.result.structuredContent.error.code, 'unknown-tool'); assert.equal(JSON.parse(bad.result.content[0].text).error.code, 'unknown-tool');
  const http = (o) => mcp.handleHttp({ makeCtx: noCtx, ...o });
  assert.equal((await http({ method: 'GET' })).status, 405); assert.equal((await http({ method: 'DELETE' })).status, 200); assert.equal((await http({ method: 'POST', parseError: true })).status, 200);
  assert.equal(JSON.parse((await http({ method: 'POST', parseError: true })).body).error.code, -32700); assert.equal((await http({ method: 'POST', body: { jsonrpc: '2.0', method: 'notifications/initialized' } })).status, 202);
  const batch = JSON.parse((await http({ method: 'POST', body: [{ jsonrpc: '2.0', id: 1, method: 'ping' }, { jsonrpc: '2.0', method: 'notifications/x' }, { jsonrpc: '2.0', id: 2, method: 'tools/list' }] })).body); assert.deepEqual(batch.map((m) => m.id), [1, 2]);
  const sse = await http({ method: 'POST', accept: 'text/event-stream', body: { jsonrpc: '2.0', id: 9, method: 'ping' } }); assert.match(sse.headers['Content-Type'], /event-stream/); assert.match(sse.body, /^event: message\ndata: \{.*\}\n\n$/);
});
