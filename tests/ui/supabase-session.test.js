import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { createSupabaseSession } from '../../src/platform/supabase-session.js';

test('Google login uses PKCE, restores the callback session, refreshes once, and signs out', async (t) => {
  const dom = new JSDOM('', { url: 'https://game.example/' });
  t.after(() => dom.window.close());
  let redirect;
  const browser = {
    sessionStorage: dom.window.sessionStorage,
    history: dom.window.history,
    location: {
      get href() {
        return dom.window.location.href;
      },
      assign(href) {
        redirect = new URL(href);
      },
    },
  };
  let now = 0;
  const token = {
    access_token: 'access-1',
    refresh_token: 'refresh-1',
    expires_in: 60,
    user: { id: 'user' },
  };
  const requests = [];
  const createSession = () =>
    createSupabaseSession({
      url: 'https://supabase-test.supabase.co',
      publishableKey: 'sb_publishable_test',
      browser,
      now: () => now,
      lookup: async (endpoint, options) => {
        requests.push(endpoint.href);
        const grantType = endpoint.searchParams.get('grant_type');
        if (grantType === 'pkce') {
          const body = JSON.parse(options.body);
          assert.equal(body.auth_code, 'callback-code');
          const digest = await crypto.subtle.digest(
            'SHA-256',
            new TextEncoder().encode(body.code_verifier),
          );
          assert.equal(
            Buffer.from(digest).toString('base64url'),
            redirect.searchParams.get('code_challenge'),
          );
          return Response.json(token);
        }
        if (grantType === 'refresh_token') {
          assert.equal(JSON.parse(options.body).refresh_token, 'refresh-1');
          return Response.json({ ...token, access_token: 'access-2' });
        }
        assert.equal(endpoint.pathname, '/auth/v1/logout');
        assert.equal(endpoint.searchParams.get('scope'), 'local');
        assert.equal(options.headers.Authorization, 'Bearer access-2');
        return new Response(null, { status: 204 });
      },
    });

  assert.deepEqual(await createSession().login(), { redirecting: true });
  assert.equal(redirect.searchParams.get('provider'), 'google');
  assert.equal(redirect.searchParams.get('redirect_to'), 'https://game.example/');
  assert.equal(redirect.searchParams.get('code_challenge_method'), 's256');
  dom.reconfigure({ url: 'https://game.example/?code=callback-code' });
  const session = createSession();
  assert.equal((await session.getSession()).accessToken, 'access-1');
  assert.equal(browser.location.href, 'https://game.example/');
  now = 35_000;
  const refreshed = await Promise.all([session.getSession(), session.getSession()]);
  assert.deepEqual(
    refreshed.map(({ accessToken }) => accessToken),
    ['access-2', 'access-2'],
  );
  await session.logout();
  assert.equal(await session.getSession(), null);
  assert.equal(requests.length, 3);
});
