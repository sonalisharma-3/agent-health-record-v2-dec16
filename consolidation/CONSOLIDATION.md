# Agent Health Record v2: tool map

Generated from `platform/server/agent-native/selection.json`, which the server reads at start-up.

The agent sees **78 tools**, all built by the models. 6 of them are combined tools, each one tool with the features of two model-built tools, so 84 model-built tools are in use.

| Model | Build | Built | Kept | Removed (same job as a kept tool) | Dropped |
|---|---|---:|---:|---:|---:|
| Claude Opus 5.5 | `glassbox-s20-opus` | 63 | 52 | 8 | 3 |
| Gemini 4 Neon | `glassbox-s20-neon` | 49 | 22 | 24 | 3 |
| GPT 6.2 Astra | `glassbox-s20-astra` | 6 | 3 | 2 | 1 |
| Claude Fable 5.2 | `glassbox-s20-fable` | 28 | 7 | 20 | 1 |
| **Total** | | **146** | **84** | **54** | **8** |

## How tools were chosen

1. **Overfitting check.** No build hard-codes patients, MRNs, task ids or task answers, and none has task-specific formulas (no Light's criteria, SAAG, MELD, staging or Fleischner rules). The formulas present (eGFR, Cockcroft-Gault, KDIGO, QTc, anion gap) are general and appear in several builds.
2. **Overlap test, both directions.** Tools for the same job were called on the same 8 practice patients, and we measured the share of each tool's facts (ids, times, numbers) the other also returns.
3. **One tool per job, the better one.** A tool was removed only when another does the same job. The version kept is the one that returns more: Opus's by default, Neon's where Neon returned most of Opus's facts plus many more of its own with no errors (and at least 20 facts, so the comparison means something).
4. **Different jobs are all kept**, even when names look alike.
5. **No dangling names.** Where a kept tool's text names a removed tool, the server rewrites it to the replacement (`pointers` in selection.json).

## Neon chosen over Opus

| Neon tool | Replaces | Neon has % of Opus facts | Opus has % of Neon facts | Facts only Neon returns | Facts only Opus returns |
|---|---|---:|---:|---:|---:|
| `neon:ecg.list_and_triage` | opus:ecg_list | 88% | 75% | 92 | 38 |
| `neon:meds.reconcile` | opus:meds_reconcile | 68% | 20% | 248 | 30 |
| `neon:pacs.compare_serial` | opus:imaging_report_diff | 100% | 44% | 29 | 0 |
| `neon:pacs.inspect_dicom` | opus:imaging_dicom_inspect | 77% | 37% | 29 | 5 |
| `neon:pacs.measure_geometry` | opus:imaging_measure | 94% | 49% | 18 | 1 |
| `neon:pathology.inventory` | opus:pathology_slides | 83% | 56% | 4 | 1 |
| `neon:pathology.inspect_pyramid` | opus:pathology_slides | 100% | 27% | 16 | 0 |
| `neon:timeline.compile` | opus:timeline_compile | 90% | 27% | 1569 | 63 |
| `neon:timeline.med_response` | opus:meds_response | 72% | 44% | 381 | 114 |

Not swapped: ECG and image rendering (Opus returns an image the model can view; Neon returns SVG text), prior-auth check (too few facts to judge), ECG analysis, chart snapshot and patient lookup (about even).

## Combined tools (one tool with both features)

Defined in `platform/server/agent-native/combined-tools.mjs`. Each calls its two parts, unchanged, in the model layers that own them, and returns one answer.

- `agent_context` = opus:agent_context + opus:access_permission_advisor
- `labs_query` = neon:labs.query + opus:labs_abnormal_scan
- `labs_organ_function` = opus:labs_kidney + neon:labs.renal_hepatic_profile
- `messages_send` = opus:messages_send + opus:messages_compose_check
- `terminology_resolve` = opus:terminology_resolve + opus:orders_catalog_search
- `write_commit` = opus:write_commit + opus:write_preflight

`write_commit` always runs the safety check (role, dry run, stale read) first and writes only if it passed; `dryRun:true` stops after the check. `messages_send` always runs the plain-language check. `labs_query` adds the grouped abnormal scan when `abnormalOnly` or `criticalOnly` is set; `agent_context` adds the permission check when a role, goal, type, interaction or record is given.

## Kept because they do a different job

- `neon:patient.state_diff`: different output from timeline_state_diff (6% overlap): before/after an anchor or between two encounters, across labs, vitals, meds, imaging, ECG
- `neon:labs.query`: searches actual lab values chart-wide by name, code, date range or abnormal flag; labs_search only finds which analytes exist (21% overlap)
- `neon:labs.renal_hepatic_profile`: organ-function and dose-readiness profile (Cr/BUN/eGFR/CrCl only when weight exists, liver tests); clinical_calculate computes one named formula (20% overlap)
- `neon:meds.dispense_audit`: pharmacy dispense and verification audit with real drug names and quantities; no kept tool covers the pharmacy side (39% overlap)
- `neon:meds.exposure_summary`: cumulative exposure by active ingredient and drug class across ICU and ward naming; meds_dose_totals counts per day or shift (42% overlap)
- `neon:pathology.measure_annotations`: recomputes calibrated lengths and areas of shapes already saved on a slide, including curved lines; pathology_measure needs the caller's points (0.4% overlap)
- `neon:docs.portal_communications`: which reports were released to the patient portal, with the portal messages; messages_thread_status only groups message threads (5% overlap)
- `fable:medication_ledger`: per-drug ledger that also includes home-medication statements, which meds_reconcile leaves out (17% overlap)
- `fable:auth_cases`: prior-authorization worklist across patients, sorted by decision deadline with an overdue filter; payer_case_forensics reconstructs one case (41% overlap)

## All kept tools

| Tool | Model | Removed in its favour (overlap: % of their facts this tool also returns) |
|---|---|---|
| `agent_context` | opus:agent_context + opus:access_permission_advisor | fable:session_context (79%); neon:ops.role_permission_advisor (not comparable) |
| `provenance_trace` | opus | fable:record_get (53%); neon:agent.provenance_trace (100%) |
| `write_log` | fable | - |
| `patient_resolve` | opus | neon:patient.resolve (44%); fable:patient_find (33%) |
| `patient_census_search` | neon | - |
| `patient_snapshot` | opus | neon:patient.chart_snapshot (43%); fable:patient_overview (40%) |
| `encounter_list` | opus | neon:timeline.encounter_movements (74%) |
| `problems_consolidate` | opus | neon:patient.problems_reconcile (93%) |
| `timeline_compile` | neon | opus:timeline_compile (not run); fable:chart_timeline (22%) |
| `timeline_state_diff` | opus | - |
| `timeline_shift_handoff` | neon | - |
| `record_query` | fable | astra:records.query (not comparable) |
| `records_inspect` | astra | - |
| `records_measure` | astra | - |
| `workspace_read` | astra | - |
| `record_compare` | fable | neon:docs.parse_and_diff_reports (30%) |
| `labs_search` | opus | - |
| `labs_trend` | opus | neon:labs.trend_analyze (87%); fable:lab_series (54%) |
| `labs_panel_grid` | opus | neon:labs.panel_grid (77%) |
| `labs_query` | neon:labs.query + opus:labs_abnormal_scan | - |
| `labs_organ_function` | opus:labs_kidney + neon:labs.renal_hepatic_profile | - |
| `clinical_calculate` | fable | - |
| `vitals_summary` | opus | - |
| `meds_administrations` | opus | neon:meds.mar_history (99%) |
| `meds_reconcile` | neon | opus:meds_reconcile (not run) |
| `meds_dose_totals` | opus | - |
| `timeline_med_response` | neon | opus:meds_response (not run) |
| `meds_resolve` | opus | - |
| `meds_safety_screen` | neon | - |
| `imaging_studies` | opus | fable:imaging_studies (64%); neon:pacs.search_studies (91%) |
| `pacs_worklist_triage` | neon | - |
| `imaging_report` | opus | fable:imaging_reports (32%) |
| `pacs_compare_serial` | neon | opus:imaging_report_diff (not run) |
| `imaging_select_prior` | opus | - |
| `pacs_inspect_dicom` | neon | opus:imaging_dicom_inspect (not run) |
| `imaging_render` | opus | fable:imaging_render (28%) |
| `imaging_compare_strip` | opus | neon:pacs.render_composite (50%) |
| `pacs_measure_geometry` | neon | opus:imaging_measure (not run); fable:imaging_measure (not comparable) |
| `imaging_annotations` | opus | - |
| `imaging_save_measurement` | opus | - |
| `ecg_list_and_triage` | neon | opus:ecg_list (not run); fable:ecg_studies (94%) |
| `ecg_analyze` | opus | neon:ecg.analyze_intervals (40%) |
| `ecg_compare` | opus | neon:ecg.compare_serial (57%) |
| `ecg_render` | opus | neon:ecg.render_strip (25%); fable:ecg_render (3%) |
| `ecg_interpret` | opus | - |
| `pathology_inventory` | neon | opus:pathology_slides (not run); fable:pathology_slides (11%) |
| `pathology_inspect_pyramid` | neon | - |
| `pathology_tissue_map` | opus | - |
| `pathology_render_region` | opus | fable:pathology_render (38%); neon:pathology.tile_locator (50%) |
| `pathology_measure` | opus | - |
| `pathology_annotations` | opus | - |
| `pathology_save_annotation` | opus | - |
| `chart_search` | opus | neon:docs.search_chart (100%) |
| `notes_read` | opus | - |
| `messages_thread_status` | opus | - |
| `messages_send` | opus:messages_send + opus:messages_compose_check | - |
| `terminology_resolve` | opus:terminology_resolve + opus:orders_catalog_search | fable:terminology_search (0%); neon:terminology.resolve_orderable (0%) |
| `terminology_reference_lookup` | neon | - |
| `orders_place` | opus | - |
| `payer_coverage` | opus | fable:coverage_summary (79%) |
| `payer_policy_explorer` | opus | fable:policy_lookup (0%); neon:payer.coverage_and_policy_explorer (0%) |
| `payer_pa_check` | opus | neon:payer.pa_requirement_check (14%); fable:auth_requirement_check (50%) |
| `payer_evidence_map` | opus | neon:payer.evidence_to_criteria (100%) |
| `payer_case_forensics` | opus | neon:payer.auth_claim_forensics (100%) |
| `payer_billing_queue_search` | neon | - |
| `payer_stay_review` | opus | - |
| `payer_auth_submit` | opus | - |
| `schedule_find_slots` | opus | neon:ops.schedule_find_slots (50%) |
| `schedule_search` | fable | - |
| `schedule_book` | opus | - |
| `write_commit` | opus:write_commit + opus:write_preflight | fable:write_commit (not comparable); neon:agent.safe_write (not comparable); astra:records.write (not comparable); fable:write_preview (not comparable) |
| `patient_state_diff` | neon | - |
| `meds_dispense_audit` | neon | - |
| `meds_exposure_summary` | neon | - |
| `pathology_measure_annotations` | neon | - |
| `docs_portal_communications` | neon | - |
| `medication_ledger` | fable | - |
| `auth_cases` | fable | - |

## Dropped

- opus:agent_discover: lists only Opus tools; tools/list and /agent-native/info describe the combined set
- opus:agent_recommend_tools: recommends only Opus tools, including ones not in the combined set
- opus:agent_batch: runs only Opus tools, including ones not in the combined set
- neon:agent.discover: lists only Neon tools
- neon:agent.batch: runs only Neon tools
- astra:hospital.info: lists only Astra tools
- fable:system_info: lists only Fable tools
- neon:terminology.crosswalk: contains a hand-written local formulary code table, partly guessed; opus:meds_resolve and opus:terminology_resolve read the codes from the record instead
