import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '..', 'public', 'sfx');
fs.mkdirSync(outDir, { recursive: true });

const SAMPLE_RATE = 44100;

function writeWav(filename, durationSec, sampleFn) {
  const numSamples = Math.floor(SAMPLE_RATE * durationSec);
  const buffer = Buffer.alloc(44 + numSamples * 2);

  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write('WAVE', 8, 'ascii');
  buffer.write('fmt ', 12, 'ascii');
  buffer.writeUInt32LE(16, 16); // PCM chunk
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34); // 16-bit
  buffer.write('data', 36, 'ascii');
  buffer.writeUInt32LE(numSamples * 2, 40);

  for (let i = 0; i < numSamples; i++) {
    const t = i / SAMPLE_RATE;
    const val = Math.max(-1, Math.min(1, sampleFn(t, durationSec, i)));
    buffer.writeInt16LE(Math.round(val * 32767), 44 + i * 2);
  }

  fs.writeFileSync(path.join(outDir, filename), buffer);
  console.log(`Generated ${filename} (${durationSec}s @ ${SAMPLE_RATE}Hz 16-bit)`);
}

// Deterministic PRNG for clean repeatable noise textures
function makeNoise(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return (s / 0xffffffff) * 2 - 1;
  };
}

// 1. whoosh.wav (0.22s): Smooth scene-transition bandpass swept noise
{
  const rand = makeNoise(101);
  let y1 = 0;
  let y2 = 0;
  writeWav('whoosh.wav', 0.22, (t, d) => {
    const u = t / d;
    const env = Math.sin(Math.PI * u) ** 1.4 * 0.55;
    const centerHz = 380 + 1850 * Math.sin(Math.PI * u);
    const f = Math.min(0.45, (2 * Math.PI * centerHz) / SAMPLE_RATE);
    const x = rand();
    // Simple 2-pole state-variable bandpass approximation
    y1 = y1 + f * (x - y2 - 0.85 * y1);
    y2 = y2 + f * y1;
    return y1 * env;
  });
}

// 2. pop.wav (0.12s): Clean bubbly rising chirp (340Hz -> 920Hz)
{
  let phase = 0;
  writeWav('pop.wav', 0.12, (t, d) => {
    const u = t / d;
    const freq = 340 + (920 - 340) * Math.pow(u, 0.75);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.008);
    const decay = Math.exp(-t * 28);
    return Math.sin(phase) * attack * decay * 0.65;
  });
}

// 3. cross.wav (0.24s): Soft double-pulse error tone (300Hz -> 175Hz triangle wave)
{
  const triangle = (ph) => 2 * Math.abs(2 * ((ph / (2 * Math.PI)) % 1) - 1) - 1;
  let phase = 0;
  writeWav('cross.wav', 0.24, (t, d) => {
    const inPulse1 = t < 0.1;
    const inPulse2 = t >= 0.115 && t < d;
    const localT = inPulse1 ? t : inPulse2 ? t - 0.115 : 0;
    const pulseDur = inPulse1 ? 0.1 : 0.125;
    if (!inPulse1 && !inPulse2) return 0;

    const u = localT / pulseDur;
    const freq = inPulse1 ? 300 - 45 * u : 240 - 65 * u;
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const env = Math.min(1, localT / 0.006) * Math.exp(-localT * 18);
    return triangle(phase) * env * 0.52;
  });
}

// 4. scratch.wav (0.28s): Realistic marker-on-paper scratch (modulated bandpass noise)
{
  const rand = makeNoise(404);
  let bp1 = 0;
  let lp1 = 0;
  writeWav('scratch.wav', 0.28, (t, d) => {
    const u = t / d;
    const strokeEnv = Math.sin(Math.PI * u) ** 0.85;
    const grain = 0.65 + 0.35 * Math.sin(2 * Math.PI * 38 * t);
    const white = rand();
    const f = (2 * Math.PI * 2400) / SAMPLE_RATE;
    bp1 = bp1 + f * (white - lp1 - 0.7 * bp1);
    lp1 = lp1 + f * bp1;
    return bp1 * strokeEnv * grain * 0.62;
  });
}

// 5. ding.wav (0.65s): Warm Duolingo-style Major chord bell (C5 + E5 + G5 + C6)
{
  writeWav('ding.wav', 0.65, (t) => {
    const attack = Math.min(1, t / 0.005);
    const c5 = Math.sin(2 * Math.PI * 523.25 * t) * Math.exp(-t * 4.8) * 0.36;
    const e5 = Math.sin(2 * Math.PI * 659.25 * t) * Math.exp(-t * 5.6) * 0.28;
    const g5 = Math.sin(2 * Math.PI * 783.99 * t) * Math.exp(-t * 6.4) * 0.22;
    const c6 = Math.sin(2 * Math.PI * 1046.5 * t) * Math.exp(-t * 8.2) * 0.14;
    return (c5 + e5 + g5 + c6) * attack * 0.9;
  });
}

// 6. tick.wav (0.09s): Crisp wooden clock tick (1600Hz + 3200Hz short percussive click)
{
  writeWav('tick.wav', 0.09, (t) => {
    const env = Math.min(1, t / 0.002) * Math.exp(-t * 62);
    const tone =
      Math.sin(2 * Math.PI * 1600 * t) * 0.65 +
      Math.sin(2 * Math.PI * 3200 * t) * 0.35;
    return tone * env * 0.7;
  });
}
