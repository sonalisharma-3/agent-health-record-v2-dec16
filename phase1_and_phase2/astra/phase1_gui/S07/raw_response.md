```json:answer
{
  "patient": "N931688",
  "ecg": "2140-10-03 04:33",
  "prior_ecg": "2140-09-17 08:47",
  "interpretation": "Sinus tachycardia at 112 bpm with new bifascicular block (right bundle branch block and left posterior fascicular block). The prior ECG showed sinus rhythm at 90 bpm. QRS widened from 95 to 126 ms, QRS axis shifted from −27° to +138°, and reported QTc increased from 416 to 477 ms.",
  "actions": "Opened the earlier of the two October 3 ECGs, used Compare with prior, reviewed the September 17 study details, and saved the interpretation on the 04:33 ECG. Verified the saved text in the Interpretation panel."
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "unclear system state",
    "where": "EHR patient search",
    "what": "Entering the MRN left the patient list unchanged until the search was submitted.",
    "evidence": "The search box contained N931688 on two successive checks. Submitting with Enter displayed the matching chart link.",
    "cost": "One extra status check and one search submission.",
    "also_hits": ["Patient lookup"]
  },
  {
    "id": "F2",
    "kind": "experienced",
    "type": "fragmented information",
    "where": "ECG detail, Compare with prior",
    "what": "The comparison displayed both dated tracings, but the prior measurements and rhythm report were on the prior study detail screen.",
    "evidence": "The comparison showed the current QRS of 126 ms. Opening the September 17 study exposed its QRS of 95 ms and sinus rhythm report.",
    "cost": "Four navigation clicks to open the prior study and return to the target.",
    "also_hits": ["Serial QTc review", "Conduction interval comparison"]
  },
  {
    "id": "F3",
    "kind": "predicted",
    "type": "error-prone entry",
    "where": "ECG study list",
    "what": "A reader could select the later same-day tracing when asked for the first.",
    "evidence": "The 06:22 row appeared above 04:33 on October 3, and both used the button label Open.",
    "cost": "Potential wrong-study documentation and correction.",
    "also_hits": ["Same-day serial ECG review"]
  }
]
```