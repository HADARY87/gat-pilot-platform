import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const TARGET_SAMPLE_RATE = 48000;
const TARGET_CHANNELS = 1;
const TARGET_LUFS = -14.93;
const TARGET_FPS = 24;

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
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

[
  path.join(projectRoot, '.env.local'),
  path.join(projectRoot, '.env'),
  path.resolve(projectRoot, '..', '.env.local'),
  path.resolve(projectRoot, '..', '.env'),
].forEach(loadDotEnv);

function parseArgs(argv) {
  let cliSlug = '';
  let dryRun = false;
  let syncTiming = true;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--slug' && argv[i + 1]) {
      cliSlug = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--slug=')) {
      cliSlug = arg.slice('--slug='.length);
    } else if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--sync-timing') {
      syncTiming = true;
    } else if (arg === '--no-sync-timing') {
      syncTiming = false;
    }
  }

  const rawSlug = (cliSlug || process.env.LESSON_SLUG || 'quant-powers').trim();
  const sanitizedSlug = rawSlug.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!sanitizedSlug) {
    throw new Error(`Invalid lesson slug provided: "${rawSlug}"`);
  }
  return { slug: sanitizedSlug, dryRun, syncTiming };
}

function findFfmpegRecursive(dirPath, maxDepth = 4, currentDepth = 0) {
  if (!fs.existsSync(dirPath) || currentDepth > maxDepth) return null;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isFile() && (entry.name === 'ffmpeg.exe' || entry.name === 'ffmpeg')) {
      return fullPath;
    }
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const found = findFfmpegRecursive(
        path.join(dirPath, entry.name),
        maxDepth,
        currentDepth + 1
      );
      if (found) return found;
    }
  }
  return null;
}

function resolveFfmpegPath() {
  const candidates = [
    path.join(projectRoot, 'node_modules', '@remotion', 'compositor-win32-x64-msvc', 'ffmpeg.exe'),
    path.join(projectRoot, 'node_modules', '@remotion', 'compositor-win32-x64', 'ffmpeg.exe'),
    path.join(projectRoot, 'node_modules', '@remotion', 'compositor-linux-x64', 'ffmpeg'),
    path.join(projectRoot, 'node_modules', '@remotion', 'compositor-darwin-x64', 'ffmpeg'),
    path.join(projectRoot, 'node_modules', '@remotion', 'compositor-darwin-arm64', 'ffmpeg'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  const probe = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  if (probe.status === 0) {
    return 'ffmpeg';
  }

  return findFfmpegRecursive(path.join(projectRoot, 'node_modules'), 4, 0);
}

function extractNarrationSegments(lessonData) {
  if (!lessonData || typeof lessonData !== 'object') {
    return [];
  }
  if (Array.isArray(lessonData.narrationSegments)) {
    return lessonData.narrationSegments.filter(
      (item) => item && typeof item.text === 'string' && item.text.trim().length > 0
    );
  }
  const scenes = [
    { sceneNumber: 1, id: 'scene1', source: lessonData.scene1Trap },
    { sceneNumber: 2, id: 'scene2', source: lessonData.scene2Decode },
    { sceneNumber: 3, id: 'scene3', source: lessonData.scene3Trick },
    { sceneNumber: 4, id: 'scene4', source: lessonData.scene4Patterns },
    { sceneNumber: 5, id: 'scene5', source: lessonData.scene5Challenge },
  ];

  return scenes
    .map(({ sceneNumber, id, source }) => {
      if (!source || typeof source !== 'object') return null;
      const rec = source;
      const text =
        (typeof rec.voiceoverText === 'string' && rec.voiceoverText.trim()) ||
        (typeof rec.voiceover === 'string' && rec.voiceover.trim()) ||
        (typeof rec.narration === 'string' && rec.narration.trim()) ||
        (typeof rec.script === 'string' && rec.script.trim()) ||
        '';
      return text ? { sceneNumber, id, text } : null;
    })
    .filter(Boolean);
}

function resolveLocaleAndVoice(lessonData) {
  const isStep = String(lessonData?.examType ?? '').toUpperCase() === 'STEP';
  if (isStep) {
    return {
      locale: 'en-US',
      edgeVoice: (
        process.env.STEP_EDGE_VOICE ||
        process.env.EDGE_VOICE ||
        'en-US-AndrewMultilingualNeural'
      ).trim(),
      geminiVoice: (
        process.env.STEP_GEMINI_VOICE ||
        process.env.GEMINI_TTS_VOICE ||
        'Orus'
      ).trim(),
    };
  }
  return {
    locale: 'ar-SA',
    edgeVoice: (process.env.EDGE_VOICE || 'ar-SA-HamedNeural').trim(),
    geminiVoice: (process.env.GEMINI_TTS_VOICE || 'Orus').trim(),
  };
}

function readJsonClean(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Prepares the spoken transcript for Gemini TTS (`Orus`, `ar-SA` / `en-US`).
 * Note: Gemini TTS models speak `contents` directly and do not support `systemInstruction`;
 * keeping `contents` strictly as the clean Saudi (`ar-SA`) or English (`en-US`) instructor
 * script guarantees zero prompt-bleed while `Orus` delivers natural Saudi/English cadence.
 */
function prepareGeminiTranscript(text, locale) {
  const cleaned = String(text || '').trim();
  if (locale === 'ar-SA') {
    // Normalize spacing and punctuation for smooth Saudi instructor pacing
    return cleaned.replace(/\s+/g, ' ');
  }
  return cleaned.replace(/\s+/g, ' ');
}

async function synthesizeWithGeminiTts(text, rawOutPath, voiceName, locale) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  const configuredModel = (process.env.GEMINI_TTS_MODEL || '').trim();
  const candidateModels = [
    ...new Set([configuredModel, 'gemini-2.5-flash-preview-tts'].filter(Boolean)),
  ];
  const transcriptText = prepareGeminiTranscript(text, locale);

  for (const model of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      let response;
      try {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: transcriptText }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
            },
          }),
        });
      } catch {
        await sleep(2000 * attempt);
        continue;
      }

      if (response.status === 404 || response.status === 400) {
        break;
      }

      if (response.status === 429) {
        const errText = await response.text().catch(() => '');
        if (/PerDay/i.test(errText)) {
          // Daily quota exhausted on this model; move immediately to next candidate/fallback
          break;
        }
        // Per-minute RPM limit: wait briefly and retry
        await sleep(6000 * attempt);
        continue;
      }

      if (!response.ok) {
        await sleep(3000 * attempt);
        continue;
      }

      const payload = await response.json();
      const inlineAudio =
        payload?.candidates?.[0]?.content?.parts?.find((p) => p?.inlineData?.data)?.inlineData;
      if (!inlineAudio?.data) {
        await sleep(2000 * attempt);
        continue;
      }

      const buf = Buffer.from(inlineAudio.data, 'base64');
      const mime = String(inlineAudio.mimeType || '').toLowerCase();
      if (mime.includes('pcm') || mime.includes('l16')) {
        const pcmPath = `${rawOutPath}.pcm`;
        fs.writeFileSync(pcmPath, buf);
        return { path: pcmPath, isRawPcm24k: true, provider: `gemini:${model}` };
      }

      const ext = mime.includes('wav') ? '.wav' : mime.includes('ogg') ? '.ogg' : '.mp3';
      const mediaPath = `${rawOutPath}${ext}`;
      fs.writeFileSync(mediaPath, buf);
      return { path: mediaPath, isRawPcm24k: false, provider: `gemini:${model}` };
    }
  }

  return null;
}

function synthesizeWithEdgeTts(text, rawOutPath, edgeVoice) {
  const outMp3 = `${rawOutPath}.edge.mp3`;
  const rate = (process.env.EDGE_TTS_RATE || '+2%').trim();
  const attempts = [
    ['edge-tts', ['--voice', edgeVoice, '--rate', rate, '--text', text, '--write-media', outMp3]],
    [
      'python',
      ['-m', 'edge_tts', '--voice', edgeVoice, '--rate', rate, '--text', text, '--write-media', outMp3],
    ],
    [
      'npx',
      ['--yes', 'edge-tts', '--voice', edgeVoice, '--rate', rate, '--text', text, '--write-media', outMp3],
    ],
  ];

  for (const [cmd, args] of attempts) {
    const res = spawnSync(cmd, args, { stdio: 'pipe' });
    if (res.status === 0 && fs.existsSync(outMp3) && fs.statSync(outMp3).size > 512) {
      return { path: outMp3, isRawPcm24k: false, provider: `edge-tts:${edgeVoice}` };
    }
  }
  return null;
}

function normalizeAudioWithFfmpeg(ffmpegBin, inputInfo, finalMp3Path, tempo) {
  const inputArgs = inputInfo.isRawPcm24k
    ? ['-f', 's16le', '-ar', '24000', '-ac', '1', '-i', inputInfo.path]
    : ['-i', inputInfo.path];

  const parsedTempo = Number(tempo);
  const atempoFilter =
    Number.isFinite(parsedTempo) && parsedTempo > 0.5 && parsedTempo <= 2.0 && parsedTempo !== 1
      ? `atempo=${parsedTempo},`
      : '';

  const filterChain = `${atempoFilter}loudnorm=I=${TARGET_LUFS}:TP=-1.5:LRA=11`;

  const result = spawnSync(
    ffmpegBin,
    [
      '-y',
      ...inputArgs,
      '-af',
      filterChain,
      '-ac',
      String(TARGET_CHANNELS),
      '-ar',
      String(TARGET_SAMPLE_RATE),
      '-c:a',
      'libmp3lame',
      '-b:a',
      '192k',
      finalMp3Path,
    ],
    { stdio: 'pipe' }
  );

  if (result.status !== 0) {
    const stderr = result.stderr ? result.stderr.toString('utf8').slice(-400) : '';
    throw new Error(`ffmpeg audio normalization failed: ${stderr}`);
  }
}

function probeAudioDurationSec(ffmpegBin, audioPath) {
  const res = spawnSync(ffmpegBin, ['-i', audioPath], { encoding: 'utf8', stdio: 'pipe' });
  const stderr = res.stderr || '';
  const match = /Duration:\s*(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(stderr);
  if (!match) return null;
  const hrs = Number(match[1]);
  const mins = Number(match[2]);
  const secs = Number(match[3]);
  return Number((hrs * 3600 + mins * 60 + secs).toFixed(2));
}

async function main() {
  const { slug, dryRun, syncTiming } = parseArgs(process.argv.slice(2));
  const lessonPath = path.join(projectRoot, 'src', 'data', `${slug}.json`);
  const timingPath = path.join(projectRoot, 'src', 'data', `${slug}-timing.json`);

  if (!fs.existsSync(lessonPath)) {
    throw new Error(`Lesson file not found: ${lessonPath}`);
  }
  if (!fs.existsSync(timingPath)) {
    throw new Error(`Timing file not found: ${timingPath}`);
  }

  const lessonData = readJsonClean(lessonPath);
  const timingData = readJsonClean(timingPath);
  const { locale, edgeVoice, geminiVoice } = resolveLocaleAndVoice(lessonData);
  const tempo = (process.env.GEMINI_ATEMPO || '1.0').trim();
  const ffmpegBin = resolveFfmpegPath();
  const segments = extractNarrationSegments(lessonData);

  const audioOutDir =
    slug === 'quant-powers'
      ? path.join(projectRoot, 'public', 'audio')
      : path.join(projectRoot, 'public', 'audio', slug);
  fs.mkdirSync(audioOutDir, { recursive: true });

  if (dryRun) {
    console.log(
      JSON.stringify(
        {
          slug,
          locale,
          edgeVoice,
          geminiVoice,
          tempo,
          syncTiming,
          hasGeminiApiKey: Boolean((process.env.GEMINI_API_KEY || '').trim()),
          normalization: {
            channels: TARGET_CHANNELS,
            sampleRateHz: TARGET_SAMPLE_RATE,
            targetLufs: TARGET_LUFS,
          },
          scenesCount: Array.isArray(timingData.scenes) ? timingData.scenes.length : 0,
          narrationSegmentsFound: segments.length,
          ffmpegBin: ffmpegBin || 'not-found',
          audioOutDir,
        },
        null,
        2
      )
    );
    return;
  }

  if (!ffmpegBin) {
    throw new Error('ffmpeg binary not found; cannot normalize voiceover audio to mono 48kHz.');
  }

  const tmpDir = path.join(projectRoot, '.tmp-voiceover', slug);
  fs.mkdirSync(tmpDir, { recursive: true });

  try {
    let cursorFrame = 0;
    const updatedScenes = [];

    for (const seg of segments) {
      const rawPrefix = path.join(tmpDir, seg.id);
      let synthesized = await synthesizeWithGeminiTts(
        seg.text,
        rawPrefix,
        geminiVoice,
        locale
      );
      if (!synthesized) {
        synthesized = synthesizeWithEdgeTts(seg.text, rawPrefix, edgeVoice);
      }
      if (!synthesized) {
        throw new Error(
          `Human TTS synthesis unavailable for ${seg.id}. Configure GEMINI_API_KEY or install edge-tts (zero sine/beep fallback permitted).`
        );
      }

      const finalMp3 = path.join(audioOutDir, `${seg.id}.mp3`);
      normalizeAudioWithFfmpeg(ffmpegBin, synthesized, finalMp3, tempo);
      const probedSec = probeAudioDurationSec(ffmpegBin, finalMp3);

      const existingScene =
        timingData.scenes?.find((s) => Number(s.scene) === seg.sceneNumber) ?? {};
      const durationSec = probedSec ?? existingScene.audioDurationSec ?? 10;
      // Tight padding: 0.55s breath between scenes 1..4, and 1.45s hold for Scene 5 closing card
      const padSec = seg.sceneNumber === 5 ? 1.45 : 0.55;
      const durationInFrames = Math.max(
        72,
        Math.ceil((durationSec + padSec) * TARGET_FPS)
      );

      updatedScenes.push({
        scene: seg.sceneNumber,
        audioFile:
          slug === 'quant-powers'
            ? `audio/${seg.id}.mp3`
            : `audio/${slug}/${seg.id}.mp3`,
        audioDurationSec: durationSec,
        durationInFrames,
        from: cursorFrame,
      });
      cursorFrame += durationInFrames;
      console.log(
        `[${slug}] ${seg.id} (${synthesized.provider}) -> ${durationSec}s (${durationInFrames} frames)`
      );
      await sleep(650);
    }

    if (syncTiming && updatedScenes.length > 0) {
      const nextTiming = {
        fps: TARGET_FPS,
        totalFrames: cursorFrame,
        totalDurationSec: Number((cursorFrame / TARGET_FPS).toFixed(2)),
        scenes: updatedScenes,
      };
      fs.writeFileSync(timingPath, `${JSON.stringify(nextTiming, null, 2)}\n`, 'utf8');
      console.log(
        `[${slug}] Synced timing manifest -> ${nextTiming.totalFrames} frames (${nextTiming.totalDurationSec}s)`
      );
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
