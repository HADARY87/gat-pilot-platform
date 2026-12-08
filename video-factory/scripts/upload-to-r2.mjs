/**
 * Alsafwa Video Factory — Upload rendered skill videos to Cloudflare R2.
 *
 * Reads credentials from (first found wins per key, never hardcoded):
 *   1. process.env
 *   2. ../scripts/.env.r2      (main project, gitignored)
 *   3. video-factory/.env      (gitignored)
 *
 * Usage:
 *   npm run upload:r2                              -> uploads out/quant-powers.mp4 -> videos/skills/quant-powers.mp4
 *   node scripts/upload-to-r2.mjs <file> <key>     -> custom file / object key
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ENV_FILES = [
  path.resolve(ROOT_DIR, '..', 'scripts', '.env.r2'),
  path.join(ROOT_DIR, '.env'),
];

const DEFAULT_FILE = path.join(ROOT_DIR, 'out', 'quant-powers.mp4');
const DEFAULT_KEY = 'videos/skills/quant-powers.mp4';
const CACHE_CONTROL = 'public, max-age=31536000, immutable';

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return false;
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const cleaned = line.startsWith('export ') ? line.slice(7).trim() : line;
    const eq = cleaned.indexOf('=');
    if (eq <= 0) continue;
    const key = cleaned.slice(0, eq).trim();
    let value = cleaned.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
  return true;
}

function requireEnv(name) {
  const v = (process.env[name] || '').trim();
  if (!v) {
    throw new Error(
      `المتغير ${name} غير موجود. أضفه إلى scripts/.env.r2 أو video-factory/.env (لا تضعه في الكود).`
    );
  }
  return v;
}

function contentTypeFor(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.mp4') return 'video/mp4';
  if (ext === '.webm') return 'video/webm';
  if (ext === '.mp3') return 'audio/mpeg';
  return 'application/octet-stream';
}

async function main() {
  const loaded = ENV_FILES.filter(loadDotEnv).map((f) => path.relative(path.resolve(ROOT_DIR, '..'), f));

  const [, , cliFile, cliKey] = process.argv;
  const filePath = path.resolve(cliFile || DEFAULT_FILE);
  const objectKey = (cliKey || DEFAULT_KEY).replace(/^\/+/, '');

  if (!fs.existsSync(filePath)) {
    throw new Error(`الملف غير موجود: ${filePath} — شغّل npm run render:optimized أولاً.`);
  }

  const accountId = requireEnv('R2_ACCOUNT_ID');
  const accessKeyId = requireEnv('R2_ACCESS_KEY_ID');
  const secretAccessKey = requireEnv('R2_SECRET_ACCESS_KEY');
  const bucket = requireEnv('R2_BUCKET_NAME');
  const publicBase = requireEnv('R2_PUBLIC_BASE_URL').replace(/\/+$/, '');

  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  const body = fs.readFileSync(filePath);
  const contentType = contentTypeFor(filePath);

  console.log('=== Alsafwa Video Factory — Cloudflare R2 Upload ===');
  console.log(`Env files : ${loaded.join(', ') || '(process.env only)'}`);
  console.log(`File      : ${path.relative(ROOT_DIR, filePath)} (${(body.length / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`Bucket    : ${bucket}`);
  console.log(`Key       : ${objectKey}`);

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: objectKey,
      Body: body,
      ContentType: contentType,
      CacheControl: CACHE_CONTROL,
      ContentLength: body.length,
    })
  );

  const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: objectKey }));
  console.log(
    `Verified  : ${head.ContentType} | ${head.CacheControl} | ${head.ContentLength} bytes`
  );

  const publicUrl = `${publicBase}/${objectKey.split('/').map(encodeURIComponent).join('/')}`;
  console.log(`\n[DONE] Public R2 URL: ${publicUrl}`);
}

main().catch((err) => {
  console.error('[ERROR] R2 upload failed:', err?.message || err);
  process.exit(1);
});
