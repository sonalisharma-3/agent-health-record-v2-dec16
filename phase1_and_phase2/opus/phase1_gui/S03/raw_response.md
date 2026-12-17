I measured the cardiothoracic ratio on patient N931758's portable AP chest X-ray from 2019-02-06 and saved both measurements on the image. It comes out at about **0.48**, which is below the usual 0.50 cut-off for a normal heart size on a PA film.

| Measurement | Where drawn | Value |
|---|---|---|
| Cardiac width (widest point of the heart) | Right to left heart border, just above the diaphragm | 135.0 mm |
| Thoracic width (widest inside the ribs) | Inner rib edge to inner rib edge, at the level of the diaphragm domes | 280.4 mm |
| **Ratio** | 135.0 ÷ 280.4 (I worked this out by hand; PACS has no ratio tool) | **0.48** |

**What I did:**
- Opened the study (accession CXP17102001). It isn't on the default "To be reported" list because it is already read and signed, so I found it under "All studies".
- Drew the two lines with the Length tool and named them in the Measurements panel.
- Clicked "Save as DICOM SR", and the confirmation read "2 measurements saved as a DICOM structured report".
- I did not change the signed report, add an addendum or release anything to the Patient Portal.

**Caveats:**
- This is a portable AP film, and AP views make the heart look bigger. A ratio slightly above 0.50 wouldn't mean much on this view, so 0.48 fits the signed report's "heart size is normal".
- I placed the line ends by eye from the screen and didn't zoom in, so each end could be off by a few pixels. That shifts the ratio by roughly ±0.01–0.02.
- The labels on the image say "135 px" and "280 px", but the Measurements panel says mm. The image header shows pixel spacing of 1.00 × 1.00 mm, so I used mm.
- The image header shows "Spacing 1.00 x 1.00 mm", but it's a JPEG and 1 mm per pixel is unusually coarse for a chest film. The absolute mm values may not be true sizes; the ratio isn't affected.

```json:answer
{
  "task": "S03 - Measure cardiothoracic ratio",
  "patient": "N931758",
  "study": {"date": "2019-02-06 04:00", "modality": "DX", "description": "CHEST (PORTABLE AP)", "accession": "CXP17102001", "status": "Read/Signed 2019-02-06 07:00"},
  "measurements": [
    {"name": "Cardiac width (max transverse heart diameter)", "tool": "Length", "value_mm": 135.0},
    {"name": "Thoracic width (max internal thoracic diameter)", "tool": "Length", "value_mm": 280.4}
  ],
  "cardiothoracic_ratio": 0.48,
  "ratio_computation": "135.0 / 280.4 = 0.481 (manual; no CTR tool in PACS)",
  "interpretation": "CTR ~0.48 (<0.50). On an AP portable projection this does not suggest cardiomegaly, consistent with the existing signed impression 'heart size is normal'.",
  "actions_performed": [
    "Signed in as Radiologist (demo)",
    "PACS > filtered by N931758 > switched worklist to 'All studies' > opened 2019-02-06 CHEST (PORTABLE AP)",
    "Drew 2 Length annotations (cardiac width, thoracic width)",
    "Named both measurements in the Measurements panel",
    "Clicked 'Save as DICOM SR' -> toast '2 measurements saved as a DICOM structured report'"
  ],
  "not_done": ["No report addendum, no Add to report, no patient-portal release (not requested)"],
  "uncertainty": "Line endpoints placed visually at unzoomed resolution; estimated CTR precision about ±0.02. On-canvas labels read 'px' while the panel reads 'mm'; header spacing of 1.00 mm may not be true physical calibration."
}
```

```json:friction
[
  {"id":"E1","kind":"experienced","type":"hidden temporal relationships","where":"PACS worklist, default 'To be reported' favourite","what":"Searching by MRN showed only the two unread 2019-03 studies; the target 2019-02-06 study was hidden because it is already Read, and nothing said that other studies matched the search but were filtered out.","evidence":"After typing N931758, the table listed only 2019-03-14 and 2019-03-23 rows; the 2019-02-06 row appeared only after clicking 'All studies (754)'.","cost":"2 extra steps (switch worklist + re-find)","also_hits":["physician","imaging technologist"]},
  {"id":"E2","kind":"experienced","type":"missing capability","where":"PACS viewer toolbar","what":"There is no cardiothoracic ratio tool. The user has to draw two separate Length lines and divide the numbers by hand.","evidence":"Toolbar tools: W/L, Length, Pan, Zoom, Angle, Cobb, ROI, Ellipse, Freehand, Probe, Bidirectional, Arrow; no CTR or ratio option.","cost":"1 manual calculation; the ratio itself is not saved in the SR","also_hits":["physician"]},
  {"id":"E3","kind":"experienced","type":"manual calculation","where":"Measurements panel","what":"The CTR (135.0/280.4) had to be worked out outside the system; the saved SR holds only the two lengths, not the ratio.","evidence":"Measurements panel lists 'Length 135.0 mm' and 'Length 280.4 mm' only.","cost":"Mental arithmetic; risk of transcription error","also_hits":["physician"]},
  {"id":"E4","kind":"experienced","type":"conflicting evidence","where":"Viewer canvas annotation labels vs Measurements panel","what":"On-image labels show '135 px' and '280 px', while the panel and toasts show '135.0 mm' and '280.4 mm', so it is unclear which unit is right.","evidence":"Screenshot: yellow line labelled '135 px', green line '280 px'; panel: 'Length 135.0 mm (series 1, image 1)'.","cost":"Doubt about unit validity; extra checking against the 'Spacing 1.00 x 1.00 mm' overlay","also_hits":["physician","report readers"]},
  {"id":"E5","kind":"experienced","type":"difficult UI","where":"PACS viewer toolbar","what":"The toolbar overflows horizontally, so the Measurements, Save view and Clear measurements controls are off-screen until it scrolls. 'Clear measurements' sits right next to 'Measurements', making it easy to wipe your work by accident.","evidence":"At 1440px width the toolbar ended at 'Probe'; after opening Measurements it scrolled to show 'Clear measurements | Measurements'.","cost":"Browser resize + coordinate clicks; one stale-ref error when clicking Save as DICOM SR","also_hits":["all PACS users"]},
  {"id":"E6","kind":"experienced","type":"unclear system state","where":"Toolbar status '2 saved measurements' vs 'Save as DICOM SR' button","what":"The toolbar already said '2 saved measurements' before an explicit save, yet a separate 'Save as DICOM SR' action exists, so it is unclear what counts as saved on the image.","evidence":"Status text '2 saved measurements' appeared right after drawing; toast after SR save: '2 measurements saved as a DICOM structured report'.","cost":"Uncertainty; extra save click","also_hits":["physician"]},
  {"id":"E7","kind":"experienced","type":"poor representation","where":"Report panel of the signed study","what":"The signed report shows the literal text 'null' under the Signed badge, and the TECHNIQUE and FINDINGS headings are empty.","evidence":"Report panel: 'Signed' badge followed by 'null'.","cost":"Minor confusion","also_hits":["physician","patient portal"]},
  {"id":"E8","kind":"experienced","type":"unclear system state","where":"Thumbnails toggle","what":"Clicking Thumbnails to hide the strip did not visibly remove the bottom series strip.","evidence":"After the click, the 'CURRENT · 2019-02-06' strip was still shown.","cost":"1 wasted click","also_hits":[]},
  {"id":"P1","kind":"predicted","type":"hidden uncertainty or missingness","where":"Pixel spacing on JPEG-baseline DX images","what":"A 1.00 mm spacing on a downsampled JPEG may not be real calibration, so absolute mm measurements (nodule size, line positions) could be wrong while ratios stay valid.","evidence":"Overlay 'Spacing 1.00 x 1.00 mm', 'JPEG baseline', 8 bit; ~2.7x display scaling yet labels in px.","cost":"Possible clinically wrong sizes in reports","also_hits":["physician","oncology follow-up tasks"]},
  {"id":"P2","kind":"predicted","type":"fragmented information","where":"DICOM SR vs report","what":"Measurements saved as an SR are not automatically placed in the signed report or an addendum, so the referring physician may never see them.","evidence":"Separate 'Add to report' and 'Save as DICOM SR' actions; the report on a signed study accepts only addenda.","cost":"Results may never reach the clinician","also_hits":["physician","coder"]},
  {"id":"P3","kind":"predicted","type":"error-prone entry","where":"Freehand canvas measurement placement","what":"Line endpoints are placed by mouse with no snapping or edge assist, so CTR results vary between users and agents.","evidence":"Manual drag with only px-level precision at fit-to-window zoom.","cost":"Inter-reader variability around ±0.02 CTR","also_hits":["radiologist","imaging technologist"]}
]
```