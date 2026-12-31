# Change Log — Tirur Nursing Home Webapp

Every change to this project is logged here with its **date and time**,
what changed, and how it was verified. Newest entries are at the top.

**Logging rule (from 31 Dec 2026 onwards):** every push must
1. add/update an entry below (date + time, IST & UTC, author, files, verification),
2. use a **clear commit message** describing the change, and
3. push to the working branch. No silent changes.

Times below are UTC as recorded by git, with IST (UTC+5:30) alongside.
Template for a new entry:

```markdown
## <DD Mon YYYY> — <HH:MM> UTC (<HH:MM> IST) — <short title>
- **Commit:** `<hash>` — <commit subject>
- **Author:** <name>
- **Branch:** arena/ac4ce02d-khtnh
- **Changes:** <what changed, file by file>
- **Verified:** <checks run, e.g. npm run lint / npm run build / manual test>
```

---

## 31 Dec 2026 — 09:19 UTC (14:49 IST) — README: quick-answer hosting/access section
- **Commit:** pushed with this entry (see git history for hash) — see commit subject at top of `git log`
- **Author:** Arena agent (on behalf of Anandnv)
- **Branch:** `arena/ac4ce02d-khtnh`
- **Changes:** Added a short "Quick answer: where do I upload it, and who can access it?" section to `README.md` — GitHub stores code only, Firebase Hosting puts the app online (5-step deploy summary producing `https://<your-project-id>.web.app`), and access is staff-only by design (verified Google account + admin invite per role; patients/general public cannot log in). Full phase-by-phase guide unchanged below it.
- **Verified:** docs-only change, links/claims match `firebase.json` + Phases 1–4; no code touched.

## 31 Dec 2026 — ~09:07–09:15 UTC (~14:37–14:45 IST) — Project documentation: FEATURES, README hospital rollout guide, CHANGES log
- **Commit:** pushed with this entry (see git history for hash) — see commit subject at top of `git log`
- **Author:** Arena agent (on behalf of Anandnv)
- **Branch:** `arena/ac4ce02d-khtnh`
- **Changes:**
  - Added `FEATURES.md` — complete feature inventory of the app (roles & access, Google sign-in/invites, UHID patients, doctor notes & Rx, printable prescriptions, pharmacy queue Printed→Dispensed flow, reception, medicine catalog + Excel bulk upload, staff management, audit history, sample-data seeder, security model, data model, and explicit "not included yet" list), audited against `src/**` and `firestore.rules`.
  - Rewrote `README.md` — clear **step-by-step guide to make the webapp live and distribute it in the hospital ecosystem**: Phase 0 prerequisites → Phase 1 create Firebase project (Auth Google + default Firestore) → Phase 2 repo config (`.env.local`, `firebase use --add`) → Phase 3 first-run smoke test → Phase 4 deploy → Phase 5 custom domain → Phase 6 master data (staff invites, medicine Excel template, no sample data in prod, QR) → Phase 7 per-department rollout table → Phase 8 training & go-live checklist → Phase 9 security/backup/compliance basics → Phase 10 ecosystem roadmap (HMIS UHID sync, notifications, billing/lab, ABDM/FHIR) → everyday operations, troubleshooting, release policy.
  - Added `CHANGES.md` (this file) — timestamped log, backfilled from git history, with the logging rule/template above.
  - Standing instruction recorded: **always push with a clear commit message** and log date/time/changes here.
- **Verified:** feature claims cross-checked with `grep`/read of `src/App.tsx`, all components, `src/services/clinicService.ts`, `src/types/clinic.ts`, `firestore.rules`, `security_spec.md`; docs-only change (no code touched), markdown links checked; working tree clean after push.

## 31 Dec 2026 — 09:04:40 UTC (14:34:40 IST) — Convert AI Studio app to Firebase webapp
- **Commit:** `cc59817` — "Convert AI Studio app to Firebase webapp"
- **Author:** Arena agent (Anandnv)
- **Branch:** `arena/ac4ce02d-khtnh`
- **Changes:**
  - Added `firebase.json` (Hosting `dist/` + SPA rewrite + cache headers, Firestore rules/indexes, emulator ports), `.firebaserc` placeholder, `firestore.indexes.json` (empty — no composite indexes needed).
  - Env-based Firebase config: `src/firebaseConfig.ts` (`VITE_FIREBASE_*`, legacy AI Studio fallback), `src/vite-env.d.ts`, updated `.env.example`; `src/firebase.ts` now imports it (named DB only for legacy project, default DB for env-configured projects). `VITE_ADMIN_EMAIL` override in `src/types/clinic.ts` (must match `firestore.rules`).
  - Cleaned `vite.config.ts` (removed AI Studio HMR/asset-copy hacks), added dev/preview host config; favicon + `/assets/tnh-logo.png` path in `index.html`/`TnhLogo.tsx`.
  - `package.json`: dropped unused server deps (`express`, `@google/genai`, `dotenv`, `motion`, `esbuild`, `tsx`, `@types/express`, eslint rules plugin, `autoprefixer`); added `firebase-tools` + `deploy`/`deploy:hosting`/`deploy:rules`/`emulators` scripts; `bun.lock` → `package-lock.json`.
  - Removed AI Studio artifacts: `.aistudio/`, `metadata.json`, `firebase-blueprint.json`, `firebase-applet-config.json`, `eslint.config.js`; moved public assets out of `aistudio/` (`tnh-logo.png`, `clinic-photo.jpg`).
  - Rewrote `README.md` (Firebase setup/deploy at that time; superseded by the rollout guide above).
- **Verified:** `npm install` OK; `npm run lint` (tsc) pass; `npm run build` pass (`dist/` produced, ~1.37 MB JS); Firebase config JSON valid; `firebase --version` 16.0.1 OK; deploy dry-run correctly stopped at `firebase login` (owner credentials required); live preview server on port 3000 returned HTTP 200. Pushed to `arena/ac4ce02d-khtnh` (not `main`).

## 31 Dec 2026 — 09:00:33 UTC (14:30:33 IST) — Unzip uploaded code into repo root
- **Commit:** `8ce3c21` — "Unzip remix-tnh-kh-medicine.zip: add complete code"
- **Author:** Arena agent (Anandnv)
- **Branch:** `arena/ac4ce02d-khtnh`
- **Changes:**
  - Extracted all 51 entries of `remix-tnh-kh-medicine.zip` to the repo root (`src/`, `public/`, `package.json`, `firestore.rules`, `firebase-blueprint.json`, `.env.example` (placeholders only — no real secrets), etc.).
  - Deleted the superseded `.zip` from git.
- **Verified:** `unzip -l` before extracting (no path-traversal entries); no real `.env` files present; working tree clean; force-pushed to `arena/ac4ce02d-khtnh` and verified remote tip.

## 31 Dec 2026 — 00:59:42 −08:00 (08:59:42 UTC / 14:29:42 IST) — Initial upload to GitHub
- **Commit:** `1f97466` — "Add files via upload" (on `main`)
- **Author:** Anandnv
- **Changes:** Uploaded `remix-tnh-kh-medicine.zip` (the Google AI Studio export of the Tirur Nursing Home prescription/clinical-notes app designed in AI Studio) as the only file in the repo.
- **Verified:** n/a (initial upload).
