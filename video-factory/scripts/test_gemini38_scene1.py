import base64
import os
import subprocess
import sys
from pathlib import Path
from google import genai

print("1. Initializing client...", flush=True)
factory_dir = Path(r"D:\gat-pilot-platform\video-factory")
ffmpeg_exe = factory_dir / r"node_modules\@remotion\compositor-win32-x64-msvc\ffmpeg.exe"
out_dir = Path(os.environ["TEMP"]) / "gemini38_interactions_pilot"
out_dir.mkdir(parents=True, exist_ok=True)

raw_wav = out_dir / "gat_scene1_raw.wav"
norm_mp3 = out_dir / "gat_scene1_48k_mono.mp3"

client = genai.Client(http_options={"api_version": "v1beta"})

print("2. Calling interactions.create with direct timeout=120...", flush=True)
try:
    interaction = client.interactions.create(
        model="gemini-3.8-flash-tts",
        timeout=120,
        input=[{
            "type": "user_input",
            "content": [{
                "type": "text",
                "text": "أهلاً بكم. انتبه لهذا الفخ المتكرر في القدرات: اثنين أس عشرة زائد اثنين أس عشرة، وش الناتج الصحيح؟",
                "annotations": [{
                    "type": "speech_metadata",
                    "style": "clear, confident Saudi math tutor in a calm studio",
                }],
            }],
        }],
        response_format={"type": "audio"},
        generation_config={
            "speech_config": [{"voice": "Kore"}],
        },
    )
except Exception as exc:
    print(f"API_ERROR: {type(exc).__name__}: {exc}", flush=True)
    sys.exit(1)

print("3. Extracting audio...", flush=True)
audio_part = getattr(interaction, "output_audio", None)
data = getattr(audio_part, "data", None) if audio_part else None
if not data:
    print("NO_AUDIO_FIELD:", dir(interaction), flush=True)
    sys.exit(1)

raw_wav.write_bytes(base64.b64decode(data))

print("4. Normalizing with ffmpeg...", flush=True)
subprocess.run([
    str(ffmpeg_exe), "-y", "-hide_banner", "-loglevel", "error",
    "-i", str(raw_wav),
    "-af", "loudnorm=I=-14.93:TP=-1.5:LRA=11",
    "-ar", "48000", "-ac", "1",
    "-c:a", "libmp3lame", "-b:a", "128k",
    str(norm_mp3),
], check=True)

print(f"READY: {norm_mp3}", flush=True)
