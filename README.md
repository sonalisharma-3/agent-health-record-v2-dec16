# Agent Health Record v2 — Phase 1, Phase 2 & 78-Tool Consolidation

This repository contains the complete end-to-end build of **Agent Health Record v2** across four frontier models (**Claude Opus 5.5**, **Gemini 4 Neon**, **GPT 6.2 Astra**, and **Claude Fable 5.2**):

- **Phase 1 (`phase1_and_phase2/<model>/phase1_gui/`):** Each model independently operated the baseline hospital GUI across 20 practice clinical tasks (`practice_tasks_20.json`) and logged workflow friction (`friction.jsonl`).
- **Phase 2 (`phase1_and_phase2/<model>/phase2_build/`):** Each model analyzed its collected friction (`all_friction.jsonl`), authored an architecture proposal (`proposals.md`), and implemented its own MCP tool layer (`server/agent-native/` + tests in `agent-native/`).
- **Consolidation (`consolidation/`):** Cross-model overlap testing and deduplication combining all four model-built tool layers into a single unified **78-tool MCP server** (`/agent-native/mcp`).

## Tool Consolidation Summary (146 Built → 78 Exposed MCP Tools)

| Model | Build | Built | Kept | Removed (Same Job as Kept Tool) | Dropped |
| --- | --- | ---: | ---: | ---: | ---: |
| Claude Opus 5.5 | `phase1_and_phase2/opus/` | 63 | 52 | 8 | 3 |
| Gemini 4 Neon | `phase1_and_phase2/neon/` | 49 | 22 | 24 | 3 |
| GPT 6.2 Astra | `phase1_and_phase2/astra/` | 6 | 3 | 2 | 1 |
| Claude Fable 5.2 | `phase1_and_phase2/fable/` | 28 | 7 | 20 | 1 |
| **Total** | | **146** | **84** | **54** | **8** |

- **6 combined tools** merge two complementary model-built tools under one MCP endpoint (`agent_context`, `labs_query`, `labs_organ_function`, `messages_send`, `terminology_resolve`, `write_commit`), exposing **78 total MCP tools** (`84 - 6 = 78`).
- Full pairwise overlap analysis, selection rules, and audit checks are in [`consolidation/CONSOLIDATION.md`](consolidation/CONSOLIDATION.md) and [`consolidation/AUDIT.md`](consolidation/AUDIT.md).
