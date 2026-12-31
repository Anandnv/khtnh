# Tirur Nursing Home — Prescription & Clinical Notes Webapp

Clinic prescription and clinical-notes workstation for a hospital/clinic
ecosystem: **Reception → Doctor → Pharmacy** on one shared, role-based
webapp.

- 📋 **Features:** see [`FEATURES.md`](./FEATURES.md)
- 🕘 **Change log (date + time + change):** see [`CHANGES.md`](./CHANGES.md)
- 🔒 **Security design:** see [`security_spec.md`](./security_spec.md)

**Stack:** React 19 + TypeScript + Vite (SPA) on **Firebase Hosting**,
**Firebase Authentication** (Google sign-in), **Cloud Firestore**
(deny-by-default rules in `firestore.rules`). No custom server.

```
Reception PC ─┐
Doctor laptop ─┼──► Browser ──► Firebase Hosting (static app)
Pharmacy PC ──┘                    │  paid/free tier as configured
                                   ├──► Firebase Auth (verified Google accounts)
                                   └──► Cloud Firestore (patients, notes, Rx, audit)
```

---

## Quick answer: where do I upload it, and who can access it?

```
GitHub repo  =  stores the CODE only (so you/team can download it) — it does NOT host the app online.
Firebase     =  actually puts the app ONLINE (Hosting) + login (Auth) + database (Firestore).
```

**Host it on Firebase Hosting** (this repo is already configured for it):

1. https://console.firebase.google.com → **Add project** (your own project).
2. **Authentication → Sign-in method → Google** → enable.
3. **Firestore Database → Create database** → production mode, default database.
4. On your laptop (Node.js installed): clone this repo → `npm install` →
   `cp .env.example .env.local` → paste your project's web config into
   `.env.local` → `npx firebase login` → `npx firebase use --add` →
   `npm run deploy`.
5. Done — your app is online at **`https://<your-project-id>.web.app`**.
   Share that link (bookmark / home-screen shortcut / printed QR code).
   Optional later: attach your own domain (Phase 5).

**Who can access it?** The link opens for anyone, but **only invited
hospital staff can actually use it** — by design, because it holds patient
records:

- A person signs in with a **verified Google account**, and that email must
  have been **invited by the admin first** (Admin → Staff Access & Roles →
  invite email + role: Doctor / Reception / Pharmacy / Pharmacy In-Charge).
- Each staff member then opens the same link from any device (reception PC,
  doctor laptop/phone, pharmacy PC) and sees only their role's workspace.
- Patients / the general public **cannot** log in or see any data. Do not
  make patient data public.

Detailed, phase-by-phase version follows below.

---

## Step-by-step: make this webapp live

### Phase 0 — Prerequisites

- [ ] A Google account that will be the **clinic admin** (this becomes
      `VITE_ADMIN_EMAIL`; keep it a hospital-controlled account, not a
      personal one if possible).
- [ ] Node.js 20+ and npm on the machine used for deployment.
- [ ] Access to https://console.firebase.google.com

### Phase 1 — Create the Firebase project (one-time)

1. Firebase Console → **Add project** → name it (e.g. `tnh-kh-medicine`) →
   create. (Google Analytics optional — if skipped, leave
   `VITE_FIREBASE_MEASUREMENT_ID` empty.)
2. **Authentication → Sign-in method → Google** → enable. Save.
3. **Firestore Database → Create database** → choose a multi-region
   location nearest the hospital (e.g. `asia-south1`/Mumbai) →
   **Start in production mode**. Use the **default** database (the app
   only needs a named database if you set
   `VITE_FIREBASE_FIRESTORE_DATABASE_ID`).
4. **Register the web app:** Project settings (⚙️) → *Your apps* → Web
   (`</>`) → nickname `TNH Webapp` → copy the `firebaseConfig` values.

### Phase 2 — Configure this repo

```bash
npm install
cp .env.example .env.local     # paste your Phase-1 config into .env.local
npx firebase login
npx firebase use --add         # select your project (writes .firebaserc)
```

`.env.local` keys: `VITE_FIREBASE_API_KEY`, `…_AUTH_DOMAIN`,
`…_PROJECT_ID`, `…_APP_ID`, `…_STORAGE_BUCKET`,
`…_MESSAGING_SENDER_ID`, `…_MEASUREMENT_ID` (optional),
`…_FIRESTORE_DATABASE_ID` (leave empty = default DB),
`VITE_ADMIN_EMAIL` (admin Google account from Phase 0).

> ⚠️ **Admin-email trap:** the admin is stored in **two** places —
> `VITE_ADMIN_EMAIL` (app) **and** `isAdmin()` inside `firestore.rules`.
> Change both to the same address before deploying rules, or the admin
> will be locked out of staff functions.

### Phase 3 — First run & smoke test (before anyone else)

```bash
npm run dev        # http://localhost:3000
```

1. Sign in with the **admin Google account** → complete *"Complete Clinic
   Administrator Setup"* (name, role, registration number as applicable)
   → you land in the app with **Staff Access & Roles** in the sidebar.
2. Confirm **Staff Management** shows your profile as Active.
3. Quick sanity: Audit History loads (may be empty), no permission errors.

### Phase 4 — Deploy

```bash
npm run build                 # optional, deploy scripts build anyway
npm run deploy                # build + Hosting + firestore.rules
# or: npm run deploy:hosting / npm run deploy:rules
```

Your app is now live at **`https://<your-project-id>.web.app`**
(and `.firebaseapp.com`). Open it, sign in as admin again, and confirm
the same checks as Phase 3 against the live URL.

### Phase 5 — Optional: your own domain

1. Firebase Console → **Hosting → Add custom domain** → enter domain
   (e.g. `tnh.example-hospital.in`) → add the DNS TXT/A records shown.
2. Wait for the certificate to provision (automatic, can take hours).
3. Authentication → Settings → **Authorized domains** → add the custom
   domain (Hosting usually does this for `*.web.app` only).

---

## Step-by-step: distribute inside the hospital ecosystem

### Phase 6 — Prepare master data (admin account, live URL)

Do these as **Admin** (Staff Access & Roles / Medicine Catalog in sidebar):

1. **Create staff invites before staff sign in** (sign-in without an
   invite = "Clinic Authorization Required" by design):
   Staff Management → invite each person by their **Google email** +
   name + role (`Doctor` / `Reception` / `Pharmacy Staff` /
   `Pharmacy In-Charge`) + registration number for doctors.
2. **Medicine catalog:** Pharmacy In-Charge (or Admin) → *Bulk Upload
   Medicines via Excel* → Download Template → fill columns
   (*Medicine Name* required, Strength, Dosage Form, Default Route) →
   upload → verify counts. Doctors then get autocomplete while prescribing.
3. ⚠️ **Do not load "Fictitious Sample Clinic Data" in the live project**
   (patients/notes/Rx cannot be hard-deleted by design). For training,
   create a second free Firebase demo project and seed there.
4. Print a **QR code of the live URL** for reception/pharmacy desks
   (generate offline; QR points only to the sign-in page — access still
   needs an invited, verified Google account).

### Phase 7 — Roll out to each department

| Station | Setup (per device) | First-use check |
| --- | --- | --- |
| **Reception PC** | Chrome/Edge → bookmark `https://<project>.web.app` → sign in with reception Google account → add as desktop/home-screen shortcut | Register a test patient, search by UHID/name/mobile |
| **Doctor laptop/tablet** | Same + A4 printer set as default, print scaling "Fit", margins default | Open patient by UHID, write a note, create Rx, print preview looks correct |
| **Pharmacy PC** | Same + dedicated Rx printer (A4) | Queue shows Waiting to Print → Print → Mark Printed → Mark Dispensed |

Daily flow once live:

```
Reception registers patient (UHID) ──► Doctor consults: note + Rx
──► Pharmacy queue: print & dispense ──► status Printed → Dispensed
(every step auto-written to Audit History)
```

### Phase 8 — Train staff & run go-live day

1. **Role training (30–45 min each)** using the *demo* project:
   Reception (register/search), Doctor (UHID lookup → note → Rx → print),
   Pharmacy (queue, print, dispense), Admin (invites, deactivate leavers).
2. **Go-live checklist:** admin + one user per role signed in on live URL;
   one end-to-end dummy patient (use a colleague as test patient) through
   reception → doctor → pharmacy print; printer test at pharmacy;
   QR/bookmarks placed.
3. **Rules of the road (share with all staff):**
   - Corrections: a prescription can be edited only while *Waiting to
     Print*; once Printed/Dispensed it is frozen — issue a new Rx if needed.
   - New joiner: admin sends invite *before* first sign-in.
   - Leaver: admin sets **Inactive** immediately (never delete profiles).
   - Never share logins; access is per Google account + role.

### Phase 9 — Security, backup & compliance basics

- [ ] Firebase Console access limited to admins, with MFA on those Google
      accounts (Console access ≠ app roles; both matter).
- [ ] Only invited, verified emails can enter; review the staff
      directory monthly (Admin → Staff Management) and deactivate leavers.
- [ ] **Backups:** schedule regular Firestore exports (Console → Firestore
      → Export, or `gcloud firestore export`) to hospital-controlled
      storage. GitHub holds the *code*; exports hold the *records*.
- [ ] Patient data is sensitive: keep patient identifiers out of personal
      WhatsApp/email; handle retention/access per hospital policy and the
      India DPDP Act, 2023 (take your hospital's compliance advice — this
      app enforces role-based access, it is not legal certification).
- [ ] App URL needs internet + Google sign-in; no patient-facing login.

### Phase 10 — Growing into the wider hospital ecosystem (roadmap 🚧)

Planned integrations, in suggested order (none are in the app today):

1. **UHID sync/import** from the existing HMIS (today UHIDs are typed manually).
2. **Patient notifications** (SMS/WhatsApp) for visit/Rx-ready — needs a
   serverless backend (Cloud Functions) with API keys kept server-side.
3. **Billing/invoicing, lab & radiology modules, appointments/tokens.**
4. **ABDM/ABHA + FHIR** interoperability when the hospital onboards to
   Ayushman Bharat Digital Mission; multi-branch tenancy if TNH expands.

---

## Everyday operations

| Task | How |
| --- | --- |
| Local dev | `npm run dev` (port 3000) |
| Type-check | `npm run lint` |
| Emulators (offline rules/hosting test) | `npm run emulators` |
| Deploy update | `npm run deploy` (Hosting + rules) |
| Add medicine | Pharmacy In-Charge → Medicine Catalog, or Excel bulk upload |
| Add/deactivate staff | Admin → Staff Access & Roles |
| View what changed & when | [`CHANGES.md`](./CHANGES.md) — updated on **every** change |

### Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| "Permission denied" everywhere | Rules not deployed (`npm run deploy:rules`), wrong/no invite, or admin-email mismatch between `.env.local` and `firestore.rules` |
| "Verified Email Required" | Sign in with a Google account whose email is verified |
| Staff sign-in works but "Clinic Authorization Required" | No invite for that email — admin must invite first |
| Blank/wrong prescription print | Set printer to A4, scaling **Fit/100%**, enable *Background graphics*; test from Pharmacy screen |
| Queue empty at pharmacy | Rx still *Waiting to Print* in doctor's list filter, or doctor hasn't saved the prescription |
| Login popup blocked | Allow popups for the domain; or use Chrome/Edge |
| Old version after deploy | Hard-refresh (Ctrl+Shift+R) — `index.html` is served `no-cache` by design |

## Release policy

Every change to this repo is pushed with a **clear commit message** and a
matching dated entry in [`CHANGES.md`](./CHANGES.md) (date, time, author,
change, verification). Deploy only from a green `npm run lint && npm run build`.
