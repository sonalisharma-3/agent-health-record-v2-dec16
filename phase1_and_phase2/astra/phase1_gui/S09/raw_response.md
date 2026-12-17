```json:answer
{
  "patient": "N931656",
  "hydromorphone_dilaudid": {
    "administered": true,
    "explicitly_named_completed_doses": 2,
    "doses_mg": [0.3, 0.2],
    "count_including_apparent_code_match": 3,
    "additional_record": "One completed HYDR2 2 mg entry is consistent with the charted 2 mg Dilaudid tablet. The administration row displays only the code."
  },
  "prophylactic_heparin": {
    "administered": true,
    "explicitly_labeled_prophylaxis_doses": 1,
    "count_including_apparent_code_matches": 6,
    "additional_records": "Five completed HEPA5I 5000 UNIT entries are consistent with the charted heparin order. Those rows do not explicitly label the indication."
  },
  "actions": ["Signed in as Nurse and opened the patient’s EHR by exact MRN.", "Checked the shift MAR, reviewed medication orders, and loaded all 77 historical administration records. Chart review was read-only."]
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "fragmented information",
    "where": "EHR → MAR",
    "what": "The shift MAR did not show prior administrations.",
    "evidence": "Current shift showed 'No active medication orders'. Historical records were under Go to Meds → Administrations.",
    "cost": "Two additional navigation clicks.",
    "also_hits": ["Nurses reviewing prior admissions"]
  },
  {
    "id": "F2",
    "kind": "experienced",
    "type": "unclear system state",
    "where": "Chart Review → Administrations",
    "what": "The filter count and loaded row count differed.",
    "evidence": "The screen showed '77 of 77' alongside 'Showing 50 of 77'. The explicitly named Dilaudid and prophylactic heparin records appeared after Load more.",
    "cost": "One additional click to inspect the remaining 27 records.",
    "also_hits": ["Historical chart reviewers"]
  },
  {
    "id": "F3",
    "kind": "experienced",
    "type": "manual comparison",
    "where": "Medication orders and historical Administrations",
    "what": "Medication names differed between orders and administration rows.",
    "evidence": "The orders named Dilaudid and heparin. Administration rows mixed full names with HYDR2 and HEPA5I.",
    "cost": "Six abbreviated rows required comparison with medication orders to interpret the counts.",
    "also_hits": ["Pharmacists", "Medication reconciliation nurses"]
  },
  {
    "id": "F4",
    "kind": "predicted",
    "type": "hidden temporal relationships",
    "where": "Historical Administrations table",
    "what": "Reviewers may have difficulty reconstructing dose intervals from the list.",
    "evidence": "The visible When column displayed dates such as 2120-02-02 without a time of day.",
    "cost": "A future interval check may require opening individual records.",
    "also_hits": ["Nurses checking PRN intervals", "Medication safety reviewers"]
  }
]
```