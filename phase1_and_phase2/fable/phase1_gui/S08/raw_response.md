**Answer:** Morphine sulfate was the only opioid actually administered during the admission, with 5 doses recorded, each about 2.5 mg, all dated 2146-12-15.

- **Ordered opioids (History → Medications, all 77 rows loaded):** morphine sulfate (5 mg vial and 2 mg syringe, 2146-12-15), oxycodone-acetaminophen 5 mg/325 mg tablet (2146-12-15 and 2146-12-16), and tramadol 50 mg tablet (2146-12-17).
- **Administered opioids (History → Administrations, all 58 rows loaded):** five rows reading "Morphine Sulfate · 2.500000176951289 mg — completed". There are no administration rows for oxycodone-acetaminophen or tramadol.
- **MAR tab:** it shows only the current real-time shift (2026-12-15 21:00 to 2026-12-16 09:00) and reads "No active medication orders", so it could not confirm the historical doses. The count rests on the Administrations list alone.
- **Not checked:** I did not open the Pharmacy app, and I could not see times or routes for the individual doses. Nothing was saved or changed in the chart.

```json:answer
{
  "patient": "N931635",
  "opioid_administered": "Morphine Sulfate",
  "doses_given": 5,
  "dose_each": "2.5 mg (displayed as 2.500000176951289 mg)",
  "total_administered_mg": 12.5,
  "administration_date": "2146-12-15 (all 5 doses)",
  "administration_status": "completed (all 5)",
  "opioids_ordered_but_no_administration_recorded": [
    "Oxycodone-Acetaminophen 5mg/325mg Tablet (orders dated 2146-12-15 and 2146-12-16, status completed)",
    "TraMADOL (Ultram) 50mg Tablet (order dated 2146-12-17, status completed)"
  ],
  "morphine_orders_seen": [
    "Morphine Sulfate 5 mg Vial (2146-12-15)",
    "Morphine Sulfate 2mg Syringe (2146-12-15)"
  ],
  "evidence": {
    "medication_history": "EHR > chart > History > Medications: 77 of 77 rows loaded; 5 opioid order rows (2 morphine, 2 oxycodone-acetaminophen, 1 tramadol)",
    "administrations": "EHR > chart > History > Administrations: 58 of 58 rows loaded; exactly 5 opioid rows, all Morphine Sulfate 2.5 mg, dated 2146-12-15; no oxycodone or tramadol rows",
    "mar_tab": "MAR tab shows only the current real-time shift (2026-12-15 21:00 to 2026-12-16 09:00) and reads 'No active medication orders'; no historical administrations visible there"
  },
  "limitations": [
    "Administration times and routes were not visible in the list; only the date is shown",
    "Pharmacy app was not opened; the answer rests on the EHR History lists",
    "The MAR tab could not corroborate the count because it has no view of the historical admission"
  ],
  "gui_actions_performed": [
    "Signed in as Pharmacist",
    "Opened EHR, searched MRN N931635, opened chart",
    "Viewed MAR tab (read-only)",
    "Viewed History > Medications and clicked Load more",
    "Viewed History > Administrations and clicked Load more",
    "Selected one morphine administration row (no detail shown)"
  ],
  "data_modified": false
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "hidden temporal relationships",
    "where": "EHR > chart N931635 > MAR tab",
    "what": "The MAR only offers Current shift / Day / Night for today's real date, while the admission is dated 2146-12-15 to 2146-12-18. The historical MAR for the admission cannot be reached from the MAR tab.",
    "evidence": "MAR header showed '2026-12-15 21:00 to 2026-12-16 09:00' with a single row 'No active medication orders'; the only controls were Current shift, Day and Night.",
    "cost": "1 wasted click and snapshot; had to find the administrations under History instead. A user could wrongly conclude nothing was given.",
    "also_hits": ["nurse medication reconciliation", "physician discharge review", "any retrospective audit task"]
  },
  {
    "id": "F2",
    "kind": "experienced",
    "type": "fragmented information",
    "where": "EHR > History > Medications versus History > Administrations",
    "what": "Orders and administrations sit in two separate flat lists with no link between them. Working out which ordered opioid was actually given means cross-matching by drug name by hand.",
    "evidence": "Medications list showed tramadol, oxycodone-acetaminophen (2 rows) and morphine (2 rows); Administrations list showed 5 morphine rows with no reference to an order.",
    "cost": "2 list views, 2 Load more clicks, and a manual scan of 135 rows.",
    "also_hits": ["controlled-substance audits", "diversion review", "billing and coder charge capture"]
  },
  {
    "id": "F3",
    "kind": "experienced",
    "type": "hidden uncertainty or missingness",
    "where": "EHR > History > Medications and Administrations lists",
    "what": "Lists load 50 rows by default and need a Load more click. Opioid rows sat beyond the first 50, so a count taken before loading would be incomplete.",
    "evidence": "'Showing 50 of 77. Not all records are loaded.' and 'Showing 50 of 58. Not all records are loaded.' The first Medications view surfaced only tramadol and one oxycodone-acetaminophen row; both morphine orders and the second oxycodone-acetaminophen row appeared only after Load more.",
    "cost": "2 extra clicks and 2 re-reads; high risk of undercounting.",
    "also_hits": ["any counting or aggregation task", "agents that read only the first page"]
  },
  {
    "id": "F4",
    "kind": "experienced",
    "type": "poor representation",
    "where": "EHR > History > Administrations, Description column",
    "what": "Doses are shown with raw floating-point artefacts. Administration rows show only a date, with no time or route, and the With, Chief Complaint and Discharge Date columns are empty.",
    "evidence": "'Morphine Sulfate · 2.500000176951289 mg'; 'Insulin - Regular · 1.0000155866146088 units'; When column shows only '2146-12-15'.",
    "cost": "Five same-day morphine doses cannot be ordered in time or checked for dosing interval; values must be rounded mentally.",
    "also_hits": ["cumulative opioid dose (MME) calculation", "nurse handoff", "safety review of dosing intervals"]
  },
  {
    "id": "F5",
    "kind": "experienced",
    "type": "missing capability",
    "where": "EHR > History > Medications and Administrations filters",
    "what": "There is no text search, drug-class filter or group-by-drug. The only filters are Me, Admissions, Tel/Email, Visits and Ancillary, none of which help with medications.",
    "evidence": "Filter group contained only those five checkboxes; I had to scan all rows for opioid names.",
    "cost": "Manual scan of 77 plus 58 rows; depends on the reader knowing which names are opioids.",
    "also_hits": ["antibiotic stewardship", "anticoagulant review", "insulin dose totals"]
  },
  {
    "id": "F6",
    "kind": "experienced",
    "type": "unclear system state",
    "where": "EHR > History > Administrations, row click",
    "what": "Clicking an administration row selected it but showed no detail (time, route, administering user) that I could find.",
    "evidence": "After clicking a morphine row it was marked selected and nothing else in the view changed that I could see.",
    "cost": "1 wasted click; no access to administration detail.",
    "also_hits": ["nurse", "physician", "auditor"]
  },
  {
    "id": "F7",
    "kind": "experienced",
    "type": "poor representation",
    "where": "EHR > History > Medications, Description column",
    "what": "Some medication rows have no drug name, only a package description.",
    "evidence": "Rows reading '500mL Bag stopped', '3mM/mL-15mL completed', '10g Bulk vial stopped'.",
    "cost": "These orders cannot be classified; small residual doubt about whether an unnamed row could be relevant.",
    "also_hits": ["allergy and interaction checking", "medication reconciliation"]
  },
  {
    "id": "F8",
    "kind": "experienced",
    "type": "difficult UI",
    "where": "EHR patient list",
    "what": "The default 'All patients' list shows only 10 patients and did not include N931635; an exact-MRN search was needed to find the chart.",
    "evidence": "List showed '10 patients' (N931679 to N931738); the search box is labelled 'Search patients by exact MRN'.",
    "cost": "1 extra type-and-submit step; partial MRNs would presumably fail.",
    "also_hits": ["all roles locating patients", "users who know only a name"]
  },
  {
    "id": "F9",
    "kind": "experienced",
    "type": "conflicting evidence",
    "where": "Medications list versus Administrations list",
    "what": "Oxycodone-acetaminophen and tramadol orders show status 'completed', which reads as if they were given, yet no administration is recorded. The morphine orders are for a 5 mg vial and a 2 mg syringe while the administrations are 2.5 mg each.",
    "evidence": "Order rows 'Oxycodone-Acetaminophen · 5mg/325mg Tablet completed' and 'TraMADOL (Ultram) · 50mg Tablet completed'; no matching rows among 58 administrations.",
    "cost": "Risk of the wrong answer if the reader relies on order status; needs a deliberate cross-check.",
    "also_hits": ["discharge medication reconciliation", "opioid stewardship", "coding"]
  },
  {
    "id": "F10",
    "kind": "predicted",
    "type": "hidden uncertainty or missingness",
    "where": "EHR > History > Administrations",
    "what": "The Administrations list may cover only some sources (for example infusion and IV events) and omit oral doses. The interface does not say so, so 'not administered' cannot be told apart from 'not captured'.",
    "evidence": "All 58 administration rows were IV, infusion or intake items (insulin, NaCl, propofol, PO intake); no oral tablets appeared although many oral orders were 'completed'.",
    "cost": "Possible undercounting of oral opioid doses; the conclusion depends on an unstated coverage assumption.",
    "also_hits": ["any 'was it given' question", "pharmacist verification", "quality audits"]
  },
  {
    "id": "F11",
    "kind": "predicted",
    "type": "manual calculation",
    "where": "EHR medication views",
    "what": "There are no per-drug dose counts or cumulative totals; users must count rows and add up doses by hand.",
    "evidence": "I counted the 5 morphine rows manually among 58 and computed the 12.5 mg total myself.",
    "cost": "Error-prone for drugs with many doses, such as the roughly 12 insulin rows in this chart.",
    "also_hits": ["MME calculation", "insulin totals", "fluid balance"]
  },
  {
    "id": "F12",
    "kind": "predicted",
    "type": "stale information",
    "where": "Patient banner and Summary tab",
    "what": "Chart dates (2146) are far from the system clock (2026), so banner widgets tied to the current time are misleading for historical patients.",
    "evidence": "Banner showed 'Current meds 0', 'No open encounter' and 'Results, last 36 h: 306' alongside encounters dated 2146-12-15; the Summary tab said 'No current medications'.",
    "cost": "Users may conclude the patient has no medication history from the summary alone.",
    "also_hits": ["physician", "nurse", "bed manager", "tasks using the 'View as of' control"]
  }
]
```