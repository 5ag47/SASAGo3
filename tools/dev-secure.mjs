import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { authProvider } from './auth-env.mjs';
import { supabasePublicSettings } from '../src/platform/supabase-config.js';
const root = fileURLToPath(new URL('../', import.meta.url));
const provider = authProvider((key) => Boolean(process.env[key]));
const env = { ...process.env, VITE_SERVER_MODE: 'true', VITE_AUTH_PROVIDER: provider };
try {
  if (!provider) throw new Error('먼저 .env.local에 Google 로그인 설정을 입력하세요.');
  if (provider === 'supabase') supabasePublicSettings(env);
} catch (error) {
  console.error(`${error.message} docs/supabase-vercel.md를 확인하세요.`);
  process.exit(1);
}
const api = spawn(process.execPath, ['--watch', 'server/node.mjs'], {
  cwd: root,
  env,
  stdio: 'inherit',
  windowsHide: true,
});
const vite = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', '--host', 'localhost', '--port', '5173', '--strictPort'],
  { cwd: root, env, stdio: 'inherit', windowsHide: true },
);
function stop() {
  api.kill();
  vite.kill();
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
api.on('exit', (code) => {
  if (code) {
    vite.kill();
    process.exitCode = code;
  }
});
vite.on('exit', stop);
