```json:answer
{
  "patient": "N931635",
  "opioid_administered": "Morphine sulfate",
  "doses_given": 5,
  "evidence": "The EHR Administrations history showed five completed morphine sulfate entries, each approximately 2.5 mg.",
  "gui_actions": ["Signed in as Pharmacist and opened the chart by exact MRN.", "Reviewed Medications and the current-shift MAR.", "Opened the historical Administrations list and loaded all 58 records to verify the count."]
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "fragmented information",
    "where": "EHR > MAR",
    "what": "The MAR opened to the current shift. Prior administrations were in a separate view.",
    "evidence": "The MAR displayed “No active medication orders.” The historical records were accessible through “Go to Meds” and then “Administrations.”",
    "cost": "Two additional clicks to reach the historical records.",
    "also_hits": ["Pharmacists reviewing prior admissions", "Retrospective chart reviewers"]
  },
  {
    "id": "F2",
    "kind": "experienced",
    "type": "unclear system state",
    "where": "EHR > Administrations",
    "what": "The result count and the number of loaded records differed.",
    "evidence": "The screen displayed both “58 of 58” and “Showing 50 of 58. Not all records are loaded.”",
    "cost": "One Load more click to verify the remaining eight records.",
    "also_hits": ["Reviewers counting historical events"]
  },
  {
    "id": "F3",
    "kind": "experienced",
    "type": "manual calculation",
    "where": "EHR > Administrations",
    "what": "Each morphine dose appeared on a separate row.",
    "evidence": "Five rows displayed “Morphine Sulfate · 2.500000176951289 mg completed.”",
    "cost": "One manual tally across the 58 loaded records.",
    "also_hits": ["Pharmacists calculating cumulative exposure"]
  },
  {
    "id": "F4",
    "kind": "predicted",
    "type": "poor representation",
    "where": "EHR > Administrations > dose",
    "what": "Excess decimal precision could complicate dose transcription.",
    "evidence": "The displayed morphine dose was 2.500000176951289 mg.",
    "cost": "A future reviewer may spend time checking the apparent precision before documenting the dose.",
    "also_hits": ["Pharmacists", "Medication safety auditors"]
  }
]
```