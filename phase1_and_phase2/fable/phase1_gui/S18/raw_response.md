The measurement is saved: the largest tissue fragment (the bottom of the three on the slide) measures **13.70 mm** tip to tip, and the toolbar now reads "1 saved annotation".

- **Which fragment:** I chose the bottom fragment by eye at fit-to-slide view. It is the longest and thickest of the three; the middle one is about 12 mm by my own screen estimate, not a ruler measurement.
- **Precision:** the endpoints were placed at 0.36x overview magnification, where one screen pixel is roughly 28 µm, so the figure is good to about ±0.1–0.2 mm. The ruler is a straight chord between the two tips; the fragment is curved, so its length along the curve would be somewhat longer.
- **Saving:** there is no Save button; the ruler saved automatically on the second click.
- **Not checked:** I did not reopen the slide from the worklist to confirm the annotation persists.

```json:answer
{
  "task": "S18",
  "patient": "N931738",
  "slide": "MSB-01188-01-02.svs",
  "slide_metadata_observed": "59759 x 43678 px, 0.2523 µm/px, 3 levels",
  "finding": {
    "tissue_fragments_seen": 3,
    "largest_fragment": "bottom (inferior) elongated fragment, running lower-left to upper-right",
    "longest_dimension_mm": 13.70,
    "longest_dimension_um": 13700,
    "measurement_method": "Ruler tool, two-point straight line tip to tip, placed at fit-to-slide (0.36x) view",
    "precision_note": "Endpoints placed at overview magnification (~28 µm per screen pixel); approx ±0.1-0.2 mm. Straight chord, not curved path length."
  },
  "annotation_saved": true,
  "save_evidence": "Toolbar status changed to '1 saved annotation'; on-slide label '13.70 mm'; toast 'Length 13.70 mm'",
  "persistence_verified_by_reopening": false,
  "actions_performed": [
    "Signed in via 'Try as Pathologist'",
    "Opened Pathology from the dock",
    "Opened MSB-01188-01-02.svs from 'Slides without a case (1)'",
    "Toggled Full screen to view the whole slide; two ruler clicks made in full screen produced no annotation",
    "Exited full screen, selected Ruler, clicked the two tips of the bottom fragment",
    "Ruler annotation auto-saved (1 saved annotation, 13.70 mm)"
  ]
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "broken functionality",
    "where": "Pathology > Slide viewer > Full screen mode with Ruler tool active",
    "what": "With Ruler selected, I entered full screen with the 'f' shortcut and clicked two points on the slide; no ruler line, label or annotation appeared. The same two-click gesture worked immediately after exiting full screen.",
    "evidence": "Clicks at (405,623) and (1040,414) in full screen: screenshot unchanged and no saved-annotation count. After pressing 'f' to exit, clicks at (398,746) and (866,593) produced '13.70 mm' and '1 saved annotation'.",
    "cost": "2 wasted clicks, 1 extra screenshot, 1 mode toggle; had to measure in the small windowed pane instead",
    "also_hits": ["any annotation task attempted in full screen", "human pathologists who prefer full-screen review"]
  },
  {
    "id": "F2",
    "kind": "experienced",
    "type": "difficult UI",
    "where": "Pathology > Slide viewer > Full screen mode",
    "what": "Full screen hides the entire toolbar, scale bar, magnification readout and minimap; the accessibility tree exposes only the slide image. Tools cannot be switched and there is no visible exit control; the only way out is knowing the 'f' shortcut from the button tooltip.",
    "evidence": "Snapshot in full screen showed only 'img Slide pane current' inside the iframe; no toolbar buttons.",
    "cost": "2 extra key presses and a snapshot to discover the state; forces toggling in and out to change tools",
    "also_hits": ["keyboard-only and screen-reader users", "future agents relying on the accessibility snapshot"]
  },
  {
    "id": "F3",
    "kind": "experienced",
    "type": "poor representation",
    "where": "Pathology > Slide viewer, initial open in windowed mode",
    "what": "On first open the slide was drawn as a clipped octagonal region with the fragments cut off at the edges and the top fragment mostly missing, so the fragments could not be compared. After a full-screen round trip the same pane showed the whole rectangular slide.",
    "evidence": "First screenshot after Open: octagon-shaped tissue area, fragments truncated at left and right. Screenshot after exiting full screen: full slide with all three fragments complete.",
    "cost": "Risk of measuring a truncated fragment; 1 mode toggle and 2 screenshots to get a trustworthy overview",
    "also_hits": ["any size or extent measurement", "margin assessment", "tissue adequacy checks"]
  },
  {
    "id": "F4",
    "kind": "experienced",
    "type": "difficult UI",
    "where": "Workstation > Pathology window and slide viewer layout",
    "what": "The 'Full size Pathology' window button had no visible effect (window stayed 1180x760), and the header, branch banner and three-row toolbar take about 290 px, leaving a slide pane only about 396 px tall for a 59759 x 43678 px image.",
    "evidence": "Bounding boxes after clicking Full size: window region 40,54,1180,760; slide pane 0,327,1180,396.",
    "cost": "1 wasted click; endpoints had to be placed at 0.36x, where one screen pixel is about 28 µm",
    "also_hits": ["PACS and other windowed apps if the maximise control behaves the same", "fine morphology review"]
  },
  {
    "id": "F5",
    "kind": "experienced",
    "type": "unclear system state",
    "where": "Pathology > Slide viewer > Ruler",
    "what": "There is no explicit Save action. The annotation saves silently on the second click; the only confirmation is small grey text '1 saved annotation' appended to the slide metadata line and a short toast. The task says 'save an annotation' but nothing in the UI is labelled save except the GeoJSON export buttons.",
    "evidence": "After the second click the toolbar line read '59759 × 43678 px · 0.2523 µm/px · 3 levels 1 saved annotation'.",
    "cost": "1 extra screenshot to confirm; risk of users exporting GeoJSON unnecessarily, thinking that is the save",
    "also_hits": ["all annotation tools", "users unsure whether a misplaced ruler has already been committed"]
  },
  {
    "id": "F6",
    "kind": "experienced",
    "type": "unclear system state",
    "where": "Pathology > Slide viewer toolbar > Full screen button",
    "what": "After exiting full screen with the keyboard, the 'Full screen' button was rendered greyed out, looking disabled, with no explanation.",
    "evidence": "Screenshot after exit: 'Full screen' label in light grey while neighbouring buttons are dark.",
    "cost": "Uncertainty about whether full screen could be re-entered; not tested further",
    "also_hits": ["repeat full-screen use within one session"]
  },
  {
    "id": "F7",
    "kind": "experienced",
    "type": "manual comparison",
    "where": "Pathology > Slide viewer",
    "what": "Deciding which fragment is 'largest' is done purely by eye. No per-fragment size list was visible in the viewer itself; tissue detection sits behind the Analysis panel, which I did not open.",
    "evidence": "Three fragments visible; I picked the bottom one from estimated screen lengths (about 668 px vs about 598 px in full screen).",
    "cost": "Manual pixel estimation; possible mis-selection when fragments are similar in size",
    "also_hits": ["biopsy core length reporting", "multi-fragment specimens"]
  },
  {
    "id": "F8",
    "kind": "predicted",
    "type": "missing capability",
    "where": "Pathology > Slide viewer > Ruler",
    "what": "The ruler is a two-point straight line, so curved cores are under-measured as a chord. The multi-click Line tool may give path length but its tooltip does not say whether it reports a measurement.",
    "evidence": "Ruler tooltip: 'click two points (µm)'. Line tooltip: 'click along it, double-click to end'. The measured fragment is visibly curved.",
    "cost": "Systematic under-estimate of core length on curved tissue",
    "also_hits": ["needle core biopsy length", "tumour extent along curved structures"]
  },
  {
    "id": "F9",
    "kind": "predicted",
    "type": "poor recovery",
    "where": "Pathology > Slide viewer toolbar",
    "what": "Correcting a misplaced ruler appears to need the Select tool and a remove step, while the prominent 'Clear annotations' button removes every annotation on the open slides. With auto-save, a slip is committed immediately and the obvious fix is destructive.",
    "evidence": "Tooltip on Clear annotations: 'Remove every annotation on the open slides'. No undo control in the toolbar.",
    "cost": "Possible loss of colleagues' annotations, or stray measurements left on the record",
    "also_hits": ["shared slides with multiple annotators", "second-opinion review"]
  },
  {
    "id": "F10",
    "kind": "predicted",
    "type": "missing context",
    "where": "Pathology > Worklist > 'Slides without a case'",
    "what": "The slide is not attached to a case or accession, so the saved measurement has no specimen type, site, clinical history or report to flow into. The patient is shown only as 'Patient N931738 · N931738'.",
    "evidence": "Worklist showed 'My cases (0)', 'All cases (0)' and the slide only under 'Slides without a case (1)'.",
    "cost": "The measurement cannot be tied to a report or sign-out; the clinician will not see it in a result",
    "also_hits": ["physician reading the pathology result in the EHR", "coder and billing roles needing an accession"]
  },
  {
    "id": "F11",
    "kind": "predicted",
    "type": "unclear provenance",
    "where": "Pathology > Slide viewer annotations",
    "what": "The saved annotation shows no author, timestamp or magnification on screen, and the ruler has no label field to say what it measures.",
    "evidence": "On-slide label reads only '13.70 mm'; the status line reads only '1 saved annotation'.",
    "cost": "A later reader cannot tell who measured what, or why",
    "also_hits": ["audit and QA", "multi-pathologist consensus", "demo sessions where all users share one sign-in"]
  }
]
```