import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { startTestServer } from '../../tests/support/helpers.mjs';
import { buildSlide } from '../../tests/support/slide-gen.mjs';
import { storeSlide } from '../../server/lib/slides.mjs';
import { write, generateUid, SOP_CLASS, instancePath } from '../../server/lib/dicom.mjs';
import { jpegInfo } from '../../server/lib/jpeg.mjs';
import { client } from './transport.mjs';

test('archived DICOM and whole-slide tiles are returned as source-linked MCP images', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'agent-media-'));
  const previous = { DICOM_DIR: process.env.DICOM_DIR, SLIDES_DIR: process.env.SLIDES_DIR };
  process.env.DICOM_DIR = join(root, 'dicom');
  process.env.SLIDES_DIR = join(root, 'slides');
  t.after(async () => {
    for (const [k, v] of Object.entries(previous)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await rm(root, { recursive: true, force: true });
  });
  const app = await startTestServer();
  t.after(app.close);
  const c = client(app.base, 'administrator'),
    patient = randomUUID();
  await app.store.save('Patient', { resourceType: 'Patient', id: patient });
  const branch = await app.store.fork({ kind: 'sandbox' }),
    q = '?branch=' + branch;
  const study = generateUid(),
    series = generateUid(),
    instance = generateUid();
  const rows = 16,
    columns = 32;
  const bytes = write({
    StudyInstanceUID: study,
    SeriesInstanceUID: series,
    SOPInstanceUID: instance,
    SOPClassUID: SOP_CLASS.CT,
    Rows: rows,
    Columns: columns,
    SamplesPerPixel: 1,
    PhotometricInterpretation: 'MONOCHROME2',
    PixelRepresentation: 0,
    BitsStored: 8,
    HighBit: 7,
    BitsAllocated: 8,
    PixelSpacing: ['0.35', '0.55'],
    PixelData: Uint8Array.from({ length: rows * columns }, (_, i) => i % 256),
  });
  const path = instancePath(process.env.DICOM_DIR, study, series, instance);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
  const r = await app.store.save(
    'ImagingStudy',
    {
      resourceType: 'ImagingStudy',
      status: 'available',
      subject: { reference: 'Patient/' + patient },
      identifier: [{ system: 'urn:dicom:uid', value: 'urn:oid:' + study }],
      series: [{ uid: series, instance: [{ uid: instance }] }],
    },
    { branch }
  );
  const args = { view: 'frame', patient, id: r.id, series, instance };
  const rendered = await c.result('workspace.read', args, q);
  assert.ok(!rendered.isError, JSON.stringify(rendered.structuredContent));
  const image = rendered.content.find((x) => x.type === 'image');
  const decoded = jpegInfo(Buffer.from(image.data, 'base64'));
  assert.deepEqual([decoded.width, decoded.height], [columns, rows]);
  assert.equal(rendered.structuredContent.original.spacingTag, 'PixelSpacing');
  assert.equal(rendered.structuredContent.original.columnSpacingMm, 0.55);
  assert.equal(
    (await c.result('workspace.read', { ...args, instance: generateUid() }, q)).structuredContent.status,
    404
  );
  assert.ok((await c.result('workspace.read', args)).isError);
  const slide = buildSlide({ width: 128, height: 96, tile: 32, label: false, patientId: patient });
  const { study: slideStudy } = await app.store.transaction((tx) =>
    storeSlide(tx, {
      source: { kind: 'tiff-bytes', bytes: slide.bytes, name: 'fixture.tif' },
      patientRef: 'Patient/' + patient,
      branch,
    })
  );
  const base = { patient, id: slideStudy.id };
  const info = await c.call('workspace.read', { ...base, view: 'slideInfo', path: '/mpp' }, q);
  assert.equal(info.field.value, slide.mpp);
  const tile = await c.result('workspace.read', { ...base, view: 'slideTile', level: 0, x: 0, y: 0 }, q);
  assert.ok(tile.content.some((x) => x.type === 'image'));
  assert.equal(
    (await c.result('workspace.read', { ...base, view: 'slideTile', level: 0, x: 999, y: 0 }, q)).structuredContent
      .status,
    404
  );
});

test('session-bound portal release and patient filters run before field projection', async (t) => {
  const app = await startTestServer({ auth: {} });
  t.after(app.close);
  const patient = randomUUID(),
    other = randomUUID();
  for (const id of [patient, other]) await app.store.save('Patient', { resourceType: 'Patient', id });
  const make = (id, released, status) =>
    app.store.save(
      'Observation',
      {
        resourceType: 'Observation',
        category: [{ coding: [{ code: 'laboratory' }] }],
        code: { text: 'Fixture analyte' },
        status,
        subject: { reference: 'Patient/' + id },
        valueString: randomUUID(),
      },
      { released }
    );
  const released = await make(patient, true, 'final'),
    hidden = await make(patient, false, 'final');
  await make(patient, true, 'preliminary');
  await make(other, true, 'final');
  const invited = await app.call('POST', '/api/admin/people', {
    email: randomUUID() + '@example.test',
    role: 'patient',
    patientId: patient,
  });
  const accepted = await app.call('POST', '/auth/accept', {
    code: invited.json.inviteCode,
    password: randomUUID(),
  });
  assert.equal(accepted.status, 200);
  const c = client(app.base, 'administrator', { Cookie: accepted.headers.get('set-cookie').split(';')[0] });
  const q = '?branch=' + (await app.store.fork({ kind: 'sandbox' }));
  const rows = await c.call('records.query', { select: { patient, types: ['Observation'] } }, q);
  assert.deepEqual(
    rows.items.map((x) => x.source.ref),
    ['Observation/' + released.id]
  );
  assert.ok((await c.result('records.inspect', { refs: ['Observation/' + hidden.id] }, q)).isError);
  assert.ok((await c.result('records.query', { select: { patient: other, types: ['Observation'] } }, q)).isError);
  assert.ok((await c.result('workspace.read', { view: 'payerQueue' }, q)).isError);
  const portal = await c.call('workspace.read', { view: 'portalInsurance', patient }, q);
  assert.ok(portal.source.href.includes('/api/ins/my'));
});

test('one-hop evidence selection, grouped counts and long text windows', async (t) => {
  const app = await startTestServer();
  t.after(app.close);
  const c = client(app.base),
    patient = randomUUID(),
    word = randomUUID();
  await app.store.save('Patient', { resourceType: 'Patient', id: patient });
  const subject = { reference: 'Patient/' + patient };
  const branch = await app.store.fork({ kind: 'sandbox' }),
    q = '?branch=' + branch;
  const order = await app.store.save(
    'ServiceRequest',
    { resourceType: 'ServiceRequest', subject, status: 'active', intent: 'order', code: { text: word } },
    { branch }
  );
  for (const state of ['available', 'unavailable'])
    await app.store.save(
      'Specimen',
      { resourceType: 'Specimen', subject, status: state, request: [{ reference: 'ServiceRequest/' + order.id }] },
      { branch }
    );
  await app.store.save('Specimen', { resourceType: 'Specimen', subject, status: 'available' }, { branch });
  const select = { patient, types: ['Specimen'], linkedTo: { types: ['ServiceRequest'], terms: [word] } };
  const query = await c.call('records.query', { select }, q);
  assert.equal(query.total, 2);
  assert.ok(query.items.every((x) => x.matchedLinks[0].ref === 'ServiceRequest/' + order.id));
  assert.ok((await c.result('records.query', { select, asOf: query.asOf, viewToken: 'stale' }, q)).isError);
  const grouped = await c.call('records.measure', { select, operation: 'count', groupBy: ['status'] }, q);
  assert.equal(grouped.groups.total, 2);
  assert.ok(grouped.groups.items.every((g) => g.result === 1 && g.ledger.total === 1));
  const narrative = word.repeat(20);
  const note = await app.store.save(
    'DocumentReference',
    {
      resourceType: 'DocumentReference',
      status: 'current',
      subject,
      content: [{ attachment: { contentType: 'text/plain', data: Buffer.from(narrative).toString('base64') } }],
    },
    { branch }
  );
  const field = (
    await c.call(
      'records.inspect',
      {
        patient,
        refs: ['DocumentReference/' + note.id],
        paths: ['/content/0/attachment/data'],
        decodeText: true,
        limit: 1,
        offset: 128,
      },
      q
    )
  ).records[0].fields[0];
  assert.equal(field.value, narrative.slice(128, 256));
  assert.equal(field.nextOffset, 256);
});

test('a medication lookup follows the branch version of its referenced product', async (t) => {
  const app = await startTestServer();
  t.after(app.close);
  const c = client(app.base),
    patient = randomUUID(),
    mainLabel = randomUUID(),
    branchLabel = randomUUID();
  await app.store.save('Patient', { resourceType: 'Patient', id: patient });
  const med = await app.store.save('Medication', { resourceType: 'Medication', code: { text: mainLabel } });
  const ref = 'Medication/' + med.id;
  await app.store.save('MedicationRequest', {
    resourceType: 'MedicationRequest',
    subject: { reference: 'Patient/' + patient },
    status: 'active',
    intent: 'order',
    medicationReference: { reference: ref },
  });
  const branch = await app.store.fork({ kind: 'sandbox' });
  await app.store.save(
    'Medication',
    { resourceType: 'Medication', id: med.id, code: { text: branchLabel } },
    { branch }
  );
  const select = { patient, types: ['MedicationRequest'], terms: [branchLabel] };
  assert.equal((await c.call('records.query', { select })).total, 0);
  const q = await c.call('records.query', { select }, '?branch=' + branch);
  assert.equal(q.total, 1);
  assert.equal(q.items[0].referencedMedication.source.version, '2');
  assert.equal(q.items[0].referencedMedication.code.text, branchLabel);
  assert.ok(!JSON.stringify(q).includes(mainLabel));
});

test('simultaneous identical intent creates one audited resource and competing updates preserve a single winner', async (t) => {
  const app = await startTestServer();
  t.after(app.close);
  const c = client(app.base),
    patient = randomUUID();
  await app.store.save('Patient', { resourceType: 'Patient', id: patient });
  const branch = await app.store.fork({ kind: 'sandbox' }),
    q = '?branch=' + branch;
  const args = {
    mode: 'commit',
    patient,
    requestKey: randomUUID(),
    reason: 'Concurrent delivery check',
    expectedVersion: '0',
    resource: {
      resourceType: 'Task',
      for: { reference: 'Patient/' + patient },
      status: 'requested',
      intent: 'plan',
    },
  };
  const deliveries = await Promise.all([c.call('records.write', args, q), c.call('records.write', args, q)]);
  assert.deepEqual(deliveries[0].saved, deliveries[1].saved);
  const id = deliveries[0].saved.ref.split('/')[1];
  const update = () =>
    c.result(
      'records.write',
      {
        ...args,
        requestKey: randomUUID(),
        expectedVersion: deliveries[0].saved.version,
        resource: { ...args.resource, id, status: 'accepted', description: randomUUID() },
      },
      q
    );
  const attempts = await Promise.all([update(), update()]);
  assert.equal(attempts.filter((x) => !x.isError).length, 1);
  assert.equal((await app.store.history('Task', id, { branch })).length, 2);
  assert.equal((await app.store.query('Task')).length, 0);
});

test('coverage checks preserve the dated coverage and policy sources without submitting a case', async (t) => {
  const app = await startTestServer();
  t.after(app.close);
  const c = client(app.base, 'administrator'),
    patient = randomUUID(),
    plan = randomUUID(),
    policy = randomUUID(),
    service = randomUUID();
  const serviceDate = new Date().toISOString().slice(0, 10);
  await app.store.save('Patient', { resourceType: 'Patient', id: patient });
  const branch = await app.store.fork({ kind: 'sandbox' }),
    q = '?branch=' + branch;
  const put = (type, body) => app.store.save(type, { resourceType: type, ...body }, { branch });
  await put('InsPlan', { id: plan, name: 'Fixture plan', authRequired: [service], benefits: {}, deadlines: {} });
  await put('InsPolicy', {
    id: policy,
    policyId: policy,
    version: '1',
    title: 'Fixture policy',
    appliesTo: [{ code: service }],
    criteria: [],
    effective: serviceDate,
  });
  const coverage = { patient, plan, status: 'active', order: 1, start: serviceDate, type: 'commercial' };
  const cov = await put('InsCoverage', coverage);
  const request = {
    view: 'requirement',
    patient,
    services: [service],
    setting: String((new Date().getUTCHours() % 9) + 10),
    urgency: 'standard',
    serviceDate,
    path: '/needed',
  };
  const result = await c.call('workspace.read', request, q);
  assert.equal(result.field.value, true);
  assert.deepEqual(result.source.coverageIds, [cov.id]);
  assert.equal(result.source.plan.id, plan);
  assert.equal(result.source.policy.id, policy);
  await put('InsCoverage', coverage);
  const conflict = await c.call('workspace.read', request, q);
  assert.equal(conflict.needed, null);
  assert.equal(conflict.coverageIds.length, 2);
  assert.equal((await app.store.query('InsCase', {}, { branch })).length, 0);
  assert.equal((await app.store.query('InsCoverage')).length, 0);
});
