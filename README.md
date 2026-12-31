# Tirur Nursing Home — Prescription & Clinical Notes

Independent clinic prescription and clinical notes workstation with UHID
patient lookup, role-based access (doctor / pharmacy / pharmacy-in-charge /
reception / admin), printable prescriptions, medicine catalog, and audit
history.

This app was originally generated in Google AI Studio. It has been converted
to a plain **Vite + React + TypeScript** webapp that runs entirely in the
browser on **Firebase** — no custom server is involved:

| Piece | Firebase service |
| --- | --- |
| Static hosting of the built SPA (`dist/`) | Firebase Hosting (`firebase.json`) |
| Sign-in (Google account) & staff roles | Firebase Authentication |
| Patients, notes, prescriptions, medicines, audit logs | Cloud Firestore (`firestore.rules`) |

## Run locally

**Prerequisites:** Node.js 20+ and npm.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure Firebase. Copy `.env.example` to `.env.local` and fill in the
   web-app config of **your** Firebase project (see setup below). If you
   skip this step the app temporarily uses the legacy AI Studio project's
   config baked into `src/firebaseConfig.ts`.

3. Run the dev server:

   ```bash
   npm run dev
   ```

   App: http://localhost:3000

## Deploy to Firebase

### 1. Create the Firebase project (one-time)

1. In the [Firebase Console](https://console.firebase.google.com/), create
   a project (or reuse an existing one).
2. **Build → Authentication → Sign-in method:** enable the **Google**
   provider.
3. **Build → Firestore Database:** create a database in production mode,
   using the **default** database. (The app only needs a named database
   if you set `VITE_FIREBASE_FIRESTORE_DATABASE_ID`.)
4. **Build → Hosting:** initialise Hosting when prompted by the CLI below
   (no manual step needed in the console).

### 2. Point this repo at your project (one-time)

```bash
# Firebase web config: Project settings → General → Your apps → Web app
cp .env.example .env.local   # then edit .env.local with your values

npx firebase login
npx firebase use --add       # pick your project; writes .firebaserc
```

> `firebase-tools` is a devDependency, so `npx firebase …` (or
> `npm exec firebase …`) works without a global install. After
> `npm install`, plain `firebase …` also works inside npm scripts.

### 3. Deploy

```bash
npm run deploy          # build + deploy Hosting and Firestore rules
# or separately:
npm run deploy:hosting  # build + Hosting only
npm run deploy:rules    # firestore.rules only
```

Your app is served from `https://<your-project-id>.web.app` (and
`https://<your-project-id>.firebaseapp.com`).

After deploying, make sure your hosting domains are listed as authorised
domains for Auth (Firebase Console → Authentication → Settings →
Authorized domains) — `*.web.app` / `*.firebaseapp.com` are added by
default for your project.

## Local development with emulators (optional)

```bash
npm run emulators   # Auth :9099, Firestore :8080, Hosting :5000, UI on :4000
```

> Note: emulator mode is for testing rules/hosting locally; the app code
> itself always talks to the project in `.env.local`. Switch the app to
> the emulators by pointing `VITE_FIREBASE_*` at a demo project — not
> required for normal development against your real project.

## Configuration

All client configuration lives in `.env.local` (git-ignored). See
`.env.example` for the full list:

| Variable | Purpose |
| --- | --- |
| `VITE_FIREBASE_API_KEY`, `…_AUTH_DOMAIN`, `…_PROJECT_ID`, `…_APP_ID`, `…_STORAGE_BUCKET`, `…_MESSAGING_SENDER_ID`, `…_MEASUREMENT_ID` | Web-app config from your Firebase project |
| `VITE_FIREBASE_FIRESTORE_DATABASE_ID` | Optional — named Firestore database. Leave empty for the default database |
| `VITE_ADMIN_EMAIL` | Clinic admin Google account (default `anandnv.kh@gmail.com`) |

A Firebase web `apiKey` is **not** a secret — it only identifies your
project. Access control is enforced by Authentication + `firestore.rules`
(see `security_spec.md` for the invariants the rules enforce). Never commit
service-account keys, and don't put server secrets (e.g. a Gemini API key)
in `VITE_*` variables — this app makes no AI/server calls at runtime.

### Changing the admin email

The admin is hard-coded in **two** places and both must match:

1. `VITE_ADMIN_EMAIL` in `.env.local` (falls back to `anandnv.kh@gmail.com`
   in `src/types/clinic.ts`).
2. `isAdmin()` in `firestore.rules` — deployed rules cannot read env
   vars, so edit that line to the same address, then `npm run deploy:rules`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server on port 3000 |
| `npm run build` | Type-safe production build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` / `npm run typecheck` | `tsc --noEmit` |
| `npm run deploy` | Build + deploy Hosting & Firestore rules |
| `npm run emulators` | Firebase emulators (Auth/Firestore/Hosting) |

## Project layout

```
src/
  App.tsx                  shell, auth gate wiring, navigation
  firebase.ts              Firebase app / Auth / Firestore init
  firebaseConfig.ts        env-based config (+ legacy fallback)
  services/clinicService.ts  all Firestore reads/writes
  types/clinic.ts          domain types + ADMIN_EMAIL
  components/              Doctor / Pharmacy / Reception workspaces, etc.
index.html                 SPA entry
firebase.json              Hosting + Firestore + emulator config
firestore.rules            security rules (source of truth for access control)
firestore.indexes.json     composite indexes (none needed — all queries are single-field)
```

## Notes on the AI Studio conversion

- Removed AI-Studio-only artifacts (`.aistudio/`, `metadata.json`,
  `firebase-blueprint.json`, `firebase-applet-config.json`, `bun.lock`).
- Removed unused server-side dependencies (`express`, `@google/genai`,
  `dotenv`, `motion`, …) — the app never called a backend; everything
  already went through the Firebase client SDKs.
- `vite.config.ts` is now a plain Vite config; build output is `dist/`,
  served by Firebase Hosting with an SPA rewrite to `index.html`.
