```json:answer
{
  "patient": "N931738",
  "slide": "MSB-01188-01-02.svs",
  "largest_fragment": "Lowermost tissue fragment",
  "longest_dimension_mm": 13.68,
  "action": "Used the Ruler to measure the straight-line distance from the fragment’s left tip to its upper-right tip.",
  "verification": "The viewer displayed “Length 13.68 mm” and “1 saved annotation”."
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "difficult UI",
    "where": "Pathology worklist, Slides without a case",
    "what": "The workstation dock covered the slide’s Open button.",
    "evidence": "The first Open click timed out after 5 seconds because the dock intercepted pointer events. Clicking above the dock allowed the retry to succeed.",
    "cost": "One 5-second timeout, one recovery click, and one retry.",
    "also_hits": ["Worklist actions near the bottom of the screen"]
  },
  {
    "id": "F2",
    "kind": "experienced",
    "type": "unclear system state",
    "where": "Whole-slide viewer immediately after opening",
    "what": "The initial image showed only portions of the fragments while tiles loaded.",
    "evidence": "Black rectangular gaps obscured tissue tips in the first screenshot. The next screenshot showed the complete slide.",
    "cost": "One additional screenshot about 2 seconds later to verify the boundaries before measuring.",
    "also_hits": ["Whole-slide review", "Tissue annotation"]
  },
  {
    "id": "F3",
    "kind": "predicted",
    "type": "error-prone entry",
    "where": "Slide viewer toolbar",
    "what": "Ruler and Line could be confused when a calibrated measurement is needed.",
    "evidence": "Both tools are visible and accept two endpoint clicks. The Ruler tooltip explicitly identifies measurement units.",
    "cost": "Selecting Line could require removing the shape and repeating the two endpoint clicks with Ruler.",
    "also_hits": ["Future pathologists measuring tissue", "Agents annotating slides"]
  }
]
```