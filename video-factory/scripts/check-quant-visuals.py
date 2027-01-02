#!/usr/bin/env python3
# بوابة بصرية آلية: ترفض المشهد الثابت والمسطح قبل الرندر
# تصيّر إطارا من منتصف كل محطة، تقارن منطقة المشهد زوجيا، وترفض التطابق أو شبه التطابق
import json, subprocess, sys, os
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "frame-samples-quant")
os.makedirs(OUT, exist_ok=True)
lessons = sys.argv[1:] or [f[:-5] for f in sorted(os.listdir(os.path.join(ROOT, "lessons"))) if "gat" in f and f.endswith(".json")]
fail = 0
for lid in lessons:
    d = json.load(open(os.path.join(ROOT, "lessons", lid + ".json"), encoding="utf-8-sig"))
    frames = []
    for i, st in enumerate(d["stations"]):
        end = d["stations"][i + 1]["start"] if i + 1 < len(d["stations"]) else d["durationInSeconds"]
        t = st["start"] + min(6.0, (end - st["start"]) * 0.55)
        png = os.path.join(OUT, f"{lid}-s{i}.png")
        r = subprocess.run(["npx", "remotion", "still", "src/engine-index.tsx", "WhiteboardLesson", png,
                            f"--frame={int(t * 30)}", f"--props=lessons/{lid}.json", "--scale=0.5"],
                           cwd=ROOT, capture_output=True, text=True)
        if r.returncode != 0:
            print("FAIL render", lid, i, r.stderr[-300:]); fail += 1; continue
        im = Image.open(png).convert("RGB")
        w, h = im.size
        scene = im.crop((int(w * 0.03), int(h * 0.11), int(w * 0.97), int(h * 0.60))).resize((96, 96))
        frames.append(scene)
        colors = len(set(scene.resize((48, 48)).getdata()))
        if colors < 220:
            print(f"FAIL flat {lid} station {i}: only {colors} colors"); fail += 1
    for a in range(len(frames)):
        for b in range(a + 1, len(frames)):
            pa, pb = list(frames[a].getdata()), list(frames[b].getdata())
            diff = sum(abs(x[0]-y[0]) + abs(x[1]-y[1]) + abs(x[2]-y[2]) for x, y in zip(pa, pb)) / (len(pa) * 3)
            if diff < 14:
                print(f"FAIL near-identical {lid} stations {a}/{b}: mean diff {diff:.1f}"); fail += 1
    print("checked", lid, len(frames), "stations")
print("VISUAL GATE FAILURES:", fail) if fail else print("ALL QUANT VISUAL GATES PASS")
sys.exit(1 if fail else 0)
