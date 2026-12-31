import sys
import wave
import av
import numpy as np
from scipy.ndimage import maximum_filter1d, uniform_filter1d

audio_in, wav_out, pre_gain_db, ceiling_db = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
sr = 48000
gain_lin = 10.0 ** (pre_gain_db / 20.0)
ceiling = 10.0 ** (ceiling_db / 20.0)

resampler = av.AudioResampler(format="fltp", layout="mono", rate=sr)
chunks = []
with av.open(audio_in) as container:
    for frame in container.decode(audio=0):
        for out_f in (resampler.resample(frame) or []):
            chunks.append(out_f.to_ndarray().reshape(-1))
    for out_f in (resampler.resample(None) or []):
        chunks.append(out_f.to_ndarray().reshape(-1))

x = np.concatenate(chunks).astype(np.float64) * gain_lin
peak_pre = float(np.max(np.abs(x)))

half_win = int(0.010 * sr)  # 10 ms half-window (20 ms total)
win = 2 * half_win + 1
env = maximum_filter1d(np.abs(x), size=win, mode="nearest")
g = np.minimum(1.0, ceiling / np.maximum(env, 1e-12))
g_smooth = uniform_filter1d(g, size=win, mode="nearest")

y = x * g_smooth
peak_post = float(np.max(np.abs(y)))
min_g = float(np.min(g_smooth))
max_gr_db = 20.0 * np.log10(max(min_g, 1e-12))
touched_pct = 100.0 * float(np.mean(g_smooth < 0.999))

pcm = np.round(np.clip(y, -1.0, 1.0) * 32767.0).astype("<i2")
with wave.open(wav_out, "wb") as wf:
    wf.setnchannels(1)
    wf.setsampwidth(2)
    wf.setframerate(sr)
    wf.writeframes(pcm.tobytes())

print(
    f"[LIMIT] pre_peak={20.0 * np.log10(max(peak_pre, 1e-12)):.2f} dBFS | "
    f"post_peak={20.0 * np.log10(max(peak_post, 1e-12)):.2f} dBFS | "
    f"max_GR={max_gr_db:.2f} dB | touched={touched_pct:.2f}%"
)