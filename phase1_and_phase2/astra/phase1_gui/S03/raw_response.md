```json:answer
{
  "patient": "N931758",
  "study": "2019-02-06 portable AP chest X-ray",
  "accession": "CXP17102001",
  "series": 1,
  "image": 1,
  "transverse_cardiac_diameter_mm": 130.1,
  "internal_thoracic_diameter_mm": 273.7,
  "cardiothoracic_ratio": 0.475,
  "cardiothoracic_ratio_percent": 47.5,
  "actions": "Signed in as Radiologist, drew and named both horizontal measurements on the image, and verified that PACS displayed both labels and '2 saved measurements'. The ratio uses the saved measurement list values."
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "missing context",
    "where": "PACS worklist",
    "what": "The default worklist excluded the requested study.",
    "evidence": "PACS opened on 'To be reported' with 84 studies. The target was marked 'Read' in 'All studies'.",
    "cost": "One extra worklist-selection click.",
    "also_hits": ["Prior-study review"]
  },
  {
    "id": "F2",
    "kind": "experienced",
    "type": "manual calculation",
    "where": "Measurements panel",
    "what": "PACS displayed two lengths. Calculating the ratio required dividing them manually.",
    "evidence": "The saved list showed 130.1 mm and 273.7 mm.",
    "cost": "One division.",
    "also_hits": ["Other ratio measurements"]
  },
  {
    "id": "F3",
    "kind": "experienced",
    "type": "conflicting evidence",
    "where": "Image overlay and Measurements panel",
    "what": "The thoracic diameter differed by 0.1 mm between displays.",
    "evidence": "The overlay showed 273.6 mm and the saved list showed 273.7 mm.",
    "cost": "One value comparison.",
    "also_hits": ["Measurement transcription"]
  },
  {
    "id": "F4",
    "kind": "experienced",
    "type": "unclear system state",
    "where": "Measurements panel after naming the lines",
    "what": "The panel refreshed during a click on its heading.",
    "evidence": "The click timed out after the heading detached. A fresh snapshot showed both labels and the saved count.",
    "cost": "One failed click, five seconds, and one verification snapshot.",
    "also_hits": ["Annotation editing"]
  },
  {
    "id": "F5",
    "kind": "predicted",
    "type": "conflicting evidence",
    "where": "Study viewer and signed report",
    "what": "A future reader could infer that a lateral image is available.",
    "evidence": "The signed impression mentions frontal and lateral projection, while the viewer shows a single AP image.",
    "cost": "Potential unnecessary search for a lateral view.",
    "also_hits": ["Referring clinicians", "Prior-study comparison"]
  }
]
```