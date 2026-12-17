// Shared helpers for the agent-native tests: an MCP client over Streamable HTTP and synthetic clinical builders.
// Nothing here names a practice patient, task, date or drug: fixtures are generated, live tests pick from the data.
import { randomBytes } from 'node:crypto';

export function mcpClient(base, { role = 'physician', user = null } = {}) {
  let id = 0;
  async function rpc(method, params = {}, { branch = null, roleOverride = null, raw = false, headers = {} } = {}) {
    const qs = branch ? `?branch=${encodeURIComponent(branch)}` : '';
    const res = await fetch(`${base}/agent-native/mcp${qs}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'X-Role': roleOverride || role, ...(user ? { 'X-User-Id': user } : {}), ...headers },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
    });
    const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { json = null; }
    return raw ? { status: res.status, headers: res.headers, json, text } : json;
  }
  /** tools/call -> { ok, result (structured), isError, images, meta, error } */
  async function call(name, args = {}, opts = {}) {
    const j = await rpc('tools/call', { name, arguments: args }, opts);
    if (j?.error) return { ok: false, error: j.error, result: null, isError: true, images: [] };
    const r = j?.result || {};
    return { ok: !r.isError, isError: Boolean(r.isError), result: r.structuredContent ?? null, images: (r.content || []).filter((c) => c.type === 'image'), meta: r._meta ?? null, text: (r.content || []).find((c) => c.type === 'text')?.text ?? null };
  }
  return { rpc, call };
}

export const isPng = (b64) => Buffer.from(b64, 'base64').subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
export const rid = (n = 6) => randomBytes(n).toString('hex');
/** A generated MRN-like identifier that cannot collide with any real one (letters + random hex). */
export const syntheticMrn = () => `T${rid(4).toUpperCase()}`;

const iso = (t) => new Date(t).toISOString();
export function synthPatient({ withMrn = true, birthYear = 1950 } = {}) {
  const mrn = syntheticMrn();
  return { resourceType: 'Patient', id: `syn-${rid()}`, name: [{ family: `Synthetic${rid(2)}`, given: ['Test'] }], gender: 'female', birthDate: `${birthYear}-06-15`, identifier: withMrn ? [{ type: { coding: [{ code: 'MR' }] }, system: 'urn:hospital-desktop:mrn', value: mrn }] : [{ system: 'urn:example:synthetic', value: rid() }], _mrn: withMrn ? mrn : null };
}
export function synthEncounter(pid, start, hours, cls = 'IMP') {
  return { resourceType: 'Encounter', id: `enc-${rid()}`, status: 'finished', class: { code: cls }, subject: { reference: `Patient/${pid}` }, period: { start: iso(start), end: iso(start + hours * 3600e3) } };
}
export function synthLab(pid, { code, display, unit, value, at, low, high, system = 'urn:example:lab-items', encounter = null }) {
  return { resourceType: 'Observation', id: `lab-${rid()}`, status: 'final', category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'laboratory' }] }], code: { coding: [{ system, code, display }] }, subject: { reference: `Patient/${pid}` }, ...(encounter ? { encounter: { reference: `Encounter/${encounter}` } } : {}), effectiveDateTime: iso(at), valueQuantity: { value, unit }, ...(low != null ? { referenceRange: [{ low: { value: low, unit }, high: { value: high, unit } }] } : {}) };
}
export function synthMed(pid, { name, at, dose, unit = 'mg', status = 'completed', request = null }) {
  return { resourceType: 'MedicationAdministration', id: `ma-${rid()}`, status, subject: { reference: `Patient/${pid}` }, medicationCodeableConcept: { coding: [{ system: 'urn:example:medication-name', code: name, display: name }] }, effectiveDateTime: iso(at), dosage: { dose: { value: dose, unit }, route: { text: 'IV' } }, ...(request ? { request: { reference: `MedicationRequest/${request}` } } : {}) };
}
export function synthOrder(pid, { name, at, status = 'active', dose = null }) {
  return { resourceType: 'MedicationRequest', id: `mr-${rid()}`, status, intent: 'order', subject: { reference: `Patient/${pid}` }, medicationCodeableConcept: { coding: [{ system: 'urn:example:medication-name', code: name, display: name }] }, authoredOn: iso(at), ...(dose ? { dosageInstruction: [{ doseAndRate: [{ doseQuantity: { value: dose, unit: 'mg' } }] }] } : {}) };
}
/**
 * A synthetic 12-lead ECG at a chosen rate: Gaussian P, QRS and T waves per lead with lead-specific amplitudes, 500 Hz,
 * 10 s, stored the way the platform stores ECGs (MDC lead codes, SampledData, factor 0.005 mV), plus device measurements.
 */
export function synthEcg(pid, { at, rate = 75, stMv = {}, qrsMs = 90 } = {}) {
  const hz = 500; const n = 5000; const rr = 60 / rate; const sd = qrsMs / 1000 / 6;
  const LEADS = [['I', 131329, 0.8], ['II', 131330, 1.2], ['III', 131331, 0.5], ['aVR', 131332, -0.9], ['aVL', 131333, 0.3], ['aVF', 131334, 0.8], ['V1', 131335, -0.6], ['V2', 131336, 0.4], ['V3', 131337, 0.9], ['V4', 131338, 1.4], ['V5', 131339, 1.3], ['V6', 131340, 1.0]];
  const g = (t, mu, s) => Math.exp(-((t - mu) ** 2) / (2 * s * s));
  const component = LEADS.map(([name, code, amp]) => {
    const data = []; const st = stMv[name] || 0;
    for (let i = 0; i < n; i += 1) {
      const t = i / hz; const ph = ((t + 0.2) % rr); let v = 0.12 * Math.sign(amp) * g(ph, 0.1, 0.025) + amp * g(ph, 0.3, sd) + 0.3 * Math.sign(amp) * g(ph, 0.6, 0.05);
      if (st && ph > 0.3 + 3 * sd && ph < 0.6) v += st; // a plateau after the QRS
      data.push(Math.round(v / 0.005));
    }
    return { code: { coding: [{ system: 'urn:oid:2.16.840.1.113883.6.24', code: String(code), display: name }] }, valueSampledData: { origin: { value: 0, unit: 'mV' }, period: 1000 / hz, factor: 0.005, dimensions: 1, data: data.join(' ') } };
  });
  const q = (code, display, value, unit) => ({ code: { coding: [{ system: 'http://loinc.org', code, display }] }, valueQuantity: { value, unit } });
  const rrMs = Math.round(rr * 1000);
  component.push(q('8867-4', 'Heart rate', rate, '/min'), q('8633-0', 'QRS duration', qrsMs, 'ms'), q('8634-8', 'QT interval', 380, 'ms'), q('8636-3', 'QTc interval', Math.round(380 / Math.sqrt(rr)), 'ms'), q('8638-9', 'QRS axis', 60, 'deg'));
  return { resourceType: 'Observation', id: `ecg-${rid()}`, status: 'final', category: [{ coding: [{ code: 'procedure' }] }], code: { coding: [{ system: 'http://loinc.org', code: '11524-6', display: 'EKG study' }] }, subject: { reference: `Patient/${pid}` }, effectiveDateTime: iso(at), valueString: 'Machine interpretation, not a physician read: synthetic tracing', component, _rrMs: rrMs };
}
export function synthReport(pid, { at, conclusion, findings, study = null }) {
  return { resourceType: 'DiagnosticReport', id: `dr-${rid()}`, status: 'final', category: [{ coding: [{ code: 'RAD' }] }], code: { text: 'Chest radiograph' }, subject: { reference: `Patient/${pid}` }, effectiveDateTime: iso(at), issued: iso(at + 3600e3), conclusion, extension: [{ url: 'urn:hospital-desktop:report-findings', valueString: findings }], ...(study ? { imagingStudy: [{ reference: `ImagingStudy/${study}` }] } : {}) };
}
export function synthStudy(pid, { at, modality = 'DX', description = 'CHEST' }) {
  return { resourceType: 'ImagingStudy', id: `st-${rid(16)}`, status: 'available', subject: { reference: `Patient/${pid}` }, started: iso(at), modality: [{ code: modality }], description, series: [{ uid: `2.25.${BigInt('0x' + rid(12))}`, number: 1, modality: { code: modality }, description: 'AP', numberOfInstances: 0, instance: [] }] };
}
