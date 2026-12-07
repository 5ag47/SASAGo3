import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { CONTENT_VERSION } from '../src/domain/state.js';
import { supabasePublicSettings } from '../src/platform/supabase-config.js';
import { vercelSettings } from '../server/vercel.js';
import { authProvider, FIREBASE_PUBLIC_KEYS } from './auth-env.mjs';

const vercel = process.argv.includes('--vercel');
const legacy = process.argv.includes('--firebase');
const provider = vercel
  ? 'supabase'
  : legacy
    ? 'firebase'
    : authProvider((key) => Boolean(process.env[key]));
try {
  if (vercel) vercelSettings(process.env);
  else if (provider === 'supabase') supabasePublicSettings(process.env);
  else if (provider !== 'firebase' || !FIREBASE_PUBLIC_KEYS.every((key) => process.env[key]))
    throw new Error('Google 로그인 환경 변수를 확인하세요.');
} catch (error) {
  console.error(`${error.message} .env.example과 docs/supabase-vercel.md를 확인하세요.`);
  process.exit(1);
}
const result = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], {
  env: { ...process.env, VITE_SERVER_MODE: 'true', VITE_AUTH_PROVIDER: provider },
  stdio: 'inherit',
  windowsHide: true,
});
if (result.status !== 0) process.exit(result.status ?? 1);
writeFileSync(
  new URL('../dist/build-mode.json', import.meta.url),
  JSON.stringify({ mode: 'server', authProvider: provider, contentVersion: CONTENT_VERSION }),
);
console.log('Server-only build verified. Browser saves are not accepted by this build.');
