import { spawnSync } from 'node:child_process';
const npm = process.env.npm_execpath;
if (!npm) throw new Error('npm run verify로 실행하세요.');
const stages = [
  ['run', 'check'],
  ['test'],
  ['run', 'build:vercel'],
  ['run', 'tasks:editor:build'],
  ['audit', '--audit-level=high'],
];
// The build does not contact these endpoints. Use fixtures so verification needs no live secrets.
const vercelEnv = {
  VITE_SUPABASE_URL: 'https://sasago3-build-check.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_build_check',
  SUPABASE_SECRET_KEY: 'sb_secret_build_check',
  PLAYER_ID_SECRET: 'build-check-placeholder-for-validation',
  PUBLIC_ORIGIN: 'https://sasago3-build-check.invalid',
};
for (const args of stages) {
  const result = spawnSync(process.execPath, [npm, ...args], {
    stdio: 'inherit',
    env: args[1] === 'build:vercel' ? { ...process.env, ...vercelEnv } : process.env,
    windowsHide: true,
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log('Release verification passed. Deployment is a separate action.');
