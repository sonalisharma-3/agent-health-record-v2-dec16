Patient **N931724**'s active plan does **not** require prior authorization for surveillance CT angiography of the abdominal aorta (**CPT 74175**). No prior authorization request was submitted.

### Summary of Findings (EHR Billing)
- **Active Coverage (`Billing → Coverage`)**: Patient **N931724** is covered under **Primary: Plan 2 (Medicaid managed care)** (Insurer 1, Member #`291060517`, effective `2026-01-01`, deductible `$0.00 / $0.00`, out-of-pocket `$0.00 / $0.00`, assigned via `payer mix, seed 20261201`). No secondary coverage is listed.
- **Plan Authorization Rules (`Billing → Set-up → Plans & Medical policies`)**:
  - **Plan 2 (Medicaid managed care)** requires authorization only for: `J0885, J0881, S2152, 71275, 1364430, LTCH-ADMIT, 72148`.
  - **CPT `74175`** is not on Plan 2's prior authorization list (nor on any other configured plan's list).
  - The only aortic CTA medical policy (`SIM-CTA-AORTA`, *"Surveillance CT angiography of the thoracic aorta (SIMULATED policy)"*) applies specifically to **CPT `71275`** (thoracic aorta, ICD-10-CM `I71.2x` / `I77.810`), not abdominal aortic CTA (`74175`).
- **Interactive Authorization Check (`Billing → Authorization work queue → Ask for authorization → Check if authorization is needed`)**:
  - Checked Patient **N931724** with Service code **`74175`**.
  - System result: **"No authorization needed. None of these services is on this plan's list of services that need authorization"**.
  - Closed the modal via **Cancel → Discard** without submitting a request.

```json:answer
{
  "task_id": "S14",
  "patient_id": "N931724",
  "service_description": "Surveillance CT angiography of the abdominal aorta",
  "cpt_code": "74175",
  "indication": "Abdominal aortic dissection",
  "active_plan": {
    "plan_name": "Plan 2 (Medicaid managed care)",
    "insurer": "Insurer 1",
    "coverage_order": "Primary",
    "member_number": "291060517",
    "effective_from": "2026-01-01",
    "deductible_met": "$0.00 of $0.00",
    "out_of_pocket_so_far": "$0.00 of $0.00",
    "plan_pa_required_codes": [
      "J0885",
      "J0881",
      "S2152",
      "71275",
      "1364430",
      "LTCH-ADMIT",
      "72148"
    ]
  },
  "prior_authorization_required": false,
  "authorization_check_message": "No authorization needed. None of these services is on this plan's list of services that need authorization",
  "related_policy_checked": "SIM-CTA-AORTA (Surveillance CT angiography of the thoracic aorta) — applies only to CPT 71275, not CPT 74175",
  "request_submitted": false,
  "actions_performed": [
    "Signed in as Billing specialist and opened EHR (landed on Business office / Billing).",
    "Opened Billing → Coverage tab, selected Patient N931724, and verified Primary: Plan 2 (Medicaid managed care).",
    "Clicked Check eligibility (blocked for Billing specialist with toast: 'This is done by: administrator, physician, nurse, coder').",
    "Opened Billing → Set-up tab, inspected Plan 2's 'Needs authorization' list and confirmed CPT 74175 is absent; inspected policy SIM-CTA-AORTA and confirmed it only applies to CPT 71275 (closed via Cancel without modifying).",
    "Opened Billing → Authorization work queue → Ask for authorization, selected Patient N931724, entered CPT 74175, and clicked 'Check if authorization is needed' — confirmed 'No authorization needed'.",
    "Exited the authorization form via Cancel → Discard without submitting a request."
  ]
}
```

```json:friction
[
  {
    "id": "F1",
    "kind": "experienced",
    "type": "difficult UI",
    "where": "EHR → Billing → Coverage tab ('Patient' combobox) and Authorization work queue → 'Ask for authorization' dialog ('Patient' combobox)",
    "what": "Both Patient dropdowns list ~140+ patients in an arbitrary, unsorted order (e.g., N931732..N931738, N931709, N931679, ..., N931724 at position ~39) with no search or filter input.",
    "evidence": "Had to scan through a long unsorted native <select> list twice (once in Coverage and again in Ask for authorization) to locate Patient N931724.",
    "cost": "Extra scanning time on every billing lookup; high risk of selecting a look-alike MRN (e.g., N931723 or N931725) for human users.",
    "also_hits": [
      "Billing specialists",
      "Coders",
      "Schedulers",
      "Any task requiring patient lookup in Billing"
    ]
  },
  {
    "id": "F2",
    "kind": "experienced",
    "type": "cross-role mismatch",
    "where": "EHR → Billing → Coverage tab → 'Check eligibility' button",
    "what": "The 'Check eligibility' button is rendered as enabled and clickable for the Billing specialist role, but clicking it fails with a console error and status toast: 'This is done by: administrator, physician, nurse, coder'.",
    "evidence": "After selecting Patient N931724 in Coverage and clicking 'Check eligibility', the UI displayed the error toast 'This is done by: administrator, physician, nurse, coder' and logged 1 console error.",
    "cost": "1 wasted click and error state; prevents a Billing specialist from running eligibility verification—a core billing workflow—without switching roles.",
    "also_hits": [
      "Billing specialists verifying active coverage before PA or claims",
      "Front-desk / schedulers"
    ]
  },
  {
    "id": "F3",
    "kind": "experienced",
    "type": "fragmented information",
    "where": "EHR → Billing across Coverage, Set-up, and Authorization work queue tabs",
    "what": "Verifying a patient's active plan, its PA-required codes, and running the PA requirement check are split across three separate tabs, and the 'Ask for authorization' dialog never displays which active plan is being checked for the selected patient.",
    "evidence": "Had to visit Coverage (to see Plan 2), Set-up (to inspect Plan 2's 'Needs authorization' list and medical policies), and Authorization work queue → Ask for authorization (to run 'Check if authorization is needed', which only returned 'this plan's list' without naming Plan 2).",
    "cost": "3 tab switches + modal open/close and mental cross-referencing of patient-to-plan mapping.",
    "also_hits": [
      "Billing specialists",
      "Physicians",
      "Nurses",
      "All prior authorization triage tasks"
    ]
  },
  {
    "id": "F4",
    "kind": "experienced",
    "type": "poor representation",
    "where": "EHR → Billing → Set-up → Medical policies table → row click ('Confirm a policy' dialog)",
    "what": "Clicking a medical policy row to inspect which CPT/ICD codes it covers opens an editable raw JSON textbox inside a 'Confirm a policy' modal with the version pre-bumped to '2' and an active 'Confirm' button, rather than a read-only human-readable policy viewer.",
    "evidence": "Clicking 'Surveillance CT angiography of the thoracic aorta (SIMULATED policy)' opened a modal titled 'Confirm a policy' containing minified JSON ('\"version\": \"2\"', '\"appliesTo\": [ { \"code\": \"71275\" ... } ]') and a 'Confirm' button; had to click Cancel to avoid modifying the policy.",
    "cost": "1 extra Cancel click and cognitive effort to parse raw JSON; high risk of accidentally saving a new policy version while trying to read criteria.",
    "also_hits": [
      "Billing specialists",
      "Coders",
      "Administrators",
      "Physicians reviewing PA criteria"
    ]
  },
  {
    "id": "F5",
    "kind": "experienced",
    "type": "unclear system state",
    "where": "EHR → Billing → Authorization work queue → 'Ask for authorization' dialog",
    "what": "There is no standalone read-only PA check tool; checking whether PA is needed requires entering data into the submission modal, after which 'Send to the insurer' remains enabled despite 'No authorization needed', and clicking Cancel triggers an extra 'Discard changes?' confirmation modal.",
    "evidence": "After 'Check if authorization is needed' returned 'No authorization needed. None of these services is on this plan's list of services that need authorization', 'Send to the insurer' stayed enabled, and clicking 'Cancel' opened 'Discard changes? This form has unsaved changes.' requiring a second 'Discard' click.",
    "cost": "2 extra clicks to exit a read-only check; ambiguous whether anything was saved or queued.",
    "also_hits": [
      "Billing specialists",
      "Clinicians checking PA requirements before ordering"
    ]
  },
  {
    "id": "F6",
    "kind": "predicted",
    "type": "error-prone entry",
    "where": "EHR → Billing → Authorization work queue → 'Ask for authorization' dialog ('Send to the insurer' button)",
    "what": "Leaving 'Send to the insurer' enabled (and unguarded) even after the CRD check explicitly reports 'No authorization needed' allows users to accidentally submit unnecessary PA requests.",
    "evidence": "Observed 'Send to the insurer' button remained enabled with pointer cursor immediately after the status banner stated 'No authorization needed'.",
    "cost": "Unnecessary PA submissions, wasted payer review cycles, and cluttered authorization work queues.",
    "also_hits": [
      "Billing specialists",
      "Insurance Payers",
      "Automated agents"
    ]
  },
  {
    "id": "F7",
    "kind": "predicted",
    "type": "missing context",
    "where": "EHR → Billing → Set-up → Plans ('Needs authorization' column) and 'Reference data loaded' table",
    "what": "PA-required services are displayed as raw unlabelled codes (e.g., 'J0885, J0881, S2152, 71275, 1364430, LTCH-ADMIT, 72148') without human-readable names, and all reference code sets (ICD-10-CM, HCPCS Level II, NCCI edits, fee schedules) show 'Nothing loaded'.",
    "evidence": "Observed raw code strings in the Plans table and 'Nothing loaded. Run: npm run import -- --payer-reference <folder>' in Set-up.",
    "cost": "Users must memorize or externally verify CPT/HCPCS/RxNorm codes, increasing risk of confusing similar codes (such as 71275 thoracic CTA vs. 74175 abdominal CTA).",
    "also_hits": [
      "Billing specialists",
      "Coders",
      "Clinicians"
    ]
  },
  {
    "id": "F8",
    "kind": "predicted",
    "type": "information overload",
    "where": "EHR → Billing → Authorization work queue table",
    "what": "The authorization work queue displays 27+ mixed rows (Submitted, More information needed, Approved, Denied, 15-day-late items, and duplicate patient/service entries such as three '72148' rows for Patient N931664) with no search box, status filter, or column sorting.",
    "evidence": "Observed all 27 rows rendered in a single unfiltered table on the Authorization work queue tab.",
    "cost": "Slow manual scanning to check whether a patient already has an active or pending PA before creating a duplicate request.",
    "also_hits": [
      "Billing specialists",
      "Insurance Payers",
      "Care coordinators"
    ]
  },
  {
    "id": "F9",
    "kind": "predicted",
    "type": "cross-role mismatch",
    "where": "EHR global top navigation bar (signed in as Billing specialist)",
    "what": "Clinical counters ('3 unsigned', 'Draft Notes: 3', 'Portal Notifications: 10', 'Inbox: 24') and an unrestricted 'Work as' role-switcher dropdown are shown to the Billing specialist, while billing-specific actions like 'Check eligibility' are restricted to other roles.",
    "evidence": "Observed '3 unsigned', 'Draft Notes: 3', 'Portal Notifications: 10', 'Inbox: 24', and the 14-role 'Work as' combobox in the EHR header while logged in as Billing specialist.",
    "cost": "Visual distraction from irrelevant clinical badges and confusion over actual role permissions.",
    "also_hits": [
      "Billing specialists",
      "Coders",
      "Schedulers",
      "Bed managers"
    ]
  }
]
```
