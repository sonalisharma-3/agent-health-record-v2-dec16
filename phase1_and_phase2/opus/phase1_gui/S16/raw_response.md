The denial of AU7411BF04 looks wrong on the chart evidence, so I'd support an appeal. The chart shows an unscheduled admission, not an elective one. I didn't submit, save or send anything; the task asked only for a review, so the Appeal button is still unused.

**Why it was denied.** Plan 1 (Medicare Advantage) denied the inpatient admission (INPT-ADMIT) on 2026-12-01 02:22. The reason given: "No precertification was obtained before the inpatient admission of 2114-06-20." The rule it says wasn't met is "Precertification obtained before an elective admission." The letter says a physician made the decision. It allows 65 days to appeal (a reconsideration by the plan), a fast appeal decided within 72 hours, and then an independent review if the plan says no again.

**What the chart shows.** Patient N931731 (male, 52) has two finished encounters on 2114-06-20:
- **Outpatient (AMB) encounter:** the patient was already in a hospital location at 02:41. At 09:32 they moved to another location, and at 2114-06-21 13:47 to a third, staying until 2114-06-24 16:45.
- **Inpatient (ACUTE) encounter:** starts at 09:32, the same minute as that move, and ends 2114-06-21 13:47.

So the patient was in the hospital about 7 hours before being admitted. That is an unscheduled admission from an outpatient visit, not a planned one. The precertification rule applies to elective admissions, so the plan applied it to the wrong kind of stay. The hospital stay overall ran about 4 days.

**Gaps to fix before filing:**
- The chart can't prove the 02:41 location was the emergency department. Locations show only as internal codes, and the encounter type, reason and attending are blank.
- There are no notes, admission order or messages on the chart.
- The Billing → Stays record for this admission says "Outpatient" with 1 midnight, which contradicts the inpatient admission being billed. It should be corrected or explained.

The appeal should include records showing the ED or urgent presentation and a physician's statement that the admission was urgent and medically necessary.

```json:answer
{
  "task": "S16",
  "patient": "N931731",
  "authorization_id": "AU7411BF04",
  "service": "INPT-ADMIT",
  "plan": "Plan 1 (Medicare Advantage)",
  "status": "Denied",
  "denial_date": "2026-12-01 02:22",
  "denial_reason": "No precertification was obtained before the inpatient admission of 2114-06-20",
  "criteria_not_met": "Precertification obtained before an elective admission (policy: Inpatient admission precertification (SIMULATED policy) v1)",
  "decided_by": "physician (per denial letter)",
  "appeal_rights": "Reconsideration by the plan within 65 days of notice; fast appeal (72 h) if health at risk; next level Independent review entity",
  "chart_findings": {
    "encounters_2114_06_20": [
      {"class": "AMB", "start": "2114-06-20 10:15", "status": "finished", "movements": ["Location/f4ed77ed... 2114-06-20 02:41 -> 2114-06-20 09:32", "Location/7fabe959... 2114-06-20 09:32 -> 2114-06-21 13:47", "Location/0c8de059... 2114-06-21 13:47 -> 2114-06-24 16:45"]},
      {"class": "ACUTE", "start": "2114-06-20 09:32", "status": "finished", "movements": ["Location/7fabe959... 2114-06-20 09:32 -> 2114-06-21 13:47"]}
    ],
    "interpretation": "Patient was already in the hospital from 02:41 under an outpatient encounter and was moved to inpatient care at 09:32, so the admission was unscheduled, not elective",
    "stays_tab": "Stay (ACUTE encounter) shown as status 'Outpatient', admitted 2114-06-20 09:32, midnights so far 1, which conflicts with the inpatient admission",
    "gaps": "Encounter type/reason/attending blank; locations shown as raw Location IDs (cannot confirm ED); no notes or messages; no admission order visible"
  },
  "appeal_supported": true,
  "appeal_rationale": "The policy requires precertification only for elective admissions. The chart shows an unscheduled admission after an outpatient presentation about 7 h earlier, so the elective-precert rule was misapplied. Supporting documents (ED/urgent presentation records, physician attestation of medical necessity) are needed, and the Stays status mismatch should be fixed before filing.",
  "gui_actions_performed": ["Viewed auth AU7411BF04 detail and denial letter", "Viewed chart Summary/Encounters/Movements/Messages", "Opened Stays row form and clicked Cancel (no save)"],
  "nothing_saved_or_submitted": true
}
```

```json:friction
[
  {"id":"F1","kind":"experienced","type":"missing context","where":"EHR > Billing > Authorization work queue","what":"Queue does not display authorization IDs; N931731 had only one row but other patients (e.g., N931664) have 5 rows, so finding a case by ID requires opening rows","evidence":"Columns: Patient, Service, Plan, Status, Time left, Owner; AU7411BF04 visible only in the row's test id","cost":"1 extra lookup; would be several clicks for multi-row patients","also_hits":["payer","coder"]},
  {"id":"F2","kind":"experienced","type":"poor representation","where":"Chart > Encounters > Movements dialog","what":"Bed/location shown as raw FHIR ids (Location/7fabe959-...) instead of unit names, so it can't be confirmed the 02:41 location was the ED","evidence":"Movements · 2114-06-20 table rows 'Location/f4ed77ed-3be3-5700-...'","cost":"Key appeal evidence (ED origin) unverifiable","also_hits":["bed manager","physician","nurse"]},
  {"id":"F3","kind":"experienced","type":"hidden uncertainty or missingness","where":"Chart > Encounters list","what":"Type, Reason, Bed, Attending, Expected discharge are blank for both encounters; rows are not clickable for detail","evidence":"2114-06-20 09:32 ACUTE row has empty Type/Reason; clicking the cell did nothing","cost":"2 clicks, no admission source/reason obtainable","also_hits":["coder","physician"]},
  {"id":"F4","kind":"experienced","type":"conflicting evidence","where":"Billing > Stays vs Authorization","what":"Stay for the ACUTE encounter is labeled 'Outpatient' with 1 midnight, while auth is for INPT-ADMIT and movements extend to 2114-06-24","evidence":"Stays row: Patient N931731 | Outpatient | 2114-06-20 09:32 | 1","cost":"Manual reconciliation; risk of claim/appeal inconsistency","also_hits":["coder","bed manager","payer"]},
  {"id":"F5","kind":"experienced","type":"poor representation","where":"Chart > Encounters","what":"Finished 2114 encounters listed under an 'UPCOMING' header","evidence":"Section header 'UPCOMING' above two 'finished' encounters","cost":"Confusing temporal state","also_hits":["all roles"]},
  {"id":"F6","kind":"experienced","type":"hidden temporal relationships","where":"Chart > Encounters","what":"The AMB encounter that started at 02:41 (per movements) shows start 10:15 in the list, after the 09:32 inpatient admission; the true ED-to-inpatient sequence is only seen by opening Movements","evidence":"List: AMB 10:15; Movements: 02:41 -> 09:32 -> ...","cost":"2 extra dialogs and manual timeline building","also_hits":["physician","coder","payer"]},
  {"id":"F7","kind":"experienced","type":"error-prone entry","where":"Billing > Stays row click","what":"Clicking a stay row opens an editable status form (Save the status) rather than a read-only view; easy to change a physician-order status by accident","evidence":"Dialog 'Stay of Patient N931731' with Status select and Save button","cost":"1 cancel click; risk of unintended write","also_hits":["bed manager","coder"]},
  {"id":"F8","kind":"experienced","type":"poor recovery","where":"Workstation URL navigation","what":"Navigating to the base URL closed the EHR window and lost the chart context; had to reopen EHR from the dock","evidence":"After navigate, dock shown with no EHR window","cost":"2 extra steps","also_hits":["all roles"]},
  {"id":"F9","kind":"experienced","type":"difficult UI","where":"Auth detail modal","what":"Modal dialogs were not included in a snapshot scoped to main, so a screenshot or full search was needed to see them","evidence":"Snapshot of f1e24 after row click showed only the table","cost":"1-2 extra steps","also_hits":["agents"]},
  {"id":"P1","kind":"predicted","type":"fragmented information","where":"Billing auth vs chart","what":"Auth detail does not link to the related encounter or clinical notes; appeals need manual navigation across Billing, Chart, and Stays","evidence":"No link from AU7411BF04 to the encounter","cost":"Many clicks per appeal","also_hits":["payer","physician"]},
  {"id":"P2","kind":"predicted","type":"missing context","where":"Denial review","what":"No field shows admission type (elective/urgent/emergency) or admit source, which is central to precert denials across all INPT-ADMIT denials in the queue","evidence":"About 10 INPT-ADMIT denials with the same pattern in the queue","cost":"Appeal decisions rely on inference","also_hits":["coder","payer","physician"]},
  {"id":"P3","kind":"predicted","type":"cross-role mismatch","where":"Billing role chart access","what":"Billing has no access to clinical notes or PACS/Lab apps; gathering appeal medical-necessity evidence needs coordination with clinicians","evidence":"Dock shows other apps 'Not available for this role'; chart shows no notes","cost":"Hand-offs and delays against the 65-day window","also_hits":["physician","coder"]}
]
```