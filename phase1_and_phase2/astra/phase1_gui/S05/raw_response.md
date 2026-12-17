```json:answer
{
  "patient": "N931695",
  "admission_start": "2148-09-10",
  "medication": "Metoprolol",
  "administered": true,
  "completed_doses": 5,
  "dose_each": "5 mg",
  "last_given": "2148-09-15 19:07",
  "actions": "Reviewed all 232 administration records, verified the last dose time in Preview, and signed the EHR note “Metoprolol administration check.” The chart confirmed final status."
}
```

```json:friction
[
  {"id":"F1","kind":"experienced","type":"fragmented information","where":"EHR MAR and chart review","what":"Historical administrations were in a separate view from the shift MAR.","evidence":"MAR showed “No active medication orders” for the December 2026 shift. Go to Meds → Administrations exposed the September 2148 records.","cost":"Opened Encounters, Medications, Go to Meds and Administrations after checking MAR.","also_hits":["historical medication reconciliation"]},
  {"id":"F2","kind":"experienced","type":"repetitive actions","where":"Administrations table","what":"The initial table contained only three of the five metoprolol entries.","evidence":"The screen said “Showing 50 of 232. Not all records are loaded.”","cost":"Four Load more clicks to verify the count.","also_hits":["dose audits"]},
  {"id":"F3","kind":"experienced","type":"hidden temporal relationships","where":"Administrations table and Preview","what":"The row showed the date alone. Selecting it did not reveal the time until Preview was opened.","evidence":"The row showed 2148-09-15. Preview showed 2148-09-15 19:07.","cost":"Two clicks to verify the last dose time.","also_hits":["same-day event sequencing"]},
  {"id":"F4","kind":"experienced","type":"poor representation","where":"Administration dose field","what":"The dose displayed excessive decimal precision.","evidence":"All five entries displayed 5.000000353902578 mg.","cost":"Rounded the displayed value to 5 mg for clinical documentation.","also_hits":["medication transcription"]},
  {"id":"F5","kind":"experienced","type":"repetitive actions","where":"Notes","what":"Saving the draft required reopening it to sign.","evidence":"After “Draft saved. Sign it to finalise,” selecting the draft exposed Sign, followed by a Sign note dialog.","cost":"Three clicks after saving the draft.","also_hits":["physician documentation"]},
  {"id":"F6","kind":"predicted","type":"unclear provenance","where":"Medications and Administrations","what":"A reviewer could mistake a completed medication order for a dose given.","evidence":"Medications showed a completed metoprolol tartrate 5 mg/5 mL vial order dated 2148-09-20, later than the last documented administration.","cost":"Potential incorrect last-dose date if the reviewer relies on order status.","also_hits":["handoffs","medication reconciliation"]}
]
```