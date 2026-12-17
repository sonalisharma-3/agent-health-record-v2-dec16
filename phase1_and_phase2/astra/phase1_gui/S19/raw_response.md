```json:answer
{
  "patient": "N931731",
  "date": "2114-06-20",
  "urgent": true,
  "new_finding": "The 16:37 ECG machine interpretation flags inferior ST elevation concerning for acute inferior STEMI. This warrants immediate bedside assessment and clinician review of the tracing.",
  "comparison": {
    "07:30": "Sinus rhythm with PVCs, 64 bpm. The device reported a possible septal infarct of undetermined age and did not flag inferior ST elevation.",
    "16:37": "Sinus rhythm, 78 bpm. The device reported “Inferior ST elevation, CONSIDER ACUTE INFARCT.”"
  },
  "interpretation_status": "Both ECGs were marked unread. The STEMI alert is a machine interpretation pending physician confirmation.",
  "gui_actions": "Opened both ECGs in the EHR and used Compare with prior to verify the pair. No chart entry, order, or notification was submitted."
}
```

```json:friction
[
  {
    "id": "E1",
    "kind": "experienced",
    "type": "unclear system state",
    "where": "EHR dashboard patient search",
    "what": "The search field reference changed during initial loading. After entry, the dashboard continued to show its existing patient list until the search was submitted.",
    "evidence": "The field changed from f1e6 to f1e27. Submitting N931731 opened the exact-MRN results with the correct chart link.",
    "cost": "One field-entry retry and one search submission.",
    "also_hits": ["Physicians locating a chart", "GUI agents"]
  },
  {
    "id": "E2",
    "kind": "experienced",
    "type": "fragmented information",
    "where": "16:37 ECG, Compare with prior",
    "what": "The comparison showed both timestamped traces but only the current device interpretation. Back one level returned to the chart overview.",
    "evidence": "The 07:30 device statement about PVCs and possible septal infarct appeared after reopening the ECG tab and opening the earlier recording.",
    "cost": "Three clicks from comparison to the earlier report.",
    "also_hits": ["Physicians reviewing serial ECGs", "Chart reviewers"]
  },
  {
    "id": "P1",
    "kind": "predicted",
    "type": "hidden uncertainty or missingness",
    "where": "ECG recording list",
    "what": "A reviewer triaging from the list could overlook an urgent device alert.",
    "evidence": "The 16:37 row showed Unread and no alert text. The acute ST elevation MI warning appeared inside the recording.",
    "cost": "Potential delay until someone opens the ECG.",
    "also_hits": ["Covering physicians", "Teams prioritizing unread ECGs"]
  }
]
```