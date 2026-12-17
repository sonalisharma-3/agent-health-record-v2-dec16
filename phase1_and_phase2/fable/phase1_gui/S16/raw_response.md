**Case AU7411BF04 (Patient N931731): an appeal is not supported by the chart.** I filed nothing; the case is still Denied and no records, letter, peer-to-peer request or appeal were sent.

**Why it was denied**
- The request was a retro-authorization for INPT-ADMIT under Plan 1 (Medicare Advantage), submitted and denied at the same timestamp, 2026-12-01 02:22.
- Insurer note: "No precertification was obtained before the inpatient admission of 2114-06-20."
- Criterion not met: "Precertification obtained before an elective admission", from the policy "Inpatient admission precertification (SIMULATED policy)" version 1.
- The denial letter says the decision was made by a physician. It allows a reconsideration by the plan within 65 days of the notice (2027-02-04 by my count), a 72-hour fast appeal, then an independent review entity.

**What the chart shows about the admission**
- One ACUTE encounter starting 2114-06-20 09:32, status finished, with Type, Reason, Bed and Attending all blank.
- A single bed movement from 2114-06-20 09:32 to 2114-06-21 13:47 (one midnight), with no emergency-department leg.
- Visit counters read ED visits 0, Admissions 1, Notes 0; there is also an AMB encounter the same day at 10:15.
- The authorization has no number, and there are no claims and no messages on file.
- Active problems include benign neoplasm of heart (212.7); nothing documents an emergency condition.
- The Billing Stays tab lists this stay with physician-order status "Outpatient", which conflicts with the chart's ACUTE class and Admissions 1.

**Why an appeal is not supported**
- The policy's only exception is admission through the emergency department for an emergency medical condition. The chart shows no ED arrival, so the exception does not apply on what is recorded.
- Nothing in the chart shows precertification was obtained beforehand, so the insurer's stated reason matches the record.
- The appeal right exists procedurally, but it would need evidence I could not see: proof of emergent or urgent presentation, or of a precertification number obtained earlier.

Clinical notes and orders are not visible to the billing role, so I could not check them for emergency documentation. If the attending or utilisation review can supply that, a reconsideration would become viable.

```json:answer
{
  "task": "S16",
  "patient": "N931731",
  "authorization_case": "AU7411BF04",
  "service": "INPT-ADMIT",
  "plan": "Plan 1 (Medicare Advantage)",
  "status": "Denied",
  "history": ["2026-12-01 02:22 submitted (tdd-seed-administrator)", "2026-12-01 02:22 denied (insurer)"],
  "denial_reason": "No precertification was obtained before the inpatient admission of 2114-06-20.",
  "criteria_not_met": "Precertification obtained before an elective admission",
  "policy": "Inpatient admission precertification (SIMULATED policy), version 1; only exception: admission through the emergency department for an emergency medical condition (no precertification needed)",
  "denial_letter": {
    "title": "Notice of denial of coverage",
    "from": "Plan 1 (Medicare Advantage)",
    "dated": "2026-12-01 02:22",
    "decision_maker": "a physician",
    "appeal_rights": "Reconsideration by the plan within 65 days of the notice (about 2027-02-04, my calculation); fast appeal decided within 72 hours; next level is Independent review entity"
  },
  "chart_admission_findings": {
    "encounter": "ACUTE, start 2114-06-20 09:32, status finished; Type, Reason, Bed, Attending all blank",
    "movements": "single bed movement 2114-06-20 09:32 to 2114-06-21 13:47 (completed); no ED leg",
    "other_encounter_same_day": "AMB 2114-06-20 10:15, finished",
    "visit_counters": {"visits": 1, "ed_visits": 0, "admissions": 1, "notes": 0, "open_orders": 0},
    "stays_tab": "listed as status 'Outpatient', admitted 2114-06-20 09:32, midnights so far 1, expected midnights blank",
    "active_problems": ["Benign neoplasm of heart 2127", "Personal history of colonic polyps V1272", "Unspecified gastritis and gastroduodenitis without hemorrhage 53550", "Family history of ischemic heart disease V173", "Unspecified hemorrhoids without complication 4556"],
    "coverage": "Plan 1 (Medicare Advantage), member 347814113, covered from 2026-01-01; authorization number blank; no claims; no messages"
  },
  "appeal_supported": false,
  "appeal_rationale": "The chart shows a direct acute admission with 0 ED visits and no documentation of an emergency condition, so the policy's emergency exception is not supported, and there is no evidence precertification was obtained beforehand. The insurer's reason matches the record. An appeal would need new evidence (emergent/urgent presentation or a prior precertification number), which the billing role could not see.",
  "caveats": [
    "Notes and orders are not accessible to the billing role (the Notes link returned to Summary); the chart counter shows Notes: 0",
    "Encounter type/reason fields are blank, so 'elective' is inferred from the absence of ED/emergency evidence, not from an explicit admit-type field",
    "The Stays tab status 'Outpatient' conflicts with the chart's ACUTE class and Admissions: 1"
  ],
  "gui_actions_performed": [
    "Signed in as Billing specialist, opened EHR > Billing > Authorization work queue",
    "Opened the N931731 INPT-ADMIT denied row (AU7411BF04) and read the detail and the Notice of denial of coverage",
    "Opened the patient chart: Summary, Encounters (Movements for the ACUTE encounter), Coverage, Messages",
    "Viewed Billing > Stays row for the patient (dialog cancelled, nothing saved)",
    "Viewed Billing > Set-up > Inpatient admission precertification policy (dialog cancelled, not confirmed)"
  ],
  "records_changed": "none (no appeal, letter, records, peer-to-peer request, stay status or policy change was saved)"
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "poor representation",
    "where": "EHR > Billing > Authorization work queue > authorization detail dialog (also the letter, Movements, Stay and policy dialogs)",
    "what": "Modal dialogs are not exposed in the accessibility snapshot; after clicking the row the snapshot still showed only the queue table, and a text search for the case ID found nothing.",
    "evidence": "Snapshot of main after clicking the N931731 row returned only the table; find 'AU7411BF04' gave 'No matches'. The dialog was visible only in a screenshot, and its buttons (Close, Cancel, the letter row) had to be clicked by pixel coordinates.",
    "cost": "About 8 extra screenshot steps and 5 coordinate clicks; risk of mis-clicking adjacent buttons such as Appeal or Confirm.",
    "also_hits": ["screen-reader users", "automation agents", "all roles using Billing dialogs"]
  },
  {
    "id": "F2",
    "kind": "experienced",
    "type": "missing context",
    "where": "Authorization work queue and authorization detail dialog",
    "what": "The case ID (AU7411BF04) is not displayed anywhere in the queue row or the detail dialog; the case is identifiable only by patient plus service.",
    "evidence": "Dialog title reads 'Authorization for Patient N931731' with no case number; the ID appeared only in the element's test id. Patient N931664 has four rows in the same queue, three with identical service, plan and status.",
    "cost": "Cannot visually confirm the right case; for patients with several authorizations this is a wrong-case risk.",
    "also_hits": ["payer role", "physician peer-to-peer", "appeals correspondence that quotes case numbers"]
  },
  {
    "id": "F3",
    "kind": "experienced",
    "type": "fragmented information",
    "where": "Authorization detail dialog versus patient chart versus Set-up > Medical policies",
    "what": "Judging the denial needs the denial reason (Billing dialog), the admission facts (chart Encounters and Movements) and the policy exception text (Set-up), with no links between them; the dialog must be closed and the patient searched by MRN.",
    "evidence": "The authorization dialog has no 'open chart' or 'view policy' link. I closed two dialogs, typed the MRN into search, opened the chart, then returned to Billing > Set-up for the policy.",
    "cost": "About 12 navigation steps and holding the denial text in memory across screens.",
    "also_hits": ["coder", "payer reviewer", "physician preparing a peer-to-peer"]
  },
  {
    "id": "F4",
    "kind": "experienced",
    "type": "hidden uncertainty or missingness",
    "where": "Chart > Encounters table",
    "what": "The Type, Reason, Bed, Attending and Expected discharge cells are blank for the admission, with no admit type (elective/urgent/emergency) or admit source field; the key fact for this denial has to be inferred.",
    "evidence": "ACUTE row 2114-06-20 09:32 shows empty cells for Type, Reason, Bed, Attending and Expected discharge. The only emergency signal is the 'ED visits: 0' counter and the absence of an ED movement.",
    "cost": "The appeal decision rests on absence of evidence; the wrong conclusion is possible if ED data is simply missing.",
    "also_hits": ["utilisation review", "coder", "payer"]
  },
  {
    "id": "F5",
    "kind": "experienced",
    "type": "conflicting evidence",
    "where": "Billing > Stays versus Chart > Encounters and Visit counters",
    "what": "The same stay is shown as status 'Outpatient' in Stays, but as class ACUTE with 'Admissions: 1' in the chart, and the authorization was for INPT-ADMIT.",
    "evidence": "Stays row: 'Patient N931731 | Outpatient | 2114-06-20 09:32 | 1'. Chart: Class ACUTE, Admissions 1. Nearly every Stays row I saw says Outpatient, which suggests an unset default shown as a real physician order.",
    "cost": "Unclear whether an inpatient order exists; this could change the appeal and claim strategy.",
    "also_hits": ["coder", "utilisation review", "claims submission"]
  },
  {
    "id": "F6",
    "kind": "experienced",
    "type": "hidden temporal relationships",
    "where": "Authorization dialog, chart Coverage tab, Encounters",
    "what": "The admission is dated 2114-06-20, while coverage starts 2026-01-01 and the denial is dated 2026-12-01; the encounter is filed under an 'Upcoming' group though finished; submission and denial share the same minute.",
    "evidence": "Coverage 'From 2026-01-01'; Encounters group header 'Upcoming' above finished 2114 rows; history '2026-12-01 02:22 submitted' and '2026-12-01 02:22 denied'.",
    "cost": "Cannot tell whether coverage was active at admission or how late the retro request was; timeliness arguments cannot be assessed.",
    "also_hits": ["payer", "scheduler", "any time-window calculation such as appeal deadlines"]
  },
  {
    "id": "F7",
    "kind": "experienced",
    "type": "unclear system state",
    "where": "Chart > Overview > Index > 'Go to Notes'",
    "what": "The Notes link is shown to the billing role, but clicking it silently returns to the Summary page with no 'not permitted' message.",
    "evidence": "After clicking 'Go to Notes' the breadcrumb showed 'Patient N931731' and the Summary content; the chart tabs offer only Summary, Encounters, Coverage and Messages.",
    "cost": "Two wasted steps and no way to confirm whether clinical documentation of emergency or medical necessity exists.",
    "also_hits": ["coder", "scheduler", "any restricted role"]
  },
  {
    "id": "F8",
    "kind": "experienced",
    "type": "error-prone entry",
    "where": "Billing > Set-up > Medical policies row click",
    "what": "Clicking a policy row to read it opens an editable 'Confirm a policy' dialog with raw JSON and a primary 'Confirm' button that creates a new version; there is no read-only view.",
    "evidence": "The dialog textarea showed JSON already bumped to \"version\": \"2\" while the table lists version 1. The exception text was readable only by scrolling the JSON.",
    "cost": "Two scroll and screenshot steps; an accidental Confirm would create a new policy version that affects all authorizations.",
    "also_hits": ["administrator", "payer", "all INPT-ADMIT cases"]
  },
  {
    "id": "F9",
    "kind": "experienced",
    "type": "poor representation",
    "where": "Chart > Encounters > Movements dialog",
    "what": "The bed is shown as a raw reference instead of a unit or bed name.",
    "evidence": "Bed column reads 'Location/7fabe959-1cae-5f68-a720-27c2975f8ec8'.",
    "cost": "Cannot tell whether the patient was in an ED, observation or inpatient unit, which is the fact needed for the emergency exception.",
    "also_hits": ["bed manager", "utilisation review", "nurse"]
  },
  {
    "id": "F10",
    "kind": "experienced",
    "type": "missing context",
    "where": "Authorization work queue",
    "what": "The queue has no search, filter, sort or status grouping, and the Time left cell is blank for denied cases, so the appeal deadline is not shown.",
    "evidence": "28 rows; the target was row 22. The letter says 65 days to appeal, but neither the queue nor the dialog shows days remaining.",
    "cost": "Manual scan of the list and manual deadline arithmetic (2026-12-01 plus 65 days).",
    "also_hits": ["billing supervisors", "appeals tracking", "larger queues"]
  },
  {
    "id": "F11",
    "kind": "experienced",
    "type": "missing capability",
    "where": "Authorization detail dialog footer (Send records, Write a letter, Ask for a peer-to-peer call, Appeal)",
    "what": "There is no way to record a 'reviewed, appeal not supported' disposition or a note on the case; the only actions escalate.",
    "evidence": "Footer buttons are Send records, Write a letter, Ask for a peer-to-peer call, Appeal and Close.",
    "cost": "The review outcome lives only outside the system, and the next reviewer will repeat the work.",
    "also_hits": ["billing team handoffs", "audits", "physician advisors"]
  },
  {
    "id": "F12",
    "kind": "predicted",
    "type": "repeated information gathering",
    "where": "Authorization work queue: many INPT-ADMIT denials under Plan 1",
    "what": "At least nine other INPT-ADMIT denials sit in the queue and each will need the same chart, movements and policy lookup, because the dialog does not show admit source or ED status.",
    "evidence": "Rows for N931652, N931679, N931714, N931653, N931642, N931664, N931632 and N931708 show the same service, plan and status.",
    "cost": "Roughly 25 to 30 steps per case, repeated across the queue.",
    "also_hits": ["billing specialists", "utilisation review", "agents batch-processing denials"]
  },
  {
    "id": "F13",
    "kind": "predicted",
    "type": "error-prone entry",
    "where": "Authorization detail dialog: Appeal button next to Close",
    "what": "Appeal sits directly beside Close in a dialog that automation can only reach by coordinates; an unintended appeal could be filed to the insurer.",
    "evidence": "Buttons at roughly x=1023 (Appeal) and x=1108 (Close) on the same row, with no accessible refs.",
    "cost": "A possibly irreversible outward-facing submission.",
    "also_hits": ["automation agents", "touch or low-precision pointer users"]
  },
  {
    "id": "F14",
    "kind": "predicted",
    "type": "cross-role mismatch",
    "where": "Billing role chart access",
    "what": "Billing is expected to judge whether an appeal is supported but cannot see notes, orders or ED documentation, and no in-context request to a physician or utilisation reviewer is offered from the authorization.",
    "evidence": "Chart tabs are limited to Summary, Encounters, Coverage and Messages; the Notes link redirects; Add Order and Add Dx are disabled.",
    "cost": "Appeal decisions made on partial evidence, or delayed pending out-of-band clinician input.",
    "also_hits": ["physician", "coder", "payer peer-to-peer"]
  },
  {
    "id": "F15",
    "kind": "predicted",
    "type": "stale information",
    "where": "Stay dialog (Billing > Stays)",
    "what": "The Stay dialog opens pre-filled as an editable form with 'Save the status' as the primary button; a careless save could overwrite the physician-order status with the default 'Outpatient' for a finished stay.",
    "evidence": "Dialog 'Stay of Patient N931731' with Status dropdown 'Outpatient', empty expected midnights and a primary 'Save the status' button.",
    "cost": "Corrupted patient status feeding claims and two-midnight logic.",
    "also_hits": ["coder", "claims", "audits"]
  }
]
```