# Agent-Native Hospital Layer — Changelog & Capability Index

## v1.0.0 — Initial Release (49 MCP Tools across 11 Namespaces)

### Endpoints Added (Zero changes to `web/` or existing human routes)
- **`/agent-native/mcp`** — Streamable HTTP MCP (JSON-RPC 2.0, protocol `2025-03-26`). Supports `POST`, `GET`, `DELETE`, `Mcp-Session-Id`, `?branch=` / `?_branch=`, `?asOf=` / `?_asOf=`, and `X-Role` / `X-User-Id`.
- **`/agent-native/info`** — Self-describing agent catalog (JSON by default or `?format=json`; rendered HTML table when `Accept: text/html`).
- **`/agent-native/render/pacs/:studyId`** — Calibrated PACS SVG composite & measurement-verification overlay.
- **`/agent-native/render/ecg/:obsId`** — Calibrated 12-lead ECG SVG strip (25 mm/s, 10 mm/mV) with optional `?prior=<obsId>` overlay.
- **`/agent-native/render/pathology/:studyId`** — Calibrated Whole-Slide Pathology overview SVG map with scale bar and annotations.

### Safety & Architecture Invariants
- **Human UI Untouched**: Zero files modified under `web/`.
- **Branch Isolation**: All reads and writes strictly honor `?branch=` / `?_branch=`; writes to `main` are refused when `BLOCK_MAIN_WRITES=1`.
- **Audited Write Paths**: `agent.safe_write` routes every mutation through existing audited, role-enforced handlers (`fhir.handle`, `pacsApi`, `ecgApi`, `pathologyApi`) with mandatory `mode: "dry_run" | "commit"`.
- **Role Boundaries**: Insurer roles (`payer-medical-director`) are strictly restricted from hospital-chart tools; hospital roles see full clinical tooling with explicit permission checks.
- **Dual-Clock Clarity & Explicit Missingness**: Separates `clinicalTime` vs `recordedAt`; never conflates `"not_documented"` with `"negative"`; never silently labels uncalibrated pixel distances as `"mm"`; never silently adjudicates coverage or clinical decisions.

### Registered MCP Tools (49 Total)
- **`patient` (5)**: `patient.resolve`, `patient.census_search`, `patient.chart_snapshot`, `patient.problems_reconcile`, `patient.state_diff`
- **`timeline` (4)**: `timeline.compile`, `timeline.med_response`, `timeline.encounter_movements`, `timeline.shift_handoff`
- **`labs` (4)**: `labs.query`, `labs.trend_analyze`, `labs.panel_grid`, `labs.renal_hepatic_profile`
- **`meds` (5)**: `meds.reconcile`, `meds.exposure_summary`, `meds.mar_history`, `meds.safety_screen`, `meds.dispense_audit`
- **`pacs` (6)**: `pacs.search_studies`, `pacs.inspect_dicom`, `pacs.compare_serial`, `pacs.measure_geometry`, `pacs.render_composite`, `pacs.worklist_triage`
- **`ecg` (4)**: `ecg.list_and_triage`, `ecg.analyze_intervals`, `ecg.compare_serial`, `ecg.render_strip`
- **`pathology` (4)**: `pathology.inventory`, `pathology.inspect_pyramid`, `pathology.measure_annotations`, `pathology.tile_locator`
- **`docs` (3)**: `docs.search_chart`, `docs.parse_and_diff_reports`, `docs.portal_communications`
- **`terminology` (3)**: `terminology.resolve_orderable`, `terminology.crosswalk`, `terminology.reference_lookup`
- **`payer` (5)**: `payer.coverage_and_policy_explorer`, `payer.pa_requirement_check`, `payer.evidence_to_criteria`, `payer.auth_claim_forensics`, `payer.billing_queue_search`
- **`ops` (2)**: `ops.schedule_find_slots`, `ops.role_permission_advisor`
- **`agent` (4)**: `agent.safe_write`, `agent.batch`, `agent.provenance_trace`, `agent.discover`
