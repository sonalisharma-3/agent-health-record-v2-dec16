Patient N931656's active plan is **Plan 1 (Medicare Advantage)**, and under that plan an elective inpatient admission does require precertification, while emergency admissions are exempt.

- **Coverage:** Billing > Coverage shows Plan 1 (Medicare Advantage) as primary, member number 514111106, effective from 2026-01-01. Deductible met is $0.00 of $500.00 and out-of-pocket so far is $0.00 of $5,500.00. The insurer is Insurer 1.
- **Plan set-up:** Billing > Set-up lists `INPT-ADMIT` in Plan 1's "Needs authorization" column.
- **Elective admissions:** The "Inpatient admission precertification (SIMULATED policy)" criterion reads "Precertification obtained before an elective admission".
- **Emergency admissions:** The same policy carries an exception: "admission through the emergency department for an emergency medical condition (no precertification needed)".

The policy is labelled as simulated for the TDD study, not a real insurer's policy. I saved nothing: the policy opened in an edit dialog ("Confirm a policy"), which I cancelled.

```json:answer
{
  "patient": "N931656",
  "active_plan": {
    "name": "Plan 1 (Medicare Advantage)",
    "rank": "Primary",
    "insurer": "Insurer 1",
    "member_number": "514111106",
    "effective_from": "2026-01-01",
    "deductible": "$0.00 met of $500.00",
    "out_of_pocket": "$0.00 of $5,500.00",
    "how_assigned": "payer mix, seed 20261201"
  },
  "plan_setup": {
    "needs_authorization_codes": ["J0885", "J0881", "S2152", "71275", "1364430", "LTCH-ADMIT", "71250", "71260", "INPT-ADMIT", "72148"],
    "inpatient_admission_code_on_list": "INPT-ADMIT",
    "deadlines_from": "42 CFR 422.568, 422.572, 422.582, 422.590; CMS-0057-F"
  },
  "policy_reviewed": {
    "title": "Inpatient admission precertification (SIMULATED policy)",
    "id": "SIM-INPT-PRECERT",
    "listed_version": "1",
    "status": "Confirmed",
    "source": "SIMULATED for the TDD study",
    "applies_to": "INPT-ADMIT (local)",
    "required_documents": [],
    "criteria": [
      {"id": "emergency", "exception": true, "text": "EXCEPTION: admission through the emergency department for an emergency medical condition (no precertification needed)"},
      {"id": "precert", "text": "Precertification obtained before an elective admission"}
    ]
  },
  "elective_inpatient_admission_requires_precertification": true,
  "emergency_admissions": "Exempt: admission through the emergency department for an emergency medical condition is a policy exception and needs no precertification.",
  "conclusion": "Under Plan 1 (Medicare Advantage), an elective inpatient admission (INPT-ADMIT) requires precertification obtained before the admission; emergency admissions via the ED for an emergency medical condition do not.",
  "gui_actions": [
    "Signed in as Billing specialist and opened EHR (landed on Billing / Business office)",
    "Coverage tab: selected Patient N931656 and read the primary plan",
    "Set-up tab: read the Plans table and Medical policies table",
    "Clicked the 'Inpatient admission precertification (SIMULATED policy)' row, read the criteria in the 'Confirm a policy' dialog, then pressed Cancel"
  ],
  "data_modified": false
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "poor representation",
    "where": "EHR > Billing > Set-up > Medical policies > row click > 'Confirm a policy' dialog",
    "what": "Policy criteria are only viewable as raw JSON inside a single editable textbox; there is no readable rendering of criteria or exceptions.",
    "evidence": "Textbox 'Policy' contained {\"id\":\"SIM-INPT-PRECERT\", ... \"criteria\":[{\"id\":\"emergency\", ... \"exception\":true}, {\"id\":\"precert\", ...}]}; the emergency exception is signalled only by an \"exception\": true flag and an 'EXCEPTION:' text prefix.",
    "cost": "About 1 extra step to parse JSON by eye; risk of misreading which criterion is the exception.",
    "also_hits": ["physician", "coder", "insurance payer", "human billing staff unfamiliar with JSON"]
  },
  {
    "id": "F2",
    "kind": "experienced",
    "type": "error-prone entry",
    "where": "EHR > Billing > Set-up > Medical policies row click",
    "what": "There is no read-only view of a policy: clicking a row to read it opens an edit dialog titled 'Confirm a policy' whose stated purpose is to create a new confirmed version.",
    "evidence": "Dialog text: 'Check the criteria against the source, correct them, and confirm. It becomes a new confirmed version.' The JSON was pre-filled with version \"2\" while the table lists version 1. I had to press Cancel to avoid changing anything.",
    "cost": "1 extra click (Cancel); risk of accidentally creating a new policy version during a read-only review.",
    "also_hits": ["any review-only task on policies", "auditors", "agents told not to modify data"]
  },
  {
    "id": "F3",
    "kind": "experienced",
    "type": "fragmented information",
    "where": "EHR > Billing > Coverage vs Set-up (Plans table vs Medical policies table)",
    "what": "The patient's plan, the plan's 'Needs authorization' code list, and the policy governing each code sit in three separate places with no links between them.",
    "evidence": "Coverage shows 'Primary: Plan 1 (Medicare Advantage)'; Set-up Plans row lists 'INPT-ADMIT' among 10 bare codes; the matching policy has to be found by title in the Medical policies table, which has no plan column.",
    "cost": "2 tab switches plus 1 row click, and manual matching of plan to code to policy (about 4 steps).",
    "also_hits": ["authorization requests", "denial appeals", "scheduler pre-admission checks"]
  },
  {
    "id": "F4",
    "kind": "experienced",
    "type": "unclear provenance",
    "where": "EHR > Billing > Set-up > Medical policies",
    "what": "Policies are not attributed to a plan or insurer, so it is unclear whether the inpatient precertification policy is specific to Plan 1 or applies to every plan that lists INPT-ADMIT. The source is 'SIMULATED for the TDD study' with no source document.",
    "evidence": "Medical policies columns are Policy / Version / Source / Usable only; the policy JSON 'appliesTo' names only code INPT-ADMIT (local), not a plan.",
    "cost": "The policy-to-plan link is inferred through the code list, not stated; the answer cannot be checked against a source document.",
    "also_hits": ["payer role", "appeals", "compliance review"]
  },
  {
    "id": "F5",
    "kind": "experienced",
    "type": "difficult UI",
    "where": "EHR > Billing > Coverage > Patient combobox",
    "what": "The patient selector is an unsorted, unsearchable dropdown of about 140 anonymised MRNs; it defaults to a different patient and does not carry over from the global patient search.",
    "evidence": "Combobox defaulted to 'Patient N931732'; options run N931732–N931738, then a shuffled set (N931709, N931679, ...), then N931739–N931774. N931656 was roughly the 58th option.",
    "cost": "Manual scan of a long list; risk of reading the default (wrong) patient's coverage — N931732 showed Plan 5, not Plan 1.",
    "also_hits": ["every coverage or eligibility task", "estimate creation", "human users without type-ahead"]
  },
  {
    "id": "F6",
    "kind": "experienced",
    "type": "unclear system state",
    "where": "EHR > Billing > Set-up > Medical policies row click",
    "what": "The policy dialog renders outside the main content region, so a scoped snapshot of the policies section showed no change after the click.",
    "evidence": "A snapshot of the Medical policies section after the click was identical to before; the dialog 'Confirm a policy' was only found by a whole-page search.",
    "cost": "1 wasted snapshot plus 1 extra search.",
    "also_hits": ["automation agents", "screen-reader users"]
  },
  {
    "id": "F7",
    "kind": "experienced",
    "type": "missing context",
    "where": "EHR > Billing > Set-up > Plans table, 'Needs authorization' column",
    "what": "Authorization requirements are shown as bare codes with no descriptions, mixing CPT/HCPCS-style codes with local codes.",
    "evidence": "Plan 1 cell: 'J0885, J0881, S2152, 71275, 1364430, LTCH-ADMIT, 71250, 71260, INPT-ADMIT, 72148'.",
    "cost": "The reader has to know or guess that INPT-ADMIT means inpatient admission; other codes (e.g. 1364430) cannot be decoded on this screen.",
    "also_hits": ["authorization queue triage", "physician ordering", "scheduler"]
  },
  {
    "id": "F8",
    "kind": "predicted",
    "type": "hidden uncertainty or missingness",
    "where": "EHR > Billing > Coverage card",
    "what": "The coverage card shows a 'From' date but no end date or explicit active/terminated status, and only a Primary plan heading, so 'active' has to be assumed.",
    "evidence": "Card fields: Member number, Patient, From 2026-01-01, Deductible met, Out-of-pocket so far, How assigned. No 'To' or status field; 'Check eligibility' is a separate button I did not need to press.",
    "cost": "Risk of treating lapsed coverage as active on tasks where the date of service matters.",
    "also_hits": ["claims submission", "eligibility checks", "retro-authorization"]
  },
  {
    "id": "F9",
    "kind": "predicted",
    "type": "poor recovery",
    "where": "EHR > Billing > Coverage toolbar",
    "what": "A bulk action 'Give every patient coverage from the payer mix' sits next to per-patient actions and could reassign all patients' plans with one misclick.",
    "evidence": "Buttons in one row: 'Check eligibility', 'Set this patient's plan', 'Make an estimate', 'Give every patient coverage from the payer mix'. Not clicked, so whether it asks for confirmation is unknown.",
    "cost": "Potential mass overwrite of coverage data across about 140 patients.",
    "also_hits": ["all billing tasks", "payer role", "any agent clicking adjacent buttons"]
  },
  {
    "id": "F10",
    "kind": "predicted",
    "type": "hidden temporal relationships",
    "where": "EHR > Billing > Set-up > Medical policies",
    "what": "The policy table shows only a version number, with no effective dates or version history, so it is not possible to tell which version governed an admission on a past date.",
    "evidence": "Columns are Policy / Version / Source / Usable; the edit dialog pre-increments to version \"2\" with no date fields.",
    "cost": "Denial and appeal work may apply the wrong policy version to a historical admission.",
    "also_hits": ["denied claims", "disputes", "audits"]
  },
  {
    "id": "F11",
    "kind": "predicted",
    "type": "missing capability",
    "where": "EHR > Billing > Set-up > Reference data loaded",
    "what": "No reference code sets are loaded, so code lookups, edits and pricing that depend on them will likely be unavailable or empty.",
    "evidence": "'Nothing loaded. Run: npm run import -- --payer-reference <folder>' and 'Not loaded yet: ICD-10-CM, HCPCS Level II, NCCI ..., MS-DRG weights, ...'. The fix is a command-line instruction that a GUI user cannot run.",
    "cost": "Blocks or degrades coding, estimate and claim-edit tasks.",
    "also_hits": ["coder", "claims", "estimates", "audits"]
  },
  {
    "id": "F12",
    "kind": "predicted",
    "type": "stale information",
    "where": "EHR > Billing > Authorization work queue",
    "what": "Many authorization rows are far past deadline, and several plain inpatient admissions on Plan 1 are shown as Denied, which may hide current priorities and conflicts with the simple reading of the policy without the emergency/elective context shown.",
    "evidence": "Rows such as 'Patient N931639 ... 15 d 22 h late'; about 10 'INPT-ADMIT / Plan 1 (Medicare Advantage) / Denied' rows, with no column showing whether the admission was elective or emergency.",
    "cost": "Extra drill-down per row to learn why an admission was denied; hard to triage.",
    "also_hits": ["denied claims", "disputes", "physician peer-to-peer"]
  }
]
```