# Agent instruments for Healthcare InSilico

The discovery log contains 49 experienced and 20 predicted frictions. The common failures involve locating the right record, knowing what a list includes, comparing evidence at the right time and committing an intended change. The proposed interface is one stateless MCP endpoint with six composable tools.

The store selects the latest visible resource version along a branch’s ancestry. Clinical event dates can differ by years from the time an imported record was filed. Orders, administrations, results, reports and appointments are distinct FHIR resources. ImagingStudy records identify archive instances or slide pyramids. Payer coverage, cases and claims have their own simulated record types and reference catalogue. These differences determine which source to query and which clock to show. [Discovery log](all_friction.jsonl)

## Root causes in the discovery log

| Root cause | Experienced observations | Predicted failures |
| --- | --- | --- |
| The screen owns navigation and selection state | S01 dock, S02 back navigation, S03 refreshed control, S04 layout, S07/S10/S11/S19/S20 search, S18 dock and tile loading | S04 wrong exam, S14/S17 adjacent patient, S18 wrong drawing instrument |
| Worklists and previews hide scope, identity and clinical time | S01 empty PACS search and same-day studies, S02 intervening unread prior, S03 filtered worklist, S05/S08/S09/S13 shift and partial MARs, S06 historical grid, S17 availability | S05 order confused with administration, S06 blank result, S07 wrong same-day trace, S09 intervals, S16 ambiguous case, S20 reversed studies |
| Evidence travels separately from its units, context and interpretation | S01/S07/S19 serial reports, S03 ruler discrepancy and ratio, S05 dose precision, S08/S13 tallies, S09 abbreviations, S12 range and history, S15 criteria and versions, S16 admission circumstances | S01 redaction, S03 projection mismatch, S08/S13 transcription, S10/S11 trend comparison, S12 absent analyte, S19 hidden device alert |
| Knowledge and workflow prerequisites live in different applications | S02/S04 misleading editor state, S11/S12 missing catalogue selection, S14 coverage discovery, S15 plan and policy, S16 case and encounter, S17 provider roster | S02 empty fields mistaken for completeness, S15 wrong service |
| Intent and persistence are separate | S03 uncertain save after refresh, S05 draft and signature, S11/S12 rejected order, S17 booking identity | Wrong selection, unintended signature or duplicate retry in radiology, scheduling and documentation |

## hospital.info

- **Cause and evidence.** The entry point is often invisible. A radiologist lost the worklist context in S02 and billing had to open a form to find a check in S14.
- **Unseen uses.** Orient a new ward clerk, let a portal client discover its read contract, and help a quality reviewer reproduce a previous query.
- **Deployment.** Serve input schemas, result semantics, examples, branch rules and limits from the same registry as tools/list. Agents can discover the accepted sources before requesting a large chart.
- **Judgment retained.** The client selects the appropriate evidence and establishes its identity and branch. The catalogue grants no access.

## records.query

- **Cause and evidence.** Filtered worklists, late pagination and date-only rows obscure the population being reviewed. S05/S09/S13 needed repeated loads, S06 displayed the wrong interval, S01/S20 had indistinguishable studies. Directory lookup failed repeatedly across S07/S10/S11/S19.
- **Unseen uses.** Reconstruct specimen collection versus resulting, follow a referral through appointments and tasks, and find home measurements around a ward transfer.
- **Deployment.** Search exact identifiers, typed records, clinical intervals, references, status and literal alternatives across a bounded set of resource types. Expose record time separately, retain partial dates, label unknown chronology and provide complete match counts before paging. One-hop joins use explicit references to a second patient-scoped selector. Exact identifiers, versioned sources, branch snapshots and an optional result token support verification during paging. Preserve separate source records even when timestamps or codes coincide.
- **Judgment retained.** Similar labels do not establish equivalence. No automatic duplicate removal, causal inference or appointment availability inferred from an empty schedule.

## records.inspect

- **Cause and evidence.** A row, its detailed findings, its amendments and its linked records live in separate views. S01/S20 required report previews, S07/S19 required reopening ECGs and S12 required a detail view for the reference range. S16 lacked admission context.
- **Unseen uses.** Compare amended microbiology reports, compare order and dispense routes, and inspect the source of a monitoring alert.
- **Deployment.** Read specific records side by side, optionally project identical JSON pointers, page long text and return an explicit absent-field state. Preserve the original code systems, units, version, reference links, device statements and report text. Keep large arrays and encoded content bounded.
- **Judgment retained.** The reader chooses comparable records and fields, checks redactions and evaluates contradictory findings. A device statement retains its source.

## records.measure

- **Cause and evidence.** Arithmetic performed from screen values loses inputs and precision. S03 showed two different ruler displays, S08/S13 needed tallies and S10/S11 anticipated transcription errors.
- **Unseen uses.** Compare two calibrated tissue measurements, total recorded volumes within an encounter, and audit the number of specimen recollections.
- **Deployment.** Compute over the complete filtered record set or explicit versioned operands. Return count, sum, difference or ratio with the exact selector, field, units, original input values and a pageable operand ledger. Group by status, encounter, unit, day, type or concept. Flag shared identifiers across distinct records. Block ambiguous units, censored or missing quantities, stale operands, and zero denominators. Counts are counts of records. Corrections and statuses remain inspectable.
- **Judgment retained.** The caller chooses the concept, status, interval and compatible quantities and judges clinical relevance. No dose recommendation, unit imputation or rounding to a clinically preferred value.

## workspace.read

- **Cause and evidence.** The authoritative object for a question may be outside the chart. S11/S12 could not find a selectable order, S14/S15 needed plan rules, S16 needed a case identifier and S18 needed actual slide readiness and calibration. S02/S04 needed report state independently of editor chrome.
- **Unseen uses.** Verify a remote-monitoring plan against its readings, review a payer's submitted case packet, and inspect specimen or imaging metadata during a quality audit.
- **Deployment.** Use a closed registry of platform views, including scoped payer/CRD, order catalogue, PACS, pathology and workflow views. Return the source route and parameters, field paths, window and upstream gaps. Use the payer's snapshot view to avoid advancing deadlines on inspection. Preserve competing policy versions, literal local codes and native statuses. A bounded frame preview checks study, series and instance UIDs against the record and the archived DICOM header. It reports the display window and original geometry. Slide metadata and tile retrieval distinguish an unreadable object from a blank region.
- **Judgment retained.** Coverage requirement checks are simulator responses to explicit inputs. No approval, eligibility guarantee, policy substitution, diagnosis from pixels, synthesized roster or booking. Case locks and sign-out stay in their native workflows.

## records.write

- **Cause and evidence.** The UI makes intent, confirmation and saved state hard to reconcile. S03 had to verify persistence after a refresh, S05 reopened a draft to sign, and S11/S12 lost form state on rejection.
- **Unseen uses.** Prepare a referral coordination task, revise a handoff note after a correction, and document a reconciliation message on a practice copy.
- **Deployment.** Use an explicit preview or commit of one patient-bound FHIR resource on an existing sandbox. Bind retries to actor, content and branch, condition writes on the expected version, and return the native validation or conflict response and source receipt. The ordinary FHIR handler applies role checks, lifecycle rules and audit. An amendment or correction is a new version.
- **Judgment retained.** The author supplies all content and status and decides whether to commit. Dedicated operational workflows such as pharmacy verification, diagnostic sign-out, coverage adjudication and scheduling retain their own controls.
