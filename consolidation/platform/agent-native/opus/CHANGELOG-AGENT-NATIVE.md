# CHANGELOG: Agent-Native Hospital Layer

All agent-facing additions to the hospital platform. Human screens (`web/`) and existing server behaviour, permissions,
record formats and data are unchanged.

## 1.0.0

### Added

- **MCP server** (Streamable HTTP, JSON-RPC 2.0) at `POST /agent-native/mcp`. Protocol versions 2025-06-18, 2025-03-26
  and 2024-11-05; `initialize`, `ping`, `tools/list`, `tools/call`, `resources/list|read`, `resources/templates/list`,
  `prompts/list|get`, `logging/setLevel`, notifications (202), JSON-RPC batches, `Mcp-Session-Id`, and SSE replies when
  the client accepts only `text/event-stream`.
- **Discoverability**: `GET /agent-native/info` (JSON; `?format=md` for Markdown), `GET /agent-native/changelog` (this
  file), MCP resources `agent-native://catalog|changelog|context`, the discovery tools `agent_discover` and
  `agent_recommend_tools`, and three workflow prompts.
- **Image endpoint**: `GET /agent-native/render/<tool>?<args>` returns the first image a tool produces (PNG), for
  clients that cannot take MCP image content.
- **63 tools in 21 namespaces**, all backed by live platform data:
  - `agent_*` (discover, recommend_tools, batch with `$ref` piping, context), `access_permission_advisor`
  - `patient_resolve`, `patient_snapshot`, `encounter_list`, `problems_consolidate`
  - `timeline_compile`, `timeline_state_diff`
  - `labs_search`, `labs_trend`, `labs_kidney`, `labs_panel_grid`, `labs_abnormal_scan`, `vitals_summary`
  - `meds_administrations`, `meds_reconcile`, `meds_dose_totals`, `meds_response`, `meds_resolve`
  - `imaging_studies`, `imaging_report`, `imaging_report_diff`, `imaging_select_prior`, `imaging_dicom_inspect`,
    `imaging_render`, `imaging_compare_strip`, `imaging_measure`, `imaging_annotations`, `imaging_save_measurement`
  - `ecg_list`, `ecg_analyze`, `ecg_compare`, `ecg_render`, `ecg_interpret`
  - `pathology_slides`, `pathology_tissue_map`, `pathology_render_region`, `pathology_measure`,
    `pathology_annotations`, `pathology_save_annotation`
  - `terminology_resolve`, `orders_catalog_search`, `orders_place`, `chart_search`, `notes_read`
  - `payer_coverage`, `payer_pa_check`, `payer_policy_explorer`, `payer_evidence_map`, `payer_case_forensics`,
    `payer_stay_review`, `payer_auth_submit`
  - `schedule_find_slots`, `schedule_book`, `messages_thread_status`, `messages_compose_check`, `messages_send`
  - `write_preflight`, `write_commit`, `provenance_trace`
- **Tests**: `platform/agent-native/tests/` (generated-patient end-to-end suite on a temporary store, and a live-data
  suite that picks patients from the database at run time).

### Safety model

- **Branch**: `?branch=` (or `?_branch=`, or `X-Branch`) selects the practice copy for every read and write. Unknown
  branches are refused; dropped branches return 410. Every write tool refuses `main`.
- **Writes** go only through the platform's own routes, called in-process: FHIR R4 (`/fhir/R4/...`, with lifecycle,
  role, duplicate-order and allergy safety, `?dry=true`, `If-Match`, `Idempotency-Key`), `/api/pacs/...`,
  `/api/pathology/...`, `/api/ecg/...` and `/api/ins/...`. Each write tool previews by default and needs
  `commit:true`; commits come back with a readback and, for `write_commit`, the AuditEvent/TraceStep receipt.
- **Roles**: `X-Role`/`X-User-Id` as for the platform. Role refusals come from the platform's role map and are logged
  like the screens'; insurer and patient roles cannot use the hospital clinical tools.
- **Reads are audited**: one TraceStep and AuditEvent (`agent-native.<tool>`) per patient-scoped call.
- **Provenance and missingness**: every derived value carries its source record reference(s); "not documented" and
  "not mentioned" are reported as such and never as negative; machine ECG statements are labelled as machine output;
  computed ECG and pathology values are labelled as screening estimates; payer outputs are rule previews and never
  decisions.
- **No practice answers in code**: no task ids, practice MRNs, dates, drug names or answers in tool code, defaults,
  examples or tests. Drug classes come from the platform formulary catalogue or from the caller.

### Changed in the platform

- `server/index.mjs`: two lines (one import, one route mount for `/agent-native/*`, placed after sign-in, the
  patient-scope gate and the insurer gate). Nothing else outside `server/agent-native/` and `agent-native/`.
