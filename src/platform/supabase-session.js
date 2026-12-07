const base64url = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');

function authError(code, status) {
  return Object.assign(new Error(code), { code, status });
}

export function createSupabaseSession({
  url,
  publishableKey,
  browser,
  lookup = fetch,
  now = Date.now,
}) {
  const endpoint = new URL('/auth/v1/', url);
  const storage = browser.sessionStorage;
  const sessionKey = `sasago3-auth:${endpoint.origin}`;
  const verifierKey = `${sessionKey}:pkce`;
  let pendingCallback;
  let refreshing;

  async function post(path, payload, token) {
    let response;
    try {
      response = await lookup(new URL(path, endpoint), {
        method: 'POST',
        headers: {
          apikey: publishableKey,
          ...(payload ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: payload ? JSON.stringify(payload) : undefined,
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
      });
    } catch {
      throw authError('auth/network-request-failed');
    }
    if (!response.ok) throw authError('SUPABASE_AUTH_FAILED', response.status);
    if (response.status !== 204) return response.json();
  }

  function saveSession(response) {
    const { access_token, refresh_token, expires_in, user } = response;
    if (!access_token || !refresh_token || !Number.isFinite(expires_in) || !user?.id)
      throw authError('SUPABASE_SESSION_INVALID');
    const session = {
      accessToken: access_token,
      refreshToken: refresh_token,
      expiresAt: now() + expires_in * 1000,
      userId: user.id,
    };
    storage.setItem(sessionKey, JSON.stringify(session));
    return session;
  }

  async function completeLogin() {
    const page = new URL(browser.location.href);
    const code = page.searchParams.get('code');
    const oauthError = page.searchParams.has('error') || page.hash.startsWith('#error=');
    if (!code && !oauthError) return;
    const verifier = storage.getItem(verifierKey);
    storage.removeItem(verifierKey);
    for (const key of ['code', 'error', 'error_code', 'error_description'])
      page.searchParams.delete(key);
    if (oauthError && page.hash.startsWith('#error=')) page.hash = '';
    browser.history.replaceState(browser.history.state, '', page);
    if (!verifier || oauthError) throw authError('SUPABASE_LOGIN_FAILED');
    saveSession(await post('token?grant_type=pkce', { auth_code: code, code_verifier: verifier }));
  }

  async function getSession() {
    pendingCallback ??= completeLogin();
    try {
      await pendingCallback;
    } catch (error) {
      pendingCallback = undefined;
      throw error;
    }
    let session;
    try {
      session = JSON.parse(storage.getItem(sessionKey));
    } catch {
      storage.removeItem(sessionKey);
    }
    if (!session) return null;
    if (session.expiresAt > now() + 30_000) return session;
    refreshing ??= post('token?grant_type=refresh_token', { refresh_token: session.refreshToken })
      .then(saveSession)
      .catch((error) => {
        if (![400, 401, 403].includes(error.status)) throw error;
        storage.removeItem(sessionKey);
        return null;
      })
      .finally(() => {
        refreshing = undefined;
      });
    return refreshing;
  }

  return {
    getSession,
    async login() {
      const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
      const challenge = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
      const authorize = new URL('authorize', endpoint);
      authorize.search = new URLSearchParams({
        provider: 'google',
        redirect_to: new URL('/', browser.location.href).href,
        code_challenge: base64url(new Uint8Array(challenge)),
        code_challenge_method: 's256',
      });
      storage.setItem(verifierKey, verifier);
      browser.location.assign(authorize.href);
      return { redirecting: true };
    },
    async logout() {
      const session = await getSession();
      if (session) {
        try {
          await post('logout?scope=local', undefined, session.accessToken);
        } catch (error) {
          if (![401, 403, 404].includes(error.status)) throw error;
        }
      }
      storage.removeItem(sessionKey);
    },
  };
}
