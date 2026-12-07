export const SUPABASE_PUBLIC_KEYS = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'];
export const FIREBASE_PUBLIC_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
];

export function authProvider(hasKey) {
  if (SUPABASE_PUBLIC_KEYS.some(hasKey))
    return SUPABASE_PUBLIC_KEYS.every(hasKey) ? 'supabase' : null;
  return FIREBASE_PUBLIC_KEYS.every(hasKey) ? 'firebase' : null;
}
