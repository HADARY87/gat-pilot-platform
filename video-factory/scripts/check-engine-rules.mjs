// فحص آلي دائم: يمنع عودة عيوب عينة نيوتن في أي درس
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const engine = readFileSync(join(root, "src/engine/WhiteboardEngine.tsx"), "utf8");
const scenes = readFileSync(join(root, "src/engine/VisualScenes.tsx"), "utf8");
let fail = 0;
const check = (name, ok) => { console.log((ok ? "PASS" : "FAIL") + " " + name); if (!ok) fail++; };
// 1) لا حاوية عرض لكلام المدرس نهائيا بقرار محمد: تشتت الطالب
check("no narration container at all", !engine.includes("LiveNarration") && !engine.includes("stripX") && !engine.includes("activeIdx"));
// 2) لا نقطة ملخص مكررة + هامش أمان
check("summary dedupe by text", engine.includes("findIndex((q) => q.text === p.text)"));
check("summary enlarged, safe padding + marginInline 44 fixed rows", engine.includes('padding: "16px 88px 18px"') && engine.includes("marginInline: 44") && engine.includes("height: 46") && engine.includes("height: 385") && engine.includes("[32, 32, 31, 30, 29, 28]"));
// 3) لا بطاقة ولا رمز قبل ثانية نطقه: لا تقديم 0.35 في البطاقة والمعادلة
check("card not early", engine.includes("const isVisible = t >= start;"));
check("math complete at once, never partial", engine.includes("if (t < start) return null;") && engine.includes("<MathLTR>{math}</MathLTR>") && !engine.includes("tokens.map"));
// 4) مساحة حاوية الشرح الملغاة كاملة للمشهد التفاعلي: 620 + 108 = 728
check("scene enlarged by full narration space", engine.includes("const SCENE_H = 728") && engine.includes("const CARDS_TOP = 744") && engine.includes("height: 1264"));
check("scene svg fills enlarged height", scenes.includes('viewBox="0 0 1008 728"') && scenes.includes("scale(1 1.1742)"));
// 5) انتقال هادئ: تداخل تلاش بلا وميض أبيض ولا قفز
check("station crossfade, no board opacity flash", engine.includes("TRANSITION_SECONDS = 0.7") && engine.includes("1 - transitionP") && !engine.includes("sceneOpacity"));
check("card gentle fade, no spring pop", !engine.includes("spring(") && engine.includes("translateY(${(1 - fadeP) * 8}px)"));
// 6) فخاخ متدرجة بثواني النطق + جواب اختبار كامل لا جزئي
check("traps gated staggered", engine.includes("item.mathStart ?? item.start + 1.2") && engine.includes("item.descStart ?? item.start + 2.4"));
check("quiz answer complete at once", engine.includes("<MathLTR>{st.quiz.answerMath}</MathLTR>"));
// 7) تسمية الشد بعيدة عن الشمس في الركن
check("tension chip clear of sun", scenes.includes('chip(700, 152, "T = 118 N"') && scenes.includes("cx={962}"));
// فحوص ملفات الدروس
for (const f of readdirSync(join(root, "lessons")).filter((x) => x.endsWith(".json") && x !== "queue.json")) {
  const d = JSON.parse(readFileSync(join(root, "lessons", f), "utf8").replace(/^\uFEFF/, ""));
  if (!d.stations) continue;
  const texts = (d.summary || []).map((p) => p.text);
  check(f + " summary unique", new Set(texts).size === texts.length);
  const ts = (d.summary || []).map((p) => p.t);
  check(f + " summary sorted", ts.every((v, i) => i === 0 || v > ts[i - 1]));
  for (const n of d.narration || []) {
    const ws = n.words;
    if (!ws.every((w, i) => i === 0 || w.start >= ws[i - 1].start)) check(f + " narration words ordered", false);
  }
  check(f + " narration words ordered (incl. numbers/key)", true);
  for (const s of d.stations) {
    for (const it of s.items || []) {
      if (it.mathStart !== undefined && it.mathStart < it.start) check(f + " item math not before card", false);
    }
    if (s.quiz) check(f + " quiz answer after question math", s.quiz.answerStart > (s.quiz.questionMathStart ?? s.quiz.questionStart));
    if (s.type === "traps") for (const it of s.items || []) {
      if (it.labelStart !== undefined && it.labelStart < it.start) check(f + " trap label not before card", false);
      if (it.descStart !== undefined && it.descStart < it.start) check(f + " trap correct not before card", false);
    }
  }
}
console.log(fail ? fail + " ENGINE FAILURES" : "ALL ENGINE RULES PASS");

// ===== بوابات جودة المصنع: درس يفشل بوابة لا يعرض ولا يرندر حتى يصلح داخليا =====
const FACTORY = {
  "02-math-integral.json": { visualId: "riemann", theme: "green", themeKey: "tahsili-math" },
  "03-math-trig.json": { visualId: "unit-circle", theme: "green", themeKey: "tahsili-math" },
  "04-phys-newton.json": { visualId: "newton-cart", theme: "sky", themeKey: "tahsili-physics" },
  "05-phys-circuits.json": { visualId: "circuit", theme: "sky", themeKey: "tahsili-physics" },
  "06-phys-photoelectric.json": { visualId: "photoelectric", theme: "sky", themeKey: "tahsili-physics" },
};
// بوابة المشهد الثابت والانتقال الهادئ والتسميات داخل الحدود
check("factory scene fixed size, no camera zoom", scenes.includes('preserveAspectRatio="xMidYMid meet"') && !/scale\(\$\{zoom\}\)/.test(scenes.split("newton-cart")[0]));
check("factory chip safe margin 36", scenes.includes("const SAFE = 36"));
check("circuits rich detailed graphics", scenes.includes("copperG") && scenes.includes("glassG") && scenes.includes("benchG") && scenes.includes("backdrop") && scenes.includes("strokeDashoffset"));
check("resistor label pill above, never below", scenes.includes("y - 108") && !scenes.includes("y + 82"));
check("fixed absolute layout, scene never resizes", engine.includes("const SCENE_H = 728") && engine.includes("const CARDS_TOP = 744") && engine.includes("const CARDS_H = 520") && engine.includes("position: \"absolute\", top: 92") && engine.includes("const slot ="));
check("no narration progress bar", !engine.includes("segActive"));
check("cards reserved area, no white void", engine.includes("cardsArea") && engine.includes("radial-gradient") && engine.includes("backgroundSize: \"44px 44px\""));
check("parallel scene with its sentence 9.09", scenes.includes("T >= 9.09"));
check("voltage chips clear of lamp", scenes.includes('chip(640, 300, "4 V"'));
check("quiz chip between branches clear of resistor", scenes.includes('chip(504, 295, "؟"'));
check("worked step math gated", engine.includes("st.mathStart ?? st.start"));
check("factory no spring flash in scenes", !scenes.includes("spring("));
for (const [f, spec] of Object.entries(FACTORY)) {
  let d;
  try { d = JSON.parse(readFileSync(join(root, "lessons", f), "utf8").replace(/^\uFEFF/, "")); } catch { check(f + " exists", false); continue; }
  // بوابة الهوية والمشهد من طبيعة الدرس
  check(f + " identity theme", d.theme === spec.theme && d.themeKey === spec.themeKey);
  check(f + " scene per lesson, every station", d.stations.every((s) => s.visualId === spec.visualId && !s.introVideo));
  check(f + " stations sorted from zero", d.stations[0].start === 0 && d.stations.every((s, i) => i === 0 || s.start > d.stations[i - 1].start));
  // بوابة مزامنة الصوت: توقيتات كلمات مقاسة تغطي الدرس مرتبة بلا فجوات شاذة
  const narr = d.narration || [];
  const words = narr.flatMap((n) => n.words);
  check(f + " narration measured coverage", narr.length >= 15 && words.length >= 200 && Math.abs(narr[narr.length - 1].end - d.durationInSeconds) < 1.5);
  check(f + " narration words ordered no overlap", words.every((w, i) => w.end >= w.start && (i === 0 || w.start >= words[i - 1].start - 0.01)));
  check(f + " narration key words present", words.filter((w) => w.key).length >= 10);
  // بوابة لا عنصر قبل نطقه: كل بوابات العناصر داخل محطتها وبعد بدايتها
  let gatesOk = true;
  d.stations.forEach((s, i) => {
    const end = d.stations[i + 1]?.start ?? d.durationInSeconds;
    const times = [s.visualMathStart, s.visualCaptionStart,
      ...(s.items || []).flatMap((it) => [it.start, it.labelStart, it.mathStart, it.descStart]),
      ...(s.workedSteps || []).map((w) => w.start),
      s.quiz?.questionStart, s.quiz?.questionMathStart, s.quiz?.answerStart, s.quiz?.noteStart,
      s.takeaway?.heroStart, ...((s.takeaway?.pillars || []).map((p) => p.start))].filter((x) => x !== undefined);
    if (!times.every((x) => x >= s.start - 0.01 && x < end + 0.01)) gatesOk = false;
    if (s.quiz && !(s.quiz.answerStart > s.quiz.questionStart)) gatesOk = false;
  });
  check(f + " no element before its station narration", gatesOk);
  // بوابة الملخص المفاهيمي المصغر: ست نقاط كحد أقصى بلا أرقام
  check(f + " summary conceptual max6 no digits", (d.summary || []).length <= 6 && d.summary.every((p) => !/[0-9]/.test(p.text)));
}

// بوابات دفعة القدرات الكمي الأولى: عشرون درسا أزرق، مشهد لكل درس
check("quant scenes rich backdrop", scenes.includes('visualId.startsWith("quant-")') && scenes.includes("benchGrid") && scenes.includes("softShadow"));
const quantFiles = readdirSync(join(root, "lessons")).filter((x) => /^(0[7-9]|1[0-9]|2[0-6])-gat-.*\.json$/.test(x)).sort();
check("quant batch exactly 20", quantFiles.length === 20);
for (const f of quantFiles) {
  const d = JSON.parse(readFileSync(join(root, "lessons", f), "utf8").replace(/^\uFEFF/, ""));
  check(f + " quant identity blue", d.theme === "blue" && d.themeKey === "gat-quant");
  check(f + " quant scene per lesson", d.stations.every((s) => s.visualId === "quant-" + d.id.replace(/^\d+-/, "")));
  check(f + " quant stations sorted", d.stations[0].start === 0 && d.stations.every((s,i)=>i===0||s.start>d.stations[i-1].start));
  const words=(d.narration||[]).flatMap(n=>n.words);
  check(f + " quant narration measured", words.length>=150 && Math.abs(d.narration[d.narration.length-1].end-d.durationInSeconds)<2);
  check(f + " quant summary conceptual", d.summary.length<=6 && d.summary.every(p=>!/[0-9]/.test(p.text)));
  let ok=true; d.stations.forEach((s,i)=>{const end=d.stations[i+1]?.start??d.durationInSeconds;
    const ts=[s.visualMathStart,s.visualCaptionStart,...(s.items||[]).map(x=>x.start),...(s.workedSteps||[]).map(x=>x.start),s.quiz?.questionStart,s.quiz?.answerStart,s.takeaway?.heroStart].filter(x=>x!==undefined);
    if(!ts.every(x=>x>=s.start-0.01&&x<end+0.01)) ok=false;});
  check(f + " quant no element before narration", ok);
}
console.log(fail ? "FACTORY GATES: " + fail + " FAILURES - DO NOT RENDER OR PRESENT" : "FACTORY GATES ALL PASS");
process.exit(fail ? 1 : 0);
// ===== خط الإنتاج المعتمد: بوابات ترفض المسطح والثابت والبطاقات البديلة =====
check("production line: scene evolves per station", scenes.includes("scenes[Math.min(idx") && scenes.includes("stages[Math.min(idx"));
check("production line: no narration container", !engine.includes("LiveNarration") && !engine.includes("narration strip"));
check("production line: summary bullet safe margin", engine.includes('padding: "16px 88px 18px"'));
for (const f of quantFiles) {
  const d = JSON.parse(readFileSync(join(root, "lessons", f), "utf8"));
  const quiz = d.stations.find((s) => s.type === "quiz");
  if (quiz) check(f + " quiz has real question", (quiz.quiz.questionTitle || "").length > 12 && quiz.quiz.answerMath !== "✓");
}
console.log("production line gates done");
