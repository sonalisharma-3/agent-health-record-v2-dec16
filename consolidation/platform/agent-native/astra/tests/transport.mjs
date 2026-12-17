import assert from 'node:assert/strict';
export function client(base, role = 'physician', extraHeaders = {}) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    'X-Role': role,
    ...extraHeaders,
  };
  const rpc = async (method, params, query = '') => {
    const response = await fetch(base + '/agent-native/mcp' + query, {
      method: 'POST',
      headers,
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    return { status: response.status, body: await response.json() };
  };
  const result = async (name, args, query) => {
    const { status, body } = await rpc('tools/call', { name, arguments: args }, query);
    assert.equal(status, 200);
    assert.ok(!body.error, JSON.stringify(body.error));
    return body.result;
  };
  const call = async (name, args, query) => {
    const r = await result(name, args, query);
    assert.ok(!r.isError, JSON.stringify(r.structuredContent));
    return r.structuredContent;
  };
  return { headers, rpc, result, call };
}
