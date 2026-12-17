# Agent-native layer

Tools for agents over the Healthcare InSilico record. The human screens are unchanged. The code is in
`server/agent-native/`; this folder holds the changelog and the tests.

## Connect

| What | Where |
|---|---|
| MCP (streamable HTTP) | `POST /agent-native/mcp?branch=<branch id>` |
| One tool over REST | `POST /agent-native/tools/<tool>?branch=<branch id>` with the arguments as JSON |
| Tool list for agents | `/agent-native/info`, `/agent-native/info.json`, or the `system_info` tool |
| Changelog | `/agent-native/changelog` |

Identity is taken the way the platform takes it (`X-Role`, `X-User-Id`, or a session). The branch is fixed by `?branch=`
(or `?_branch=`) on the URL. Writes on `main` are refused.

A write is two calls: `write_preview` returns what would be stored, the platform's alerts and a `confirm_token`;
`write_commit` with that token stores it. Repeating the commit returns the first answer.

## Tests

```sh
cd platform
AGENT_NATIVE_TEST_DATA_DIR=<folder with the image archives> \
AGENT_NATIVE_EXCLUDE_MRNS=<comma-separated record numbers to avoid> \
node --test agent-native/tests/*.test.mjs
```

- `unit.test.mjs`: pure functions on made-up inputs (dates, value parsing, report sections, formulas, image measurement,
  ECG beat detection, tissue outlines, free slots, argument checks, MCP messages). Needs no database.
- `integration.test.mjs`: every tool against the live record through a private copy of the platform on a free port.
  Patients are chosen from the record at run time. Writes go to a sandbox branch that is forked for the run and dropped
  at the end. Skipped, with the reason, when the database is unreachable.
- `guard.test.mjs`: every file under `web/` and every pre-existing server file still has its original hash
  (`baseline-manifest.json`, taken before the hook was added); `server/index.mjs` differs only by lines that mention
  `agent-native`; the layer's code holds none of the record numbers in `AGENT_NATIVE_EXCLUDE_MRNS`.

| Setting | Meaning |
|---|---|
| `AGENT_NATIVE_TEST_DATABASE_URL` | Database to read (default `DATABASE_URL`, else `postgres://localhost/insilico_baseline`) |
| `AGENT_NATIVE_TEST_DATA_DIR` | Image archives for the imaging and slide tests (those tests skip without them) |
| `AGENT_NATIVE_EXCLUDE_MRNS` | Record numbers the tests must not pick and the code must not contain |
| `AGENT_NATIVE_ALLOW_MAIN_WRITES` | Platform setting, off by default. `1` lets the layer write on `main`. The tests clear it. |
