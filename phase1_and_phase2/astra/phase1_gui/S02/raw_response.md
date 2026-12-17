```json:answer
{
  "patient": "N931756",
  "study": "Portable AP chest X-ray, 2019-04-11 07:00",
  "accession": "CXP09458006",
  "comparison": "Reviewed the 2019-03-24 portable AP image and its report. The intervening 2019-04-02 chest study was unread.",
  "impression": "Interval resolution of the right basilar opacity and small right pleural effusion. No acute cardiopulmonary abnormality evident.",
  "action": "Saved the preliminary report using Save draft.",
  "confirmation": "Draft saved 23:33"
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "hidden temporal relationships",
    "where": "PACS comparison pane",
    "what": "The default comparison was the intervening unread lateral study. The latest reported portable AP study was under Prior reports.",
    "evidence": "The pane showed PRIOR LL 20190402. Expanding Prior reports exposed the 2019-03-24 portable AP study.",
    "cost": "Two clicks to expand Prior reports and open the reported comparison.",
    "also_hits": ["Radiologists comparing serial examinations"]
  },
  {
    "id": "F2",
    "kind": "experienced",
    "type": "poor recovery",
    "where": "Back one level after viewing the prior report",
    "what": "Back returned to the worklist, requiring the current study to be located again.",
    "evidence": "After opening the March 24 report and clicking Back, the worklist displayed many identically labeled Open study CHEST (PORTABLE AP) buttons.",
    "cost": "One accession lookup and one additional click to reopen CXP09458006.",
    "also_hits": ["Readers reviewing multiple priors"]
  },
  {
    "id": "F3",
    "kind": "predicted",
    "type": "unclear system state",
    "where": "PACS report editor",
    "what": "The field-completion indicator could mislead a reader checking whether a report is ready.",
    "evidence": "The editor displayed All fields filled while Technique, Findings and Impression appeared empty before entry.",
    "cost": "Future readers may need to inspect all three fields manually.",
    "also_hits": ["Radiologists resuming drafts", "Report reviewers"]
  }
]
```