import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSupabaseVerifier } from '../../server/supabase-auth.js';
import { SupabaseStore } from '../../server/supabase-store.js';
import healthRoute from '../../api/health.js';
import gameRoute from '../../api/game.js';
import actionRoute from '../../api/action.js';
import resetRoute from '../../api/reset.js';
import { baseState, CONTENT_VERSION } from '../../src/domain/state.js';

const url = 'https://supabase-test.supabase.co';
const publishableKey = 'sb_publishable_test';
const secretKey = 'sb_secret_test';
const user = {
  id: 'd9dc2eaa-bec2-4bdf-93ae-00be733e6202',
  email_confirmed_at: '2026-12-07T00:00:00Z',
  app_metadata: { provider: 'google' },
  identities: [{ provider: 'google' }],
};

test('Supabase verifies the token with Auth and resolves only a confirmed Google user', async () => {
  const request = new Request('https://game.example/api/game', {
    headers: { Authorization: 'Bearer test-token' },
  });
  let account = user;
  const verifier = createSupabaseVerifier({
    url,
    publishableKey,
    lookup: (endpoint, options) => {
      assert.equal(endpoint.href, `${url}/auth/v1/user`);
      assert.deepEqual(options.headers, {
        apikey: publishableKey,
        authorization: 'Bearer test-token',
      });
      return Response.json(account);
    },
  });
  assert.equal(await verifier(request), `supabase:${user.id}`);
  account = { ...user, app_metadata: { provider: 'email' } };
  await assert.rejects(verifier(request), { status: 401, code: 'AUTH_INVALID' });
  await assert.rejects(verifier(new Request(request.url)), { status: 401, code: 'AUTH_REQUIRED' });
});

test('the Postgres adapter submits the expected revision and receipt to one RPC', async () => {
  const state = { ...baseState(), revision: 4 };
  const store = new SupabaseStore({
    url,
    secretKey,
    lookup: async (endpoint, options) => {
      assert.equal(options.headers.apikey, secretKey);
      assert.equal(options.headers.Authorization, undefined);
      const payload = JSON.parse(options.body);
      if (endpoint.pathname.endsWith('sasago3_get')) {
        assert.deepEqual(payload, { p_player: 'player' });
        return Response.json(JSON.stringify(state));
      }
      assert.equal(endpoint.pathname, '/rest/v1/rpc/sasago3_commit');
      assert.deepEqual(payload, {
        p_player: 'player',
        p_expected: 3,
        p_revision: 4,
        p_state: JSON.stringify(state),
        p_key: 'key',
        p_hash: 'hash',
      });
      return Response.json(false);
    },
  });
  assert.equal((await store.get('player')).revision, 4);
  assert.equal(await store.commit('player', 3, state, 'key', 'hash'), false);
});

test('Vercel routes reach the game API and clients cannot skip origin or authentication', async (t) => {
  assert.equal(actionRoute, gameRoute);
  assert.equal(resetRoute, gameRoute);
  const origin = 'https://game.example';
  const env = {
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    SUPABASE_SECRET_KEY: secretKey,
    PLAYER_ID_SECRET: 'environment-placeholder-32-characters',
    PUBLIC_ORIGIN: origin,
  };
  const before = Object.fromEntries(Object.keys(env).map((name) => [name, process.env[name]]));
  t.after(() => {
    for (const [name, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  Object.assign(process.env, env);
  const databaseCalls = [];
  let stored = baseState();
  let receipt = null;
  t.mock.method(globalThis, 'fetch', (endpoint, options) => {
    if (endpoint.pathname === '/auth/v1/user') return Response.json(user);
    const payload = JSON.parse(options.body);
    databaseCalls.push({ path: endpoint.pathname, payload });
    if (endpoint.pathname.endsWith('sasago3_take_rate')) return Response.json(true);
    if (endpoint.pathname.endsWith('sasago3_get')) return Response.json(JSON.stringify(stored));
    if (endpoint.pathname.endsWith('sasago3_receipt')) return Response.json(receipt);
    if (endpoint.pathname.endsWith('sasago3_commit')) {
      assert.equal(payload.p_expected, stored.revision);
      stored = JSON.parse(payload.p_state);
      receipt = { hash: payload.p_hash, revision: payload.p_revision };
      return Response.json(true);
    }
    throw new Error('Unexpected database call');
  });
  assert.equal((await healthRoute.fetch(new Request(`${origin}/api/health`))).status, 200);
  assert.equal((await gameRoute.fetch(new Request(`${origin}/api/game`))).status, 401);
  assert.equal(
    (await actionRoute.fetch(new Request(`${origin}/api/action`, { method: 'POST' }))).status,
    403,
  );
  const response = await gameRoute.fetch(
    new Request(`${origin}/api/game`, {
      headers: { Authorization: 'Bearer test-token', 'X-Game-Version': CONTENT_VERSION },
    }),
  );
  assert.equal(response.status, 200);
  const { state, csrf } = await response.json();
  assert.equal(state.seed, 0);
  assert.match(csrf, /^[a-f0-9]{64}$/);
  assert.match(databaseCalls.at(-1).payload.p_player, /^[a-f0-9]{64}$/);

  const requestReset = () =>
    new Request(`${origin}/api/reset`, {
      method: 'POST',
      headers: {
        Origin: origin,
        Authorization: 'Bearer test-token',
        'Content-Type': 'application/json',
        'X-Game-Version': CONTENT_VERSION,
        'X-CSRF-Token': csrf,
      },
      body: JSON.stringify({
        expectedRevision: state.revision,
        idempotencyKey: '3d1dfd33-357c-4440-aacf-6f2a998cca26',
        confirmation: '새로 시작',
      }),
    });
  const reset = await resetRoute.fetch(requestReset());
  assert.equal(reset.status, 200);
  assert.equal((await reset.json()).state.revision, state.revision + 1);
  const retry = await resetRoute.fetch(requestReset());
  assert.equal(retry.status, 200);
  assert.equal((await retry.json()).replayed, true);
  assert.equal(databaseCalls.filter(({ path }) => path.endsWith('sasago3_commit')).length, 1);
});
