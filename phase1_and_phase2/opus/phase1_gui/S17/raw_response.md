I booked patient N931656 for a pulmonary/thoracic follow-up on **Wed 2026-12-16 at 07:00 (30 min)**. The app showed an "Appointment booked" message, and the appointment now appears on the week grid labelled "07:00 Patient N931656 Follow-up".

Two parts of this booking rest on my judgment, not on anything the system gave me:

- **The provider and location are text I typed in.** The booking form has no list of providers, departments or specialties. I entered "Pulmonology / Thoracic" and "Pulmonary/Thoracic Clinic", which aren't real resources in the system. Someone should replace them with an actual pulmonologist or thoracic surgeon before the visit.
- **"No conflicts" only means the calendar was empty.** The schedule had no appointments and no blocked times from 2026-12-14 to 2026-12-27. I didn't look at the weeks after that because the earliest slot was already in week one. The calendar has no clinic hours or provider availability to check against, so 07:00 the next morning was simply the first open slot. A 07:00 visit the morning after booking may not suit an outpatient clinic.

Why it's a pulmonary/thoracic follow-up: the problem list includes traumatic pneumothorax (860.0) and closed fractures of multiple ribs (807.09 and 807.07). I put this in the "Reason for visit" field. The chart has no referral, order or note asking for the follow-up. The Referrals link didn't open for the scheduler role; clicking it just reloaded the Summary page. The Front desk screen shows "Not active yet" in all of its appointment and wait-list panels.

The booking form also defaulted to the wrong patient (N931632) even though N931656's chart was open, so I had to pick the right one by hand.

```json:answer
{
  "task": "S17",
  "patient": "N931656",
  "role": "scheduler",
  "clinical_basis_observed": ["Traumatic pneumothorax without mention of open wound into thorax (860.0)", "FX MULT RIBS NOS-CLOSED (807.09)", "Closed fracture of seven ribs (807.07)"],
  "availability_check": "EHR Schedule week grid had no appointments or blocked slots 2026-12-14 to 2026-12-27; no provider/specialty availability data exists in the GUI. Weeks after 2026-12-27 not checked because the earliest open slot was already in week one",
  "action_performed": "Booked appointment via EHR > Schedule > slot 'Book at 2026-12-16 7:00' > Book",
  "appointment": {
    "patient": "Patient N931656 · N931656",
    "type": "Follow-up",
    "start": "2026-12-16T07:00",
    "duration_min": 30,
    "provider": "Pulmonology / Thoracic (free text; no provider directory available)",
    "location": "Pulmonary/Thoracic Clinic (free text)",
    "reason": "Pulmonary/thoracic follow-up: traumatic pneumothorax and multiple closed rib fractures"
  },
  "within_30_days": true,
  "conflicts": "none visible on grid",
  "confirmation": "Toast 'Appointment booked'; grid shows '07:00 Patient N931656 Follow-up' on Wed 16"
}
```

```json:friction
[
  {"id":"E1","kind":"experienced","type":"missing capability","where":"EHR > Schedule > Book appointment dialog","what":"Provider is a free-text box (defaults to 'Scheduler'). There is no provider, specialty or department picker, so you can't choose an actual pulmonary/thoracic provider","evidence":"Dialog fields: Patient, Appointment type, Start, Duration, Provider* (textbox 'Scheduler'), Location (textbox 'Clinic A'), Reason","cost":"Had to type a placeholder provider; the booking may not be routed to a real clinician","also_hits":["physician","front desk","patient portal"]},
  {"id":"E2","kind":"experienced","type":"hidden uncertainty or missingness","where":"EHR > Schedule week grid","what":"The grid is completely empty with no provider templates, clinic hours or blocked time, so 'next available' and 'no conflicts' can't be checked against real availability","evidence":"Weeks 2026-12-14..20 and 21..27 showed no entries; the grid offers every hour 07:00-18:00 on every day including weekends","cost":"2 extra page-throughs; the slot chosen (07:00) is just the first one the grid offers","also_hits":["scheduler tasks S*","bed manager"]},
  {"id":"E3","kind":"experienced","type":"error-prone entry","where":"Book appointment dialog > Patient combobox","what":"The patient field defaults to the first patient in the list (N931632), not the chart that is open (N931656)","evidence":"The dialog opened with 'Patient N931632 · N931632' selected even though the N931656 chart tab was open","cost":"1 manual reselection; high risk of booking the wrong patient","also_hits":["all scheduling roles"]},
  {"id":"E4","kind":"experienced","type":"broken functionality","where":"Chart > Overview > Index > Referrals link (scheduler role)","what":"Clicking Referrals silently re-renders the Summary page and gives no access-denied message","evidence":"Clicked twice; the page stayed on Summary with no referral content","cost":"2 clicks, ~3 snapshots; couldn't confirm whether a pulmonary referral or follow-up order exists","also_hits":["coordination gaps","missing context"]},
  {"id":"E5","kind":"experienced","type":"missing capability","where":"EHR > Front desk","what":"Future/past appointments and wait list all show 'Not active yet', and Make appointment/Reschedule are greyed out","evidence":"Front desk screenshot shows 'Not active yet' in all panels","cost":"1 wasted navigation","also_hits":["front desk staff","check-in workflow"]},
  {"id":"E6","kind":"experienced","type":"missing context","where":"Patient chart (scheduler view)","what":"No referral, order or note states what follow-up is needed, how urgent it is, or who requested it; the specialty had to be inferred from problem-list codes","evidence":"Open orders 0, Notes 0, 'No notes'; problems list pneumothorax and rib fractures","cost":"Clinical inference was left to a non-clinical role","also_hits":["cross-role mismatch","physician"]},
  {"id":"E7","kind":"experienced","type":"difficult UI","where":"Schedule grid","what":"Element refs change after every navigation, and slot buttons can only be told apart by their aria-label","evidence":"'Ref f1e1022 not found' after clicking Next","cost":"2 extra find calls","also_hits":["automation agents"]},
  {"id":"P1","kind":"predicted","type":"missing capability","where":"Schedule","what":"With no provider calendars, two bookings for the same free-text provider can double-book without any warning","evidence":"Provider is a free-text field with no availability model","cost":"Possible clinic overbooking","also_hits":["physician","patient"]},
  {"id":"P2","kind":"predicted","type":"poor representation","where":"Schedule week grid","what":"Grid cards show only the time, patient and type, not the provider or location, so you can't scan for specialty conflicts","evidence":"Card text: '07:00 Patient N931656 Follow-up'","cost":"Extra clicks to open each appointment","also_hits":["front desk"]},
  {"id":"P3","kind":"predicted","type":"unclear system state","where":"Schedule","what":"It's unclear whether appointments link to the patient's chart, Front desk or Patient Portal, since Front desk isn't active","evidence":"Front desk panels say 'Not active yet'","cost":"Patients and staff may not see the booking","also_hits":["patient portal","coordination gaps"]}
]
```