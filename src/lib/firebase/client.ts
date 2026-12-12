import { getApps, initializeApp, type FirebaseOptions } from "firebase/app";
import {
  getToken,
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  type AppCheck,
} from "firebase/app-check";
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

const firebaseConfig: FirebaseOptions = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const app = getApps()[0] ?? initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();

declare global {
  // eslint-disable-next-line no-var
  var __cdaEmulatorsConnected: boolean | undefined;
  // eslint-disable-next-line no-var
  var __cdaAppCheckInitialized: boolean | undefined;
}

const useEmulators =
  process.env.NODE_ENV !== "production" &&
  process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true";
let appCheckInstance: AppCheck | null = null;

if (useEmulators && !globalThis.__cdaEmulatorsConnected) {
  // Em HMR/reloads parciais o app pode ja existir; conectamos os emuladores
  // aqui de forma idempotente para evitar fallback acidental para producao.
  connectAuthEmulator(auth, "http://localhost:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "localhost", 8085);
  globalThis.__cdaEmulatorsConnected = true;
}

// App Check anexa um token de atestação a toda chamada do SDK
// cliente para o Firebase Auth, barrando automação/bot de sign-up. Só roda no
// navegador (nunca durante build/SSR) e é pulado no emulador local.
const appCheckSiteKey = process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY;
const appCheckProvider = process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_PROVIDER ?? "v3";
if (
  typeof window !== "undefined" &&
  !useEmulators &&
  appCheckSiteKey &&
  !globalThis.__cdaAppCheckInitialized
) {
  appCheckInstance = initializeAppCheck(app, {
    provider:
      appCheckProvider === "enterprise"
        ? new ReCaptchaEnterpriseProvider(appCheckSiteKey)
        : new ReCaptchaV3Provider(appCheckSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
  globalThis.__cdaAppCheckInitialized = true;
}

export async function appCheckRequestHeaders(): Promise<Record<string, string>> {
  if (
    useEmulators ||
    process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_ENFORCE !== "true"
  ) {
    return {};
  }
  if (!appCheckInstance) {
    throw new Error(
      "App Check está exigido, mas a chave pública do provedor não foi configurada.",
    );
  }
  const { token } = await getToken(appCheckInstance);
  return { "X-Firebase-AppCheck": token };
}
