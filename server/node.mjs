import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { mkdirSync, readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { createApi } from './api.js';
import { createFirebaseVerifier } from './firebase-auth.js';
import { createSupabaseVerifier } from './supabase-auth.js';
import { SqliteStore } from './sqlite-store.js';
import { securityHeaders, contentSecurityPolicy } from './security.js';
import { supabasePublicSettings } from '../src/platform/supabase-config.js';
import { authProvider } from '../tools/auth-env.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.env.API_PORT ?? 4174);
const host = process.env.HOST ?? '127.0.0.1';
const origin = process.env.PUBLIC_ORIGIN ?? 'http://localhost:5173';
const projectId = process.env.FIREBASE_PROJECT_ID ?? process.env.VITE_FIREBASE_PROJECT_ID;
const apiKey = process.env.FIREBASE_API_KEY ?? process.env.VITE_FIREBASE_API_KEY;
const provider =
  process.env.VITE_AUTH_PROVIDER ??
  authProvider((key) => Boolean(process.env[key])) ??
  (projectId &&
  apiKey &&
  !process.env.VITE_SUPABASE_URL &&
  !process.env.VITE_SUPABASE_PUBLISHABLE_KEY
    ? 'firebase'
    : null);
if (!['firebase', 'supabase'].includes(provider))
  throw new Error('Google 로그인 설정이 필요합니다. docs/supabase-vercel.md를 확인하세요.');
const supabase = provider === 'supabase' ? supabasePublicSettings(process.env) : null;
const production = process.env.NODE_ENV === 'production';
if (production && (!origin.startsWith('https://') || !process.env.PLAYER_ID_SECRET))
  throw new Error('Production requires HTTPS PUBLIC_ORIGIN and PLAYER_ID_SECRET.');
if (production) {
  const marker = resolve(root, 'dist/build-mode.json');
  const build = existsSync(marker) ? JSON.parse(readFileSync(marker, 'utf8')) : null;
  if (build?.mode !== 'server' || (build.authProvider ?? 'firebase') !== provider)
    throw new Error('Run npm run build:secure with the matching auth provider before startup.');
}
if (!production && !['127.0.0.1', 'localhost', '::1'].includes(host))
  throw new Error('Development API must bind to loopback.');
mkdirSync(resolve(root, '.local'), { recursive: true });
const secretFile = resolve(root, '.local', 'identity-secret');
let secret = process.env.PLAYER_ID_SECRET;
if (!secret) {
  if (!existsSync(secretFile))
    writeFileSync(secretFile, randomBytes(32).toString('hex'), { mode: 0o600 });
  secret = readFileSync(secretFile, 'utf8').trim();
}
const sqliteName = supabase ? 'game-supabase.sqlite' : 'game.sqlite';
const store = new SqliteStore(process.env.GAME_DB_PATH ?? resolve(root, '.local', sqliteName));
const api = createApi({
  store,
  authenticate: supabase
    ? createSupabaseVerifier(supabase)
    : createFirebaseVerifier({ projectId, apiKey }),
  secret,
  origin,
});
const dist = resolve(root, 'dist');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.pdf': 'application/pdf',
};
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    if (url.pathname.startsWith('/api/')) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(req.headers))
        if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(',') : value);
      // Never trust a direct caller's proxy IP header on the standalone server.
      headers.set('cf-connecting-ip', req.socket.remoteAddress ?? 'local');
      const request = new Request(url, {
        method: req.method,
        headers,
        ...(req.method !== 'GET' && req.method !== 'HEAD'
          ? { body: Readable.toWeb(req), duplex: 'half' }
          : {}),
      });
      const response = await api(request);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, securityHeaders);
      res.end();
      return;
    }
    const decoded = decodeURIComponent(url.pathname);
    let path = resolve(dist, `.${decoded}`);
    if (
      decoded.includes('\0') ||
      (path !== dist && !path.startsWith(dist + sep)) ||
      decoded.split('/').some((s) => s.startsWith('.') && s !== '')
    ) {
      res.writeHead(404, securityHeaders);
      res.end();
      return;
    }
    if (!extname(path)) path = resolve(dist, 'index.html');
    if (!existsSync(path) || !statSync(path).isFile()) {
      res.writeHead(404, securityHeaders);
      res.end('Not found');
      return;
    }
    res.writeHead(200, {
      ...securityHeaders,
      'Content-Type': types[extname(path)] ?? 'application/octet-stream',
      'Content-Security-Policy': contentSecurityPolicy(supabase?.url),
      ...(production ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
    });
    res.end(req.method === 'HEAD' ? '' : readFileSync(path));
  } catch {
    res.writeHead(500, securityHeaders);
    res.end('Request failed');
  }
});
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.maxHeadersCount = 40;
server.listen(port, host, () =>
  console.log(`SASAGo3 authoritative API: http://${host}:${port} · allowed game origin ${origin}`),
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    server.close(() => {
      store.close();
      process.exit(0);
    });
  });
