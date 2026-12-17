```json:answer
{
  "patient": "N931695",
  "status": "Partially complete",
  "latest_liver_tests": {
    "chart_time": "2148-09-19 13:33",
    "AST": "84 IU/L",
    "ALT": 64,
    "alkaline_phosphatase": 167,
    "total_bilirubin": 0.8
  },
  "assessment": "Elevated aminotransferases and alkaline phosphatase with normal total bilirubin. The chart documents alcohol dependence and alcohol withdrawal delirium. Alcohol may contribute, but the cause is uncertain.",
  "note": "Saved “Abnormal liver tests” as an unsigned draft, including the assessment and plan to repeat the hepatic panel.",
  "order": "No follow-up order was placed. The EHR required a catalogue selection and showed no selectable hepatic panel."
}
```

```json:friction
[
  {
    "id": "E1",
    "kind": "experienced",
    "type": "missing capability",
    "where": "Patient chart > Orders > New order",
    "what": "The order search accepted text but exposed no selectable hepatic panel.",
    "evidence": "Searches included “hepatic”, “Hepatic function panel”, “liver” and “panel”. Clicking Sign order returned “Choose an order from the catalogue list”. + Add Order reopened the same form and cleared the entries. The visible templates were CMP, CBC and Lipid.",
    "cost": "One rejected signing attempt, multiple searches and one form reset. The requested order remains outstanding.",
    "also_hits": ["Physicians placing follow-up lab orders"]
  },
  {
    "id": "E2",
    "kind": "experienced",
    "type": "fragmented information",
    "where": "Chart summary and Labs",
    "what": "Alcohol history, laboratory values and the AST reference range required separate views.",
    "evidence": "The summary listed alcohol dependence and withdrawal delirium. The Labs grid showed AST 84. Opening that result showed 84 IU/L and a reference range of 0–40 IU/L.",
    "cost": "One click to open Labs and two clicks to open and close the AST detail.",
    "also_hits": ["Clinicians documenting consultations"]
  },
  {
    "id": "P1",
    "kind": "predicted",
    "type": "hidden uncertainty or missingness",
    "where": "Labs grid",
    "what": "A reviewer could mistake a newer entry without a displayed value for the latest total bilirubin.",
    "evidence": "The grid showed “Bilirubin undefined” on 2148-09-21 and a separate “Bilirubin, Total 0.8” on 2148-09-19.",
    "cost": "Future reviewers may need to check the analyte label and result detail before reporting a trend.",
    "also_hits": ["Nurses reviewing results", "Physicians preparing handoffs"]
  }
]
```