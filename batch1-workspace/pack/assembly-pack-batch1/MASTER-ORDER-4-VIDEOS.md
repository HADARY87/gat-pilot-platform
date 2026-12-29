# أمر تركيب أربعة فيديوهات أولًا — أنتيغرافيتي

يا مهندس محمد، هذا شرح قصير قبل الأمر:

- **ماذا ترفع:** ملف assembly-pack-batch1.zip كاملًا إلى شات أنتيغرافيتي الجديد، وتطلب منه فك ضغطه. الحزمة فيها عشرون مجلدًا، في كل مجلد الصوت والكابشن والنص وبرومبت التركيب، إضافة إلى هذا الملف وفهرس الحزمة.
- **ماذا تلصق:** الأمر الإنجليزي داخل الكتلة التالية كاملًا، كما هو، بعد رفع الملف.
- **ماذا تتوقع:** يتحقق أولًا من وجود مدخلات الحزمة كلها في جلسته ويتوقف ويبلغك إن نقص شيء، ثم يركب أربعة فيديوهات فقط: المشتقات، والظاهرة الكهروضوئية، والحمض النووي، والتناظر اللفظي، كل فيديو عموديًا وأفقيًا، مع تقرير تحقق ولقطات معاينة، ثم يتوقف لمعاينتك. لا يركب الستة عشر الباقية ولا ينشر شيئًا إلا باعتمادك.

```
You are assembling educational videos for Al-Safwa platform, batch 1. Use the video skills that fit this task from the vetted shortlist: HyperFrames, FFmpeg, and Remotion. Install or enable only the skill(s) you actually need, never a whole catalog.

INPUT: assembly-pack-batch1.zip uploaded to this session. Unzip it. It contains 20 clip folders, each with voice.mp3, caption.txt, script.txt, and prompt.md, plus README.md and this order.

STEP 0 - VERIFY INPUTS FIRST: Confirm all 20 folders exist in this session, each with its 4 files, and report the count. If anything is missing, STOP and report exactly what is missing. Do not start assembly from a partial copy.

STEP 1 - ASSEMBLE ONLY THESE 4 VIDEOS FIRST:
1. 07-math-derivative
2. 12-phys-photoelectric
3. 18-bio-dna
4. 04-gat-analogy
For each one, follow its prompt.md exactly: the creative idea, subject color identity, and scenes in order, updated to the final script and its measured duration.
- Animated scientific material in continuous motion, synchronized sentence by sentence with voice.mp3.
- Captions verbatim from caption.txt, never from speech recognition, synchronized with the voice.
- Numbers, symbols, and equations on screen as direction-isolated LTR islands inside Arabic text, Western digits, correct percent format.
- No artificial characters, no static images, no static frame longer than 2 seconds; every scene moves or transforms.
- No music drowning the voice; light sound effects at transitions only if needed.
- Do not change the voice speed, do not replace or regenerate the voice.
- Output per clip: vertical 1080x1920 and horizontal 1920x1080, named <folder>-vertical.mp4 and <folder>-horizontal.mp4. Video duration must match the voice duration.

STEP 2 - VERIFY AND SELF-REPAIR: For each of the 4 videos, run a verification report: video duration vs voice duration, caption match against caption.txt, no static frame longer than 2 seconds, and preview screenshots from the beginning, middle, and end. If any check fails, fix it yourself and re-verify in a loop until it passes. Report progress visibly after each video; do not run silently for a long time.

STEP 3 - STOP FOR APPROVAL: After the 4 videos pass verification, STOP. Present the 4 videos with their verification reports and preview screenshots for Eng. Mohamed to preview. Do NOT assemble the remaining 16 clips until he approves these 4.

HARD RULES: No publishing, no uploading anywhere, no entering anything into the platform without Eng. Mohamed's explicit approval. The clip is tied to its skill only, fully separated from questions and the interactive lab.
```
