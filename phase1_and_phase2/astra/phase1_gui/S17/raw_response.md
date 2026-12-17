```json:answer
{
  "status": "Booked",
  "patient": "N931656",
  "appointment_type": "Follow-up",
  "start": "2026-12-16 07:00",
  "duration_minutes": 30,
  "location": "Clinic A",
  "provider_field": "Pulmonary/Thoracic",
  "reason": "Pulmonary/thoracic follow-up",
  "actions": "Selected the earliest future slot displayed in EHR Schedule, entered the requested service in the Provider field, and retained the displayed duration and location.",
  "verification": "No conflict warning appeared. EHR displayed “Appointment booked” and a 07:00 calendar entry for N931656. Individual clinician availability was not independently verified."
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "missing context",
    "where": "EHR Schedule booking form, Provider field",
    "what": "The required provider field defaulted to the signed-in role and displayed no specialty roster.",
    "evidence": "Provider showed “Scheduler” in a text box after selecting the 07:00 slot.",
    "cost": "One text replacement. The form did not establish which individual clinician would cover the slot.",
    "also_hits": ["Specialty follow-up scheduling"]
  },
  {
    "id": "F2",
    "kind": "experienced",
    "type": "manual comparison",
    "where": "Schedule week grid, December 14–20",
    "what": "Finding the earliest future slot required comparing the workstation date and time with the grid.",
    "evidence": "At 10:03 PM on December 15, the grid still displayed “Book at” buttons for December 14 and 15 alongside December 16 at 07:00.",
    "cost": "One manual date and time comparison before selecting the slot.",
    "also_hits": ["Next-available appointment searches"]
  },
  {
    "id": "F3",
    "kind": "predicted",
    "type": "error-prone entry",
    "where": "Booking form patient dropdown",
    "what": "A scheduler could select an adjacent patient when scanning similar identifiers.",
    "evidence": "Options use the pattern “Patient N931656 · N931656” in a long list of sequential identifiers.",
    "cost": "Potential wrong-patient booking and rebooking if the selected MRN is not checked.",
    "also_hits": ["Schedulers booking from the week grid"]
  }
]
```