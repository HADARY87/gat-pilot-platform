import fs from 'node:fs';
import path from 'node:path';
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const ROOT_DIR = process.cwd();
const ENV_FILES = [
  path.join(ROOT_DIR, 'scripts', '.env.r2'),
  path.join(ROOT_DIR, '.env.local'),
  path.join(ROOT_DIR, '.env'),
];
const WAV_DIR = path.join(ROOT_DIR, 'scripts', 'factory-out', 'listening-wav');
const CACHE_CONTROL = 'public, max-age=31536000, immutable';

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const cleaned = line.startsWith('export ') ? line.slice(7).trim() : line;
    const eq = cleaned.indexOf('=');
    if (eq <= 0) continue;
    const key = cleaned.slice(0, eq).trim();
    let val = cleaned.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) process.env[key] = val;
  }
}

function reqEnv(name) {
  const v = (process.env[name] || '').trim();
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

async function main() {
  ENV_FILES.forEach(loadDotEnv);

  const supabaseUrl = reqEnv('SUPABASE_URL').replace(/\/+$/, '');
  const serviceKey = reqEnv('SUPABASE_SERVICE_ROLE_KEY');
  const accountId = reqEnv('R2_ACCOUNT_ID');
  const accessKeyId = reqEnv('R2_ACCESS_KEY_ID');
  const secretAccessKey = reqEnv('R2_SECRET_ACCESS_KEY');
  const bucket = reqEnv('R2_BUCKET_NAME');
  const publicBase = reqEnv('R2_PUBLIC_BASE_URL').replace(/\/+$/, '');

  const s3 = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  const queryUrl = `${supabaseUrl}/rest/v1/questions?select=id,listening_script,audio_url&is_published=eq.true&lifecycle_status=eq.active&listening_script=not.is.null&or=(audio_url.is.null,audio_url.eq.)&order=id.asc`;
  const res = await fetch(queryUrl, {
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
    },
  });
  if (!res.ok) {
    throw new Error(`Supabase fetch failed: ${res.status} ${await res.text()}`);
  }
  const rows = await res.json();
  const targets = (rows || []).filter(
    (r) => typeof r.listening_script === 'string' && r.listening_script.trim().length > 0
  );

  let ok = 0;
  let missingWav = 0;
  let fail = 0;

  for (const q of targets) {
    const wavPath = path.join(WAV_DIR, `${q.id}.wav`);
    if (!fs.existsSync(wavPath)) {
      missingWav++;
      continue;
    }

    const key = `audio/listening/${q.id}.wav`;
    try {
      const body = fs.readFileSync(wavPath);
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: 'audio/wav',
          CacheControl: CACHE_CONTROL,
          ContentLength: body.length,
        })
      );
      await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));

      const audioUrl = `${publicBase}/${key}`;
      const patchRes = await fetch(`${supabaseUrl}/rest/v1/questions?id=eq.${encodeURIComponent(q.id)}`, {
        method: 'PATCH',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ audio_url: audioUrl, audio_lang: 'en-US' }),
      });

      if (!patchRes.ok) {
        throw new Error(`Supabase PATCH failed: ${patchRes.status} ${await patchRes.text()}`);
      }

      ok++;
      console.log(`[OK ${ok}] ${q.id} -> ${audioUrl}`);
    } catch (e) {
      fail++;
      console.error(`[ERR] ${q.id}: ${e?.message || e}`);
    }
  }

  console.log(`\nUpload Summary: uploaded_and_updated=${ok}, missing_wav=${missingWav}, failed=${fail}, total_targets=${targets.length}`);
  if (fail > 0) process.exit(1);
}

main().catch((err) => {
  console.error('[FATAL]', err?.message || err);
  process.exit(1);
});
