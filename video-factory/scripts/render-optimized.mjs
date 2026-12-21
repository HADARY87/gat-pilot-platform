import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

function parseSlug(argv) {
  let cliSlug = '';
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--slug' && argv[i + 1]) {
      cliSlug = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--slug=')) {
      cliSlug = arg.slice('--slug='.length);
    }
  }
  const rawSlug = (cliSlug || process.env.LESSON_SLUG || 'quant-powers').trim();
  const sanitizedSlug = rawSlug.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!sanitizedSlug) {
    throw new Error(`Invalid lesson slug provided: "${rawSlug}"`);
  }
  return sanitizedSlug;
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

  const discovered = findFfmpegRecursive(path.join(projectRoot, 'node_modules'), 4, 0);
  if (discovered) {
    return discovered;
  }

  throw new Error('Could not locate a working ffmpeg binary.');
}

function supportsLoudnorm(ffmpegBin) {
  const res = spawnSync(ffmpegBin, ['-filters'], { encoding: 'utf8' });
  if (res.status !== 0) return false;
  return /\bloudnorm\b/.test(res.stdout);
}

function main() {
  const slug = parseSlug(process.argv.slice(2));
  const lessonPath = path.join(projectRoot, 'src', 'data', `${slug}.json`);
  const timingPath = path.join(projectRoot, 'src', 'data', `${slug}-timing.json`);

  if (!fs.existsSync(lessonPath)) {
    throw new Error(`Lesson file not found: ${lessonPath}`);
  }
  if (!fs.existsSync(timingPath)) {
    throw new Error(`Timing file not found: ${timingPath}`);
  }

  const lessonData = JSON.parse(fs.readFileSync(lessonPath, 'utf8'));
  const timingData = JSON.parse(fs.readFileSync(timingPath, 'utf8'));

  const outDir = path.join(projectRoot, 'out');
  fs.mkdirSync(outDir, { recursive: true });

  const rawOutFile = path.join(outDir, `${slug}.raw.mp4`);
  const finalOutFile = path.join(outDir, `${slug}.mp4`);
  const compositionId = slug === 'quant-powers' ? 'QuantPowers' : 'SkillLesson';
  const propsJson = JSON.stringify({ lesson: lessonData, timing: timingData });

  if (!fs.existsSync(rawOutFile)) {
    const remotionCli = path.join(projectRoot, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
    const entryPoint = path.join(projectRoot, 'src', 'index.ts');

    if (fs.existsSync(remotionCli)) {
      execFileSync(
        process.execPath,
        [
          remotionCli,
          'render',
          entryPoint,
          compositionId,
          rawOutFile,
          `--props=${propsJson}`,
          '--scale=1.5',
          '--codec=h264',
          '--audio-codec=aac',
          '--audio-bitrate=128k',
          '--pixel-format=yuv420p',
          '--crf=18',
        ],
        { cwd: projectRoot, stdio: 'inherit' }
      );
    } else {
      execFileSync(
        'npx',
        [
          'remotion',
          'render',
          entryPoint,
          compositionId,
          rawOutFile,
          `--props=${propsJson}`,
          '--scale=1.5',
          '--codec=h264',
          '--audio-codec=aac',
          '--audio-bitrate=128k',
          '--pixel-format=yuv420p',
          '--crf=18',
        ],
        { cwd: projectRoot, stdio: 'inherit', shell: true }
      );
    }
  }

  const ffmpegBin = resolveFfmpegPath();
  const audioFilter = supportsLoudnorm(ffmpegBin)
    ? 'loudnorm=I=-16:TP=-1.5:LRA=11'
    : 'volume=2.2,alimiter=limit=0.95';

  execFileSync(
    ffmpegBin,
    [
      '-y',
      '-i',
      rawOutFile,
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-tune',
      'animation',
      '-crf',
      '27',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-c:a',
      'aac',
      '-b:a',
      '96k',
      '-ac',
      '1',
      '-af',
      audioFilter,
      finalOutFile,
    ],
    { cwd: projectRoot, stdio: 'inherit' }
  );

  if (fs.existsSync(rawOutFile)) {
    fs.unlinkSync(rawOutFile);
  }

  console.log(`Rendered optimized video for slug "${slug}" -> ${finalOutFile}`);
}

main();