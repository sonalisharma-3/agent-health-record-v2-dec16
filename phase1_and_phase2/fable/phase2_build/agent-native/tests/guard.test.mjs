// Guard tests: the human interface and the existing server are byte-for-byte what they were before this layer was
// added, and the layer's code holds no patient identifiers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PLATFORM } from './support/harness.mjs';

const manifest = JSON.parse(fs.readFileSync(path.join(PLATFORM, 'agent-native/tests/baseline-manifest.json'), 'utf8'));
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const walk = (dir, skip = () => false) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => { const p = path.join(dir, e.name); if (skip(p)) return []; return e.isDirectory() ? walk(p, skip) : [p]; });
const rel = (p) => path.relative(PLATFORM, p).split(path.sep).join('/');

test('no file under web/ was changed, added or removed', () => {
  const now = Object.fromEntries(walk(path.join(PLATFORM, 'web')).map((p) => [rel(p), sha(fs.readFileSync(p))]));
  assert.deepEqual(Object.keys(now).sort(), Object.keys(manifest.web).sort(), 'the set of human-interface files changed');
  for (const [f, h] of Object.entries(manifest.web)) assert.equal(now[f], h, `${f} was modified`);
});

test('existing server files are unchanged; server/index.mjs differs only by the lines that mount the layer', () => {
  const layer = path.join(PLATFORM, 'server', 'agent-native');
  const now = walk(path.join(PLATFORM, 'server'), (p) => p === layer || p.includes(`${path.sep}node_modules`)).map(rel);
  assert.deepEqual(now.filter((f) => !(f in manifest.server)), [], 'new files were added to server/ outside server/agent-native/');
  for (const [f, h] of Object.entries(manifest.server)) {
    const file = path.join(PLATFORM, f); assert.ok(fs.existsSync(file), `${f} was removed`);
    if (f !== 'server/index.mjs') { assert.equal(sha(fs.readFileSync(file)), h, `${f} was modified`); continue; }
    const lines = fs.readFileSync(file, 'utf8').split('\n'); const hook = lines.filter((l) => l.includes('agent-native'));
    assert.equal(sha(lines.filter((l) => !l.includes('agent-native')).join('\n')), h, 'server/index.mjs changed beyond the hook lines');
    assert.equal(hook.length, 2, 'the hook is one import and one route line'); assert.ok(hook.some((l) => /^import \{ agentNative \}/.test(l))); assert.ok(hook.some((l) => l.includes("p.startsWith('/agent-native/')")));
  }
});

test('the layer code and tests hold no record numbers, no task ids and no fixed patient ids', () => {
  const files = [...walk(path.join(PLATFORM, 'server', 'agent-native')), ...walk(path.join(PLATFORM, 'agent-native'))].filter((p) => /\.(mjs|md|json)$/.test(p) && !p.endsWith('baseline-manifest.json'));
  const excluded = String(process.env.AGENT_NATIVE_EXCLUDE_MRNS || '').split(',').map((x) => x.trim()).filter(Boolean);
  assert.ok(files.length > 15);
  for (const p of files) {
    const text = fs.readFileSync(p, 'utf8'); const f = rel(p);
    for (const mrn of excluded) assert.ok(!text.includes(mrn), `${f} contains an excluded record number`);
    assert.doesNotMatch(text, /\bN9\d{5}\b/, `${f} contains something shaped like a record number`);
    assert.doesNotMatch(text, /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/, `${f} contains a fixed record id`);
    assert.doesNotMatch(text, /\bst-[0-9a-f]{20,}\b|\becg-[0-9a-f]{10,}\b/, `${f} contains a fixed study id`);
    if (!f.endsWith('.md')) assert.doesNotMatch(text, /\bS(0[1-9]|1\d|20)\s+[FP]\d+\b/.test(text) && !/removes:/.test(text) ? /\bS(0[1-9]|1\d|20)\s+[FP]\d+\b/ : /$^/, `${f} cites a practice task outside a "removes" note`);
  }
});

test('the layer writes only through the platform: no direct store write and no SQL in server/agent-native', () => {
  for (const p of walk(path.join(PLATFORM, 'server', 'agent-native'))) {
    const text = fs.readFileSync(p, 'utf8'); const f = rel(p);
    for (const m of text.matchAll(/\bstore\.([A-Za-z_]+)/g)) assert.ok(['changeMark', 'getBranch'].includes(m[1]), `${f} uses store.${m[1]}: only the two read-only metadata calls are allowed`);
    assert.doesNotMatch(text, /\b(INSERT INTO|UPDATE \w+ SET|DELETE FROM)\b/, `${f} holds SQL that writes`);
    assert.doesNotMatch(text, /fs\.(writeFile|appendFile|rm|unlink|rename)\w*\(/, `${f} writes to disk`);
  }
});
