import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const ENV_PATH = path.join(ROOT_DIR, '.env');
const DATA_PATH = path.join(ROOT_DIR, 'src', 'data', 'quant-powers.json');
const TIMING_PATH = path.join(ROOT_DIR, 'src', 'data', 'quant-powers-timing.json');
const AUDIO_OUT_DIR = path.join(ROOT_DIR, 'public', 'audio');

const FPS = 24;
const EDGE_VOICE = 'ar-SA-HamedNeural';
const SCENE_TAIL_BUFFER_SEC = 0.65; // Natural short pause after each voiceover clip
const GEMINI_SYSTEM_INSTRUCTION =
  'You are a Saudi Arabic tutor voiceover artist. Read ONLY the exact Arabic text provided by the user in a natural, clear, energetic Saudi white-dialect tone at a brisk pace for high-school students. Never read instructions, never add greetings, and never speak anything outside the provided text.';
const GEMINI_ATEMPO = '1.12';
const modelsWithoutSystemInstruction = new Set();

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const cleaned = line.startsWith('export ') ? line.slice(7).trim() : line;
    const eqIndex = cleaned.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = cleaned.slice(0, eqIndex).trim();
    let value = cleaned.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function parseCliProvider(argv) {
  for (const arg of argv) {
    if (arg.startsWith('--provider=')) {
      const val = arg.slice('--provider='.length).trim().toLowerCase();
      if (val === 'gemini' || val === 'edge') return val;
    }
  }
  return null;
}

function resolveProvider(cliProvider) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const hasRealGeminiKey = Boolean(apiKey && apiKey !== 'YOUR_GEMINI_API_KEY_HERE');

  if (cliProvider === 'edge') {
    return { provider: 'edge', apiKey: '' };
  }

  if (cliProvider === 'gemini') {
    if (!hasRealGeminiKey) {
      throw new Error(
        'GEMINI_API_KEY غير مضبوط في video-factory/.env. يرجى إضافة مفتاح Gemini API الصحيح أو تشغيل npm run generate:audio:edge.'
      );
    }
    return { provider: 'gemini', apiKey };
  }

  const envProvider = (process.env.TTS_PROVIDER || '').trim().toLowerCase();
  if (envProvider === 'edge') {
    return { provider: 'edge', apiKey: '' };
  }

  if (envProvider === 'gemini' || !envProvider) {
    if (hasRealGeminiKey) {
      return { provider: 'gemini', apiKey };
    }
    if (envProvider === 'gemini') {
      console.warn(
        '[WARN] TTS_PROVIDER=gemini لكن GEMINI_API_KEY غير متوفر؛ سيتم الرجوع تلقائياً إلى Edge TTS.'
      );
    }
    return { provider: 'edge', apiKey: '' };
  }

  return { provider: hasRealGeminiKey ? 'gemini' : 'edge', apiKey };
}

function resolveFfmpegBinary() {
  const remotionDir = path.join(ROOT_DIR, 'node_modules', '@remotion');
  const exeName = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';

  if (fs.existsSync(remotionDir)) {
    const entries = fs.readdirSync(remotionDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory() && entry.name.startsWith('compositor-')) {
        const candidate = path.join(remotionDir, entry.name, exeName);
        if (fs.existsSync(candidate)) {
          return candidate;
        }
      }
    }
  }

  return 'ffmpeg';
}

function wrapPcmAsWav(pcmBuffer, sampleRate = 24000, channels = 1, bitsPerSample = 16) {
  const byteRate = sampleRate * channels * (bitsPerSample / 8);
  const blockAlign = channels * (bitsPerSample / 8);
  const header = Buffer.alloc(44);

  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(pcmBuffer.length, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function buildGeminiModelList() {
  const preferred = (process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts').trim();
  const candidates = [
    preferred,
    'gemini-2.5-flash-tts',
    'gemini-2.5-flash-preview-tts',
    'gemini-2.5-pro-preview-tts',
  ];
  return [...new Set(candidates.filter(Boolean))];
}

function shouldFallbackModel(status, errorBody) {
  const lower = String(errorBody || '').toLowerCase();
  if (status === 404) return true;
  if (status === 429) {
    return (
      lower.includes('per day') ||
      lower.includes('per_day') ||
      lower.includes('perday') ||
      lower.includes('free_tier_requests, limit: 10')
    );
  }
  if (status === 400) {
    return (
      lower.includes('not found') ||
      lower.includes('not supported') ||
      lower.includes('modality') ||
      lower.includes('invalid model') ||
      lower.includes('unknown model')
    );
  }
  return false;
}

async function synthesizeSceneGemini({ text, outPath, apiKey, voiceName, models, ffmpegBin }) {
  const maxRetries = 4;
  let lastError = null;

  const buildPayload = (includeSystemInstruction) => {
    const body = {
      contents: [{ parts: [{ text }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    };
    if (includeSystemInstruction) {
      body.systemInstruction = {
        parts: [{ text: GEMINI_SYSTEM_INSTRUCTION }],
      };
    }
    return body;
  };

  for (let mIdx = 0; mIdx < models.length; mIdx++) {
    const model = models[mIdx];
    let switchToNextModel = false;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent`;

        let useSystemInstruction =
          !/-tts$/i.test(model) && !modelsWithoutSystemInstruction.has(model);
        let response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify(buildPayload(useSystemInstruction)),
        });

        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          const lowerErr = errText.toLowerCase();

          // Fallback cleanly if a model rejects systemInstruction with HTTP 400 or 500
          if (
            useSystemInstruction &&
            (response.status === 400 || response.status === 500) &&
            (response.status === 500 ||
              lowerErr.includes('developer instruction') ||
              lowerErr.includes('systeminstruction') ||
              lowerErr.includes('system_instruction'))
          ) {
            console.warn(
              `[INFO] Model "${model}" rejected systemInstruction (HTTP 400: Developer instruction is not enabled for this model) -> falling back to pure voiceoverText in contents.`
            );
            modelsWithoutSystemInstruction.add(model);
            useSystemInstruction = false;
            response = await fetch(endpoint, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': apiKey,
              },
              body: JSON.stringify(buildPayload(false)),
            });
          } else {
            if (shouldFallbackModel(response.status, errText) && mIdx < models.length - 1) {
              console.warn(
                `[FALLBACK] Model "${model}" unavailable (HTTP ${response.status}); switching to "${models[mIdx + 1]}"...`
              );
              switchToNextModel = true;
              break;
            }
            throw new Error(`Gemini HTTP ${response.status}: ${errText.slice(0, 500)}`);
          }
        }

        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          if (shouldFallbackModel(response.status, errText) && mIdx < models.length - 1) {
            console.warn(
              `[FALLBACK] Model "${model}" unavailable (HTTP ${response.status}); switching to "${models[mIdx + 1]}"...`
            );
            switchToNextModel = true;
            break;
          }
          throw new Error(`Gemini HTTP ${response.status}: ${errText.slice(0, 500)}`);
        }

        const json = await response.json();
        const parts = json?.candidates?.[0]?.content?.parts ?? [];
        const inlineData = parts.find((p) => p?.inlineData?.data)?.inlineData;
        if (!inlineData?.data) {
          throw new Error(`Gemini response missing inlineData audio for model "${model}"`);
        }

        const rawBuf = Buffer.from(inlineData.data, 'base64');
        if (rawBuf.length < 1000) {
          throw new Error(`Gemini audio buffer too small (${rawBuf.length} bytes)`);
        }

        const mimeType = String(inlineData.mimeType || 'audio/L16;rate=24000').toLowerCase();
        const rateMatch = mimeType.match(/rate=(\d+)/i);
        const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;

        const isRiffWav = rawBuf.subarray(0, 4).toString('ascii') === 'RIFF' || mimeType.includes('wav');
        const isMp3 = mimeType.includes('mp3') || mimeType.includes('mpeg');

        const tempExt = isMp3 ? '.mp3' : '.wav';
        const tempInPath = path.join(
          os.tmpdir(),
          `alsafwa-gemini-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${tempExt}`
        );

        try {
          if (isRiffWav || isMp3) {
            fs.writeFileSync(tempInPath, rawBuf);
          } else {
            // Gemini default raw PCM (signed 16-bit little-endian mono @ sampleRate)
            const wavBuf = wrapPcmAsWav(rawBuf, sampleRate, 1, 16);
            fs.writeFileSync(tempInPath, wavBuf);
          }

          execFileSync(
            ffmpegBin,
            [
              '-y',
              '-loglevel',
              'error',
              '-i',
              tempInPath,
              '-af',
              `atempo=${GEMINI_ATEMPO}`,
              '-ac',
              '1',
              '-ar',
              '24000',
              '-c:a',
              'libmp3lame',
              '-b:a',
              '48k',
              outPath,
            ],
            { stdio: 'pipe' }
          );
        } finally {
          if (fs.existsSync(tempInPath)) {
            try {
              fs.unlinkSync(tempInPath);
            } catch {
              // ignore cleanup errors
            }
          }
        }

        const mp3Bytes = fs.statSync(outPath).size;
        const durationSec = Number(((mp3Bytes * 8) / 48000).toFixed(2));

        return { bytes: mp3Bytes, durationSec, usedModel: model };
      } catch (err) {
        lastError = err;
        if (attempt < maxRetries) {
          const msg = String(err?.message || err);
          let delayMs = 2000 * attempt;
          if (msg.includes('Gemini HTTP 429')) {
            const retryMatch = msg.match(/retry in (\d+(?:\.\d+)?)s/i);
            const retrySec = retryMatch ? Number(retryMatch[1]) : 22;
            delayMs = Math.max(22000, Math.ceil(retrySec * 1000) + 2000);
          }
          console.warn(
            `[RETRY ${attempt}/${maxRetries}] ${path.basename(outPath)} (${model}) waiting ${Math.round(
              delayMs / 1000
            )}s: ${msg.slice(0, 220)}`
          );
          await sleep(delayMs);
        }
      }
    }

    if (!switchToNextModel) {
      break;
    }
  }

  throw lastError ?? new Error('Gemini TTS synthesis failed');
}

async function synthesizeSceneEdge(text, outPath, maxRetries = 10) {
  let lastError = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(EDGE_VOICE, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text, { rate: '+16%' });

      const chunks = [];
      await new Promise((resolve, reject) => {
        audioStream.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
        audioStream.on('end', resolve);
        audioStream.on('error', reject);
      });

      const buffer = Buffer.concat(chunks);
      if (buffer.length < 1000) {
        throw new Error(`Audio buffer too small (${buffer.length} bytes)`);
      }

      fs.writeFileSync(outPath, buffer);
      const durationSec = Number(((buffer.length * 8) / 48000).toFixed(2));
      return { bytes: buffer.length, durationSec, usedModel: EDGE_VOICE };
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        console.warn(
          `[RETRY ${attempt}/${maxRetries}] ${path.basename(outPath)}: ${err?.message || err}`
        );
        await sleep(1200);
      }
    }
  }

  throw lastError;
}

async function main() {
  loadDotEnv(ENV_PATH);

  const cliProvider = parseCliProvider(process.argv.slice(2));
  const { provider, apiKey } = resolveProvider(cliProvider);
  const voiceName = (process.env.GEMINI_TTS_VOICE || 'Orus').trim();
  let activeGeminiModels = buildGeminiModelList();
  const ffmpegBin = provider === 'gemini' ? resolveFfmpegBinary() : '';

  const lesson = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  fs.mkdirSync(AUDIO_OUT_DIR, { recursive: true });

  const sceneTexts = [
    lesson.scene1Trap?.voiceoverText,
    lesson.scene2Decode?.voiceoverText,
    lesson.scene3Trick?.voiceoverText,
    lesson.scene4Patterns?.voiceoverText,
    lesson.scene5Challenge?.voiceoverText,
  ];

  console.log(
    provider === 'gemini'
      ? `=== Alsafwa Video Factory — Google Gemini TTS (model: ${activeGeminiModels[0]}, voice: ${voiceName}) ===`
      : `=== Alsafwa Video Factory — Saudi Neural Voiceover via Edge TTS (${EDGE_VOICE}) ===`
  );

  const scenesTiming = [];
  let cursorFrame = 0;

  for (let i = 0; i < sceneTexts.length; i++) {
    const sceneNum = i + 1;
    const text = String(sceneTexts[i] || '').trim();
    if (!text) {
      throw new Error(`Missing voiceoverText for Scene ${sceneNum}`);
    }

    const fileName = `scene${sceneNum}.mp3`;
    const outPath = path.join(AUDIO_OUT_DIR, fileName);

    const result =
      provider === 'gemini'
        ? await synthesizeSceneGemini({
            text,
            outPath,
            apiKey,
            voiceName,
            models: activeGeminiModels,
            ffmpegBin,
          })
        : await synthesizeSceneEdge(text, outPath);

    // Pin working Gemini fallback model for subsequent scenes
    if (provider === 'gemini' && result.usedModel && result.usedModel !== activeGeminiModels[0]) {
      activeGeminiModels = [
        result.usedModel,
        ...activeGeminiModels.filter((m) => m !== result.usedModel),
      ];
    }

    const audioDurationSec = result.durationSec;
    const durationInFrames = Math.max(
      4 * FPS,
      Math.ceil((audioDurationSec + SCENE_TAIL_BUFFER_SEC) * FPS)
    );
    const finalSceneSec = Number((durationInFrames / FPS).toFixed(2));

    scenesTiming.push({
      scene: sceneNum,
      audioFile: `audio/${fileName}`,
      audioDurationSec,
      durationInFrames,
      from: cursorFrame,
    });

    console.log(
      `[Scene ${sceneNum}/5] Saved public/audio/${fileName} (${result.usedModel}) | ${(
        result.bytes / 1024
      ).toFixed(1)} KB | Audio: ${audioDurationSec}s -> Scene: ${finalSceneSec}s (${durationInFrames} frames)`
    );

    cursorFrame += durationInFrames;
    if (i < sceneTexts.length - 1) {
      await sleep(provider === 'gemini' ? 1500 : 600);
    }
  }

  const manifest = {
    fps: FPS,
    totalFrames: cursorFrame,
    totalDurationSec: Number((cursorFrame / FPS).toFixed(2)),
    scenes: scenesTiming,
  };

  fs.writeFileSync(TIMING_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(
    `\n[DONE] Generated 5 voiceover files via ${provider.toUpperCase()} & synced timing manifest: ${manifest.totalDurationSec}s (${manifest.totalFrames} frames @ ${FPS}fps).`
  );
}

main().catch((err) => {
  console.error('[ERROR] Voiceover generation failed:', err?.message || err);
  process.exit(1);
});
