```json:answer
{
  "patient": "N931688",
  "admission": {"from": "2137-06-19", "through": "2137-06-22"},
  "completed_administrations": {
    "Insulin - Regular": 8,
    "Insulin - Humalog": 6,
    "Insulin - Glargine": 3,
    "Heparin Sodium (Prophylaxis)": 5
  },
  "allergies": "Allergies not recorded",
  "most_recent_creatinine": {"value": 1.1, "unit": "mg/dL", "recorded_at": "2141-04-24 13:45"},
  "gui_actions": "Signed in as Pharmacist, opened the EHR chart by exact MRN, checked the allergy banner and creatinine result detail, and counted completed administration entries across the admission dates. No chart changes were made."
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "fragmented information",
    "where": "EHR chart, MAR",
    "what": "The MAR opened to the current shift. Historical doses were under Chart Review → Administrations.",
    "evidence": "The MAR displayed 2026-12-15 21:00 to 2026-12-16 09:00 and “No active medication orders.”",
    "cost": "One extra MAR click and screen review.",
    "also_hits": ["Pharmacists", "Nurses reviewing prior admissions"]
  },
  {
    "id": "F2",
    "kind": "experienced",
    "type": "repetitive actions",
    "where": "Chart Review → Administrations",
    "what": "Older entries required repeated loading.",
    "evidence": "The initial status read “Showing 50 of 289. Not all records are loaded.” The first rows were from 2140.",
    "cost": "Five Load more clicks to review the full list.",
    "also_hits": ["Longitudinal chart reviewers"]
  },
  {
    "id": "F3",
    "kind": "experienced",
    "type": "manual calculation",
    "where": "Chart Review → Administrations",
    "what": "The table listed individual events without per-drug admission totals.",
    "evidence": "The four target medications occupied 22 completed rows across the four admission dates.",
    "cost": "One date-range review and four separate tallies.",
    "also_hits": ["Pharmacists", "Medication safety auditors"]
  },
  {
    "id": "F4",
    "kind": "predicted",
    "type": "poor representation",
    "where": "Administrations, regular insulin dose descriptions",
    "what": "Excess decimal precision could complicate future dose-quantity reviews.",
    "evidence": "A June 20 entry displayed “2.0000001043081284 units completed.”",
    "cost": "A reviewer summing units may need to verify the intended precision.",
    "also_hits": ["Pharmacists reconciling insulin quantities"]
  }
]
```