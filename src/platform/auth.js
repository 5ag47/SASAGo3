import { withDeadline } from './deadline.js';
import { createSupabaseSession } from './supabase-session.js';
import { supabasePublicSettings } from './supabase-config.js';
let auth;
let ready;
let supabase;
const USE_FIREBASE = import.meta.env?.VITE_AUTH_PROVIDER === 'firebase';
function firebaseSettings() {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  };
}
const firebaseConfigured = () =>
  Object.values(firebaseSettings()).every((v) => typeof v === 'string' && v.length > 0);
async function getFirebaseAuth() {
  if (!firebaseConfigured()) throw new Error('FIREBASE_CONFIG_REQUIRED');
  if (!ready)
    ready = withDeadline(
      (async () => {
        const [{ initializeApp }, { getAuth, setPersistence, browserSessionPersistence }] =
          await Promise.all([import('firebase/app'), import('firebase/auth')]);
        auth = getAuth(initializeApp(firebaseSettings()));
        await setPersistence(auth, browserSessionPersistence);
        await auth.authStateReady();
        return auth;
      })(),
      15000,
      'AUTH_INIT_TIMEOUT',
    ).catch((error) => {
      ready = undefined;
      throw error;
    });
  return ready;
}
function getSupabaseAuth() {
  supabase ??= createSupabaseSession({
    ...supabasePublicSettings({
      VITE_SUPABASE_URL: import.meta.env?.VITE_SUPABASE_URL,
      VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY,
    }),
    browser: window,
  });
  return supabase;
}
export async function readGoogleAuth() {
  if (USE_FIREBASE) return getFirebaseAuth();
  const session = await getSupabaseAuth().getSession();
  return { currentUser: session && { uid: session.userId } };
}
export async function loginGoogle() {
  if (!USE_FIREBASE) return getSupabaseAuth().login();
  const instance = await getFirebaseAuth();
  const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
  return signInWithPopup(instance, new GoogleAuthProvider());
}
export async function logoutGoogle() {
  if (!USE_FIREBASE) return getSupabaseAuth().logout();
  if (auth) {
    const { signOut } = await import('firebase/auth');
    await signOut(auth);
  }
}
export async function accessToken() {
  if (!USE_FIREBASE) {
    const session = await getSupabaseAuth().getSession();
    if (!session) throw new Error('LOGIN_REQUIRED');
    return session.accessToken;
  }
  const instance = await getFirebaseAuth();
  if (!instance.currentUser) throw new Error('LOGIN_REQUIRED');
  return instance.currentUser.getIdToken();
}
