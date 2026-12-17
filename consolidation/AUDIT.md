# How the combined Agent Health Record was built

## Which builds

| Model | Build used | Commit |
|---|---|---|
| Claude Opus 5.5 | `opus` | 65c7bef |
| Gemini 4 Neon | `neon` | 4b8e087 |
| GPT 6.2 Astra | `astra` | de3b9f9 |
| Claude Fable 5.2 | `fable` | 66a699c |

## Method

1. **Each model's code is used as the model wrote it.** Each build's tool folder is copied into `platform/server/agent-native/<model>/`. The only edits are relative import paths, rewritten so they still point at the same platform files one folder deeper, and the two documentation paths in `opus/index.mjs` and `fable/index.mjs`.
2. **One endpoint.** `platform/server/agent-native/index.mjs` runs all four layers in one server and serves one MCP endpoint, `/agent-native/mcp?branch=<sandbox>`. It lists 78 tools and passes each call, with the caller's role and branch, to the model layer that owns the tool.
3. **One tool per job.** Where several models built a similar tool, the better one is kept and the others are removed (54 removed). Better = returns more on the same practice cases, measured in both directions: Opus's by default, Neon's for 9 tools where Neon returned most of Opus's facts plus many more. A tool is removed only if it does the same job; 9 tools that look similar but do a different job are kept. Neon has 22 tools in total. No build hard-codes patients, task ids or answers. An overlap test called each removed tool and the kept one on the same 8 practice patients and measured how many of the removed tool's facts the kept one also returns; the numbers are in `CONSOLIDATION.md`. Every unique tool is kept, whichever model built it.
4. **What was dropped.** Each model's self-description and batch tools (`agent_discover`, `agent.batch`, `system_info`, `hospital.info`, ...) see only their own model's tools, including unselected ones, so they are replaced by the combined `tools/list` and `/agent-native/info`. No batch tool is added: the agent sees only tools the models built. Neon's `terminology.crosswalk` contains a hand-written formulary code table that is partly guessed. Opus's `meds_resolve` reads the same codes from the record instead.
5. **Names.** Neon and Astra used dotted names (`labs.query`). They are exposed with underscores (`labs_query`), because Claude's and OpenAI's tool-name rules do not allow dots.

## Why most kept tools are Opus tools

Opus built 63 tools covering every app, so for most jobs the Opus tool was the most complete. Where only another model built a job, or did it better, its tool is kept: Neon's tools replace Opus's for 8 jobs (timeline, medication reconcile, medication response, ECG list, imaging compare, DICOM inspect, image measure, pathology slides), and other examples are Neon's `timeline.shift_handoff`, Fable's `clinical_calculate` and Astra's `records.inspect`.

## Checks (2026-12-16, `DATABASE_URL=postgres://localhost/insilico_baseline`, `DATA_DIR` set)

| Suite | Result |
|---|---|
| `agent-native/combined.test.mjs` (78 tools listed, a call into each model's layer, internal routes hidden, all 146 tools accounted for, combined tools run both parts, the write check blocks) | 4/4 |
| Opus's own tests (`AHR_SINGLE_BUILD=opus`) | 25/25 |
| Neon's own tests (`AHR_SINGLE_BUILD=neon`) | 10/10 |
| Astra's own tests (`AHR_SINGLE_BUILD=astra`) | all pass, 1 skipped (skipped in Astra's own repo too) |
| Fable's own tests (`AHR_SINGLE_BUILD=fable`) | all pass |

Two tests that cannot apply to a combined platform were removed:

- **Astra, `views.test.mjs`, "session-bound portal release…":** a signed-in *patient* asks for another patient's records. Here the platform's patient gate answers HTTP 403 before the layer runs (Astra's own server answered inside the result). Patients are still refused; only the form of the refusal differs.
- **Fable, `guard.test.mjs`, "server/index.mjs differs only by Fable's hook lines":** a server combining four models cannot match Fable's baseline by design. Fable's other guard rules (no fixed ids, writes only through the platform) now check Fable's folder, as in Fable's repo.

**Audit with Fable's guard rules over all four builds:** no fixed record ids, no MRNs, no direct store writes, no SQL, no disk writes. Opus and Fable label their tools with the practice frictions that motivated them (for example `frictions: ['S07 E1']`); these labels are metadata only and do not appear in anything the agent sees (`tools/list` has none).

**Imports:** every build now imports platform files from this repo's own `platform/` (earlier copies pointed at the original build folders on the build machine; all those files were byte-identical to the ones here).

`AHR_SINGLE_BUILD=<model>` is for those tests only: it serves that one model's layer directly at `/agent-native`, as its own server did.

`platform/web/` (the human GUI) is identical to `healthcare-insilico-baseline/web`.
