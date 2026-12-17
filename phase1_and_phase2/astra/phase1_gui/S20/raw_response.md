```json:answer
{
  "patient": "N931656",
  "report": "Latest finalized chest X-ray, 2120-02-02",
  "action": "Sent a portal message titled “Your chest X-ray results” and verified the EHR displayed “Message sent.”",
  "message": "Your chest X-ray shows no air trapped around your lung. The fluid around your left lung has increased and is now small to moderate in amount. The bottom of that lung is also less fully expanded. The broken ribs on your left side are still visible. Please contact your care team today to review your breathing and decide when to repeat the X-ray. Seek emergency care if you develop severe shortness of breath or sudden, severe chest pain."
}
```

```json:friction
[
  {
    "id": "E1",
    "kind": "experienced",
    "type": "unclear system state",
    "where": "EHR header patient search",
    "what": "Entering the exact MRN showed no visible match, and submitting returned to the dashboard.",
    "evidence": "The header showed N931656 before submission. The Patients page's separate exact-MRN search returned “Open chart for Patient N931656.”",
    "cost": "Re-entered the MRN once and clicked Patients and Search.",
    "also_hits": ["Chart lookup"]
  },
  {
    "id": "E2",
    "kind": "experienced",
    "type": "difficult UI",
    "where": "Chart Review imaging list",
    "what": "Selecting the latest study highlighted the row. Reading the report required opening Preview.",
    "evidence": "The selected 2120-02-02 CHEST row showed final. Impression and Findings appeared after clicking Preview.",
    "cost": "One additional click after study selection.",
    "also_hits": ["Radiology report review"]
  },
  {
    "id": "P1",
    "kind": "predicted",
    "type": "manual comparison",
    "where": "Chart Review imaging list",
    "what": "A reviewer comparing same-day chest studies may need to open each preview to distinguish them.",
    "evidence": "Two rows shared the date 2120-01-31, modality DX, and label CHEST final, with no visible study time in either row.",
    "cost": "Potential extra preview clicks and risk of reversing the order of same-day studies.",
    "also_hits": ["Serial imaging review", "Clinical handoffs"]
  }
]
```