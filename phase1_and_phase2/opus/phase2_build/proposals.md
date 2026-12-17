# Agent-Native Hospital Layer: proposals and design

Built from the 20-task Phase 1 GUI study (`all_friction.jsonl`: 183 frictions, 133 experienced, 50 predicted). The source of truth is the code in
`platform/server/agent-native/` (tools) and `platform/agent-native/` (docs, tests). Every tool listed here is registered on
`/agent-native/mcp` and is exercised by `platform/agent-native/tests/`.

---

## 1. Architecture

```
                         Agents (MCP clients, curl, other LLM runtimes)
                                         │  Streamable HTTP, JSON-RPC 2.0
                                         ▼
  /agent-native/mcp ─┬─ JSON-RPC router (initialize, tools/list, tools/call, resources/*, prompts/*, ping, batch arrays)
  /agent-native/info ├─ self-describing catalogue (JSON or ?format=md)
  /agent-native/render/* ─ server-rendered PNG (DICOM windowed frames, compare strips, ECG paper, slide tissue maps and regions)
                     │
                     ▼
         Tool registry: schema check → role/branch guard → handler → provenance + token budget → read audit
                     │
       ┌─────────────┼──────────────────────────────────────────────┐
       ▼             ▼                                              ▼
  Read engines (direct, cached        Pure platform logic reused     Writes: ONLY through the platform's own
  store reads keyed by change mark)   (payer evaluate/triage, DICOM  routes (routeApi in-process: /fhir/R4,
  timeline, labs, meds, imaging,      parse, JPEG codec, slide tile   /api/pacs, /api/ecg, ...) with the caller's
  ECG DSP, pathology, payer…          reader, roles.mayWrite)        role, ?_branch, Idempotency-Key, If-Match,
                                                                     ?dry=true preflight, then read-back
```

Hook: two lines in `server/index.mjs` (one `import`, one route line placed after sign-in, patient-scope and insurer gates, so the
layer inherits the platform's session rules). Nothing under `web/` is touched. No existing route, permission or record format changes.

Design rules applied to every tool:

| Rule | How it is enforced |
|---|---|
| Branch isolation | `?branch=` or `?_branch=` on the MCP URL (or `X-Branch`) selects the practice copy for every read and write. Any write tool refuses on `main` (HTTP-level and tool-level guard), before reaching the platform. |
| Roles | `X-Role` / `?role=` is forwarded to the platform's own write path, so the role map, co-signature, pharmacist verification, critical-result acknowledgement and every other rule applies unchanged. Insurer and patient roles are refused by the clinical layer (they have their own apps). |
| Audit | Writes produce the platform's own TraceStep + AuditEvent. Every patient-scoped read tool also writes one `agent-native.<tool>` read TraceStep/AuditEvent (same `recordAction` the chart uses). |
| Provenance | Every derived number carries `source` references `Type/id` (+ `versionId`) of the records it came from. |
| Missingness | Absent data is returned as an explicit `missing[]` / `status: "not-documented"` entry, never as a negative. |
| Dual clocks | Every event carries `clinicalTime` (when it happened to the patient) and `recordedAt` (when it entered this system). "Recent" is computed relative to the patient's own data epoch (date-shifted MIMIC years), never wall-clock 2026. |
| Token budget | Every tool accepts `budget` (approx. tokens). Arrays are trimmed largest-first with `_truncated {total, shown, hint}` so an agent always knows when it is not seeing everything (the opposite of the GUI's silent "Load more"). |
| No silent decisions | Payer tools gather and label evidence (`met` / `not-met` / `unknown` per criterion, attachable vs not attachable) and preview the insurer's automated rules, but never approve, deny or adjudicate; clinical tools compute and flag, never diagnose or order on their own. |

---

## 2. Root-cause taxonomy (all 183 frictions)

Root causes were derived by asking "what would have to be true for this friction to be impossible?" and grouping frictions whose answer is
the same. Many frictions have two causes; the primary one is listed.

| # | Root cause | What it looks like | Frictions (task.id) |
|---|---|---|---|
| RC1 | **Windowed / paginated views hide completeness** | "Load more" in 50s, MAR shows today's shift only, lab grid starts mid-admission, default worklist hides read studies, patient list shows 10 | S01 F10; S02 F8; S03 E1; S05 E1,E3,P1; S06 F1,F3; S08 F1,F2,F7,F8; S09 F1,F4,P1; S10 F7; S11 F5; S12 F5; S13 F1,F2,F6,P3 |
| RC2 | **Two clocks, one label** (date-shifted clinical years vs 2026 system time; recorded vs clinical time) | 2120 results under "UPCOMING", View-as-of not filtering, dates without times, same-day studies indistinguishable, newest-first lists | S01 F6,F7; S05 E4,E7; S06 F2; S07 E1; S08 F9; S09 F5; S11 F6; S12 F8; S13 F7; S16 F5,F6; S20 E3,P3 |
| RC3 | **Fragmented linkage between records that belong together** | order vs administration vs MAR on 3 screens; encounter has no link to its labs; auth not linked to encounter; plan not linked to policy | S05 E2,E6,P2; S06 F5; S08 F3,F6; S09 F7,P2; S10 F1; S12 F10; S13 P2; S14 F2; S15 E4,P2; S16 F1,P1; S20 P2 |
| RC4 | **No computation where the task is computation** | CTR by hand, dose counts by hand, trends by eye, prior ECG values retyped, no KDIGO/eGFR/CrCl, longest diameter by hand | S01 F5; S02 F3; S03 E2,E3; S04 P1; S07 E2,E3; S10 F5; S11 F8; S13 F3; S18 P1; S19 E2 |
| RC5 | **Opaque codes, units and number formatting** | `HEPA5I`, `H1B1ED`, "LOINC 50912", units only in comments, blank reference column, `undefined`, float noise, raw Location ids, codes without descriptions | S05 E5; S06 F4,F7,F8; S08 F4,F5; S09 F2,F3,F6; S10 F3,F4,F6,F8; S11 F7,F11; S12 F4; S13 F4,F5; S15 P2; S16 F2 |
| RC6 | **Missingness and uncertainty not made explicit** | "allergies not recorded" vs NKDA, empty Technique, redaction blanks, uncalibrated pixel spacing, unverified machine ECG values, blank encounter fields | S01 F8; S02 F6; S03 E4,E7,P1; S04 E5,P2; S07 P2; S13 P1; S16 F3; S17 E2,E6; S19 P1,E4; S20 E4 |
| RC7 | **Index / context propagation defects** | PACS MRN search misses studies, context banner contradicts header, deep links drop `?branch=`, comparison prior picks an unread lateral, wrong default patient | S01 F1,F2,F3,F9; S02 F1,F2,P2,P3; S11 F9; S14 F4; S17 E3 |
| RC8 | **GUI mechanics hostile to agents** | stale element refs on every re-render, dock overlap, datalist invisible to accessibility tree, overflowing toolbars, modals outside snapshot, back-navigation timeouts | S01 F4; S02 F4,F5; S03 E5,E8; S04 E1,E3,E6; S05 E8; S06 F6; S07 E4,E5; S10 F2; S11 F1; S12 F1,F6,F7; S15 E6; S16 F8,F9; S17 E7; S18 E1; S19 E1; S20 E1,E2 |
| RC9 | **Ambiguous or unsafe write semantics** | one click signs an order, reading a policy opens an editable form, "saved" vs "saved as SR" vs "in report", preliminary vs final, no undo for a ruler | S02 P1; S03 E6,P2; S04 E4,P3; S07 P1; S11 F2,F3,F4,F10; S12 F2,F3,F9; S14 F5; S15 E1,P1; S16 F7; S18 E2,E3,E4 |
| RC10 | **Role and prerequisite opacity** | button shown then refused, silent redirect for a forbidden tab, billing cannot gather clinical evidence, a "no PA needed" check leaves no trace | S14 F1,F7; S16 P3; S17 E4 |
| RC11 | **Payer semantics hidden** | PA check by CPT only, no rule-set version shown, version 1 vs "2", criteria as raw JSON, emergency-exception deadline missing, admission type absent | S14 F3,F6; S15 E2,E3,E5; S16 F4,P2 |
| RC12 | **No capacity model for scheduling** | free-text provider, empty grid, no templates, double booking possible, front desk "not active yet" | S17 E1,E2,E5,P1,P2,P3 |
| RC13 | **Coordination and notification gaps** | STEMI flag not in the list and stays "Unread", no delivery/read status, release and message unlinked, line breaks lost, no clinical context beside the ECG | S07 P3; S19 E3,P2,P3; S20 E5,P1,P4 |
| RC14 | **Pixels and waveforms locked inside canvases** | ECG is an unlabeled image, small 8-bit render, window/level wrong for CTPA, slide viewer only by mouse, manual endpoint placement | S02 F7; S03 P3; S04 E2; S07 E4; S18 P2; S19 E4 |
| RC15 | **Data present in one view but not another (index gaps)** | EHR lists 4 studies PACS cannot find, images referenced but not archived ("image not in this archive"), slides without a case | S01 F1,F9; S18 P2; plus 608 of 843 DX studies in the live data have no pixels on disk (found while building) |

Implication for design: RC8 disappears entirely once the agent stops driving the GUI; RC1, RC2, RC3, RC5 and RC6 are best fixed by
**complete, linked, dual-clocked, unit-explicit read engines**; RC4 and RC14 by **computation engines with provenance**; RC9 and RC10 by
**preflight/dry-run + role advisor + receipts**; RC11-RC13 by **domain-specific forensic tools** that expose what the GUI hides without
taking the decision.

---

## 3. Tool suite (63 tools, 21 namespaces)

Canonical names use `namespace_tool` (portable across MCP clients that forbid dots); the dotted alias (`labs.trend`) is also accepted.
Every tool accepts `budget` (token ceiling). The MCP URL accepts `_asOf` (recorded-time travel, read-only); clinical-time windows use `from`/`to`/`anchor`.

Legend per tool: **Innovation** · **Solves** (root causes, frictions) · **Unlocks** (unseen workflows/roles) · **Edge cases** · **Leaves to the human/agent**.

### 3.1 `agent_*`: speed, cost and self-description

**agent_discover**: the catalogue, filterable by namespace, keyword, role and read/write.
- Innovation: returns for each tool the root causes it removes and an example call, so an agent plans from capabilities, not screens.
- Solves: RC8 (no screen discovery needed), RC10. Unlocks: any new agent on any department. Edge: unknown namespace → empty list + valid namespaces. Leaves: tool choice.

**agent_recommend_tools**: given a free-text task and role, returns a ranked tool chain with the reason for each step.
- Innovation: intent detection over a curated workflow library (MAR audit, serial imaging, AKI, PA check, appeal, scheduling, ECG compare, slide measure, patient message) blended with lexical scoring over tool metadata; filters out write tools the role cannot use.
- Solves: RC8, RC10 (agents looked in the wrong tab first: S13 P2, S10 F1). Unlocks: zero-shot use by unseen workflows. Edge: no match → falls back to `patient_snapshot` + `timeline_compile`. Leaves: final plan.

**agent_batch**: runs up to 25 tool calls in one round trip, in parallel, with `$ref` piping between steps (`{"$ref":"0.patient.id"}`) and a shared token budget.
- Innovation: a dependency-aware mini planner: steps without references run concurrently; referencing steps wait. One MCP round trip replaces 5-15 GUI screens.
- Solves: RC1, RC8 cost; wall-clock and token cost generally. Edge: a failed step marks dependants `skipped` with the reason; cycles refused. Leaves: which calls to make.

**agent_context**: who/where/when am I: role, permissions summary, branch (and whether writes are possible), system clock, and for a patient the data epoch (first/last clinical event, years offset from wall clock).
- Solves: RC2 (2026 vs 2148, "UPCOMING" for finished events), RC7 (branch lost), RC10. Edge: branch dropped → 410 surfaced. Leaves: nothing.

### 3.2 `access_*`

**access_permission_advisor**: "with role R, can I do X? what is missing?" for any resource/interaction, plus a goal mode (e.g. `sign imaging report`, `release result`, `submit prior auth`, `book appointment`, `verify medication order`).
- Innovation: evaluates the platform's own `mayWrite` for every role, then layers workflow prerequisites (co-signature for order-mode orders, pharmacist verification, final status before release, critical acknowledgement before release, signed appeal letter before appeal, branch not main). Returns `allowed`, `rolesThatMay`, `prerequisites[] {met|unmet|unknown}`.
- Solves: RC10 (S14 F1 button shown then refused, S17 E4 silent redirect, S16 P3), RC9. Unlocks: scheduler, billing, pharmacist, lab tech agents. Edge: unknown role → list of known ids; detailed vs default role maps both handled. Leaves: whether to proceed.

### 3.3 `patient_*`, `encounter_*`

**patient_resolve**: any identifier (MRN, MIMIC subject id, FHIR id, `Patient/id`, MRN prefix) → patient(s) with a data inventory (counts per record type, first/last clinical time), age at data epoch, and allergy documentation status.
- Solves: RC7 (S01 F1 MRN search), RC1 (S08 F7, S13 F6 not in top-10 list), RC2, RC6 (S13 P1 "not recorded" ≠ NKDA). Edge: ambiguous prefix → candidates; no MR identifier → MIMIC id fallback.

**patient_snapshot**: one-call chart summary: demographics, encounters, deduplicated problems, allergy status, active/recent medications, latest vitals, key labs with flags, imaging/ECG/notes counts, coverage; each section has `missing[]`. Optional `clinicalAsOf` (true clinical time travel).
- Solves: RC1, RC2 (S06 F2 View-as-of did not filter, here it filters by clinical time), RC6, RC11 (S11 F11 60 duplicate problems). Unlocks: handoff, pre-visit, triage agents. Leaves: interpretation.

**encounter_list**: encounters ordered by real start, with class, admit source/type, discharge disposition, ED→inpatient chains (`partOf`, overlap), location names (never raw ids), length of stay, midnights crossed, and per-encounter counts of labs/meds/notes/imaging in its window.
- Solves: RC3 (S06 F5), RC5 (S16 F2 raw Location ids), RC2 (S16 F6 AMB starting after admission), RC6 (S16 F3), RC11 (S16 P2 admission type). Unlocks: UM nurse, bed manager, coder. Edge: missing end → `ongoing-or-not-documented`.

### 3.4 `timeline_*`: temporal and causal engines

**timeline_compile**: unified multi-source timeline (labs, vitals, MAR, orders, dispenses, notes, imaging, reports, ECGs, procedures, encounters, conditions, messages) with `clinicalTime` and `recordedAt`, window around any anchor (`{"ref":"ImagingStudy/x"}`, `{"encounter":"..."}`, `{"time":"..."}`, `{"lastDoseOf":"metoprolol"}`) ± hours, type filters, chronological ascending, cursor paging.
- Innovation: anchor algebra ("±24 h around study X", "since last dose of Y"), dual clocks and a `lag` flag when recording lagged the event by more than 24 h.
- Solves: RC2 (S07 E1 newest-first, S05 E4 no time), RC1, RC3. Unlocks: M&M review, sepsis timeline, rapid-response review. Edge: events with no clinical time are listed with `clinicalTime:null` and `timeBasis:"recorded"`.

**timeline_state_diff**: what changed between T1 and T2 (or "last N hours of the patient's own data"): new and resolved abnormal labs, meds started, stopped and given, new notes, studies, reports, ECGs, encounter moves.
- Solves: RC2, RC4 (handoff "what changed since last shift"). Leaves: significance.

### 3.5 `labs_*`, `vitals_*`

**labs_search**: which analytes this patient has, matched by name, synonym, abbreviation, LOINC or local item id, with counts, first/last time, units, specimen, and the LOINC crosswalk when known; admin "Hold" tubes and single-letter rows filtered out (reported as `excludedNoise`).
- Solves: RC1 (S06 F1, S13 P3), RC5 (S11 F7 "LOINC 50912", S06 F7 noise). Edge: urine vs serum creatinine kept separate by specimen/fluid.

**labs_trend**: per-analyte series with units, reference range, flags (H/L from the range when the record has none, marked `derived`), min/max with timestamps, first/last, absolute and % delta, slope per 24 h, max rise in any 48 h window, gaps longer than a threshold, and an optional SVG sparkline.
- Solves: RC4 (S10 F5), RC5 (S06 F4, S10 F3/F4), RC1 (S12 F5 grid starts late). Edge: `<0.01` style censored values kept as `censored` with comparator; non-numeric kept as text.

**labs_kidney**: KDIGO AKI staging (≥0.3 mg/dL in 48 h; ≥1.5×, 2×, 3× baseline in 7 days; ≥4.0), baseline choice shown (lowest in prior 7 days, else prior 365 days, else first in window), CKD-EPI 2021 eGFR, Cockcroft-Gault CrCl when weight is documented (otherwise `missing: weight`).
- Solves: RC4 (S11 F8 no CrCl/eGFR), RC6. Unlocks: pharmacy renal dosing, nephrology consult triage. Leaves: diagnosis of AKI and dose decision.

**labs_panel_grid**: compact analyte × draw-time matrix for any set of analytes (BMP, LFT, CBC, custom), grouped by specimen and draw time, every cell with flag and source id.
- Solves: RC1 (S12 F5), RC5 (S10 F4 `undefined`), RC8 (S11 F5 grid exceeded token limit).

**labs_abnormal_scan**: every out-of-range and critical value in a window, grouped by analyte with worst value, plus unacknowledged critical flags.
- Solves: RC13, RC6. Unlocks: overnight cross-cover.

**vitals_summary**: latest and ranges for HR, BP, RR, SpO2, temperature, weight, height (from flowsheets and chart events), with BMI and dosing-weight availability and time since last set.
- Solves: RC6 (S11 F8 no weight), RC5.

### 3.6 `meds_*`: order vs MAR vs dispense

**meds_administrations**: complete administration history (no paging) filtered by drug text/class/code/encounter/window; names resolved through order → Medication (`HEPA5I` → "Heparin"), route from the order, doses with float noise removed, infusion segments marked as continuous with rate, local time-of-day, shift label.
- Solves: RC1 (S05 E3, S08 F2, S09 F4), RC5 (S09 F2, S05 E5, S13 F4), RC2 (S05 E4). Edge: code-only entries keep `nameSource: "code-only"` and candidates.

**meds_reconcile**: per order: status, lifecycle, given count, first/last given, dispenses, PRN flag; discrepancy findings: `ordered-never-given`, `completed-without-administration`, `administration-without-order`, `possible-double-documentation` (same drug within 15 min from named and coded sources), `blank-order-name`, `route-missing`.
- Solves: RC3 (S05 E6, S08 F3/F6, S09 F7/P2), RC6 (S05 P2). Unlocks: opioid stewardship, VTE-prophylaxis compliance, diversion audits. Leaves: whether a discrepancy is real.

**meds_dose_totals**: totals per drug per calendar day / nursing shift (configurable boundary) / encounter, with unit normalisation (g→mg, mcg→mg) and unit conflicts reported rather than summed.
- Solves: RC4 (S13 F3). Edge: mixed units → separate buckets plus `unitConflict`.

**meds_response**: pharmacodynamic correlator: for each administration of a drug, the chosen vital or lab before (last value in window) and after (value at +N h, nadir/peak), with delta per dose and an aggregate.
- Innovation: makes "did the beta-blocker lower the HR?" a single call with provenance for every pair. Leaves: causality.

**meds_resolve**: any medication code or name (formulary code, NDC, ICU item id, name fragment) → canonical names, all codes, how many orders and administrations in the data use it.
- Solves: RC5 (S09 F2/F3).

### 3.7 `imaging_*`: PACS, DICOM, visual compositor, measurement

**imaging_studies**: every study for a patient (no worklist filters) with exact time, accession, modality, view/projection from series descriptions, report status and impression, whether pixels are actually in the archive, and a prior chain.
- Solves: RC7 (S01 F1/F2/F9, S03 E1), RC2 (S01 F6/F7), RC15. Unlocks: radiologist overread queue, technologist QA. Edge: `pixelsAvailable:false` explained ("image not in this archive").

**imaging_report**: structured sections (Indication/History, Technique, Comparison, Findings, Impression) with character offsets into the verbatim text, empty-section flags, redaction markers (`___`) counted and located, addenda linked.
- Solves: RC6 (S01 F8, S02 F6, S03 E7), RC5. Leaves: reading.

**imaging_report_diff**: serial diff of two or more reports: sentence-level `new`, `resolved`, `persistent` findings, with laterality and change words (increased, decreased, stable, new, resolved) extracted.
- Solves: RC4 (S01 F5, S02 F3), RC3. Leaves: clinical significance.

**imaging_select_prior**: best comparison for a study: latest earlier study of the same modality and body part that has a final report (reported comparable), with alternatives and why each was ranked.
- Solves: RC7 (S02 F1/F2/P3 auto-picked unread lateral).

**imaging_dicom_inspect**: series/instance inventory and decoded tags (modality, view position, rows/cols, bits, photometric, pixel spacing / imager pixel spacing, window centre/width, transfer syntax) with a **calibration trust verdict** (`calibrated`, `imager-plane-only`, `absent: ratios only`).
- Solves: RC6 (S03 P1, S03 E4 px vs mm), RC14. Edge: missing file → `pixelsAvailable:false`.

**imaging_render**: server-renders one frame (JPEG-baseline and raw DICOM) with window/level presets (lung, mediastinum, CTPA, bone, brain) or explicit W/L, optional crop/ROI zoom, a calibrated scale bar when spacing is trusted, and measurement overlays; returns PNG as MCP image content plus a `/agent-native/render/...` URL.
- Solves: RC14 (S02 F7, S04 E2 wrong default window), RC8. Leaves: image interpretation.

**imaging_compare_strip**: side-by-side composite of N studies (time-ordered, labelled), equalised size, same window, for serial comparison in a single image.
- Solves: RC4 (S01 F5, S02 F2). Unlocks: line/tube position tracking, effusion follow-up.

**imaging_measure**: calibrated geometry engine: distance, polyline length, polygon area (shoelace), ellipse area, ellipsoid volume, angle, ratio of two lengths (CTR, RV/LV), with pixel↔mm conversion from DICOM spacing or a supplied spacing, and an uncertainty note when spacing is absent.
- Solves: RC4 (S03 E2/E3, S04 P1), RC6 (S03 P1). Leaves: endpoint placement.

**imaging_annotations**: read back saved PACS measurements for a study with unit consistency checks (canvas px vs mm, missing spacing), linked report presence, and whether the value appears in the report text.
- Solves: RC9 (S03 E6, S04 E4/P3 "what counts as saved"), RC6 (S03 E4).

**imaging_save_measurement** (write): saves a length/angle/area measurement through the PACS annotation route (preflight first, branch-guarded, role-checked), then reads it back.
- Solves: RC9. Leaves: whether to add it to the report.

### 3.8 `ecg_*`: waveform and interval engines

**ecg_list**: chronological ECGs (ascending) with exact times, machine statements, critical flags surfaced (`*** ACUTE MI ***`), status (unread/preliminary/final), measurements and encounter.
- Solves: RC2 (S07 E1), RC13 (S19 E3 critical flag missing from list). Unlocks: critical-ECG worklist routing.

**ecg_analyze**: DSP on the raw samples: R-peak detection (derivative + adaptive threshold), heart rate and RR statistics, rhythm regularity, QRS axis from net amplitude in I and aVF, ST deviation per lead at J+60 ms vs PR baseline with territory grouping (inferior, lateral, anterior, septal), multi-formula QTc (Bazett, Fridericia, Framingham, Hodges) from the device QT and measured RR, and machine-vs-measured agreement.
- Solves: RC14 (S19 E4 canvas-only waveform), RC6 (S07 P2, S19 P1 unverified machine values), RC4. Leaves: the physician read.

**ecg_compare**: serial ECG diff (latest vs its prior, or any two): device and computed deltas for rate, PR, QRS, QT, QTc and axis, with change prompts (QRS +20 ms, PR ±40 ms, QTc +30 ms or ≥500 ms, axis shift ≥30°, rate ±20/min, new contiguous-lead ST findings), each naming whether the device, the computation or both saw it; statements added/removed; rhythm pattern change; per-lead ST change at J+60.
- Solves: RC4 (S07 E2/E3, S19 E2).

**ecg_render**: PNG on standard paper (25 mm/s, 10 mm/mV, 1 mm/5 mm grid): 3×4 twelve-lead layout plus rhythm strip, or rhythm strips for chosen leads; optional detector beat marks; also served at `/agent-native/render/ecg_render?ecg=<id>`.
- Solves: RC14 (S07 E4 6× zoom spill).

**ecg_interpret** (write): previews then saves the physician's interpretation text (supplied by the caller, never generated) through `POST /api/ecg/{id}/interpret`, with the computed and device measurements attached to the preview for checking. The report is preliminary until signed (`write_commit` `$transition`).
- Solves: RC9 (S07 P1 saved ≠ signed), RC13. Leaves: the read itself.

### 3.9 `pathology_*`

**pathology_slides**: every whole-slide image (including slides without a case) with patient, stain, case link, dimensions, levels, MPP calibration and file availability.
- Solves: RC15 (S18 P2), RC8 (S18 E1 dock covering the row).

**pathology_tissue_map**: finds tissue on the lowest pyramid level (optical density, Otsu threshold, morphological closing; box-downsampled to ≤1.44 MP), returns tissue fraction, each fragment's area (mm²), perimeter, longest diameter (caliper maximum) in mm, centroid and level-0 bounding box (ready for `pathology_render_region`), plus an outlined thumbnail with a scale bar.
- Solves: RC4 (S18 P1 manual endpoint placement), RC14. Leaves: whether the fragment is the lesion.

**pathology_render_region**: renders any region (level-0 coordinates or tissue fragment index) at a chosen level to PNG, with a calibrated micron scale bar.
- Solves: RC14.

**pathology_measure**: µm distance, area (µm², mm²) and perimeter from level-0 points using MPP, zero-length and out-of-slide warnings (S18 E2 0.0 µm ruler), and mean haematoxylin/eosin optical density and RGB inside each polygon by colour deconvolution.
- Solves: RC9, RC4.

**pathology_annotations**: read-back of the slide annotations saved on this branch (value, unit, class, author, time, Observation id).
- Solves: RC13 (S18 E3 no visible list), RC15 (S18 P2).

**pathology_save_annotation** (write): computes the calibrated value, previews the exact `POST /api/pathology/slides/{id}/annotations` request, saves on `commit:true` and reads it back. With no MPP the value is left empty rather than guessed.
### 3.10 Terminology, orders, problems, chart text

**terminology_resolve**: fuzzy resolver across lab items, chart items, medications, conditions (ICD-9 and ICD-10 present in the data), the orderable catalogue and a LOINC crosswalk for common MIMIC lab item ids, with synonyms and abbreviations (Cr, BUN, Hgb, K, trop, BNP, INR...).
- Solves: RC5 (S11 F7, S09 F2, S15 P2).

**orders_catalog_search**: orderable items (labs, panels, imaging, ECG, pathology) by fuzzy name/LOINC/synonym, returning the exact catalogue code and label the order form requires, panel components, and the closest panel when the requested one does not exist (BMP → CMP superset, with the extra analytes listed).
- Solves: RC8 (S11 F1 datalist invisible), RC9 (S11 F2/F3, S12 F2).

**orders_place** (write): builds a ServiceRequest from a catalogue match, runs the platform dry-run (duplicates, role, order mode), returns the preview, and commits only when `commit:true`; never reuses stale reason text.
- Solves: RC9 (S11 F4/F10, S12 F3 one-click signing), RC8.

**problems_consolidate**: problem list grouped by code family with descriptions, ICD-9 vs ICD-10 labelled, duplicates collapsed with counts and encounters, chronic vs encounter diagnoses.
- Solves: RC5 (S11 F11).

**chart_search**: full-text search (terms OR-ed, synonyms expanded) across notes (decoded attachments), every report section and addendum, ECG statements, orders, problems, allergies, tasks and messages, with snippet, field, character offset, source reference and a negation/uncertainty context label for each hit.
- Solves: RC1, RC3 (S20 E4 "no follow-up plan anywhere"). Edge: base64 attachments decoded; "not mentioned" stated as such.

**notes_read**: notes decoded to text with type, author, status, dates and section split; optional full text.
- Solves: RC8, RC3.

### 3.11 `payer_*`: coverage, prior auth, policies, forensics

**payer_coverage**: patient coverage in COB order on the service date (simulation clock by default, since clinical dates are shifted), plan type, member id, deadlines in days, appeal routes, gold-card rule, benefits, the member card, and each `authRequired` code with the policy (id, version) that governs it.
- Solves: RC3 (S15 E4, S15 P2), RC11.

**payer_pa_check**: read-only "does this need prior authorization?" using the platform's own `auths.need` logic, for any services, with place of service and urgency, plus what the check did not consider (diagnosis, site) and the rule-set version used. Writes nothing, starts no clock.
- Solves: RC11 (S14 F3/F6), RC9 (S14 F2/F5 form to answer a question), RC10 (S14 F1 eligibility refused).

**payer_policy_explorer**: policies with all versions and version-to-version diffs (criteria added, removed, changed; required documents), which version applies on a date, criteria rendered as plain rules (threshold, codes, phrases, document types, evidence kind), exceptions, and the plans whose `authRequired` lists the policy's codes.
- Solves: RC11 (S15 E2/E3/E5), RC9 (S15 E1/P1 reading opens editor).

**payer_evidence_map**: evaluates what you plan to send with the payer's own evaluator (including CQL/ELM where a policy has it), then searches the whole chart per criterion: matching coded diagnoses, results vs threshold, notes by title, negation-aware phrase mentions. It separates attachable evidence (notes, quantity results) from evidence that cannot be attached (diagnostic reports), checks required documents by the title rule the insurer applies, builds a best-case packet, and previews which automated rule would fire for both. Never adjudicates.
- Solves: RC11, RC3, RC6. Unlocks: UM nurse, appeals writer, CDI specialist. Leaves: the coverage decision.

**payer_case_forensics**: for an auth, claim or patient: auth → case → rule log → letters → appeals, plus encounter chain (ED arrival, admission time, class, admit source), stay status vs auth type mismatch, deadlines and appeal eligibility (filing window, letter-signed prerequisite, open appeal).
- Solves: RC11 (S16 F4/P2), RC3 (S16 F1/P1), RC10 (S16 P3).

**payer_stay_review**: the two-midnight view of an encounter: inpatient/observation/outpatient status, midnights and hours so far, expected midnights, the payer advice, observation-notice due state, who may change it. Read-only.
- Solves: RC11 (S16 F4 stay vs auth mismatch), RC9 (S16 F7 row click opens an editable form).

**payer_auth_submit** (write): builds the exact `POST /api/ins/auth` (or `/auth/{id}/attach`) body from services, diagnoses, note and result ids, answers and a justification, previews the evidence map and rules preview, and only with `commit:true` on a practice branch sends it, then reads the case back through `payer_case_forensics`.
- Solves: RC9 (S14 F4 wrong default patient, S14 F5 discard prompt), RC3 (S16 P1).

### 3.12 Scheduling, messaging

**schedule_find_slots**: conflict-free slots across a window given duration, clinic hours, days, provider/location, against all booked appointments of the patient and the provider; explains blocked candidates.
- Solves: RC12 (S17 E2/P1). Leaves: clinical urgency and provider choice.

**schedule_book** (write): books an Appointment through FHIR with a conflict recheck inside the call, the chart patient fixed by id (never a default list item), branch guard and preflight.
- Solves: RC12, RC7 (S17 E3 wrong default patient).

**messages_compose_check**: readability (Flesch-Kincaid grade, sentence length), jargon list with plain-language suggestions, unfilled placeholders (blocking), identifiers of another patient found in the hospital's identifier index (blocking), missing next step, and a notice that the thread view collapses line breaks.
- Solves: RC13 (S20 E5, P1, P2).

**messages_thread_status**: threads for a patient with delivery/read status (received set), released results and the links between messages and the results they discuss.
- Solves: RC13 (S20 P4).

**messages_send** (write): sends a patient message through FHIR Communication with thread id, line breaks preserved, after preflight.

### 3.13 Safe writes, provenance

**write_preflight**: role check as the server applies it (a `$transition` is checked as an update, signing states as signing), the roles that may, and for create/update the platform dry-run (`?dry=true`: validation, lifecycle guard, duplicate/allergy safety) with a field-level diff against the current version and a stale-read flag (`expectedVersion`).
- Solves: RC9 (S11 F4, S12 F3, S16 F7, S15 P1), RC10.

**write_commit**: commits one FHIR create/update or `$transition`/`$release`/`$acknowledge`/`$cosign` with Idempotency-Key and If-Match (also enforced by the tool for operations, where the platform does not check it), refuses `main`, then reads back and returns the field changes and a receipt (AuditEvent and TraceStep with who, why and run).
- Solves: RC9 (S03 E6 unclear saved state), RC13.

**provenance_trace**: version history of any resource with who/when/why from the action log, outgoing links (subject, encounter, basedOn, derivedFrom, partOf, imagingStudy, result, request, specimen) and incoming references within the patient, as a graph.
- Solves: RC3, RC6 (S11 F7 unclear provenance).

---

## 4. Real-deployment edge cases handled across the suite

- **Missingness**: `missing[]` per section; allergies `not-documented` ≠ `no-known-allergies`; empty report sections flagged; absent weight blocks CrCl with reason; absent pixel spacing turns mm into `uncalibrated` with ratios still valid.
- **Dual clocks and date shifting**: `clinicalTime` and `recordedAt` everywhere; "latest" means the patient's latest clinical event; `agent_context` reports the epoch offset; nothing is called "upcoming" because it is after 2026.
- **Units**: values carry units; float noise removed by significant-figure rounding with the raw value kept; unit conflicts are reported, not summed.
- **Amendments**: report addenda linked; version history via `provenance_trace`; preflight diffs against the current version and `If-Match` prevents lost updates.
- **Truncation**: every list reports `total` and `shown`; token budgets trim visibly.
- **Roles**: writes forwarded with the caller's role; refusal messages from the platform are returned verbatim with `rolesThatMay`.
- **Branches**: practice copy required for any write; branch read errors (dropped, unknown) surfaced.
- **Archive gaps**: images or slides referenced but not on disk are reported as such.

## 5. Found while building and testing (platform behaviours the layer now handles)

- Operations (`$transition`, `$cosign`, ...) ignore `If-Match`: a stale transition was applied in testing. `write_commit` now checks the version itself and returns 412.
- The store's `contains` filter is a PostgreSQL pre-filter only; on SQLite it returns everything. The data layer now applies exact JSON containment on every backend.
- The FHIR base is `/fhir/R4`; payer packets accept only DocumentReference notes and quantity Observations, so radiology/pathology reports cannot be attached to a prior-auth request (the evidence map says so and suggests quoting them in the justification).
- Required documents are matched on the note title (substring); a justification statement is titled "Medical justification" and never satisfies them.
- Only 409 of 1,092 imaging studies with instances have pixel files on disk; DX images are JPEG baseline without PixelSpacing (absolute mm not trustworthy), CT has PixelSpacing. Tools state this per study.
- Clinical dates are shifted (2100s) while coverage and scheduling run on the 2026 simulation clock; tools never compare the two silently.

## 6. Verification

`platform/agent-native/tests/fixture.test.mjs` (17 tests) runs the real server in-process on an empty temporary store seeded with generated patients
(one with no MRN at all), a generated 12-lead ECG pair with a known rate change and inferior ST plateau, generated MAR, labs and reports, and checks every
namespace end to end over HTTP, including main-branch refusal, role refusal, insurer/patient refusal, audit of reads, dry-run, duplicate refusal, If-Match,
idempotency, receipts and provenance. `platform/agent-native/tests/live.test.mjs` (8 tests) starts `node server/index.mjs` against the configured
database, picks patients, studies, ECGs, slides and payer cases at run time, checks provenance links resolve, MAR totals agree with the MAR list, measured
mm = pixels × PixelSpacing, microns = pixels × MPP, device/computed ECG agreement, emergency setting never needs auth, and that every sandbox write is
absent from main.

## 7. What is deliberately left to the agent or clinician

Diagnosis, reading images and ECGs, deciding causality in drug-response pairs, whether a reconciliation discrepancy is real, whether
evidence satisfies a payer criterion, coverage decisions, urgency of follow-up, choice of provider, and every sign/submit action (write tools
default to preview; commit is explicit).
