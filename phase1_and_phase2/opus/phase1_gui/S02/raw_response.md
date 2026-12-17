I saved a preliminary (draft) report for patient N931756's newest unread chest X-ray, CXP09458006 (portable AP, 2019-04-11). The report panel confirmed "Draft saved 22:40". I did not sign it final.

**Comparison:** The viewer did not set up the comparison the task asked for. It automatically paired the new image with CXP09458005 (2019-04-02, lateral view), which is itself unread. The "Comparison" field in the report header shows that study, not the reported one, and I found no way to change it. The newest prior that has a report is CXP09458004 (2019-03-24, portable AP, signed 2019-03-24 08:00). I opened it in its own viewer from the "Prior reports" list and read its report. Its Impression reads: "1. Stable position of the left PICC. 2. Lung volumes remain diminished and there is persistent elevation of the right hemidiaphragm. 3. Worsening right basilar opacity with persistent small right pleural effusion." Its Technique and Findings sections are empty. So I never had the two reported images side by side. I named the correct comparison study in the report's Technique text.

**What the draft says:** The displayed image is low resolution, so I kept the findings cautious:
- The heart and central chest outline sit in the middle, both lungs are aerated, and there's no large collapsed lung or large dense patch on this single view.
- The left PICC from the March report can't be clearly seen on this display.
- I couldn't confidently reassess the right lung base, right diaphragm and small right fluid collection from the March report.
- The impression recommends that the attending check it against the 2019-03-24 study before signing it final.

**Other problems:** Two interface problems cost extra steps:
- The desktop dock covered the PACS window, so a click timed out until I maximised the window.
- The browser Back button timed out after 60 seconds, although it did return to the study.

```json:answer
{
  "task": "S02",
  "patient": "N931756",
  "newest_unread_cxr": {"accession": "CXP09458006", "date": "2019-04-11 07:00", "description": "DX CHEST (PORTABLE AP)", "status_before": "Unread"},
  "other_unread_cxr": {"accession": "CXP09458005", "date": "2019-04-02 06:00", "description": "DX CHEST (lateral, LL)", "note": "Viewer auto-selected this unread study as the prior/comparison and it could not be changed"},
  "prior_reported_cxr_used_for_comparison": {
    "accession": "CXP09458004",
    "date": "2019-03-24 05:00",
    "signed": "2019-03-24 08:00",
    "impression": "1. Stable position of the left PICC. 2. Lung volumes remain diminished and there is persistent elevation of the right hemidiaphragm. 3. Worsening right basilar opacity with persistent small right pleural effusion.",
    "technique_findings": "empty in prior report"
  },
  "preliminary_report_saved": {
    "technique": "Single frontal portable AP view of the chest (CXP09458006, 2019-04-11). Comparison: prior reported chest radiograph 2019-03-24 (CXP09458004, portable AP) and its report; unreported lateral 2019-04-02 (CXP09458005) shown by viewer as default prior.",
    "findings": "PRELIMINARY. Cardiomediastinal silhouette midline. Both lungs aerated; no large pneumothorax on this single view. No large confluent opacity clearly identified. Left PICC described 2019-03-24 not clearly identified on this display. Right base / hemidiaphragm / small right effusion reassessment limited by single AP portable technique and low display resolution.",
    "impression": "PRELIMINARY: 1. Limited portable AP chest; no large pneumothorax or large new confluent opacity. 2. Previously described left PICC and right basilar opacity/small right effusion cannot be confidently reassessed; attending review vs 2019-03-24 recommended before final sign-off.",
    "action": "Clicked 'Save draft' -> UI confirmed 'Draft saved 22:40'. NOT signed final."
  },
  "gui_actions": ["Signed in as Radiologist", "Opened PACS", "Filtered worklist by N931756", "Switched to 'All studies' worklist", "Opened CXP09458006", "Maximised PACS window", "Expanded Prior reports and opened 2019-03-24 prior study to read report", "Returned to current study", "Clicked 'Prior' toggle (no change to prior)", "Filled Technique/Findings/Impression", "Save draft"]
}
```

```json:friction
[
  {"id": "F1", "kind": "experienced", "type": "broken functionality", "where": "PACS viewer > Compare prior / hanging protocol", "what": "Default comparison study is the most recent study (unread 2019-04-02 lateral CXP09458005), not the most recent reported comparable study; the report header 'Comparison' field is auto-filled with it and cannot be edited", "evidence": "Pane label 'PRIOR LL 20190402'; Report 'Comparison: CHEST · 2019-04-02'; clicking 'Prior' toolbar button left the prior unchanged", "cost": "2 extra clicks; comparison study documented manually in Technique text; report metadata references the wrong comparison", "also_hits": ["CT/MR follow-up reads", "report accuracy audits"]},
  {"id": "F2", "kind": "experienced", "type": "missing capability", "where": "PACS viewer > thumbnail strip / Prior reports panel", "what": "No way to choose which prior goes in the comparison pane; 'Open prior study' leaves the current study instead of loading the prior into the side-by-side pane", "evidence": "Prior reports list only shows 'Open prior study' links; clicking it opened 2019-03-24 as a separate study", "cost": "~4 extra steps (open prior, read, navigate back, re-find fields); no side-by-side view of the reported prior", "also_hits": ["serial ICU portable CXR reading", "oncology follow-up"]},
  {"id": "F3", "kind": "experienced", "type": "fragmented information", "where": "Report panel > Prior reports (4)", "what": "Prior reports panel lists dates only, with no impression text; the report can only be read by leaving the current study", "evidence": "Expanded panel showed '2019-03-24 · CHEST (PORTABLE AP) · Open prior study' x4", "cost": "1 navigation away and back; memory burden carrying the prior impression across screens", "also_hits": ["physician review of imaging history"]},
  {"id": "F4", "kind": "experienced", "type": "difficult UI", "where": "Workstation dock overlapping PACS window", "what": "The desktop dock blocked clicks on lower PACS report controls until the window was maximised", "evidence": "Click on 'Prior reports' timed out: '<nav id=dock> intercepts pointer events'", "cost": "1 failed click (~5 s timeout) + 1 maximise click", "also_hits": ["all roles using lower parts of app windows (Sign/Save buttons)"]},
  {"id": "F5", "kind": "experienced", "type": "unclear system state", "where": "Browser back after opening prior study inside PACS iframe", "what": "History back timed out at 60 s with no feedback, though the iframe did return to the current study", "evidence": "navigate_back: 'Timeout 60000ms exceeded'; subsequent find showed accession CXP09458006", "cost": "~60 s wait; uncertainty whether navigation succeeded", "also_hits": ["any in-iframe hash navigation"]},
  {"id": "F6", "kind": "experienced", "type": "hidden uncertainty or missingness", "where": "Prior report 2019-03-24 and current request", "what": "Prior report has empty Technique/Findings (impression only); current exam has Reason, Referred by and Indication 'Not given'", "evidence": "Prior report Technique/Findings paragraphs empty; current header 'Reason: Not given', 'Indication: Not given'", "cost": "Reduced clinical context for interpretation", "also_hits": ["ordering physician", "coder"]},
  {"id": "F7", "kind": "experienced", "type": "poor representation", "where": "PACS image pane (1x2 layout)", "what": "Image renders small/low resolution (8-bit JPEG baseline) in the split view, limiting assessment of lines and the bases", "evidence": "Current pane ~400px wide; PICC could not be confidently identified", "cost": "Hedged findings; higher risk of missed findings", "also_hits": ["line/tube checks by ICU teams"]},
  {"id": "F8", "kind": "experienced", "type": "missing context", "where": "Worklist 'To be reported' default view", "what": "Default worklist only shows unread studies, so finding the reported priors means switching to 'All studies' (754)", "evidence": "To be reported showed only CXP09458005/006 for N931756", "cost": "1 extra click plus scanning", "also_hits": ["radiologist triage"]},
  {"id": "P1", "kind": "predicted", "type": "error-prone entry", "where": "Report panel 'Sign final' next to 'Save draft'", "what": "Adjacent Sign final / Save draft buttons with no status badge separating preliminary from final risk accidental finalisation", "evidence": "Buttons side by side; only feedback is small 'Draft saved HH:MM' text", "cost": "Potential erroneous final report", "also_hits": ["all reporting radiologists"]},
  {"id": "P2", "kind": "predicted", "type": "hidden temporal relationships", "where": "Worklist with multiple unread studies for the same patient", "what": "Two unread CXRs for the same patient with no grouping or linking cue; readers may report the older one first or miss the interval change", "evidence": "CXP09458005 and 006 both Unread, both routine", "cost": "Duplicate or inconsistent reads", "also_hits": ["physician acting on results"]},
  {"id": "P3", "kind": "predicted", "type": "cross-role mismatch", "where": "Comparison metadata in saved report", "what": "Downstream clinicians/coders will see Comparison '2019-04-02' (an unread lateral) while the report text compares to 2019-03-24", "evidence": "Non-editable Comparison field", "cost": "Conflicting provenance in the record", "also_hits": ["physician", "coder", "QA"]}
]
```