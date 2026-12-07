export function supabasePublicSettings(env, { hosted = false } = {}) {
  const url = new URL(env.VITE_SUPABASE_URL);
  const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const supabaseHost = /^[a-z0-9-]+\.supabase\.co$/.test(url.hostname);
  const schemeAllowed =
    url.protocol === 'https:' ||
    (!hosted && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname));
  if (
    !schemeAllowed ||
    (hosted && !supabaseHost) ||
    ![url.origin, `${url.origin}/`].includes(url.href) ||
    url.username ||
    url.password ||
    !publishableKey?.startsWith('sb_publishable_')
  )
    throw new Error('Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.');
  return { url: url.origin, publishableKey };
}
