```json:answer
{
  "patient": "N931737",
  "study": "CT pulmonary angiogram",
  "accession": "NII261114201532",
  "pulmonary_embolism": "No central pulmonary embolus identified on the reviewed images. Distal emboli were not excluded.",
  "rv_strain": "No obvious RV enlargement or septal bowing on the reviewed axial images.",
  "pleural_effusion": "Moderate left pleural effusion layering posteriorly.",
  "annotation": "Saved a 39.2 mm length measurement across the posterior left pleural fluid on axial series 1, image 179 of 358. PACS confirmed 1 saved measurement."
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "difficult UI",
    "where": "PACS viewer, initial layout",
    "what": "The study opened in four panes. Enlarging the axial image for caliper placement changed the viewer's saved layout preference.",
    "evidence": "The layout changed from the CT chest hanging protocol to 'CT chest (your choice)' after selecting 1 x 1.",
    "cost": "1 layout click",
    "also_hits": ["Radiologists measuring findings on chest CT"]
  },
  {
    "id": "F2",
    "kind": "experienced",
    "type": "unclear system state",
    "where": "Report panel and worklist study detail",
    "what": "The report editor displayed 'All fields filled' alongside blank report fields. The worklist clarified report availability.",
    "evidence": "Selecting the examination in the worklist showed 'No report yet.'",
    "cost": "3 clicks to return to the worklist, select the study, and reopen it",
    "also_hits": ["Clinicians checking for an existing interpretation"]
  },
  {
    "id": "F3",
    "kind": "predicted",
    "type": "error-prone entry",
    "where": "PACS worklist",
    "what": "Users could open another patient's angiogram when choosing by examination name alone.",
    "evidence": "Three worklist rows had an identically labeled 'Open study CT pulmonary angiogram' button.",
    "cost": "Potential wrong-study review or annotation unless the MRN is checked",
    "also_hits": ["Radiologists", "Imaging technologists"]
  }
]
```