I measured the largest tissue fragment on the slide: its longest dimension is **13.66 mm**, and that measurement is now saved as one ruler annotation (the toolbar reads "1 saved annotation").

**Steps:**
- **Opened the slide:** I signed in as Pathologist, opened Pathology and opened MSB-01188-01-02.svs (patient N931738) from "Slides without a case". The slide is 59759 × 43678 px at 0.2523 µm/px.
- **Picked the fragment:** after fitting the whole slide on screen, I saw three elongated, core-like fragments. The bottom one is the longest and widest, so I measured that one.
- **Measured:** I drew a straight ruler line between its two farthest tips (lower-left and upper-right). The line is placed by eye at 0.52x magnification, so the value could be off by roughly ±0.1–0.2 mm. A rough check against the slide's pixel size gave the same 13.66 mm.

**Correction along the way:** my first ruler attempt accidentally saved a 0.0 µm annotation. It was the only annotation on the slide, so I removed it with "Clear annotations" and then made the real measurement. I saved nothing else, and I left the viewer in Navigate mode.

```json:answer
{
  "task": "S18",
  "patient": "N931738",
  "slide": "MSB-01188-01-02.svs (Slides without a case)",
  "slide_properties": "59759 x 43678 px, 0.2523 µm/px, 3 levels",
  "largest_fragment": "Bottom (third) elongated core-like fragment in fit view; longest and widest of three fragments",
  "longest_dimension_mm": 13.66,
  "measurement_method": "Ruler tool, straight tip-to-tip line from the fragment's lower-left tip to its upper-right tip at 0.52x (Fit) view; precision approx ±0.1-0.2 mm",
  "actions_performed": [
    "Signed in as Pathologist (demo)",
    "Opened Pathology > Worklist > Slides without a case > Open MSB-01188-01-02.svs",
    "Fit view",
    "Accidentally created a 0.0 µm ruler annotation; removed it with 'Clear annotations' (it was the only annotation)",
    "Created ruler annotation, Length 13.66 mm; toolbar confirms '1 saved annotation'",
    "Returned to Navigate mode"
  ],
  "final_saved_annotations": 1
}
```

```json:friction
[
  {"id":"E1","kind":"experienced","type":"difficult UI","where":"Pathology worklist > Slides without a case > Open button","what":"The macOS-style dock overlaps the bottom of the Pathology window, covering the 'Slides without a case' row and blocking clicks on its Open button","evidence":"The ref click on 'Open the slide MSB-01188-01-02.svs' timed out: '<nav id=\"dock\"> intercepts pointer events'","cost":"1 failed click, ~5 s timeout, 3 extra steps (move the mouse away, scroll, click by coordinates)","also_hits":["all apps launched from dock","worklist rows at bottom of viewport"]},
  {"id":"E2","kind":"experienced","type":"error-prone entry","where":"Slide viewer > Ruler tool","what":"Ruler is click-to-click, but pressing and dragging sets the first point and leaves a live preview line. The next click finishes the ruler at the cursor and auto-saves it with no confirm step, so a 0.0 µm annotation was saved","evidence":"After a drag and then a click on the start point, the overlay showed 'Length 0.0 µm' and the toolbar showed '1 saved annotation'","cost":"1 bogus saved annotation, ~4 extra steps","also_hits":["Area tool","Arrow tool","any auto-saving annotation tool"]},
  {"id":"E3","kind":"experienced","type":"poor recovery","where":"Slide viewer toolbar","what":"No visible undo or per-annotation delete; the Select tool gave no visible selection feedback, so the only clear fix was 'Clear annotations', which removes every annotation on the open slides","evidence":"Clicking the 0.0 µm label in Select mode showed no change; 'Clear annotations' tooltip: 'Remove every annotation on the open slides'","cost":"2 extra steps; would have destroyed other users' annotations if any existed","also_hits":["slides with prior annotations","multi-slide split view"]},
  {"id":"E4","kind":"experienced","type":"unclear system state","where":"Slide viewer > Ruler","what":"While the first point is set, the preview line looks the same as a finished line and shows no length label, so it is unclear whether the measurement is done","evidence":"The screenshot after the drag showed a yellow line with no label and no change in the saved count","cost":"1 extra screenshot plus reasoning","also_hits":["Line tool","Polygon tool"]},
  {"id":"P1","kind":"predicted","type":"missing capability","where":"Slide viewer measurements","what":"No automated longest-diameter or tissue-fragment detection is used for this kind of measurement, so results depend on manual endpoint placement at low magnification and vary between operators","evidence":"The measurement was placed by eye at 0.52x; the Analysis panel has tissue detection, but it is not linked to the ruler","cost":"About ±1-2% measurement variability","also_hits":["tumor size reporting","margin distance measurements"]},
  {"id":"P2","kind":"predicted","type":"missing context","where":"Slides without a case","what":"Unassigned slides have no accession, case or report, so saved measurements are not connected to any report or order","evidence":"Slide listed under 'Slides without a case'; My cases (0), All cases (0)","cost":"Later manual transcription of the measurement into a report","also_hits":["EHR clinician viewing results","sign-out workflow"]}
]
```