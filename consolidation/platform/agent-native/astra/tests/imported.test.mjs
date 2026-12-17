// Set both inputs to exercise the mounted service on an existing hospital record.
// Every database connection in this test is read-only, including connections made by the server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createStore } from '../../../server/store.mjs';
import { PostgresAdapter } from '../../../server/db/postgres.mjs';
import { createApp } from '../../../server/index.mjs';
import { client } from './transport.mjs';

test(
  'independently selected imported charts match native records and uncapped counts',
  {
    skip:
      !process.env.AGENT_TEST_RECORD_URL &&
      'Set AGENT_TEST_RECORD_URL and AGENT_TEST_EXCLUDED_IDENTIFIERS to run the live-record test.',
  },
  async (t) => {
    const excluded = JSON.parse(await readFile(process.env.AGENT_TEST_EXCLUDED_IDENTIFIERS, 'utf8'));
    assert.ok(Array.isArray(excluded) && excluded.length > 0 && excluded.every((x) => typeof x === 'string'));
    const url = new URL(process.env.AGENT_TEST_RECORD_URL);
    url.searchParams.set('options', '-c default_transaction_read_only=on');
    const adapter = await PostgresAdapter.connect(url.href);
    const store = createStore({ adapter });
    t.after(() => store.close());
    assert.equal((await adapter.get('SHOW default_transaction_read_only')).default_transaction_read_only, 'on');
    const server = createApp({ store, auth: { demo: true } });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    t.after(() => new Promise((resolve) => server.close(resolve)));
    const base = 'http://127.0.0.1:' + server.address().port,
      c = client(base);
    const patients = await store.head('Patient');
    // Exclude any identity that has ever carried a withheld number, even if the number was later corrected.
    const blocked = new Set(
      (
        await adapter.all(
          "SELECT DISTINCT p.id FROM resource_versions p, jsonb_array_elements(p.body->'identifier') i WHERE p.resource_type='Patient' AND i->>'value' = ANY(?::text[])",
          [excluded]
        )
      ).map((r) => r.id)
    );
    const candidates = patients.filter(
      (p) =>
        !blocked.has(p.id) &&
        !excluded.includes(p.id) &&
        p.identifier?.some((i) => i.system === 'urn:hospital-desktop:mrn')
    );
    const ranked = await adapter.all(
      "SELECT patient, count(*) AS n FROM resource_versions WHERE resource_type='Observation' AND branch='main' AND patient IS NOT NULL GROUP BY patient ORDER BY n DESC"
    );
    const byId = new Map(candidates.map((p) => ['Patient/' + p.id, p]));
    const eligible = ranked.filter((row) => byId.has(row.patient));
    // A large chart and a smaller one keep the test sensitive to fixed display caps.
    const selected = [eligible[0], eligible[Math.floor(eligible.length / 2)]];
    assert.ok(selected.every(Boolean) && selected[0].patient !== selected[1].patient);
    let recordsChecked = 0;
    for (const { patient: ref } of selected) {
      const p = byId.get(ref);
      const identifier = p.identifier.find((i) => i.system === 'urn:hospital-desktop:mrn').value;
      const lookup = await c.call('records.query', { select: { types: ['Patient'], identifier } });
      assert.ok(lookup.items.some((x) => x.source.ref === ref));
      const select = { patient: p.id, types: ['Observation'] };
      const q = await c.call('records.query', { select, limit: 2 });
      const native = await (
        await fetch(
          base + '/fhir/R4/Observation?' + new URLSearchParams({ patient: p.id, _count: '1', _asOf: q.asOf }),
          { headers: c.headers }
        )
      ).json();
      assert.equal(q.total, native.total);
      assert.ok(q.total > 0);
      const counted = await c.call('records.measure', { operation: 'count', select, asOf: q.asOf, limit: 1 });
      assert.equal(counted.result, native.total);
      const { source } = q.items[0];
      const [type, id] = source.ref.split('/');
      const raw = await store.get(type, id, { asOf: q.asOf });
      const inspected = await c.call('records.inspect', {
        patient: p.id,
        refs: [source.ref],
        paths: ['/status', '/id'],
        asOf: q.asOf,
      });
      assert.equal(inspected.records[0].fields[0].value, raw.status);
      assert.equal(inspected.records[0].source.version, raw.meta.versionId);
      recordsChecked += q.total;
    }
    t.diagnostic(
      'Verified two distinct excluded-set-screened charts covering ' + recordsChecked + ' visible observations.'
    );
  }
);
