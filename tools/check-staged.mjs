import { execFileSync } from 'node:child_process';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 8000000 });
const branch = git('branch', '--show-current').trim();
if (branch !== 'integrated_1201') {
  console.error('통합 작업은 integrated_1201에서만 커밋할 수 있습니다.');
  process.exit(1);
}
const paths = git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z')
  .split('\0')
  .filter(Boolean);
const forbidden =
  /(^|\/)(?:\.env(?:\..+)?|identity-secret|\.local|\.vercel|supabase\/\.temp|node_modules|dist)(?:\/|$)|\.(?:sqlite|sqlite-shm|sqlite-wal|db|pem|p12)$/i;
const errors = [];
for (const path of paths) {
  if (path !== '.env.example' && forbidden.test(path)) {
    errors.push(`올리면 안 되는 로컬/비밀 파일: ${path}`);
    continue;
  }
  if (!/\.(?:js|jsx|mjs|json|md|toml|ya?ml|txt|env|example|sql)$/.test(path)) continue;
  const value = git('show', `:${path}`);
  if (
    /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|"private_key"\s*:\s*"-----|gh[pousr]_[A-Za-z0-9]{30,}|sb_secret_[A-Za-z0-9_-]{24,}/.test(
      value,
    )
  )
    errors.push(`비밀값으로 보이는 내용이 있습니다: ${path}`);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else console.log(`Branch/staged-file guard passed (${paths.length} staged files).`);
