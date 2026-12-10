import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const ROOT_DIR = process.cwd();
const ENV_FILES = [
  path.join(ROOT_DIR, 'scripts', '.env.r2'),
  path.join(ROOT_DIR, '.env.local'),
  path.join(ROOT_DIR, '.env'),
];
const TMP_DIR = path.join(ROOT_DIR, 'scripts', 'factory-out', 'listening-mp3');
const CACHE_CONTROL = 'public, max-age=31536000, immutable';
const VOICE_FEMALE = 'en-US-AriaNeural';
const VOICE_MALE = 'en-US-GuyNeural';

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

function parseArgs() {
  const args = process.argv.slice(2);
  let limit = Infinity;
  let dryRun = false;
  for (const a of args) {
    if (a === '--dry-run') dryRun = true;
    else if (a.startsWith('--limit=')) limit = Math.max(1, Number(a.split('=')[1]) || Infinity);
  }
  return { limit, dryRun };
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function splitTurns(script) {
  const clean = String(script || '')
    .replace(/\s*\(Item\s*\d+\)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  const speakerPattern =
    '(?:^|\\s)(Man|Woman|Speaker\\s*A|Speaker\\s*B|Person\\s*A|Person\\s*B|Colleague\\s*A|Colleague\\s*B|Professor|Librarian|Guide|Instructor|Announcer|Customer|Representative)\\s*:\\s*';

  const matches = [...clean.matchAll(new RegExp(speakerPattern, 'gi'))].filter(
    (m) => typeof m.index === 'number'
  );

  if (matches.length < 2) {
    const isFemaleCue = /\b(woman|female|sarah|she|her)\b/i.test(clean.slice(0, 40));
    const singleText = clean.replace(new RegExp(speakerPattern, 'i'), '').trim() || clean;
    return [{ voice: isFemaleCue ? VOICE_FEMALE : VOICE_MALE, text: singleText }];
  }

  const turns = [];
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const start = m.index + m[0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index : clean.length;
    const label = String(m[1] || '').toLowerCase();
    const text = clean.slice(start, end).replace(/^["']|["']$/g, '').trim();
    if (!text) continue;

    let voice = VOICE_MALE;
    if (label.includes('woman') || label.endsWith('b') || label.includes('librarian')) {
      voice = VOICE_FEMALE;
    } else if (label.endsWith('a')) {
      voice = VOICE_MALE;
    }
    turns.push({ voice, text });
  }
  return turns.length ? turns : [{ voice: VOICE_MALE, text: clean }];
}

async function synthTurnOnce(voice, text) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(text);
  const chunks = [];
  for await (const chunk of audioStream) {
    if (chunk?.data) chunks.push(Buffer.from(chunk.data));
  }
  return Buffer.concat(chunks);
}

async function synthToFile(turns, outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  if (fs.existsSync(outPath)) {
    const existing = fs.readFileSync(outPath);
    if (existing.length > 0) return existing;
  }

  const buffers = [];
  for (const turn of turns) {
    let buf = Buffer.alloc(0);
    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        buf = await synthTurnOnce(turn.voice, turn.text);
        if (buf.length > 0) break;
      } catch (err) {
        if (attempt === 4) throw err;
      }
      await sleep(800 * attempt);
    }
    if (!buf.length) throw new Error('Generated MP3 buffer is empty after retries');
    buffers.push(buf);
    await sleep(250);
  }

  const merged = Buffer.concat(buffers);
  fs.writeFileSync(outPath, merged);
  return merged;
}

async function main() {
  ENV_FILES.forEach(loadDotEnv);
  const { limit, dryRun } = parseArgs();

  const supabaseUrl = reqEnv('SUPABASE_URL');
  const serviceKey = reqEnv('SUPABASE_SERVICE_ROLE_KEY');
  const accountId = reqEnv('R2_ACCOUNT_ID');
  const accessKeyId = reqEnv('R2_ACCESS_KEY_ID');
  const secretAccessKey = reqEnv('R2_SECRET_ACCESS_KEY');
  const bucket = reqEnv('R2_BUCKET_NAME');
  const publicBase = reqEnv('R2_PUBLIC_BASE_URL').replace(/\/+$/, '');

  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const s3 = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  const { data: rows, error } = await supabase
    .from('questions')
    .select('id, listening_script, audio_url')
    .eq('is_published', true)
    .eq('lifecycle_status', 'active')
    .or('audio_url.is.null,audio_url.eq.')
    .not('listening_script', 'is', null)
    .order('id', { ascending: true });

  if (error) throw new Error(`Supabase query failed: ${error.message}`);

  const targets = (rows || [])
    .filter((r) => typeof r.listening_script === 'string' && r.listening_script.trim().length > 0)
    .slice(0, limit);

  console.log(`Found ${targets.length} active questions ready for TTS (dryRun=${dryRun}).`);
  if (dryRun || targets.length === 0) return;

  let ok = 0;
  let fail = 0;

  for (const q of targets) {
    const key = `audio/listening/${q.id}.mp3`;
    const localFile = path.join(TMP_DIR, `${q.id}.mp3`);
    try {
      const turns = splitTurns(q.listening_script);
      const mp3Buffer = await synthToFile(turns, localFile);

      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: mp3Buffer,
          ContentType: 'audio/mpeg',
          CacheControl: CACHE_CONTROL,
          ContentLength: mp3Buffer.length,
        })
      );
      await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));

      const audioUrl = `${publicBase}/${key}`;
      const { error: updErr } = await supabase
        .from('questions')
        .update({ audio_url: audioUrl, audio_lang: 'en-US' })
        .eq('id', q.id);

      if (updErr) throw new Error(`DB update failed: ${updErr.message}`);
      ok++;
      console.log(`[OK ${ok}/${targets.length}] ${q.id} -> ${audioUrl}`);
    } catch (e) {
      fail++;
      console.error(`[ERR] ${q.id}: ${e?.message || e}`);
    }
    await sleep(400);
  }

  console.log(`\nSummary: success=${ok}, failed=${fail}, total=${targets.length}`);
  if (fail > 0) process.exit(1);
}

main().catch((err) => {
  console.error('[FATAL]', err?.message || err);
  process.exit(1);
});
