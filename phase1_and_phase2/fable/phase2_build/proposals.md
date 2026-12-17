# Phase 2 proposals: an agent-native layer for Healthcare InSilico

Source: `all_friction.jsonl` (261 frictions from 20 practice tasks: 181 experienced, 80 predicted; 9 roles) and a read of
`platform/server/` plus the live record (143 patients, 814k observations, 56k administrations, 754 imaging studies, 27
authorization cases).

The human interface is not changed. Everything below is added under `platform/agent-native/` and
`platform/server/agent-native/`, mounted by one import and one line in `server/index.mjs`, and served at `/agent-native/`.

## How the layer is built (applies to every tool)

| Decision | Why |
|---|---|
| Every read and write is a request to the platform's own routes (`/fhir/R4`, `/api/*`, `/dicom-web`, `/pathology/slides`) with the caller's identity headers and `_branch`. | Role checks, consent filtering, insurer and patient scoping, state machines, safety alerts, the audit trail and `BLOCK_MAIN_WRITES` all stay in force. The layer has no write path of its own. |
| The branch is fixed per MCP connection from `?branch=` (or `?_branch=`). Writes on `main` are refused by the layer. | "Never write to `main` from a run." |
| Every answer carries `sources` (record references with version), `time_basis` (which field a time came from), `completeness` (total matching, returned, truncated) and `not_documented` (what was looked for and not found). | Root causes 1, 2, 7 below. |
| Nothing is decided silently: computed flags, groupings, guesses and conversions are labelled with their method; a missing input stops a calculation. | "Not documented is not negative." |
| No patient, date, drug, code or task text is in the code. Vocabulary tables (synonyms, drug classes, formulas) are general and marked `unverified starter set`. | Generalisation. |

## Root causes

The 261 frictions reduce to twelve root causes. Counts are frictions whose main cause it is (some have two).

| # | Root cause | Frictions | Tasks | Roles |
|---|---|---|---|---|
| RC1 | Lists silently truncate, page 50 at a time, hide read items, and have no search by name, code or date | 31 | S01 S03 S05 S06 S08 S09 S11 S12 S13 S14 S15 S16 S17 | all |
| RC2 | Two clocks: clinical time (years 2114 to 2201) against wall-clock time (2026); date-only columns; "Upcoming" and "last 36 h" computed on the wrong clock | 29 | S01 S02 S05 S06 S07 S08 S09 S10 S11 S12 S13 S16 S17 S19 S20 | all |
| RC3 | One clinical fact is split over several screens with no link (order, dispense, administration; report, image; denial, admission, policy) | 27 | S01 S02 S05 S06 S08 S09 S12 S13 S15 S16 S19 S20 | physician, pharmacist, radiologist, billing |
| RC4 | Values are stored without structure: value and comment in one string, no flag, range hidden, floating-point noise, local codes, opaque names, `undefined` | 30 | S05 S06 S08 S09 S10 S11 S12 S13 S15 S16 | physician, pharmacist, billing |
| RC5 | Derived values are computed by hand and not stored with their inputs (ratios, deltas, totals, eGFR, staging) | 13 | S03 S05 S06 S08 S10 S12 S13 | physician, radiologist, pharmacist |
| RC6 | No serial comparison: one report, ECG or result at a time; the prior is chosen for you | 14 | S01 S02 S03 S06 S07 S19 S20 | radiologist, physician |
| RC7 | Missing is shown as empty or as negative ("Current meds 0", "Allergies not recorded", blank grid cell, absent pixel data shown as a normal study) | 22 | S01 S02 S05 S06 S08 S09 S11 S12 S13 S14 S15 S16 S17 S20 | all |
| RC8 | Pixels are reachable only through a canvas: viewer crash, black image, no orientation markers, pixel or millimetre ambiguity, free-hand measuring, 358-slice scrolling | 26 | S01 S02 S03 S04 S07 S18 S19 | radiologist, pathologist, physician |
| RC9 | Writes are one click, irreversible, ambiguous in state (draft, preliminary, signed, saved) and need exact strings | 34 | S01 S02 S03 S04 S05 S07 S10 S11 S12 S14 S15 S16 S17 S18 S20 | all |
| RC10 | Provenance and system state are not visible: who, when, which version, device or human, lock, released, which plan a check used | 19 | S01 S03 S04 S07 S10 S12 S14 S15 S18 S19 S20 | radiologist, pathologist, billing, physician |
| RC11 | Permissions fail silently and each app has its own role switch; context (patient, branch) is lost between apps | 16 | S01 S02 S05 S13 S14 S15 S16 S17 S20 | scheduler, billing, pharmacist |
| RC12 | The human shell itself (dock overlap, window size, stale element references, iframe URL, snapshots too large) | 32 | all | all |

RC12 is not fixed by a tool: it disappears when an agent stops driving the canvas, which is what the whole layer is for. No tool
is proposed for it and the human shell is not touched.

## Tools

28 tools in 14 namespaces (system, session, patient, record, labs, calc, medication, imaging, ecg, pathology, coverage, schedule, terminology, write). Each is a primitive that takes a patient, record or code as input.

### session

#### `system_info`
- **Root cause**: discoverability; an agent must learn what exists without reading code.
- **Practice frictions**: every task began with exploration (S01 F14, S03 F10, S17 F9 snapshot overload; S13 F13 "which app is authoritative").
- **Unseen uses**: any new role's first call; a tool-selection step in an orchestrator; a nurse-handover agent checking whether a flowsheet tool exists.
- **Failure modes handled**: version drift (the list is generated from the registry that serves the calls, so it cannot disagree with it).
- **Does not**: recommend a tool for a task.

#### `session_context`
- **Root cause**: RC11, RC2. Role, branch and clock are implicit in the GUI.
- **Practice frictions**: S01 F18, S02 P3, S03 F14, S12 F14 (role switch per app); S14 F11, S20 F13 (one click leaves the branch); S16 F7, S17 F4, S17 F5 (links that silently bounce); S10 F4, S20 F6 (two clocks).
- **Unseen uses**: a scheduler agent checking it may create an Appointment before trying; a coder agent confirming it is read-only; a nurse agent learning that orders need an order mode; any run confirming it is on a practice copy before writing.
- **Failure modes**: unknown or dropped branch (reported, not a silent fall back to `main`); unknown role; time-machine branches (care cap shown); writes blocked on `main`.
- **Does not**: switch role or branch. Identity comes from the connection.

### patient

#### `patient_find`
- **Root cause**: RC1, RC11. Patient pickers are unsorted 140-row dropdowns; the default list shows 10.
- **Practice frictions**: S08 F8, S14 F4, S15 F5, S17 F6 (wrong default patient), S01 F10, S14 F5 (context not carried).
- **Unseen uses**: front desk duplicate check before registration; a lab agent resolving an MRN on a specimen label; a billing batch job mapping member numbers to charts.
- **Failure modes**: near-identical MRNs (exact match is separated from partial matches); several matches (all returned with a count, never the first one); no match (says so).
- **Does not**: search by name (the platform serves no names) or merge duplicates.

#### `patient_overview`
- **Root cause**: RC2, RC7. The banner mixes clocks and shows absence as zero.
- **Practice frictions**: S09 F8, S11 F12, S12 F8, S13 F6, S13 F8, S20 F12 ("Current meds 0", three wordings for allergy status), S05 F9 (two same-day encounters without times), S11 F9, S13 F10 (60 duplicated problems, ICD-9 and ICD-10 mixed), S01 F19, S06 F11.
- **Unseen uses**: pre-operative summary; discharge reconciliation; a nurse admission assessment; payer utilisation review needing encounter classes and dates.
- **Failure modes**: missing versus negative (each section says `documented`, `documented-none` or `not-documented`); duplicate and mixed-version diagnosis codes (grouped, with counts and both code systems kept); partial dates; deceased patients; age computed at each encounter, not at the wall clock.
- **Does not**: decide which problems are still active, or infer "no known allergies".

### record (the general primitives)

#### `record_query`
- **Root cause**: RC1. One query primitive with a total, a truncation flag and full timestamps.
- **Practice frictions**: S05 F4, S06 F1, S06 F3, S08 F3, S08 F5, S09 F4, S13 F5 (50 at a time, no search), S03 F1, S01 F15 (default list hides read studies), S16 F10 (queue without search or sort).
- **Unseen uses**: microbiology culture review; "every vital sign in the six hours before transfer"; a coder pulling all procedures of one stay; an infection-control agent listing isolates across encounters.
- **Failure modes**: truncation (always `total_matching` and `truncated`); the FHIR search cap of 2000 (the chart is read whole, then filtered); local codes (matches code, display and text); same-day ordering (full time plus the field it came from); cancelled and entered-in-error records (excluded by default and counted).
- **Does not**: rank clinical relevance or search free-text notes semantically.

#### `record_get`
- **Root cause**: RC10. A record's history, author, lock, release state and links are spread over dialogs or absent.
- **Practice frictions**: S03 F4, S04 F5, S18 F5 ("saved" where?), S18 F11, S04 F12 (annotation author and time), S20 F5 (released to portal?), S01 F3 (reading lock), S10 F4 (recorded 2026, clinical 2125), S07 F4 (device or physician).
- **Unseen uses**: audit of a corrected lab result; checking whether a note was signed before a claim was built; a pharmacist checking who verified an order; incident review of who changed a study priority.
- **Failure modes**: amended and corrected records (all versions, oldest first, with a field diff); clock time versus record time; base64 attachments (decoded text); dangling references (reported as unresolved).
- **Does not**: judge which version is clinically right.

#### `chart_timeline`
- **Root cause**: RC2, RC3. One ordered sequence over all sources, on the patient's clock.
- **Practice frictions**: S01 F4, S01 F5, S07 F8, S20 F2 (same-day studies indistinguishable or out of order), S06 F10, S19 F11, S12 F9 (labs, ECG, notes on separate tabs), S05 F9, S13 F3 (no encounter attribution), S16 F6.
- **Unseen uses**: sepsis bundle timing (cultures, lactate, antibiotics); fall or code-event review; "what happened between ED arrival and ICU transfer"; a transfer-centre summary of the first 24 hours.
- **Failure modes**: large charts (over a threshold it returns per-day counts and asks for a narrower window, never a silent cut); date-only and partial dates (flagged as imprecise and sorted last within their day); time zones (the instant is compared, the recorded text is shown); events recorded late (record time shown when it differs).
- **Does not**: infer causality between events.

#### `record_compare`
- **Root cause**: RC6. A generic comparison of two or more records of the same kind.
- **Practice frictions**: S01 F7, S20 F11, S02 P6 (reports one at a time), S07 F1, S19 F1 (ECG compare without the prior's numbers), S06 F9 (no delta view), S02 F5 (prior held in memory).
- **Unseen uses**: pathology report against its addendum; discharge medication list against admission list; two versions of a policy; pre- and post-procedure ECG.
- **Failure modes**: different units between the two records (no delta, stated); missing sections; de-identification blanks; records of different kinds (refused with the reason).
- **Does not**: state that a finding is better or worse; it shows the difference and the sources.

### labs

#### `lab_series`
- **Root cause**: RC4, RC1, RC6. An analyte as a structured series.
- **Practice frictions**: S06 F2, S06 F5, S06 F6 (blank cells, value and comment merged, same-day order), S10 F1, S12 F5 (range and flag hidden), S10 F2, S11 F4, S12 F7 (`undefined`), S10 F3 (two rows named Glucose), S06 F7, S13 F9 (rows named "H", "L", "I"), S11 F7, S13 F7.
- **Unseen uses**: potassium trend before a diuretic dose; INR series for warfarin dosing; haemoglobin drop after a procedure; lactate clearance; culture and susceptibility listing.
- **Failure modes**: comparators (`<0.01` kept as comparator plus number, never a bare number); qualitative results; units that change within a series (delta suppressed); two analytes with one name (kept apart by code and specimen); flags computed from the record's own range and labelled as computed; no range on file (flag is `not-evaluable`, not normal); synonyms and abbreviations; window boundaries (first and last result in the chart always reported so an empty window is not read as "never measured").
- **Does not**: interpret a trend or apply assay-specific cut-offs it was not given.

### calc

#### `clinical_calculate`
- **Root cause**: RC5. Derived values with their inputs.
- **Practice frictions**: S03 F3 (ratio by hand), S10 F9 (eGFR, AKI staging), S12 F16 (multiples of the upper limit, AST/ALT), S05 F10, S08 F11, S13 F2 (dose totals), S06 F9.
- **Unseen uses**: creatinine clearance for renal dosing; corrected calcium; anion gap in DKA; QTc before a QT-prolonging drug; BMI and BSA for chemotherapy dosing; MELD-Na.
- **Failure modes**: missing input (refuses and names it); unit mismatch (converts only known pairs, otherwise refuses); stale inputs (age of each input relative to the anchor time is shown); rounding stated; inputs pulled from the chart are cited by record; formula and reference named; results outside a formula's validated range are flagged.
- **Does not**: choose a dose, stage a disease beyond the published rule, or guess a weight.

### medication

#### `medication_ledger`
- **Root cause**: RC3, RC4, RC7. Orders, dispenses and administrations joined per drug.
- **Practice frictions**: S05 F1, S08 F1, S09 F1, S13 F1 (MAR only for today), S05 F2, S08 F2, S09 F9 (no order-to-dose link), S08 F9 ("completed" order read as given), S09 F2, S09 F3 (opaque codes), S05 F5, S08 F4, S09 F6, S13 F4 (float noise), S05 F6, S08 F10 (records stop: not given or not captured?), S13 F11 (double-counted sources), S05 F12, S13 F13.
- **Unseen uses**: antibiotic days of therapy; anticoagulant bridging check; opioid total for a discharge taper; insulin against glucose pairing; "was the pre-procedure dose held"; controlled-drug reconciliation.
- **Failure modes**: local formulary codes (decoded through the Medication record, original kept); one event in two feeds (candidate duplicates listed, not removed); infusions against boluses (kept apart, totals per unit, never summed across units); order status semantics spelled out; capture window per source so "no record" is not reported as "not given"; orders without administrations and administrations without orders both listed.
- **Does not**: declare a dose missed, or convert between drugs (no equivalence tables).

### imaging

#### `imaging_studies`
- **Root cause**: RC1, RC2, RC7, RC10.
- **Practice frictions**: S01 F2 (no pixel data shown as a normal study), S01 F3 (opening sets a lock), S01 F4, S01 F5, S20 F2 (order and same-day studies), S01 F13, S02 F2, S03 F11 (prior choice unexplained or wrong), S03 F1.
- **Unseen uses**: technologist QA of studies with missing images; finding the last comparable CT before a tumour board; a referring physician's "is the report final"; turnaround audit.
- **Failure modes**: missing instance files (checked on the archive, per series); lock state shown, never taken; several candidate priors ranked with the reason; accession versus study UID versus record id (all accepted).
- **Does not**: take a reading lock or pick the prior for the reader.

#### `imaging_reports`
- **Root cause**: RC3, RC6, RC7.
- **Practice frictions**: S01 F6, S02 F4 (impression only), S01 F12, S02 F7, S04 F7 (blank indication), S03 F8, S02 F7 (literal `null`, report text contradicting the image set), S20 F3, S20 F5.
- **Unseen uses**: follow-up recommendation extraction for a tracking list; discrepancy review between preliminary and final; patient-portal release check; incidental finding audit.
- **Failure modes**: addenda and amended reports (listed in order); sections absent or empty (named); de-identification blanks counted; views stated in the text that are not in the study (flagged as a conflict for a human); release state.
- **Does not**: read the image or reconcile a conflict.

#### `imaging_render`
- **Root cause**: RC8. Pixels as an image an agent can look at, with the geometry stated.
- **Practice frictions**: S01 F1, S04 F1 (viewer crash, black pane), S04 F2 (no orientation markers), S04 F3 (358 slices by wheel), S04 F4 (no angiography window), S02 F11, S03 F9, S04 F8 (overlapping overlays), S03 F5 (pixels or millimetres).
- **Unseen uses**: line and tube position check on a portable film; a quick contact sheet of a CT for triage; cropping a region for a second opinion; technologist check for a clipped or rotated image.
- **Failure modes**: compressed transfer syntaxes (JPEG baseline and RLE decoded; others refused with the syntax named); pixel spacing absent or detector-plane only (stated; millimetres then withheld or labelled as at the detector); MONOCHROME1; multi-frame and large stacks (slice index, fraction or montage); failed loads named per instance.
- **Does not**: detect findings. It renders and reports geometry.

#### `imaging_measure`
- **Root cause**: RC5, RC8, RC10.
- **Practice frictions**: S03 F2, S03 F3 (ratio from two lines by hand), S03 F5 (px or mm), S03 F7 (free-hand endpoints), S04 F12 (no provenance on a caliper), S03 F4, S04 F5 (which save counts), S04 F11.
- **Unseen uses**: nodule diameter follow-up; midline shift; Cobb angle; region mean in Hounsfield units for a density question; tube tip to carina distance.
- **Failure modes**: spacing provenance and uncertainty of one pixel per endpoint reported with every length; ratios are unit-free and say so; points outside the image refused; existing saved measurements listed with author and time; saving is a separate previewed write.
- **Does not**: place landmarks. The caller supplies points and owns them.

### ecg

#### `ecg_studies`
- **Root cause**: RC6, RC7, RC10.
- **Practice frictions**: S07 F1, S19 F1 (no prior numbers or deltas), S07 F4, S19 F6 (device values unlabelled), S19 F5 (critical machine statement below the fold), S07 F5 (no signal quality), S07 F8, S19 F10 (same-day recordings), S19 F8 (fixed comparator), S07 F11.
- **Unseen uses**: QTc monitoring on a QT-prolonging drug; pre-operative baseline comparison; unread-ECG worklist for a cardiology agent; pacemaker check follow-up.
- **Failure modes**: device against physician values (always labelled); any baseline may be chosen; missing intervals are `not-reported`, not zero; signal-quality indicators per lead (flat, clipped, baseline wander) are computed and labelled as heuristics; statements that mention acute or critical patterns are surfaced first.
- **Does not**: interpret the rhythm or confirm an infarct.

#### `ecg_render`
- **Root cause**: RC8.
- **Practice frictions**: S07 F3, S19 F2 (trace clipped or off-screen), S07 F2 (dialog covers the trace), S07 F7, S19 F3.
- **Unseen uses**: side-by-side strips for a handover; a single lead at high gain for a rhythm question; inclusion in a consult note.
- **Failure modes**: fewer than 12 leads; differing sampling periods; calibration drawn on the image.
- **Does not**: annotate or measure intervals.

### pathology

#### `pathology_slides`
- **Root cause**: RC5, RC8, RC10.
- **Practice frictions**: S18 F7 (largest fragment by eye), S18 F8 (chord of a curved core), S18 F10 (slide without a case), S18 F11, S18 F5 (annotation author, time, saved state).
- **Unseen uses**: core length for adequacy; counting tissue levels on a slide; checking a slide is attached to the right case before sign-out; listing unsigned annotations.
- **Failure modes**: microns per pixel absent (pixels only); curved fragments (each fragment is reported with its area, bounding box, longest straight line, extent along its own long axis and perimeter, each labelled with its method, so a chord is never passed off as a length); fragments touching or split (detection parameters returned, counts labelled as detected, not confirmed); slides without a case or specimen (stated); large slides (work at a pyramid level, coordinates returned in level-0 pixels).
- **Does not**: diagnose, grade or decide adequacy.

#### `pathology_render`
- **Root cause**: RC8.
- **Practice frictions**: S18 F1, S18 F2 (full screen loses tools), S18 F3 (clipped first render), S18 F4 (396-pixel pane).
- **Unseen uses**: a region at higher power for a second look; a thumbnail in a tumour-board summary; checking stain quality.
- **Failure modes**: region larger than the pixel budget (the level is chosen and reported); scale bar from the slide's own resolution.
- **Does not**: classify cells.

### coverage (simulated insurance)

#### `coverage_summary`
- **Root cause**: RC3, RC7, RC10.
- **Practice frictions**: S14 F10, S15 F8 (no end date or status), S15 F3, S15 F7 (plan, code list and policy in three places; bare codes), S14 F1, S16 F6 (coverage calendar against clinical dates).
- **Unseen uses**: front-desk eligibility before a visit; good-faith estimate inputs; coordination of benefits order; a patient-portal agent explaining a deductible.
- **Failure modes**: several coverages (all, in order); active at a given date computed and shown with the dates used; self-pay; coverage dated on the wall-clock calendar while care is date-shifted (stated, not hidden).
- **Does not**: decide eligibility for a service.

#### `auth_requirement_check`
- **Root cause**: RC7, RC10. A look-up that is not a submission.
- **Practice frictions**: S14 F2 (only inside the submission form), S14 F6 (definitive answer with empty required fields), S14 F1 (which plan?), S14 F8 (mistyped code reads as "not needed").
- **Unseen uses**: scheduling an MRI; pharmacy checking a specialty drug; a surgeon's office checking an elective admission; batch pre-check of tomorrow's list.
- **Failure modes**: inputs used and inputs missing are listed; a code not known to any plan list, catalogue or reference is flagged as possibly mistyped; the plan, insurer and coverage period are named; the governing policy version is cited.
- **Does not**: submit, or state that a service will be approved.

#### `auth_cases`
- **Root cause**: RC1, RC3, RC2.
- **Practice frictions**: S16 F1, S16 F2 (case id not shown), S16 F3 (denial, admission and policy apart), S16 F4, S16 F5 (admission facts blank or conflicting), S16 F10, S14 F9, S15 F12 (no search, no ageing), S16 F12.
- **Unseen uses**: denial worklist by appeal deadline; peer-to-peer preparation; concurrent-review stays; audit of overdue decisions.
- **Failure modes**: missing links (case without an encounter: candidate encounters by service date are listed as candidates); conflicting status between stay, encounter class and requested service (shown side by side); deadlines computed from the plan's own rule with the rule cited; overdue items.
- **Does not**: decide whether an appeal is supported, and never files one.

#### `policy_lookup`
- **Root cause**: RC4, RC9, RC10.
- **Practice frictions**: S15 F1 (raw JSON), S15 F2, S16 F8 (reading opens an edit dialog), S15 F4 (which plan), S15 F10 (no effective dates).
- **Unseen uses**: a physician checking documentation requirements before ordering; payer-side consistency review; training material; appeal letter drafting.
- **Failure modes**: several versions (all listed, with the one effective at a date); policies marked simulated (source shown); codes with no policy.
- **Does not**: evaluate a patient against criteria.

### schedule

#### `schedule_search`
- **Root cause**: RC1, RC7, RC2.
- **Practice frictions**: S17 F2 (no next-available), S17 F3 (empty or not loaded? conflict check unknown), S17 F1, S17 F12 (free-text providers), S17 F7 (30 days from what?), S17 F11.
- **Unseen uses**: rebooking after a cancellation; pre-admission testing slots; double-booking audit; no-show follow-up.
- **Failure modes**: free-text provider variants (grouped by normalised name, variants shown); no availability template in the record (stated; free slots are computed only from the hours the caller supplies); time zones; the date anchor is explicit.
- **Does not**: book. Booking is a previewed write.

### terminology

#### `terminology_search`
- **Root cause**: RC4, RC9.
- **Practice frictions**: S11 F1, S12 F2, S12 F3 (catalogue reachable only by exact string), S11 F3, S12 F1 (panel not in catalogue), S10 F8 (local code labelled LOINC), S15 F7, S14 F8 (bare codes), S09 F2.
- **Unseen uses**: mapping a local lab code for an interface; finding an orderable for "liver tests"; decoding a formulary mnemonic; checking a CPT before a claim.
- **Failure modes**: local against standard codes (system always named); synonyms and abbreviations; items absent from the catalogue (says absent and lists orderable components); reference sets not loaded (says so).
- **Does not**: invent a mapping. An unmapped code is reported as unmapped.

### write

#### `write_preview` and `write_commit`
- **Root cause**: RC9.
- **Practice frictions**: S11 F2 (template signs on one click), S02 P1, S20 F8 (no confirmation), S05 F8, S11 F10, S12 F10, S02 F12, S07 F6 (draft, preliminary or signed?), S12 F4 (one order at a time), S14 F3, S16 F13, S10 F7, S03 F13, S04 F10, S18 F9 (clear-all next to save), S17 F6 (wrong default patient).
- **Unseen uses**: nurse recording a verbal order; pharmacist documenting an intervention note; scheduler booking and later cancelling; radiologist addendum; recording "no known allergies".
- **Failure modes**: every write is run first with the platform's dry-run where it exists (rules, safety alerts and role checks, nothing stored); the commit needs the token of the preview and reuses it as the idempotency key; a retry returns the first answer; writes on `main` refused; the final state is named in plain words (draft, signed, sent); the reverse action is named; role refusals are returned with the roles that may. The platform stores an overlapping appointment without complaint, so the layer lists the existing bookings for the same person or patient in the preview and holds the write until the caller gives a reason, which goes to the audit trail.
- **Does not**: override a safety alert, sign for another role, or release to the portal unless that exact action is asked for.

#### `write_log`
- **Root cause**: RC10, RC9.
- **Practice frictions**: S01 F3 (a read left a state change), S02 P4 (what was persisted?), S18 F5, S03 F4.
- **Unseen uses**: end-of-run verification; supervisor review of an agent's changes; undo planning.
- **Failure modes**: concurrent users on the branch (author shown per entry); refused writes included with the platform's outcome text. The audit record holds the user, action, record and version; the role and the stated reason are held in the platform's trace steps, and the tool says so instead of showing empty fields.
- **Does not**: undo.

## Dropped

| Idea | Why dropped |
|---|---|
| Fixing the dock, window sizes, toolbars, full-screen mode | These are human-screen defects (RC12). Changing them breaks the one hard rule. |
| A historical MAR screen | A human screen. `medication_ledger` gives agents the same facts. |
| Automatic cardiothoracic ratio, effusion or embolus detection | No validated model on the platform; it would be a silent clinical decision. `imaging_measure` computes from points the caller places. |
| "Is the appeal supported" verdict | A coverage decision. `auth_cases` assembles the facts and stops. |
| Provider directory and clinic templates | Not in the record. Inventing them would be fabricated data. `schedule_search` reports what exists. |
| One tool per practice task (for example "troponin check", "metoprolol count") | Task-shaped. Covered by `lab_series` and `medication_ledger`. |
| Opioid equivalence totals | Needs a conversion table the hospital has not approved. |
| Auto-acknowledging critical results or auto-release to the portal | Outward-facing decisions. Available only as explicit previewed writes. |
