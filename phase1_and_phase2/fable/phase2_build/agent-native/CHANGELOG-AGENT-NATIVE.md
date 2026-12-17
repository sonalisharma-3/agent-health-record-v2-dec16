# Agent-native layer: changelog

This file lists what the agent-native layer adds to Healthcare InSilico. The platform serves it at `/agent-native/changelog`.
The same tool list, with full inputs and outputs, is at `/agent-native/info` (HTML), `/agent-native/info.json` and the
`system_info` tool. A test fails if a registered tool is missing from this file.

## 1.0.0

First release. No human screen, existing route, permission, record format or stored record is changed.

### What was added

- **Hook**: two lines in `server/index.mjs` (one import, one route line for paths under `/agent-native`). Nothing else outside
  `agent-native/` and `server/agent-native/` was touched.
- **MCP server** at `POST /agent-native/mcp?branch=<branch id>` (streamable HTTP, stateless JSON-RPC 2.0; batches accepted;
  a single server-sent event when the client accepts only `text/event-stream`; GET answers 405).
- **REST form of every tool** at `POST /agent-native/tools/<tool>?branch=<branch id>`. Read-only tools also answer GET with
  query arguments. `<tool>.png` returns the first picture of a tool that draws.
- **Info page** at `/agent-native/info`, `/agent-native/info.json` and the `system_info` tool.
- **Tests** under `agent-native/tests/` (see `agent-native/README.md`).

### Rules every tool follows

- Reads and writes are requests to the platform's own routes with the caller's role, user and branch, so role checks, state
  machines, safety alerts and the audit trail apply unchanged.
- The branch comes from `?branch=` on the connection. A write on `main` is refused by the layer.
- A write is two calls: `write_preview` (nothing stored) and `write_commit` with the token the preview returned. A repeated
  commit returns the first answer and stores nothing new.
- Answers name their source records and versions, say which time field was used, say how many records matched and how many
  were returned, and name what was looked for and not found.
- No patient, date, drug, code or task text is in the code. Synonym and drug-class tables are a starter vocabulary and are
  labelled unverified in every answer that uses them.

### Tools (28)


#### system

- **`system_info`** (read-only). Lists every agent-native tool with what it does, its inputs, the friction it removes and an example call.
  - Inputs: `tool`, `namespace`, `detail`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: discoverability; an agent must learn what exists without reading code. Practice frictions: every task began with exploration (S01 F14, S03 F10, S17 F9 snapshot overload; S13 F13 "which app is authoritative").
  - Example: `{"tool":"system_info","arguments":{"tool":"record_query"}}`

#### session

- **`session_context`** (read-only). Returns the role and user this connection acts as, what that role may write, the branch (kind, fork time, whether writes are allowed) and a warning about the two clocks (date-shifted clinical time against wall-clock time).
  - Inputs: none, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC11, RC2. Role, branch and clock are implicit in the GUI. Practice frictions: S01 F18, S02 P3, S03 F14, S12 F14 (role switch per app); S14 F11, S20 F13 (one click leaves the branch); S16 F7, S17 F4, S17 F5 (links that silently bounce); S10 F4, S20 F6 (two clocks).
  - Example: `{"tool":"session_context","arguments":{}}`

#### patient

- **`patient_find`** (read-only). Looks a patient up by medical record number, record id or any other identifier.
  - Inputs: `query`, `limit`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC1, RC11. Patient pickers are unsorted 140-row dropdowns; the default list shows 10. Practice frictions: S08 F8, S14 F4, S15 F5, S17 F6 (wrong default patient), S01 F10, S14 F5 (context not carried).
  - Example: `{"tool":"patient_find","arguments":{"query":"<MRN>"}}`
- **`patient_overview`** (read-only). Demographics, the patient's own time frame (first and latest clinical event, whether the chart is date-shifted), every encounter with full start and end times, class, admit source, locations and age at that encounter, allergy state (documented, documented-none or not-documented), diagnoses grouped with duplicate counts and code systems, medication order counts by status with what the statuses mean, latest basic measurements, and record counts by kind.
  - Inputs: `patient` (required), `problem_limit`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC2, RC7. The banner mixes clocks and shows absence as zero. Practice frictions: S09 F8, S11 F12, S12 F8, S13 F6, S13 F8, S20 F12 ("Current meds 0", three wordings for allergy status), S05 F9 (two same-day encounters without times), S11 F9, S13 F10 (60 duplicated problems, ICD-9 and ICD-10 mixed), S01 F19, S06 F11.
  - Example: `{"tool":"patient_overview","arguments":{"patient":"<MRN>"}}`

#### record

- **`record_query`** (read-only). Finds records of one or more types (Observation, MedicationAdministration, MedicationRequest, Condition, Procedure, DiagnosticReport, ImagingStudy, Encounter, DocumentReference, Communication, Appointment, ServiceRequest, Task, AllergyIntolerance ...) for one patient, filtered by text, code, category, encounter, status and clinical-time window.
  - Inputs: `patient`, `type` (required), `text`, `code`, `category`, `encounter`, `from`, `to`, `status`, `include_inactive`, `sort`, `limit`, `offset`, `detail`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC1. One query primitive with a total, a truncation flag and full timestamps. Practice frictions: S05 F4, S06 F1, S06 F3, S08 F3, S08 F5, S09 F4, S13 F5 (50 at a time, no search), S03 F1, S01 F15 (default list hides read studies), S16 F10 (queue without search or sort).
  - Example: `{"tool":"record_query","arguments":{"patient":"<MRN>","type":"Procedure","from":"<YYYY-MM-DD>","sort":"asc"}}`
- **`record_get`** (read-only). Returns one record by reference with: clinical time against record time, every version (what changed and when), authors, source feed, flags (released to the portal, critical, acknowledged), decoded note or report text split into sections, and each linked record resolved to a one-line summary.
  - Inputs: `ref` (required), `resolve_links`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC10. A record's history, author, lock, release state and links are spread over dialogs or absent. Practice frictions: S03 F4, S04 F5, S18 F5 ("saved" where?), S18 F11, S04 F12 (annotation author and time), S20 F5 (released to portal?), S01 F3 (reading lock), S10 F4 (recorded 2026, clinical 2125), S07 F4 (device or physician).
  - Example: `{"tool":"record_get","arguments":{"ref":"Observation/<id>"}}`
- **`chart_timeline`** (read-only). Merges encounters, movements, labs, vitals, medication orders and doses, imaging, ECGs, procedures, diagnoses, notes, messages and orders for one patient into a single list ordered by clinical time, with full timestamps.
  - Inputs: `patient` (required), `from`, `to`, `encounter`, `kinds`, `text`, `order`, `limit`, `offset`, `include_bedside_charting`, `include_inactive`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC2, RC3. One ordered sequence over all sources, on the patient's clock. Practice frictions: S01 F4, S01 F5, S07 F8, S20 F2 (same-day studies indistinguishable or out of order), S06 F10, S19 F11, S12 F9 (labs, ECG, notes on separate tabs), S05 F9, S13 F3 (no encounter attribution), S16 F6.
  - Example: `{"tool":"chart_timeline","arguments":{"patient":"<MRN>","encounter":"<encounter id>","kinds":["labs","administrations","ecg"],"text":"<word or phrase>"}}`
- **`record_compare`** (read-only). Orders 2 to 8 records of the same type by clinical time and reports the differences between neighbours: for reports, notes and messages, the sentences added and removed per section; for numeric results, the change, percent change and hours apart (no change is computed across different codes, units or bounded values); for anything else, the fields that differ.
  - Inputs: `refs` (required), plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC6. A generic comparison of two or more records of the same kind. Practice frictions: S01 F7, S20 F11, S02 P6 (reports one at a time), S07 F1, S19 F1 (ECG compare without the prior's numbers), S06 F9 (no delta view), S02 F5 (prior held in memory).
  - Example: `{"tool":"record_compare","arguments":{"refs":["DiagnosticReport/<earlier>","DiagnosticReport/<later>"]}}`

#### labs

- **`lab_series`** (read-only). For one or more analytes (by name, common abbreviation or code) returns every result in time order with the number, comparator ("<0.01" stays a bound), unit, reference range, a high/low flag with its basis (stored, or computed from the range on the record), the comment kept apart from the value, specimen, collection and result times, and the change from the previous value.
  - Inputs: `patient` (required), `analyte`, `text`, `from`, `to`, `encounter`, `limit`, `include_cancelled`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC4, RC1, RC6. An analyte as a structured series. Practice frictions: S06 F2, S06 F5, S06 F6 (blank cells, value and comment merged, same-day order), S10 F1, S12 F5 (range and flag hidden), S10 F2, S11 F4, S12 F7 (`undefined`), S10 F3 (two rows named Glucose), S06 F7, S13 F9 (rows named "H", "L", "I"), S11 F7, S13 F7.
  - Example: `{"tool":"lab_series","arguments":{"patient":"<MRN>","analyte":["creatinine","potassium"],"from":"<YYYY-MM-DD>","to":"<YYYY-MM-DD>"}}`

#### calc

- **`clinical_calculate`** (read-only). Computes a named formula (eGFR CKD-EPI 2021, Cockcroft-Gault, KDIGO creatinine stage, anion gap, corrected calcium, BMI, BSA, MAP, QTc, AST/ALT, R factor, multiple of upper limit, ratio, percent change).
  - Inputs: `formula`, `inputs`, `patient`, `at`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC5. Derived values with their inputs. Practice frictions: S03 F3 (ratio by hand), S10 F9 (eGFR, AKI staging), S12 F16 (multiples of the upper limit, AST/ALT), S05 F10, S08 F11, S13 F2 (dose totals), S06 F9.
  - Example: `{"tool":"clinical_calculate","arguments":{"formula":"egfr_ckd_epi_2021","patient":"<MRN>","at":"<YYYY-MM-DDTHH:MM>"}}`

#### medication

- **`medication_ledger`** (read-only). Joins medication orders, pharmacy dispenses, administrations (ward eMAR and ICU infusion chart) and home-medication statements for one patient and groups them by drug.
  - Inputs: `patient` (required), `drug`, `drug_class`, `encounter`, `from`, `to`, `detail`, `limit`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC3, RC4, RC7. Orders, dispenses and administrations joined per drug. Practice frictions: S05 F1, S08 F1, S09 F1, S13 F1 (MAR only for today), S05 F2, S08 F2, S09 F9 (no order-to-dose link), S08 F9 ("completed" order read as given), S09 F2, S09 F3 (opaque codes), S05 F5, S08 F4, S09 F6, S13 F4 (float noise), S05 F6, S08 F10 (records stop: not given or not captured?), S13 F11 (double-counted sources), S05 F12, S13 F13.
  - Example: `{"tool":"medication_ledger","arguments":{"patient":"<MRN>","drug_class":"anticoagulants","encounter":"<encounter id>"}}`

#### imaging

- **`imaging_studies`** (read-only). Lists a patient's imaging studies oldest first with accession, acquisition time, modality, series, whether the pixel files are actually present in the archive, reading status, report references and any reporting lock (shown, never taken).
  - Inputs: `patient`, `study`, `modality`, `from`, `to`, `limit`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC1, RC2, RC7, RC10. Practice frictions: S01 F2 (no pixel data shown as a normal study), S01 F3 (opening sets a lock), S01 F4, S01 F5, S20 F2 (order and same-day studies), S01 F13, S02 F2, S03 F11 (prior choice unexplained or wrong), S03 F1.
  - Example: `{"tool":"imaging_studies","arguments":{"patient":"<MRN>","modality":"DX"}}`
- **`imaging_reports`** (read-only). Returns imaging reports of a patient (or of named studies) oldest first, split into indication, comparison, technique, findings and impression, with status in plain words, addenda, portal release and critical flags, and a list of what is missing (no impression, de-identification blanks, unfilled draft placeholders, no linked study, a stated "no comparison" when earlier studies exist).
  - Inputs: `patient`, `study`, `studies`, `modality`, `from`, `to`, `text`, `compare`, `read_image_headers`, `full_text`, `limit`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC3, RC6, RC7. Practice frictions: S01 F6, S02 F4 (impression only), S01 F12, S02 F7, S04 F7 (blank indication), S03 F8, S02 F7 (literal `null`, report text contradicting the image set), S20 F3, S20 F5.
  - Example: `{"tool":"imaging_reports","arguments":{"patient":"<MRN>","modality":"DX","limit":5}}`
- **`imaging_render`** (read-only). Renders a radiograph, a CT slice or an overview montage of a series as a PNG the caller can look at, with the window that was applied, patient orientation letters from the header, a millimetre scale bar when pixel spacing is recorded, and coordinate ticks in image pixels so points can be read off and passed to imaging_measure.
  - Inputs: `study` (required), `series`, `instance`, `view`, `count`, `from_position`, `to_position`, `window`, `invert`, `region`, `max_size`, `grid`, `markers`, `lines`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC8. Pixels as an image an agent can look at, with the geometry stated. Practice frictions: S01 F1, S04 F1 (viewer crash, black pane), S04 F2 (no orientation markers), S04 F3 (358 slices by wheel), S04 F4 (no angiography window), S02 F11, S03 F9, S04 F8 (overlapping overlays), S03 F5 (pixels or millimetres).
  - Example: `{"tool":"imaging_render","arguments":{"study":"<ImagingStudy id or accession>","window":"Lung","instance":120}}`
- **`imaging_measure`** (read-only). Computes measurements on one image from points the caller gives in image pixels: length, angle (3 or 4 points), ratio of two lengths, rectangle, ellipse or polygon region (area, mean, SD, min, max), and the value at a point.
  - Inputs: `study` (required), `series`, `instance`, `measurements`, `window`, `picture`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC5, RC8, RC10. Practice frictions: S03 F2, S03 F3 (ratio from two lines by hand), S03 F5 (px or mm), S03 F7 (free-hand endpoints), S04 F12 (no provenance on a caliper), S03 F4, S04 F5 (which save counts), S04 F11.
  - Example: `{"tool":"imaging_measure","arguments":{"study":"<ImagingStudy id>","instance":1,"measurements":[{"kind":"length","points":[[100,200],[340,200]],"label":"A"}]}}`

#### ecg

- **`ecg_studies`** (read-only). With a patient: every ECG oldest first with the device measurements (rate, PR, QRS, QT, QTc, axis), reading status and who interpreted it.
  - Inputs: `patient`, `ecg`, `compare_to`, `from`, `to`, `limit`, `statements_for_latest`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC6, RC7, RC10. Practice frictions: S07 F1, S19 F1 (no prior numbers or deltas), S07 F4, S19 F6 (device values unlabelled), S19 F5 (critical machine statement below the fold), S07 F5 (no signal quality), S07 F8, S19 F10 (same-day recordings), S19 F8 (fixed comparator), S07 F11.
  - Example: `{"tool":"ecg_studies","arguments":{"patient":"<MRN>"}}`
- **`ecg_render`** (read-only). Draws the stored waveform of an ECG on a 1 mm grid at 25 mm/s and 10 mm/mV (or 50 mm/s, 5 or 20 mm/mV), all leads or chosen ones, the whole recording or a time window at higher magnification, with a 1 mV calibration step, time ticks, optional marker lines at given times and an optional second picture of an earlier tracing at the same scale.
  - Inputs: `ecg` (required), `leads`, `from_seconds`, `to_seconds`, `speed_mm_per_s`, `gain_mm_per_mv`, `pixels_per_mm`, `markers_ms`, `interval_ms`, `compare_to`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC8. Practice frictions: S07 F3, S19 F2 (trace clipped or off-screen), S07 F2 (dialog covers the trace), S07 F7, S19 F3.
  - Example: `{"tool":"ecg_render","arguments":{"ecg":"<ECG Observation id>","leads":["II"],"from_seconds":0,"to_seconds":3}}`

#### pathology

- **`pathology_slides`** (read-only). Without a slide: lists the whole-slide images of a patient (or the pathology worklist with its cases and loose slides).
  - Inputs: `patient`, `slide`, `detect_tissue`, `min_fragment_fraction`, `include_outlines`, `measurements`, `limit`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC5, RC8, RC10. Practice frictions: S18 F7 (largest fragment by eye), S18 F8 (chord of a curved core), S18 F10 (slide without a case), S18 F11, S18 F5 (annotation author, time, saved state).
  - Example: `{"tool":"pathology_slides","arguments":{"slide":"<slide ImagingStudy id>","detect_tissue":true}}`
- **`pathology_render`** (read-only). Renders the whole slide or a region (in level-0 pixels) as a PNG read from the sharpest pyramid level that fits, with coordinate ticks in level-0 pixels, a scale bar in microns, and optional overlays: detected tissue outlines, saved annotations, and the caller's own lines and markers.
  - Inputs: `slide` (required), `region`, `max_size`, `grid`, `overlay_tissue`, `overlay_annotations`, `lines`, `markers`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC8. Practice frictions: S18 F1, S18 F2 (full screen loses tools), S18 F3 (clipped first render), S18 F4 (396-pixel pane).
  - Example: `{"tool":"pathology_render","arguments":{"slide":"<slide ImagingStudy id>","region":{"x":12000,"y":8000,"width":4000,"height":4000},"overlay_annotations":true}}`

#### coverage

- **`coverage_summary`** (read-only). Lists the patient's insurance coverage on record with plan, insurer, member id, order (primary, secondary), period, whether it is in force on a given date, benefits and accumulators, who entered it, and the patient's authorization cases and claims in brief.
  - Inputs: `patient` (required), `date`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC3, RC7, RC10. Practice frictions: S14 F10, S15 F8 (no end date or status), S15 F3, S15 F7 (plan, code list and policy in three places; bare codes), S14 F1, S16 F6 (coverage calendar against clinical dates).
  - Example: `{"tool":"coverage_summary","arguments":{"patient":"<MRN>"}}`
- **`auth_requirement_check`** (read-only). For each service code, asks the platform's own authorization rule whether prior authorization is needed for this patient, and reports the plan and insurer it was judged under, the coverage in force, whether the code is on the plan's list, any written policy that applies, the decision time allowed with its source, every input that was defaulted, and a caution when a "not needed" answer may only mean the code is unknown.
  - Inputs: `patient` (required), `services` (required), `service_date`, `setting`, `urgency`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC7, RC10. A look-up that is not a submission. Practice frictions: S14 F2 (only inside the submission form), S14 F6 (definitive answer with empty required fields), S14 F1 (which plan?), S14 F8 (mistyped code reads as "not needed").
  - Example: `{"tool":"auth_requirement_check","arguments":{"patient":"<MRN>","services":["<CPT code>"],"service_date":"<YYYY-MM-DD>"}}`
- **`auth_cases`** (read-only). Lists prior-authorization cases (filter by patient, status, text, overdue; sorted by decision deadline) with counts by status, or returns one case in full: services, diagnoses, plan, what was sent, history, decision note, unmet criteria, information requested, letters, peer-to-peer and appeals, the decision deadline and time left, a missed-deadline rule if one fired, and for a denial the date an appeal must be filed by, computed from the plan's window with its cited source.
  - Inputs: `case`, `patient`, `status`, `text`, `overdue_only`, `sort`, `limit`, `offset`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC1, RC3, RC2. Practice frictions: S16 F1, S16 F2 (case id not shown), S16 F3 (denial, admission and policy apart), S16 F4, S16 F5 (admission facts blank or conflicting), S16 F10, S14 F9, S15 F12 (no search, no ageing), S16 F12.
  - Example: `{"tool":"auth_cases","arguments":{"patient":"<MRN>","status":"denied"}}`
- **`policy_lookup`** (read-only). Lists the coverage policies in the library (filter by service code, text or plan) and every plan with its authorization list, time windows in days and their cited source.
  - Inputs: `policy`, `version`, `code`, `text`, `plan`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC4, RC9, RC10. Practice frictions: S15 F1 (raw JSON), S15 F2, S16 F8 (reading opens an edit dialog), S15 F4 (which plan), S15 F10 (no effective dates).
  - Example: `{"tool":"policy_lookup","arguments":{"code":"<service code>"}}`

#### schedule

- **`schedule_search`** (read-only). Lists appointments by patient, provider, location and date range with full times and status.
  - Inputs: `patient`, `provider`, `location`, `from`, `to`, `include_cancelled`, `propose`, `working_hours`, `limit`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC1, RC7, RC2. Practice frictions: S17 F2 (no next-available), S17 F3 (empty or not loaded? conflict check unknown), S17 F1, S17 F12 (free-text providers), S17 F7 (30 days from what?), S17 F11.
  - Example: `{"tool":"schedule_search","arguments":{"provider":"<provider name>","from":"<YYYY-MM-DD>","to":"<YYYY-MM-DD>","propose":{"start":"<YYYY-MM-DDTHH:MM:SS-05:00>","minutes":30}}}`

#### terminology

- **`terminology_search`** (read-only). Searches by name, abbreviation, brand or code across: the order catalogue (labs, panels with their components, imaging, pathology, procedures, medications, problem terms, note types) with the exact label the order screen lists; the hospital drug file (local formulary codes to names); the payer side (reference codes, plans that list a code for authorization, policies that apply to it); and, with a patient, the names and codes actually recorded in that chart with counts.
  - Inputs: `query` (required), `in`, `patient`, `limit`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC4, RC9. Practice frictions: S11 F1, S12 F2, S12 F3 (catalogue reachable only by exact string), S11 F3, S12 F1 (panel not in catalogue), S10 F8 (local code labelled LOINC), S15 F7, S14 F8 (bare codes), S09 F2.
  - Example: `{"tool":"terminology_search","arguments":{"query":"<test, drug or code>","patient":"<MRN>"}}`

#### write

- **`write_preview`** (read-only). Builds a write without performing it: resolves names against the catalogue (an ambiguous or unknown item is an error, never a guess), shows each request and the exact record that would be written, runs the platform's own dry run where one exists (validation, role permission, duplicate-order and allergy alerts), states the final state in plain words (for example draft against signed), how to reverse it, and warnings (overlapping appointments, missing encounter, someone else's draft).
  - Inputs: `action` (required), `patient`, `encounter`, `target`, `reason`, `note`, `orders`, `message`, `task`, `appointment`, `allergy`, `study`, `measurement`, `slide`, `annotation`, `ecg`, `interpretation`, `transition`, `release`, `comment`, `resource`, `override_reasons`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC9. Practice frictions: S11 F2 (template signs on one click), S02 P1, S20 F8 (no confirmation), S05 F8, S11 F10, S12 F10, S02 F12, S07 F6 (draft, preliminary or signed?), S12 F4 (one order at a time), S14 F3, S16 F13, S10 F7, S03 F13, S04 F10, S18 F9 (clear-all next to save), S17 F6 (wrong default patient).
  - Example: `{"tool":"write_preview","arguments":{"action":"order_create","patient":"<MRN>","orders":[{"item":"<catalogue item>","priority":"routine","reason":"<why>"}]}}`
- **`write_commit`** (writes on the branch). Performs the write that write_preview described, through the platform's own audited routes with the caller's identity, on the connection's branch.
  - Inputs: `confirm_token` (required), plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC9. Practice frictions: S11 F2 (template signs on one click), S02 P1, S20 F8 (no confirmation), S05 F8, S11 F10, S12 F10, S02 F12, S07 F6 (draft, preliminary or signed?), S12 F4 (one order at a time), S14 F3, S16 F13, S10 F7, S03 F13, S04 F10, S18 F9 (clear-all next to save), S17 F6 (wrong default patient).
  - Example: `{"tool":"write_commit","arguments":{"confirm_token":"<token from write_preview>"}}`
- **`write_log`** (read-only). Lists audit events on the connection's branch since it was forked, newest first: what was written, when, by whom and in which role, the records touched and the stated reason.
  - Inputs: `patient`, `mine`, `include_reads`, `limit`, plus optional `reason` (recorded in the audit trail).
  - Friction removed: RC10, RC9. Practice frictions: S01 F3 (a read left a state change), S02 P4 (what was persisted?), S18 F5, S03 F4.
  - Example: `{"tool":"write_log","arguments":{"mine":true}}`

### Known limits

- The rhythm estimate, lead-quality labels and tissue-fragment detection are heuristics in this layer, not validated models.
  Each answer says so and returns the picture or the detection settings so the result can be checked.
- Platform operations (sign, release, acknowledge, status change) have no dry run. Their preview checks the state machine
  and the caller's role, but the platform can still refuse at commit; the refusal is returned in full.
- The audit record holds user, action, record and version. Role and stated reason are in the platform's trace steps, which
  `write_log` does not read.
- Confirmation tokens are held in memory for 30 minutes and are lost when the platform restarts.
- The platform's audit-log listing route was too slow on the full record to use, so `write_log` reads AuditEvent records
  through the FHIR route instead.
