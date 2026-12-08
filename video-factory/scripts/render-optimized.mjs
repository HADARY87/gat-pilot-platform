import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const OUT_DIR = path.join(ROOT_DIR, 'out');
const RAW_MP4 = path.join(OUT_DIR, 'quant-powers.raw.mp4');
const FINAL_MP4 = path.join(OUT_DIR, 'quant-powers.mp4');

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

function supportsLoudnorm(ffmpegBin) {
  try {
    const out = execFileSync(ffmpegBin, ['-hide_banner', '-filters'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return /\bloudnorm\b/i.test(out);
  } catch {
    return false;
  }
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const ffmpegBin = resolveFfmpegBinary();
  const hasLoudnorm = supportsLoudnorm(ffmpegBin);
  const audioFilter = hasLoudnorm
    ? 'loudnorm=I=-14:TP=-1.5:LRA=11'
    : 'volume=2.2,alimiter=limit=0.95';

  console.log('=== Alsafwa Video Factory — 1080x1080 Optimized Render ===');
  console.log(`FFmpeg       : ${ffmpegBin}`);
  console.log(`Audio Filter : ${audioFilter}`);

  const remotionCli = path.join(ROOT_DIR, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
  const renderRes = spawnSync(
    process.execPath,
    [
      remotionCli,
      'render',
      'src/index.ts',
      'QuantPowers',
      RAW_MP4,
      '--scale=1.5',
      '--codec=h264',
      '--audio-codec=aac',
      '--audio-bitrate=128k',
      '--pixel-format=yuv420p',
      '--crf=18',
    ],
    { cwd: ROOT_DIR, stdio: 'inherit' }
  );

  if (renderRes.status !== 0) {
    throw new Error(`Remotion render failed with exit code ${renderRes.status}`);
  }

  console.log('\n[FFmpeg] Compressing 1080x1080 video (preset=slow, tune=animation, crf=27) & normalizing audio...');
  execFileSync(
    ffmpegBin,
    [
      '-y',
      '-i',
      RAW_MP4,
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-preset',
      'slow',
      '-tune',
      'animation',
      '-crf',
      '27',
      '-movflags',
      '+faststart',
      '-af',
      audioFilter,
      '-c:a',
      'aac',
      '-b:a',
      '96k',
      '-ac',
      '1',
      FINAL_MP4,
    ],
    { stdio: 'inherit' }
  );

  if (fs.existsSync(RAW_MP4)) {
    fs.unlinkSync(RAW_MP4);
  }

  const sizeMb = (fs.statSync(FINAL_MP4).size / (1024 * 1024)).toFixed(2);
  console.log(`\n[DONE] 1080x1080 MP4 ready: ${FINAL_MP4} (${sizeMb} MB)`);
}

main();
