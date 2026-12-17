```json:answer
{
  "patient": "N931724",
  "study": "Surveillance CT angiography of the abdominal aorta for abdominal aortic dissection",
  "cpt": "74175",
  "prior_authorization_required": false,
  "ehr_result": "No authorization needed.",
  "actions": "Selected the patient in EHR Billing, entered CPT 74175, checked the requirement, and closed the form with Cancel.",
  "request_submitted": false
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "difficult UI",
    "where": "EHR Billing, Authorization work queue",
    "what": "Checking the requirement required opening the request form.",
    "evidence": "The queue showed “Ask for authorization.” The “Check if authorization is needed” button appeared inside that dialog.",
    "cost": "One click to open the form and one to cancel after receiving the result.",
    "also_hits": ["Billing specialists checking coverage before ordering"]
  },
  {
    "id": "F2",
    "kind": "predicted",
    "type": "error-prone entry",
    "where": "Ask for authorization, Patient selector",
    "what": "A user could select a neighboring patient ID and check the wrong plan.",
    "evidence": "The selector lists patients by similar numeric identifiers, including consecutive entries N931768 and N931769.",
    "cost": "A wrong selection would require reselecting the patient and repeating the check.",
    "also_hits": ["Billing specialists handling multiple patients"]
  }
]
```