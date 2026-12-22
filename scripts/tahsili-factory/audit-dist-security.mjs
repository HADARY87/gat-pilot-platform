import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist/assets');
if (!fs.existsSync(distDir)) {
  console.error('MISSING dist/assets; run npm run build first');
  process.exit(1);
}

const forbiddenPatterns = [
  /service_role/i,
  /SUPABASE_SERVICE_ROLE_KEY/i,
  /-----BEGIN (RSA|EC|PRIVATE) KEY-----/,
];

const hits = [];
for (const file of fs.readdirSync(distDir)) {
  if (!file.endsWith('.js')) continue;
  const content = fs.readFileSync(path.join(distDir, file), 'utf8');
  for (const pat of forbiddenPatterns) {
    if (pat.test(content)) hits.push({ file, pattern: String(pat) });
  }
}

if (hits.length > 0) {
  console.error('SECURITY FAIL in dist/assets:', hits);
  process.exit(1);
}
console.log('DIST SECURITY PASS: zero service_role or private key leaks detected.');