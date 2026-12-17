# Agent-Native Hospital Layer

An MCP server and tool suite that lets AI agents work in the hospital platform through structured, audited,
branch-safe tools instead of the human screens. Code: `server/agent-native/` (mounted by two lines in
`server/index.mjs`). Docs and tests: this folder. Design and the friction analysis: `../../proposals.md`.

## Connect

| What | Where |
|---|---|
| MCP (Streamable HTTP, JSON-RPC 2.0) | `POST /agent-native/mcp?branch=<practice-copy-id>` |
| Catalogue (JSON / Markdown) | `GET /agent-native/info`, `GET /agent-native/info?format=md` |
| Changelog | `GET /agent-native/changelog` ([CHANGELOG-AGENT-NATIVE.md](CHANGELOG-AGENT-NATIVE.md)) |
| Images as plain HTTP | `GET /agent-native/render/<tool>?<arg>=<value>` or `?args=<json>` |
| Health | `GET /agent-native/healthz` |

Headers: `X-Role` (platform role id), `X-User-Id`, optional `X-Reasoning` (lands in the audit TraceStep). The
practice copy is selected by `?branch=` (or `?_branch=` / `X-Branch`); writes are refused on `main`. `?_asOf=<ISO>`
reads the record as recorded at that time.

```bash
curl -s localhost:3000/agent-native/mcp -H 'Content-Type: application/json' -H 'X-Role: physician' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"agent_recommend_tools","arguments":{"task":"trend the kidney labs"}}}'
```

Start with `agent_discover` (every tool, inputs, examples) or `agent_recommend_tools` (a tool chain for a task), and
`agent_context` (role, branch, clocks, the patient's shifted data epoch). Write tools preview by default; pass
`commit:true` to write, on a practice branch.

## Tests

```bash
# Generated patients on a temporary store (no database needed):
env -u DATABASE_URL -u DB_BACKEND node --test agent-native/tests/fixture.test.mjs
# Live data: the configured database (same env as `npm start`); patients are chosen at run time,
# writes go to a branch forked for the run and dropped at the end:
node --test agent-native/tests/live.test.mjs
```

The live suite skips when no database is configured (or with `AGENT_NATIVE_LIVE=0`).
