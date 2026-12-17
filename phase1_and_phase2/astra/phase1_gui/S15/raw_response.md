```json:answer
{
  "patient": "N931656",
  "active_plan": "Plan 1 (Medicare Advantage), Insurer 1",
  "coverage_verified_as_of": "2026-12-15",
  "policy_reviewed": "Inpatient admission precertification (SIM-INPT-PRECERT, simulated policy)",
  "elective_inpatient_admission": "Yes. Precertification must be obtained before admission.",
  "emergency_admission": "Precertification is not required for admission through the emergency department for an emergency medical condition.",
  "gui_actions": "Signed in as Billing specialist, searched EHR by MRN, verified active insurance in the chart, and opened the inpatient policy under Billing > Set-up. No changes were saved or submitted."
}
```

```json:friction
[
  {
    "id": "E1",
    "kind": "experienced",
    "type": "fragmented information",
    "where": "EHR chart and Billing > Set-up",
    "what": "Coverage and admission criteria were on separate screens.",
    "evidence": "The chart identified Plan 1. Its Set-up row listed INPT-ADMIT, and the separate medical policy contained the criteria for that code.",
    "cost": "Three clicks after verifying coverage to open Billing, Set-up, and the policy.",
    "also_hits": ["Billing specialists reviewing prior authorization"]
  },
  {
    "id": "E2",
    "kind": "experienced",
    "type": "conflicting evidence",
    "where": "Billing > Set-up > Medical policies",
    "what": "The displayed policy versions disagreed.",
    "evidence": "The inpatient policy row showed version 1. Its opened Policy textbox showed version 2.",
    "cost": "One unresolved version discrepancy.",
    "also_hits": ["Policy reviewers", "Auditors"]
  },
  {
    "id": "E3",
    "kind": "experienced",
    "type": "poor representation",
    "where": "Inpatient admission precertification policy detail",
    "what": "The admission rules appeared inside a JSON textbox.",
    "evidence": "The elective rule and emergency exception appeared as separate criteria among code and evidence fields.",
    "cost": "One policy object read to extract two criteria.",
    "also_hits": ["Billing specialists", "Utilization reviewers"]
  },
  {
    "id": "P1",
    "kind": "predicted",
    "type": "error-prone entry",
    "where": "Billing > Set-up plan table",
    "what": "A reviewer could overlook which admission code applies during a future lookup.",
    "evidence": "The Plan 1 row displayed INPT-ADMIT among ten comma-separated codes, including LTCH-ADMIT.",
    "cost": "Potential incorrect policy selection and repeat lookup.",
    "also_hits": ["Billing specialists reviewing different admission types"]
  }
]
```