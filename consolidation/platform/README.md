# Hospital desktop

An unbranded hospital workstation: one server and one database behind a set of browser applications for clinical care, imaging, laboratory, pharmacy, nursing, beds, remote monitoring, the patient portal and insurance. Every action is written to an append-only log together with a FHIR `AuditEvent`. The hospital starts empty and ships with no patient data; you load synthetic or public de-identified data yourself (`docs/DATA.md`). Do not load real patient data.

## The applications

The desktop (`/`) is a workstation with a lock screen, a menu bar and a dock. Every application opens in a window and they share the selected patient.

| Application | Address | What it does |
|---|---|---|
| EHR | `/ehr/` | Dashboard, patient list, chart (summary, chart review, problems, allergies, medications, vitals, notes, orders, results, imaging, ECG, encounters, messages, coverage), ordering and prescribing with the order lifecycle, co-signature of nurse-entered orders, results with critical-result acknowledgement, notes and signing, scheduling and front desk, inbox and work lists, billing and coding, administration (audit log, datasets, people, storage, settings) |
| Nursing (in the EHR) | `/ehr/` | Work list, medication administration record with the five rights and barcode checks, flowsheets with NEWS2, intake and output, education, care plans |
| PACS | `/pacs/` | Imaging worklist with reading locks, the DICOM viewer (2D, MPR and volume layouts, hanging protocols, measurements, segmentation, structured reports, presentation states), reporting with templates, macros, critical findings and addenda, and DICOM upload |
| Pathology | `/pathology/` | Case worklist and accessioning, whole-slide viewer, annotations and measurements, image analysis tools, stain requests, sign-out reports |
| Lab | `/lab/` | Specimen collection with scans, receipt and accessioning, result entry with flags and delta checks, two-person verification or auto-verification, phoned critical values, quality control, HL7 message log |
| Pharmacy | `/pharmacy/` | Verification queue with automatic checks (allergy, interaction, dose, renal), queries to the prescriber, emergency override review, dispensing with a second checker for controlled drugs, labels, ward view |
| Beds | `/beds/` | Bed board by unit, admissions waiting for a bed, transfers, discharges, cleaning, blocking and reservations, unit rules (isolation, sex of bay) |
| Monitoring | `/monitoring/` | Remote patient monitoring: programmes, devices, home readings, thresholds, alerts and their actions |
| Patient Portal | `/portal/` | A patient's own record: results released to them, medications, notes, imaging, appointments, messages, refill requests, home readings, insurance card, bills and appeals |
| Payer Portal | `/payer/` | The insurer side: prior authorization and concurrent review queues, the review workbench, claims adjudication, appeals, peer-to-peer, audits; and the provider office view |

Behind the applications the server offers a FHIR R4 API (and an R5 face), DICOMweb and a DIMSE gateway, HL7 v2 over HTTP and MLLP, CDS Hooks as client and service host, SMART on FHIR and UDAP, Bulk Data export, Subscriptions, C-CDA, IPS, XDS.b, XCA and MHD document sharing, IEEE 11073 SDC devices, patient consent on every read path, and the insurance engine (X12 5010 and the Da Vinci guides). See `docs/STANDARDS.md`.

## Start it

Requires Node 22 and PostgreSQL (SQLite works for local trials).

```
npm install
npm run setup
npm run dev
```

`npm run setup` asks which database and storage to use, tests the connection and writes `.env`; it never creates or loads data. To run without it, put `DATABASE_URL=postgres://...` in `.env`, or use a local SQLite file with `DB_BACKEND=sqlite`. Migrations run when the server starts. The server listens on http://localhost:3000 and prints the address of every application.

```
npm run check        checks the repository holds no data files
npm run db:migrate   applies migrations without starting the server
npm run db:backup    makes a backup (--restore <file> restores one)
npm test             runs the unit and API tests
```

Load data at run time (`docs/DATA.md`):

```
npm run import -- --fhir path/to/synthea/output/fhir --assign-mrn --synthetic --source Synthea --licence "Apache 2.0" --i-confirm-not-real-patient-data
npm run import -- --dicom path/to/public-dicom --create-patients --synthetic --source "Public set" --i-confirm-not-real-patient-data
npm run import -- --ecg path/to/wfdb-records --create-patients --synthetic --source "ECG set" --i-confirm-not-real-patient-data
npm run import -- --slides path/to/slides --patient <MRN> --synthetic --source "Slides" --i-confirm-not-real-patient-data
npm run import -- --hospital --layout path/to/your/layout.json
```

## Sign-in

How people get in is set when the server starts (`docs/SECURITY.md`, `docs/DEPLOY.md`):

- **Open** (the default, on this computer only): whoever runs the platform continues as the Administrator from the lock screen. People the Administrator invites (EHR, Administration, People) sign in with their email and the password they chose with their one-time invitation link.
- **Locked** (`ADMIN_PASSWORD`): nothing is served until someone signs in. The person who runs the platform uses the admin password; invited people use their own.
- **Demo** (`DEMO_MODE=true`): the lock screen offers "Try as" a role, with no password. Try as Patient is given a patient at random.
- **Hosted** (`SESSION_SECRET`): sign in with an email and a chosen role; the emails in `ADMIN_EMAILS` may sign in as Admin with the admin password. Required when other computers can reach the server or when `RESTRICTED_DATA=true`.

## Roles

One permission map (`server/lib/roles.mjs`, served by `GET /auth/roles`) decides which applications, screens and chart tabs each role sees and what it may write. The server applies the same map to every write; a refused write answers `403` with the roles that may, and is logged.

The default map:

| Role | Applications | Lands on | May write |
|---|---|---|---|
| Administrator | every application | EHR dashboard | everything a person may do, including managing people and deciding for the insurer |
| Physician | every application | EHR dashboard | everything a person may do |
| Nurse | every application | Work list | everything a person may do |
| Coder | EHR (chart read-only) | Billing | coding and claims |
| Patient | Patient Portal | Portal home | messages, refill and appointment requests, home readings |
| Insurance Payer | Payer Portal | Review bench | insurer decisions, including medical-necessity denials and appeal decisions |

With `ROLE_MAP=detailed` the server uses the detailed clinical roles instead: Physician, Nurse, Pharmacist, Radiologist, Pathologist, Imaging technologist, Lab technologist, Bed manager, Scheduler, Billing specialist, Patient and Administrator, each with its own applications, chart tabs and writes (for example only a pharmacist verifies or dispenses, a nurse enters medication orders only as verbal, telephone or protocol orders that wait for a physician's co-signature, and a scheduler books appointments). In demo mode "Try as" then offers every one of these roles.

Clinical approvals are enforced by the server whatever the role map: nurse-entered orders wait for a physician co-signature; medication orders wait for pharmacist verification (an emergency override on a STAT order is logged and reviewed); controlled-drug dispensing and high-alert administration need a second person; critical results are acknowledged and phoned values are read back; laboratory results can require a second technologist to verify.

## The log and the time machine

Every action writes a TraceStep (what it saw, what it did, why, who, when) and, for clinical actions, a FHIR `AuditEvent`, in the same transaction as the change. Records are never overwritten: every save is a new version, so any screen can show the chart "as of" a past time (read-only). The EHR's Administration, Audit log shows the audit trail; `GET /api/audit/log` returns the action log.

## Documentation

| File | What it covers |
|---|---|
| `docs/ARCHITECTURE.md` | The pieces, the log, the time machine, the SQL schema, extension points |
| `docs/API.md` | Every route |
| `docs/DATA.md` | Loading Synthea, public DICOM, WFDB ECG and slide data; the dataset register and source flags |
| `docs/DEPLOY.md`, `docs/DEPLOY-GCP.md` | Running, settings, backup, PostgreSQL, Google Cloud |
| `docs/SECURITY.md` | Sign-in, what the build protects and what it does not |
| `docs/STANDARDS.md` | Standards and their status |
| `docs/NURSING.md` | Nurse tabs, the MAR and five rights, NEWS2, intake and output, work list |
| `docs/LAB.md` | Specimen lifecycle, result entry and verification, critical values, QC, auto-verification |
| `docs/PHARMACY.md` | Verification queue, review checks, decisions, dispensing, emergency override |
| `docs/BEDS.md` | Bed management: locations, bed states, constraints, routes, HL7 hooks |
| `docs/VIEWER.md` | The PACS viewer engines and measurements |
| `docs/PATHOLOGY.md` | Cases, slides, the whole-slide viewer and analysis |
| `docs/RPM.md` | Remote patient monitoring |
| `docs/CDS-HOOKS.md` | CDS Hooks as client and service host, built-in services, cards, feedback |
| `docs/HL7V2.md` | The HL7 v2 bridge |
| `docs/PAYER.md` | Insurance, billing and the payer portal |
| `docs/INCIDENT-RUNBOOK.md` | What to do when something goes wrong |
| `docs/LICENSES.md` | Third-party code and its licences |

## Browser tests

The browser tests drive the applications in a real browser. They need Playwright and a Chromium-family browser, which are not project dependencies:

```
PLAYWRIGHT_MODULE=/path/to/playwright/index.js node tests/e2e/apps-open.mjs
PLAYWRIGHT_MODULE=/path/to/playwright/index.js node tests/e2e/ui.mjs
```

`CHROME_PATH` names a browser executable when Google Chrome is not installed.

## Terminology

The built-in catalogue in `server/lib/catalog.mjs` (medications, lab tests, panels, imaging procedures, problems) is an unverified starter set. Replace it with official codes from https://loinc.org and https://www.nlm.nih.gov/research/umls/rxnorm before relying on it.
