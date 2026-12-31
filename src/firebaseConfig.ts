/**
 * Firebase web-app configuration.
 *
 * Values are read from `VITE_FIREBASE_*` environment variables (see
 * `.env.example` — copy it to `.env.local` and fill in the config of
 * *your* Firebase project: Firebase Console → Project settings →
 * "Your apps" → Web app).
 *
 * The constants below are only a fallback: they are the config of the
 * Firebase project that AI Studio provisioned for the original version
 * of this app, kept so the app still runs out of the box before you set
 * up your own project. Once any `VITE_FIREBASE_*` variable is set, the
 * (named) AI Studio Firestore database is no longer used — a new
 * project should use its default Firestore database
 * (`VITE_FIREBASE_FIRESTORE_DATABASE_ID` left unset), unless you
 * explicitly created a named database.
 *
 * Note: a Firebase *web* apiKey is not a server secret — access is
 * controlled by `firestore.rules` and Authentication. Never put a
 * service-account key or Gemini API key here.
 */
export const legacyFirebaseConfig = {
  apiKey: 'AIzaSyCfgE_5_4Xpt8mEV7aXm-awhLQCrRnRUBU',
  authDomain: 'gen-lang-client-0034476489.firebaseapp.com',
  projectId: 'gen-lang-client-0034476489',
  appId: '1:1078856105422:web:e4139c47bb88c54487bf9f',
  storageBucket: 'gen-lang-client-0034476489.firebasestorage.app',
  messagingSenderId: '1078856105422',
  measurementId: '',
  firestoreDatabaseId:
    'ai-studio-remixtnhkhmedici-dadb14f2-a386-4221-a5dc-6e2dd3e9fb1d',
} as const;

const env = import.meta.env;

/** True when the deployer has configured their own Firebase project. */
export const hasEnvFirebaseConfig = Boolean(
  env.VITE_FIREBASE_PROJECT_ID || env.VITE_FIREBASE_API_KEY,
);

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || legacyFirebaseConfig.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || legacyFirebaseConfig.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || legacyFirebaseConfig.projectId,
  appId: env.VITE_FIREBASE_APP_ID || legacyFirebaseConfig.appId,
  storageBucket:
    env.VITE_FIREBASE_STORAGE_BUCKET || legacyFirebaseConfig.storageBucket,
  messagingSenderId:
    env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    legacyFirebaseConfig.messagingSenderId,
  measurementId:
    env.VITE_FIREBASE_MEASUREMENT_ID || legacyFirebaseConfig.measurementId,
};

/**
 * Firestore database to use. A named database is only used for the
 * legacy AI Studio project; a project configured via env vars uses
 * its default database unless `VITE_FIREBASE_FIRESTORE_DATABASE_ID`
 * names one explicitly.
 */
export const firestoreDatabaseId: string | undefined = hasEnvFirebaseConfig
  ? env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || undefined
  : legacyFirebaseConfig.firestoreDatabaseId;
