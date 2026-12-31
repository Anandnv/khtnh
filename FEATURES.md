# Tirur Nursing Home — Feature List

Independent clinic prescription & clinical-notes workstation for
**Tirur Nursing Home (Haven Health LLP), Dr. K. Alikutty Road, Tirur,
Malappuram, Kerala 676101**.

Status key: ✅ shipped in this codebase · 🚧 not included (planned/roadmap).

---

## 1. Roles & access control ✅

Five account types, enforced in UI **and** in Firestore security rules
(`firestore.rules`, deny-by-default — no role can escalate itself):

| Role | Who | Can do |
| --- | --- | --- |
| **Admin** | The clinic-admin Google account (`VITE_ADMIN_EMAIL`, default `anandnv.kh@gmail.com`) | Everything, plus Staff Management (invites, role/active changes) |
| **Doctor** | `role: doctor` + registration number | Patient lookup/edit, clinical notes (only role that can read/create/edit notes), prescriptions, print, full audit history |
| **Reception** | `role: reception` | Register/search patients, edit patient basics. **No** clinical notes, **no** prescriptions |
| **Pharmacy Staff** | `role: pharmacy` | Prescription queue, print, mark Printed/Dispensed. **No** patient mobile numbers, **no** clinical notes |
| **Pharmacy In-Charge** | `role: pharmacy_incharge` | Pharmacy queue **plus** Medicine Catalog management (add/edit, Excel bulk upload) |

## 2. Sign-in & staff onboarding ✅

- Google sign-in (`signInWithPopup`); a **verified email is required** — unverified accounts see a "Verified Email Required" screen.
- First sign-in paths (AuthGate):
  - **Admin** (matching `ADMIN_EMAIL`): one-time setup — enter display name, workspace role, registration number → staff profile created.
  - **Invited staff**: if the admin pre-created an invite for that email, the profile is activated with the invited name/role/registration number.
  - **Everyone else**: "Clinic Authorization Required" — no access until invited. No self-service role assignment.
- Deactivated (`isActive: false`) staff are blocked with a "Staff Access Deactivated" screen.
- Sign-out from the sidebar; identity/role/registration number shown in the shell.

## 3. Patient management (UHID) ✅

- Patient = UHID (primary key, normalised to upper-case, validated
  `^[A-Z0-9_-]+$`), full name, age, sex (Female/Male/Other/unspecified),
  mobile number, registration date.
- **Reception** registers walk-in patients (UHID entered manually); doctors can also create details directly when a UHID is not found.
- Search/list: recent patients (live-updating via Firestore `onSnapshot`), search by UHID/name/mobile (Reception), lookup by UHID (Doctor).
- Edit patient details (Doctor/Reception/Admin only — pharmacy roles cannot read mobile PII).
- Patients can never be deleted (rules: `allow delete: if false`).

## 4. Doctor workspace — Patient Consultation ✅

- Find patient by HMIS UHID → identity confirmation modal before saving notes/prescriptions (checkbox-confirmed "Verified Patient Identity").
- **Clinical Notes timeline** (newest visit first): visit date/time, findings, recommendations/plan, follow-up advice; create & edit own notes; per-note audit history. Notes are doctor-only — pharmacy/reception are denied at rules level.
- **Prescriptions per patient**: create from a visit or standalone; fields per medicine — name, strength, dosage form, dose, route, frequency, duration, quantity, instructions; up to 20 medicines; autocomplete from the clinic medicine catalog with free-text fallback.
- Edit a prescription only while it is `Waiting to Print`; list/preview/print past prescriptions.
- "Registered & Recent Clinic Patients" quick-open list.

## 5. Printable prescriptions ✅

- A4 print layout (print CSS in `src/index.css`): hospital letterhead with
  logo, address (Tirur, Malappuram, PIN 676101), Rx reference, date/time,
  status, patient details (incl. age/sex), prescribing physician +
  registration number, medicines table (Medicine & Strength, Form, Dose,
  Route, Frequency, Duration, Qty, Instructions), "Valid for clinic
  pharmacy dispensing" footer.
- Prints identically from Doctor and Pharmacy screens; sidebar/navigation hidden when printing.

## 6. Pharmacy workspace — Print Queue ✅

- Queue tabs: **Waiting to Print / Printed / Dispensed**, plus search by UHID or patient name.
- Read-only prescription view (medicines can't be altered by pharmacy — enforced in rules).
- **Mark as Printed** → **Mark as Dispensed** (forward-only status flow; a dispensed Rx is frozen).
- Per-prescription fulfilment audit history.
- Clinical notes are explicitly hidden ("Read-only view · Clinical notes restricted").

## 7. Reception workspace ✅

- New patient registration form (name, manual UHID, age, sex, mobile).
- Live registered-patients table with search (UHID/name/mobile).

## 8. Medicine Catalog ✅ (Pharmacy In-Charge / Admin)

- Add/edit medicines: name, strength, dosage form, default route; search;
  activate/deactivate (soft-delete via `isActive` — nothing is hard-deleted).
- **Excel bulk upload** (client-side `.xlsx` parsing): downloadable template,
  columns *Medicine Name (required), Strength, Dosage Form, Default Route*;
  preview ("Ready to Import"), de-duplication by normalised medicine ID,
  batch writes, created/updated counts. Used as autocomplete source when doctors prescribe.

## 9. Staff Management ✅ (Admin only)

- Staff directory: name, email, role, registration no., Active/Inactive.
- Activate/deactivate staff and update credentials.
- Pre-authorised invites by Google email (+ name, role, registration no.);
  pending invites list with delete. Invitees activate automatically on first verified sign-in.

## 10. Audit history ✅

- Append-only audit trail (create-only; update/delete denied in rules):
  every patient, note, prescription, medicine and staff change is logged
  with actor, role, timestamp, action and summary.
- Role-scoped visibility: doctors/admin see all; pharmacy sees
  patient/prescription/medicine logs; reception sees patient logs only.
- Filter by patient UHID; per-note and per-prescription audit views in context.

## 11. Demo / training data ✅

- Admin **Staff Management → "Fictitious Sample Clinic Data"** seeder loads
  3 sample patients (`UHID-240819`, `UHID-240902`, `UHID-241015`) with dated
  notes and prescriptions — for training demos only, **not** for live hospital use.

## 12. Platform & security ✅

- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS 4; Firebase Auth, Cloud Firestore, Firebase Hosting.
- **Validation:** strict field allow-lists and length caps in both the service layer (`VALIDATION_LIMITS`) and `firestore.rules` (ghost-field injection is rejected); immutable authorship/timestamps on notes; prescription status can only move forward; orphan notes/Rx referencing a non-existent patient are rejected.
- **Realtime:** patient lists update live across stations (`onSnapshot`).
- **Error handling:** Firestore errors surface as a full-screen "Access or System Error" boundary with Reload; friendly permission/offline messaging (see `security_spec.md`).
- **No composite indexes needed:** every query is single-field (see `firestore.indexes.json`).

## 13. Data model (Firestore collections)

| Collection | Contents |
| --- | --- |
| `staff/{uid}` | Staff profile: name, email, role, registration no., active flag |
| `staffInvites/{email}` | Pre-authorised invites |
| `patients/{uhid}` | Patient record (UHID is the document ID) |
| `patients/{uhid}/clinicalNotes/{noteId}` | Doctor-only visit notes |
| `prescriptions/{rxId}` | Rx + medicines array + status lifecycle |
| `medicines/{medicineId}` | Medicine catalog |
| `auditLogs/{logId}` | Append-only audit trail |

## 14. Not included yet 🚧

Deliberately out of scope today — candidates for the hospital-ecosystem
roadmap in `README.md`:

- Patient-facing portal / patient login, appointment scheduling & tokens/queue tokens
- Billing, invoicing, payments, insurance/claims
- Lab/NIS reports, radiology, discharge summaries
- SMS/WhatsApp notifications to patients
- Pharmacy stock/inventory, expiry & purchase modules
- Multi-clinic/multi-branch tenancy, HL7/FHIR or HMIS/NABH integrations
- Offline-first mode & native mobile apps (PWA packaging is possible — Hosting config is already SPA-ready)
