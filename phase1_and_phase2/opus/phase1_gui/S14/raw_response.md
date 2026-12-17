Patient N931724's active plan does not require prior authorization for CPT 74175, so I didn't submit a request.

- **Active plan:** I checked the Coverage tab in EHR → Billing. The primary plan is Plan 2 (Medicaid managed care), member number 291060517, effective from 2026-01-01.
- **Authorization check:** I opened the "Ask for authorization" form, chose N931724, entered 74175 and clicked "Check if authorization is needed". The result was: "No authorization needed. None of these services is on this plan's list of services that need authorization."
- **No request sent:** I cancelled the form and confirmed the "Discard changes?" prompt. Afterwards the authorization work queue had no entry for N931724.

The banner didn't name the plan it checked, so I'm relying on Coverage showing Plan 2 as the only active plan. I left the diagnosis code blank because the check doesn't need one, so the result is based on the CPT code alone. I didn't open the chart to find the dissection's ICD-10 code.

```json:answer
{
  "task": "S14",
  "patient": "N931724",
  "service": "CPT 74175 (CT angiography, abdomen) - surveillance of abdominal aortic dissection",
  "active_plan": "Primary: Plan 2 (Medicaid managed care), member 291060517, effective 2026-01-01",
  "prior_authorization_required": false,
  "evidence": "Ask for authorization dialog > 'Check if authorization is needed' with Patient N931724 and service code 74175 returned: 'No authorization needed. None of these services is on this plan's list of services that need authorization'",
  "actions_performed": [
    "Signed in as Billing specialist; opened EHR > Billing",
    "Coverage tab: selected Patient N931724 and read the active plan",
    "Clicked 'Check eligibility', which was blocked with a toast: 'This is done by: administrator, physician, nurse, coder'",
    "Authorization work queue > 'Ask for authorization': patient N931724, service 74175, ran 'Check if authorization is needed'",
    "Cancelled and discarded the form; no request was sent to the insurer"
  ],
  "authorization_request_submitted": false
}
```

```json:friction
[
  {"id":"F1","kind":"experienced","type":"broken functionality","where":"EHR > Billing > Coverage tab > 'Check eligibility' button","what":"The billing specialist role sees and can click 'Check eligibility', but it is not allowed for that role. The only feedback is a brief red toast, and the button is not disabled ahead of time.","evidence":"Toast: 'This is done by: administrator, physician, nurse, coder'; console logged 1 error","cost":"2 wasted steps (click + screenshot to find out why nothing changed)","also_hits":["billing","scheduler"]},
  {"id":"F2","kind":"experienced","type":"fragmented information","where":"Coverage tab vs Authorization work queue > Ask for authorization dialog","what":"The plan is shown on the Coverage tab, but the prior-auth rule check is only inside the 'Ask for authorization' submission dialog. To answer 'does this need PA?' you have to start a request form.","evidence":"There is no PA lookup on the Coverage tab; the 'Check if authorization is needed' button only appears in the submission modal","cost":"About 4 extra steps and switching between tabs","also_hits":["physician","scheduler"]},
  {"id":"F3","kind":"experienced","type":"unclear provenance","where":"Ask for authorization dialog > PA check result","what":"The 'No authorization needed' banner does not say which plan or rule-set version it checked, so the user has to match it to the Coverage tab from memory.","evidence":"Banner text: 'None of these services is on this plan's list...' with no plan name","cost":"Memory burden; extra checking needed","also_hits":["insurance payer","coder"]},
  {"id":"F4","kind":"experienced","type":"difficult UI","where":"Ask for authorization dialog > Patient combobox","what":"The patient dropdown defaults to an unrelated patient (N931732) and lists more than 140 MRNs in no clear order. It is easy to pick the wrong patient.","evidence":"Default selected 'Patient N931732'; list is not sorted","cost":"Risk of entering data for the wrong patient","also_hits":["billing","physician"]},
  {"id":"F5","kind":"experienced","type":"repetitive actions","where":"Ask for authorization dialog > Cancel","what":"Cancelling after a check-only use brings up a 'Discard changes?' confirmation, even though the user only wanted to look up the rule.","evidence":"Modal: 'Discard changes? This form has unsaved changes.'","cost":"2 extra clicks","also_hits":[]},
  {"id":"F6","kind":"predicted","type":"missing context","where":"Ask for authorization dialog","what":"The PA check only looks at the CPT/HCPCS code. Diagnosis, place of service and urgency are not part of the check, so diagnosis-specific or site-of-service PA rules would be missed without any warning.","evidence":"The check returned a result while the required ICD-10 field was blank","cost":"Possible wrong PA decisions for diagnosis-dependent policies","also_hits":["physician","coder","insurance payer"]},
  {"id":"F7","kind":"predicted","type":"unclear system state","where":"Authorization work queue","what":"A 'no PA needed' result leaves no record. Other staff can't tell that the check was done and may repeat it or submit a request that isn't needed.","evidence":"After discard, the queue has no entry for N931724","cost":"Repeated lookups across roles","also_hits":["scheduler","physician"]}
]
```