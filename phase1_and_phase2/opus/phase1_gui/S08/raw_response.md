**Answer:** The only opioid given during the admission was **morphine sulfate**. The Administrations history shows **5 doses**, each 2.5 mg, all on 2146-12-15 and all marked "completed". That comes to 12.5 mg in total.

- **Ordered but never given:** Oxycodone-acetaminophen 5/325 mg was ordered twice (2146-12-15 10:17 and 2146-12-16 11:36), and tramadol 50 mg once (2146-12-17 19:02). All three orders show status "completed", but none of them has a single administration record.
- **Morphine orders:** There were two, a 2 mg syringe and a 5 mg vial, both entered 2146-12-15 10:17. The 2.5 mg dose doesn't match either product strength, and the chart doesn't link each dose to an order.
- **Where I found it:** History › Administrations (58 records). The first page shows only 50, so I clicked "Load more" before counting. No other opioid name appears among the 58 records.
- **MAR tab:** It shows only the current shift (2026-12-15 21:00 to 2026-12-16 09:00), which reads "No active medication orders". It has no past view, so the dose count came from the Administrations history instead.
- **Not checked:** I didn't open the Pharmacy app. Some rows on the Medications tab have no drug name, so I can't tell what those orders were. However, none of the 58 administration records names any opioid besides morphine.
- **No changes made:** I didn't change or save anything. The chart is read-only for the Pharmacist role.

```json:answer
{
  "patient": "N931635",
  "opioid_administered": "Morphine Sulfate",
  "doses_given": 5,
  "dose_each": "2.5 mg (displayed as 2.500000176951289 mg)",
  "total_dose": "12.5 mg",
  "administration_date": "2146-12-15 (all 5)",
  "status": "completed (all 5)",
  "opioids_ordered_but_not_administered": [
    "Oxycodone-Acetaminophen 5mg/325mg Tablet (orders 2146-12-15 10:17 and 2146-12-16 11:36)",
    "TraMADOL (Ultram) 50mg Tablet (order 2146-12-17 19:02)"
  ],
  "morphine_orders": ["Morphine Sulfate 2mg Syringe (2146-12-15 10:17)", "Morphine Sulfate 5 mg Vial (2146-12-15 10:17)"],
  "source": "EHR > Chart > History > Administrations (all 58 records loaded via 'Load more'); EHR > Medications (Past)",
  "gui_actions_performed": "Read-only review; nothing saved or submitted"
}
```

```json:friction
[
  {"id":"F1","kind":"experienced","type":"missing capability","where":"EHR > Chart > MAR tab","what":"The MAR only offers Current shift, Day and Night views for 'today', so it can't show past administrations from the finished admission.","evidence":"MAR shows '2026-12-15 21:00 to 2026-12-16 09:00' and 'No active medication orders'; the admission was 2146-12-15 to 2146-12-18","cost":"2 extra steps; had to find another screen (History > Administrations)","also_hits":["nurse","physician","retrospective audits"]},
  {"id":"F2","kind":"experienced","type":"hidden uncertainty or missingness","where":"History > Administrations","what":"Only 50 of 58 records load at first. A count taken before clicking 'Load more' could miss doses.","evidence":"'Showing 50 of 58. Not all records are loaded.' with a Load more button","cost":"1 click; risk of undercounting","also_hits":["any dose-count task"]},
  {"id":"F3","kind":"experienced","type":"conflicting evidence","where":"EHR > Medications (Past)","what":"Oxycodone-APAP and tramadol orders show status 'completed', which suggests they were given, yet no administration record exists for either.","evidence":"Oxycodone-Acetaminophen and TraMADOL rows say 'completed'; the Administrations list has no oxycodone or tramadol entries","cost":"Had to cross-check two screens by hand","also_hits":["pharmacist reconciliation","opioid stewardship"]},
  {"id":"F4","kind":"experienced","type":"poor representation","where":"History > Administrations","what":"Doses are shown with floating-point noise and no time of day, route or link to the order.","evidence":"'Morphine Sulfate · 2.500000176951289 mg'; When column shows date only","cost":"Mental rounding; can't map a dose to the 2 mg or 5 mg order","also_hits":["nurse","coder","audit"]},
  {"id":"F5","kind":"experienced","type":"missing context","where":"EHR > Medications (Past)","what":"Several order rows have a blank medication name, so it's unclear what drugs were ordered.","evidence":"Rows with empty strong cell, e.g. '60mL Syringe', '10g Bulk vial', '500mL Bag'","cost":"Can't rule out unnamed opioid orders (e.g. a PCA) from this screen","also_hits":["pharmacist verification","physician"]},
  {"id":"F6","kind":"experienced","type":"fragmented information","where":"EHR chart tabs","what":"Orders (Medications tab), the MAR, and actual administrations (History > Administrations) sit on separate screens, with no combined view of what was ordered versus given.","evidence":"Needed Medications, MAR and History > Administrations tabs","cost":"~6 navigation steps","also_hits":["nurse","physician"]},
  {"id":"F7","kind":"experienced","type":"difficult UI","where":"Patients list","what":"The target patient isn't in the default list of 10, so you have to search by exact MRN.","evidence":"Default list showed 10 patients without N931635","cost":"1 extra step","also_hits":["all roles"]},
  {"id":"F8","kind":"predicted","type":"unclear system state","where":"History > Administrations after clicking a row","what":"Clicking a row redraws the table, which may undo 'Load more'. Users could lose their place or miscount afterwards.","evidence":"Row refs regenerated after click","cost":"Possible recount","also_hits":["all roles"]},
  {"id":"F9","kind":"predicted","type":"hidden temporal relationships","where":"Summary/Medications","what":"Patient-facing dates are in 2146 while the system clock is 2026, and the Summary says 'No current medications'. This can mislead users into thinking the patient never had medications.","evidence":"Summary 'Current meds 0' vs. a long list of past orders dated 2146","cost":"Confusion / missed history","also_hits":["physician","nurse"]}
]
```