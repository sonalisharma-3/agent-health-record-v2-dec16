### Task S15 Summary

- **Patient N931656 Active Insurance Plan (EHR):** **Plan 1 (Medicare Advantage)** (Insurer 1), Member Number `514111106`, effective from `2026-01-01` (Deductible: `$0.00` of `$500.00` met; Out-of-pocket: `$0.00` of `$5,500.00` met; no active authorizations, claims, or estimates on file).
- **Plan Authorization Requirement (`Billing > Set-up > Plans`):** `Plan 1 (Medicare Advantage)` explicitly requires authorization for **`INPT-ADMIT`** (alongside `J0885, J0881, S2152, 71275, 1364430, LTCH-ADMIT, 71250, 71260, 72148`; regulatory deadlines from `42 CFR 422.568, 422.572, 422.582, 422.590; CMS-0057-F`).
- **Inpatient Admission Precertification Policy (`Billing > Set-up > Medical policies` → `SIM-INPT-PRECERT`, Version 1 confirmed, applies to `INPT-ADMIT`):**
  - **Elective inpatient admission:** **Yes — precertification is required** before an elective admission (`"Precertification obtained before an elective admission"`).
  - **Emergency inpatient admission:** **Exempt — no precertification is needed** (`"EXCEPTION: admission through the emergency department for an emergency medical condition (no precertification needed)"`).

```json:answer
{
  "task_id": "S15",
  "patient_mrn": "N931656",
  "role": "Billing specialist",
  "active_insurance_plan": {
    "plan_name": "Plan 1 (Medicare Advantage)",
    "insurer": "Insurer 1",
    "member_number": "514111106",
    "effective_from": "2026-01-01",
    "deductible_met": "$0.00 of $500.00",
    "out_of_pocket_met": "$0.00 of $5,500.00",
    "plan_requires_auth_for_inpt_admit": true,
    "needs_authorization_codes": [
      "J0885",
      "J0881",
      "S2152",
      "71275",
      "1364430",
      "LTCH-ADMIT",
      "71250",
      "71260",
      "INPT-ADMIT",
      "72148"
    ],
    "regulatory_deadlines_source": "42 CFR 422.568, 422.572, 422.582, 422.590; CMS-0057-F"
  },
  "inpatient_precertification_policy": {
    "policy_id": "SIM-INPT-PRECERT",
    "policy_title": "Inpatient admission precertification (SIMULATED policy)",
    "confirmed_version_in_table": "1",
    "applies_to_code": "INPT-ADMIT",
    "required_documents": [],
    "elective_inpatient_admission_requires_precertification": true,
    "elective_criterion": "Precertification obtained before an elective admission",
    "emergency_admission_handling": "Exempt from precertification: admission through the emergency department for an emergency medical condition requires no precertification.",
    "emergency_criterion": "EXCEPTION: admission through the emergency department for an emergency medical condition (no precertification needed)"
  },
  "gui_actions_performed": [
    "Signed in as Billing specialist on ?branch=gb-neon-s15-9fb351 and opened EHR.",
    "Opened Billing > Coverage, selected Patient N931656, and verified Primary: Plan 1 (Medicare Advantage).",
    "Clicked Check eligibility (blocked by role permission error for Billing specialist).",
    "Opened Billing > Set-up, verified Plan 1 (Medicare Advantage) lists INPT-ADMIT under Needs authorization, opened 'Inpatient admission precertification (SIMULATED policy)' to read its criteria, and clicked Cancel without saving a new version.",
    "Searched N931656 in EHR quick search, opened Patient N931656's chart (Summary and Coverage tabs), and cross-checked primary coverage and existing authorizations/claims (none)."
  ]
}
```

```json:friction
[
  {
    "id": "F-EXP-1",
    "kind": "experienced",
    "type": "cross-role mismatch",
    "where": "EHR > Billing > Coverage > Check eligibility button",
    "what": "Clicking 'Check eligibility' while signed in as Billing specialist fails with a role-restriction error stating that only administrator, physician, nurse, or coder can perform this action.",
    "evidence": "After selecting Patient N931656 and clicking 'Check eligibility' (data-testid='coverage-eligibility'), the status banner returned: 'This is done by: administrator, physician, nurse, coder' and logged a console error.",
    "cost": "1 wasted click and inability to verify live eligibility status as a Billing specialist; button was enabled despite being unauthorized.",
    "also_hits": [
      "Billing specialist",
      "Scheduler",
      "Insurance Payer"
    ]
  },
  {
    "id": "F-EXP-2",
    "kind": "experienced",
    "type": "poor representation",
    "where": "EHR > Billing > Set-up > Medical policies > 'Inpatient admission precertification (SIMULATED policy)' modal",
    "what": "There is no read-only policy viewer; clicking a policy row opens an editable 'Confirm a policy' dialog containing raw JSON in a textarea with version pre-incremented to '2' (vs. Version '1' in the table) and a 'Confirm' button that creates a new confirmed version.",
    "evidence": "Clicking row 'SIM-INPT-PRECERT--v1-1' opened dialog 'Confirm a policy' with prompt 'Check the criteria against the source, correct them, and confirm. It becomes a new confirmed version.' and raw JSON in textbox 'Policy'. Had to click Cancel to avoid mutating policy state.",
    "cost": "Extra cognitive effort to parse raw JSON criteria and risk of accidentally confirming a new policy version during a read-only review.",
    "also_hits": [
      "Billing specialist",
      "Physician",
      "Coder",
      "Insurance Payer",
      "Administrator"
    ]
  },
  {
    "id": "F-EXP-3",
    "kind": "experienced",
    "type": "difficult UI",
    "where": "EHR > Billing > Coverage > Patient dropdown (data-testid='coverage-patient')",
    "what": "The Patient selector is a flat, unsorted <select> dropdown of ~143 patients with no search or filter input.",
    "evidence": "Options began with Patient N931732, N931733, ..., N931709, N931679, with Patient N931656 buried at option #58 out of 143.",
    "cost": "High scanning effort for humans to locate a specific MRN in an unsorted 143-item dropdown (or extra navigation to leave Billing and use global search).",
    "also_hits": [
      "Billing specialist",
      "Coder",
      "Administrator"
    ]
  },
  {
    "id": "F-EXP-4",
    "kind": "experienced",
    "type": "fragmented information",
    "where": "EHR > Billing > Set-up > Plans table and Medical policies table",
    "what": "Plan authorization codes and medical policies are not cross-linked: the Plans table shows bare codes ('INPT-ADMIT', '71250', etc.) with no labels or links, while the Medical policies table omits the 'appliesTo' code and applicable plans from its columns.",
    "evidence": "Plan 1 listed 'INPT-ADMIT' as plain text in 'Needs authorization', and the Medical policies table only showed Policy title, Version, Source, and Usable; confirming the mapping required opening the policy's raw JSON to read 'appliesTo: [{ code: INPT-ADMIT }]'.",
    "cost": "Manual cross-referencing across two tables and raw JSON to verify which policy governs which plan and service code.",
    "also_hits": [
      "Billing specialist",
      "Physician",
      "Coder",
      "Insurance Payer"
    ]
  },
  {
    "id": "F-EXP-5",
    "kind": "experienced",
    "type": "unclear system state",
    "where": "EHR top bar > Quick search ('Find patient by family name or MRN')",
    "what": "Typing an MRN into the quick search box shows no autocomplete dropdown, search button, or hint that pressing Enter navigates to the Patients directory.",
    "evidence": "After typing 'N931656' into searchbox 'Find patient by family name or MRN' (data-testid='quick-search'), the UI showed no live results until Enter was explicitly pressed.",
    "cost": "1 extra observation/keystroke cycle to discover that Enter submits the search.",
    "also_hits": [
      "All EHR roles"
    ]
  },
  {
    "id": "F-PRED-1",
    "kind": "predicted",
    "type": "error-prone entry",
    "where": "EHR > Billing > Coverage action toolbar",
    "what": "A bulk mutating action ('Give every patient coverage from the payer mix') sits immediately adjacent to single-patient actions ('Check eligibility', 'Set this patient's plan', 'Make an estimate') with no visual separation or danger styling.",
    "evidence": "All four buttons appear inline in the same row directly next to the single-patient selector.",
    "cost": "High risk of accidentally overwriting coverage assignments for all 143+ patients during routine single-patient coverage checks.",
    "also_hits": [
      "Billing specialist",
      "Administrator"
    ]
  },
  {
    "id": "F-PRED-2",
    "kind": "predicted",
    "type": "missing context",
    "where": "EHR > Billing > Set-up > Reference data loaded",
    "what": "All 13 payer reference code/pricing tables (ICD-10-CM, HCPCS Level II, NCCI edits, MS-DRG weights, OPPS, CARC/RARC, NPI registry, etc.) are unloaded.",
    "evidence": "Table displays 'Nothing loaded. Run: npm run import -- --payer-reference <folder>' followed by the list of 13 unloaded datasets.",
    "cost": "Will block or degrade coding validation, fee estimation, NCCI edit checks, and denial-reason interpretation in downstream billing/coding workflows.",
    "also_hits": [
      "Billing specialist",
      "Coder",
      "Insurance Payer"
    ]
  },
  {
    "id": "F-PRED-3",
    "kind": "predicted",
    "type": "conflicting evidence",
    "where": "EHR > Patient Chart (N931656) > Summary and Coverage tabs",
    "what": "Date-shifted clinical records (DOB 2061-01-30, encounters on 2120-01-30) conflict with current-year insurance effective dates (From 2026-01-01) and system clock (2026-12-15).",
    "evidence": "Chart Summary shows Born '2061-01-30 (59 y)' and Recent encounters '2120-01-30 · ACUTE/EMER', whereas Chart Coverage shows 'From: 2026-01-01' and Overview shows 'Current as of 2026-12-15 23:03'.",
    "cost": "Confuses date-of-service eligibility verification, timely-filing calculations, and authorization date alignment across clinical and billing views.",
    "also_hits": [
      "Billing specialist",
      "Coder",
      "Insurance Payer",
      "Physician"
    ]
  },
  {
    "id": "F-PRED-4",
    "kind": "predicted",
    "type": "fragmented information",
    "where": "EHR > Patient Chart > Coverage tab and left patient banner",
    "what": "The patient's active plan ('Plan 1 (Medicare Advantage)') is rendered as static text with no link to its authorization requirements or applicable medical policies.",
    "evidence": "Both the left sidebar ('Primary coverage: Plan 1 (Medicare Advantage)') and Chart > Coverage heading are non-interactive text.",
    "cost": "Forces users to leave the patient chart and navigate to Billing > Set-up every time they need to verify prior-authorization rules for a patient's plan.",
    "also_hits": [
      "Physician",
      "Nurse",
      "Billing specialist",
      "Scheduler"
    ]
  }
]
```
