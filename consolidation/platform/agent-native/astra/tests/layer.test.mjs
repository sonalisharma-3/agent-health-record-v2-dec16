import test from 'node:test';
import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import { startTestServer } from '../../../tests/support/helpers.mjs';
import { client } from './transport.mjs';

const now = () => new Date().toISOString();
const item = () => randomUUID();

test('mounted tools use the versioned store, source routes and native writes', async (t) => {
  const app = await startTestServer();
  t.after(app.close);
  const { store, base } = app;
  const c = client(base);
  const patient = item(),
    other = item(),
    identifier = item();
  const subject = { reference: 'Patient/' + patient };
  const code = { coding: [{ system: 'urn:fixture', code: item() }] };
  const when = now();
  await store.save('Patient', { resourceType: 'Patient', id: patient, identifier: [{ value: identifier }] });
  await store.save('Patient', { resourceType: 'Patient', id: other });
  const quantity = (value, unit = 'mL') => ({ value, unit });
  const seed = async (value, date, extra = {}, branch = 'main') =>
    store.save(
      'Observation',
      {
        resourceType: 'Observation',
        subject,
        code,
        status: 'final',
        effectiveDateTime: date,
        valueQuantity: value,
        ...extra,
      },
      { branch }
    );
  const first = await seed(quantity(8), when);
  const second = await seed(quantity(2), when);
  await seed(null, when.slice(0, 7));
  const branch = await store.fork({ kind: 'sandbox' });
  const q = '?branch=' + branch;
  const selector = { patient, types: ['Observation'] };
  await t.test('protocol, discovery, notifications and origin gate', async () => {
    const { body } = await c.rpc('initialize', { protocolVersion: '2025-11-25' });
    assert.equal(body.result.capabilities.tools.constructor, Object);
    const list = (await c.rpc('tools/list', {})).body.result.tools;
    const manifest = await c.call('hospital.info', {});
    assert.deepEqual(await (await fetch(base + '/agent-native/info', { headers: c.headers })).json(), manifest);
    assert.deepEqual(
      list.map((x) => x.name),
      manifest.tools.map((x) => x.name)
    );
    assert.equal((await fetch(base + '/agent-native/mcp', { headers: c.headers })).status, 405);
    const n = await fetch(base + '/agent-native/mcp', {
      method: 'POST',
      headers: c.headers,
      body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    });
    assert.equal(n.status, 202);
    assert.equal(await n.text(), '');
    assert.equal(
      (await client(base, 'physician', { Origin: 'https://invalid.example' }).rpc('ping', {})).status,
      403
    );
    assert.equal(
      (await client(base, 'physician', { 'MCP-Protocol-Version': 'unknown' }).rpc('ping', {})).status,
      400
    );
    assert.ok(
      (await c.rpc('tools/call', { name: 'records.query', arguments: { select: selector, branch: 'main' } })).body
        .error
    );
  });
  await t.test('exact identity, stable paging, source references and dates', async () => {
    const lookup = await c.call('records.query', { select: { types: ['Patient'], identifier } }, q);
    assert.equal(lookup.items[0].source.ref, subject.reference);
    const head = await c.call('records.query', { select: selector, limit: 1 }, q);
    assert.equal(head.total, 3);
    assert.equal(head.nextOffset, 1);
    assert.ok(head.items[0].source.href.includes('_branch=' + branch));
    await new Promise((r) => setTimeout(r, 5));
    await seed(quantity(42), now(), {}, branch);
    const old = await c.call('records.query', { select: selector, offset: 1, asOf: head.asOf }, q);
    assert.equal(old.total, 3);
    assert.equal(old.items.length, 2);
    const last = old.items.at(-1);
    assert.equal(last.when.precision, 'partial date');
    assert.equal(last.valueState, 'not documented at top level');
    const ranged = await c.call('records.query', { select: { ...selector, from: when }, asOf: head.asOf }, q);
    assert.equal(ranged.total, 2);
    assert.equal(ranged.uncertainTimeExcluded, 1);
    assert.equal((await c.call('records.query', { select: selector }, '?_branch=' + branch)).total, 4);
    assert.equal((await c.call('records.query', { select: selector })).total, 3);
    const detail = await c.call(
      'records.inspect',
      { patient, refs: [last.source.ref], paths: ['/valueQuantity', '/code/coding/0/code'] },
      q
    );
    assert.equal(detail.records[0].fields[0].state, 'not documented');
    assert.equal(detail.records[0].fields[1].value, code.coding[0].code);
  });
  await t.test('complete aggregate, stale evidence, incompatible quantities and audited source scope', async () => {
    const counted = await c.call('records.measure', { operation: 'count', select: selector, limit: 1 }, q);
    assert.equal(counted.result, 4);
    assert.equal(counted.ledger.returned, 1);
    assert.equal((await c.call('records.measure', { operation: 'sum', select: selector }, q)).result, null);
    const op = (r) => ({ ref: 'Observation/' + r.id, version: r.meta.versionId });
    const operands = [first, second].map(op);
    const quotient = await c.call('records.measure', { operation: 'ratio', operands }, q);
    assert.equal(quotient.result, 4);
    assert.equal(quotient.ledger.items[0].quantity.value, 8);
    const diff = await c.call('records.measure', { operation: 'difference', operands }, q);
    assert.equal(diff.result, 6);
    const zero = await seed(quantity(0), now(), {}, branch);
    assert.equal(
      (await c.call('records.measure', { operation: 'ratio', operands: [op(first), op(zero)] }, q)).result,
      null
    );
    const mixed = await seed(quantity(1, 'L'), now(), {}, branch);
    assert.equal(
      (await c.call('records.measure', { operation: 'sum', operands: [op(first), op(mixed)] }, q)).result,
      null
    );
    assert.equal(
      (
        await c.result(
          'records.measure',
          { operation: 'ratio', operands: [op(first), { ...op(second), version: '99' }] },
          q
        )
      ).structuredContent.status,
      409
    );
  });
  await t.test('native views expose source windows, actual catalog entries and absent coverage', async () => {
    const list = await c.call('workspace.read', { view: 'catalog', path: '/panels', limit: 1 }, q);
    assert.equal(list.verified, false);
    assert.ok(list.field.total > 0);
    assert.match(list.source.href, /\/api\/catalog/);
    const term = list.field.items[0].code;
    const hit = await c.call('workspace.read', { view: 'catalog', path: '/panels', term }, q);
    assert.ok(hit.items.some((x) => x.value.code === term));
    const date = now().slice(0, 10);
    const result = await client(base, 'administrator').call(
      'workspace.read',
      {
        view: 'requirement',
        patient,
        serviceDate: date,
        services: [item()],
        setting: String(randomInt(10, 100)),
        urgency: 'standard',
      },
      q
    );
    assert.equal(result.needed, null);
  });
  await t.test('native dry run, create, retry, conflict and version-checked cancellation', async () => {
    const args = {
      patient,
      mode: 'preview',
      expectedVersion: '0',
      requestKey: item(),
      reason: 'Fixture write check',
      resource: {
        resourceType: 'Task',
        for: subject,
        status: 'requested',
        intent: 'plan',
        description: 'Fixture review',
      },
      evidence: [{ ref: 'Observation/' + first.id, version: first.meta.versionId }],
    };
    const preview = await c.call('records.write', args, q);
    const id = preview.proposed.ref.split('/')[1];
    assert.equal(await store.get('Task', id, { branch }), null);
    args.mode = 'commit';
    for (const bad of ['', '?branch=main', q + '&_branch=main', q + '&_asOf=' + encodeURIComponent(now())]) {
      assert.ok((await c.result('records.write', args, bad)).isError);
    }
    const receipt = await c.call('records.write', args, q);
    assert.equal(receipt.saved.ref, preview.proposed.ref);
    assert.deepEqual((await c.call('records.write', args, q)).saved, receipt.saved);
    assert.ok(
      (await c.result('records.write', { ...args, resource: { ...args.resource, description: 'Different' } }, q))
        .isError
    );
    assert.ok((await c.result('records.write', { ...args, patient: other }, q)).isError);
    const update = {
      ...args,
      expectedVersion: receipt.saved.version,
      requestKey: item(),
      resource: { ...args.resource, id, status: 'cancelled' },
    };
    const cancelled = await c.call('records.write', update, q);
    assert.equal(cancelled.saved.version, '2');
    assert.ok((await c.result('records.write', { ...update, requestKey: item() }, q)).isError);
    assert.equal(await store.get('Task', id), null);
    assert.equal((await store.history('Task', id, { branch })).length, 2);
    assert.ok((await store.query('AuditEvent', {}, { branch })).length >= 2);
    assert.ok((await store.query('TraceStep')).some((x) => x.saw.branch === branch && x.why?.includes(first.id)));
    const coder = client(base, 'coder');
    assert.equal(
      (await coder.result('records.write', { ...args, requestKey: item() }, q)).structuredContent.status,
      403
    );
  });
  await t.test('active consent, insurer separation and unlinked patient sessions', async () => {
    const insurer = client(base, 'payer-medical-director');
    assert.ok((await insurer.result('records.query', { select: selector }, q)).isError);
    assert.ok((await insurer.result('workspace.read', { view: 'coverage', patient }, q)).isError);
    assert.ok((await client(base, 'patient').result('records.query', { select: selector }, q)).isError);
    assert.ok(
      (await c.result('records.inspect', { patient: other, refs: ['Observation/' + first.id] }, q)).isError
    );
    await store.save('Consent', {
      resourceType: 'Consent',
      status: 'active',
      patient: subject,
      provision: { type: 'deny' },
    });
    assert.equal(
      (await client(base, 'coder').result('records.query', { select: selector }, q)).structuredContent.status,
      403
    );
  });
});
test('locked account mode challenges an unauthenticated MCP client', async (t) => {
  const app = await startTestServer({ auth: { adminPassword: item() } });
  t.after(app.close);
  assert.equal((await client(app.base).rpc('tools/list', {})).status, 401);
});
