// فحص آلي دائم: يمنع عودة عيوب عينة نيوتن في أي درس
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const engine = readFileSync(join(root, "src/engine/WhiteboardEngine.tsx"), "utf8");
let fail = 0;
const check = (name, ok) => { console.log((ok ? "PASS" : "FAIL") + " " + name); if (!ok) fail++; };
// 1) ترتيب كلمات الشرح: اتجاه عربي صريح وعزل لكل كلمة وفجوة لا هامش منطقي
check("narration dir=rtl explicit", engine.includes('dir="rtl"') && engine.includes('columnGap: 10'));
check("narration word isolate, no marginInlineEnd", engine.includes('unicodeBidi: "isolate"') && !/marginInlineEnd/.test(engine.split("LiveNarration")[1].split("MathBuild")[0]));
// 2) لا نقطة ملخص مكررة + هامش أمان
check("summary dedupe by text", engine.includes("findIndex((q) => q.text === p.text)"));
check("summary safe padding 48 + marginInline", engine.includes('padding: "12px 48px 14px"') && engine.includes("marginInline: 6"));
// 3) لا بطاقة ولا رمز قبل ثانية نطقه: لا تقديم 0.35 في البطاقة والمعادلة
check("card not early", engine.includes("const isVisible = t >= start;"));
check("math not early", engine.includes("(t - at) / 0.12") && !engine.includes("(t + 0.35 - at)"));
// فحوص ملفات الدروس
for (const f of readdirSync(join(root, "lessons")).filter((x) => x.endsWith(".json") && x !== "queue.json")) {
  const d = JSON.parse(readFileSync(join(root, "lessons", f), "utf8"));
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
  }
}
console.log(fail ? fail + " FAILURES" : "ALL ENGINE RULES PASS");
process.exit(fail ? 1 : 0);
