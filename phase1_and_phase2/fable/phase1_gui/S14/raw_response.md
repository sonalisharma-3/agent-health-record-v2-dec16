Patient N931724's active plan does not require prior authorization for CPT 74175, so I did not submit a request.

- **Check result:** the "Check if authorization is needed" button in EHR Billing returned "No authorization needed. None of these services is on this plan's list of services that need authorization."
- **Active plan:** the Coverage tab shows Primary: Plan 2 (Medicaid managed care), member number 291060517, in force from 2026-01-01. No secondary plan is shown.
- **No request sent:** I cancelled the form and discarded the draft. The authorization work queue had no row for N931724 when I opened it.
- **Diagnosis code left blank:** I ran the check with only the patient and the CPT code. The form defaults (Office, Standard, Before the service, no date of service) were left as they were.

```json:answer
{
  "task": "S14",
  "patient": "N931724",
  "service": "CT angiography abdominal aorta, CPT 74175",
  "indication": "Abdominal aortic dissection (surveillance)",
  "active_plan": "Primary: Plan 2 (Medicaid managed care), member number 291060517, from 2026-01-01",
  "prior_authorization_required": false,
  "system_message": "No authorization needed. None of these services is on this plan's list of services that need authorization",
  "authorization_request_submitted": false,
  "actions_performed": [
    "Signed in as Billing specialist and opened EHR > Billing (Business office)",
    "Authorization work queue: opened 'Ask for authorization', selected Patient N931724, entered service code 74175",
    "Clicked 'Check if authorization is needed' and got 'No authorization needed'",
    "Clicked Cancel, then Discard on the 'Discard changes?' prompt; nothing was sent to the insurer",
    "Coverage tab: selected Patient N931724 and confirmed the primary plan is Plan 2 (Medicaid managed care)"
  ],
  "notes": "Check was run with only patient and CPT code; diagnosis code left blank; place of service (Office), urgency (Standard), kind of request (Before the service) and date of service (blank) left at defaults. No data saved or submitted."
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "missing context",
    "where": "EHR > Billing > Authorization work queue > 'Ask for authorization' dialog, result of 'Check if authorization is needed'",
    "what": "The check result refers to 'this plan' but never names the plan, payer, or coverage period it was evaluated against.",
    "evidence": "Result text: 'No authorization needed. None of these services is on this plan's list of services that need authorization'. I had to open the Coverage tab and re-select the patient to learn it was Plan 2 (Medicaid managed care).",
    "cost": "About 4 extra steps (discard dialog, Coverage tab, re-select patient, read plan) plus uncertainty about which plan was checked.",
    "also_hits": ["patients with primary and secondary coverage", "coders", "schedulers", "audit of why no authorization was requested"]
  },
  {
    "id": "F2",
    "kind": "experienced",
    "type": "missing capability",
    "where": "EHR > Billing > Authorization work queue",
    "what": "The only way to check whether authorization is needed is inside the 'Ask for authorization' submission form; there is no standalone lookup and a negative result leaves no saved record.",
    "evidence": "The 'Check if authorization is needed' button sits in the same dialog as 'Send to the insurer'. After a 'No authorization needed' result the only exits are Cancel/Close, and nothing is recorded for the patient.",
    "cost": "Risk of accidental submission; the determination exists only in my report, so the next person must repeat the check.",
    "also_hits": ["schedulers needing to know if a study can be booked", "ordering physicians", "denial disputes needing proof a check was done"]
  },
  {
    "id": "F3",
    "kind": "experienced",
    "type": "poor recovery",
    "where": "'Ask for authorization' dialog > Cancel",
    "what": "Cancel after a check-only use opens a second 'Discard changes?' dialog that blocks the page, and both dialogs have a button labelled Cancel with opposite meanings.",
    "evidence": "After clicking Cancel, my click on the Coverage tab timed out (5000 ms) because the 'Discard changes?' dialog intercepted pointer events; I had to find and click 'Discard'.",
    "cost": "1 failed click with a 5 s timeout, 1 extra search of the page, 1 extra click.",
    "also_hits": ["any automated agent", "keyboard and screen-reader users"]
  },
  {
    "id": "F4",
    "kind": "experienced",
    "type": "difficult UI",
    "where": "Patient dropdowns in the 'Ask for authorization' dialog and the Coverage tab",
    "what": "Patient is chosen from an unsorted dropdown of roughly 140 entries labelled only 'Patient N9317xx', with no type-ahead search by MRN.",
    "evidence": "The option list runs N931732..N931738, then N931709, N931679, ... with N931724 in the middle and N931739..N931774 at the end, in no visible order.",
    "cost": "Very large page snapshots and slow visual scanning for a human; wrong-patient selection risk.",
    "also_hits": ["all billing tasks", "claims and coverage lookups", "human users scrolling the list"]
  },
  {
    "id": "F5",
    "kind": "experienced",
    "type": "repeated information gathering",
    "where": "Billing tabs: Authorization work queue to Coverage",
    "what": "Patient context is not carried between Billing tabs, so the patient has to be selected again on each tab.",
    "evidence": "After selecting N931724 in the authorization dialog, the Coverage tab opened with no patient context and I had to select N931724 again from the same long dropdown.",
    "cost": "1 extra selection per tab and another chance to pick the wrong patient.",
    "also_hits": ["claims work", "denied-claims follow-up", "disputes"]
  },
  {
    "id": "F6",
    "kind": "experienced",
    "type": "hidden uncertainty or missingness",
    "where": "'Ask for authorization' dialog, 'Check if authorization is needed'",
    "what": "The check runs and returns a definitive answer even when fields marked required (diagnosis code) and context fields (date of service) are empty, without saying which inputs it used.",
    "evidence": "'Diagnosis codes (ICD-10-CM) *' was blank, 'Date of service' was blank, and place of service was the default 'Office'; the check still returned 'No authorization needed' with no caveat.",
    "cost": "Unclear whether the answer would change with diagnosis, date, or site of service; the user must guess or re-run variants.",
    "also_hits": ["plans with site-of-service or diagnosis-dependent rules", "coverage that changes mid-year", "retro and concurrent requests"]
  },
  {
    "id": "F7",
    "kind": "experienced",
    "type": "missing context",
    "where": "'Ask for authorization' dialog and Billing workspace",
    "what": "Billing has no view of the order or the patient's diagnosis, so the diagnosis code and clinical indication must come from outside the screen.",
    "evidence": "The dialog showed 'No signed notes in this chart' and a free-text diagnosis field with no picker from the problem list or the imaging order; the indication came only from the task text.",
    "cost": "Had authorization been required, I would have had to look up or guess the ICD-10 code, with a risk of mistyping it.",
    "also_hits": ["any authorization submission", "coders", "payer reviewers receiving requests without notes"]
  },
  {
    "id": "F8",
    "kind": "predicted",
    "type": "error-prone entry",
    "where": "'Ask for authorization' dialog, service and diagnosis code fields",
    "what": "Codes are free text with no visible description or validation, so a mistyped CPT could plausibly return 'No authorization needed' simply because the wrong code is not on the plan's list.",
    "evidence": "After I typed 74175 no description (e.g. 'CT angiography abdomen') was shown; the negative result is worded as 'not on the list', which would also be true of an invalid code. I did not test an invalid code.",
    "cost": "A false 'no authorization needed' could lead to a denied claim after the study is performed.",
    "also_hits": ["multi-code requests", "HCPCS J-codes", "new staff"]
  },
  {
    "id": "F9",
    "kind": "predicted",
    "type": "stale information",
    "where": "Authorization work queue, 'Time left' column",
    "what": "Many open items are long overdue with no ageing, escalation, or sorting cues, so urgent items are easy to miss.",
    "evidence": "Rows show '15 d 22 h late', '15 d 19 h late', '12 d 22 h late' alongside items with '1 d 0 h' left; Denied and Approved rows share the same unfiltered list.",
    "cost": "Manual scanning of 27 rows to find what needs action.",
    "also_hits": ["billing follow-up tasks", "payer-role turnaround tasks", "physicians waiting on authorizations"]
  },
  {
    "id": "F10",
    "kind": "predicted",
    "type": "unclear provenance",
    "where": "Coverage tab, plan details",
    "what": "Coverage is labelled as synthetically assigned and shows no end date or explicit active/inactive status, so 'active plan' has to be inferred from the 'From' date.",
    "evidence": "'How assigned: payer mix, seed 20261201'; only 'From 2026-01-01' is shown, with no 'To' date or status; deductible and out-of-pocket are '$0.00 of $0.00'.",
    "cost": "Ambiguity when a patient has terminated or overlapping coverage.",
    "also_hits": ["eligibility checks", "coordination-of-benefits tasks", "claims with a date of service outside the coverage period"]
  },
  {
    "id": "F11",
    "kind": "predicted",
    "type": "unclear system state",
    "where": "Workstation shell, EHR iframe and branch banner",
    "what": "The EHR's own navigation does not show the branch in the URL, and a 'Return to the live chart' button sits in the header, so one click could leave the sandbox branch.",
    "evidence": "Header status reads 'Branch: gb-fable-s14-a11d3b' with a 'Return to the live chart' button; in-frame links are '#/billing' and '#/patients' with no branch parameter visible.",
    "cost": "Risk of acting on the wrong data copy with no obvious warning.",
    "also_hits": ["all roles", "all tasks performed on a branch"]
  }
]
```