# Security Specification & Hardened Rules Design (`Meridian Clinical`)

## 1. Data Invariants
1. **No Self-Assigned Roles**: Staff profiles (`/staff/{uid}`) cannot assign `'doctor'`, `'pharmacy'`, `'pharmacy_incharge'`, or `'reception'` roles unless the authenticated caller is the clinic administrator (`anandnv.kh@gmail.com` with `email_verified == true`) or holds a matching admin-created `/staffInvites/{email}` document.
2. **No Duplicate UHIDs & PII Isolation**: Patient records live at `/patients/{uhid}` where the document ID equals the normalized `uhid` field (`^[A-Z0-9_\-]+$`). Only Doctors, Reception, and Admin can read or write `/patients/{uhid}` (isolating optional `mobileNumber` PII from Pharmacy and Pharmacy In-Charge). Deleting patient records is forbidden.
3. **Strict Clinical Note & Prescription Isolation**: `/patients/{uhid}/clinicalNotes/{noteId}` permits `read`, `create`, and `update` exclusively for active doctors (`role == 'doctor'`). Pharmacy, Pharmacy In-Charge, and Reception users are denied all `get`, `list`, `create`, `update`, and `delete` operations on clinical notes. `/prescriptions` is denied to Reception.
4. **Immutable Original Author & Timestamp**: On `ClinicalNote` updates, `patientUhid`, `createdByUid`, `createdByName`, `createdAt`, `doctorUid` cannot be changed. `updatedAt` must equal `request.time`.
5. **Pharmacy Read-Only Prescription Content & Scoped Status Transitions**: Pharmacy and Pharmacy In-Charge users can read prescriptions, cannot create prescriptions, cannot modify `medicines`, `patientUhid`, `patientName`, `doctorUid`, `doctorName`, `doctorRegNo`, and can only update status forward (`waiting_print` -> `printed` or `dispensed`; `printed` -> `dispensed`). Terminal state `'dispensed'` cannot be modified further.
6. **Medicine Catalog Governance**: `/medicines/{medicineId}` allows `read` for Doctors, Pharmacy, Pharmacy In-Charge, and Admin, and allows `create`/`update` exclusively for **Pharmacy In-Charge** (and Admin). Deleting medicine entries is forbidden (soft-deactivate via `isActive: false`).
7. **Append-Only Audit Trail**: `/auditLogs/{logId}` allows `create` only with `actorUid == request.auth.uid` and `timestamp == request.time`. Pharmacy & Pharmacy In-Charge only view `patient`, `prescription`, and `medicine` logs; Reception only views `patient` logs. `update` and `delete` are unconditionally denied.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Role Self-Escalation**: Non-admin user attempts `setDoc(/staff/{myUid}, { role: 'doctor', ... })` without an invite.
2. **Unverified Email Spoofing**: User with `email_verified: false` claiming admin email attempts to write `/staff` or `/patients`.
3. **Pharmacy Reading Clinical Notes (`get`)**: Pharmacy user attempts `getDoc(/patients/UHID-10428/clinicalNotes/note1)`.
4. **Pharmacy Listing Clinical Notes (`list`)**: Pharmacy user attempts `getDocs(/patients/UHID-10428/clinicalNotes)`.
5. **Pharmacy Creating Clinical Note**: Pharmacy user attempts `addDoc(/patients/UHID-10428/clinicalNotes, ...)`.
6. **Pharmacy Editing Prescription Medicines**: Pharmacy user attempts `updateDoc(/prescriptions/rx1, { medicines: [...], status: 'printed' })`.
7. **Pharmacy Reading Clinical Note Audit Logs**: Pharmacy user attempts `getDocs(query(collection('auditLogs'), where('entityType', '==', 'clinical_note')))` or unrestricted `getDocs(collection('auditLogs'))`.
8. **Status Rollback After Dispensed**: Pharmacy or Doctor attempts `updateDoc(/prescriptions/rxDispensed, { status: 'waiting_print' })`.
9. **Orphan Clinical Note / Prescription**: Doctor attempts to create a clinical note or prescription referencing a non-existent `/patients/UHID-99999`.
10. **Immutable Author Tampering**: Doctor edits a clinical note and tries to alter `createdByUid` or `createdAt`.
11. **Shadow Field Injection**: Doctor creates/updates a patient or prescription with an unexpected ghost key `isAdminOverride: true`.
12. **Audit Log Tampering / Deletion**: Any user attempts `updateDoc(/auditLogs/log1, ...)` or `deleteDoc(/auditLogs/log1)`.
