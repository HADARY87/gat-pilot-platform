import React, { useState } from "react";

export type ConceptLabType =
  | "graph-sandbox"
  | "law-proportionality"
  | "reaction-explorer"
  | "compare-hotspot"
  | "gat-quant-slider"
  | "gat-verbal-pattern"
  | "step-grammar-trap";

export interface ConceptLabPanelProps {
  labType?: ConceptLabType | string | null;
  title?: string;
  defaultOpen?: boolean;
  isLtr?: boolean;
}

export const ConceptLabPanel: React.FC<ConceptLabPanelProps> = ({
  labType,
  title,
  defaultOpen = false,
  isLtr = false,
}) => {
  const [open, setOpen] = useState<boolean>(defaultOpen);

  // 1) Math: Graph Sandbox (Parabola y = a(x - h)^2 + k)
  const [aVal, setAVal] = useState<number>(1);
  const [hVal, setHVal] = useState<number>(0);
  const [kVal, setKVal] = useState<number>(0);

  // 2) Physics: Proportionality (F = k / r^2 or I = V / R)
  const [voltage, setVoltage] = useState<number>(12);
  const [resistance, setResistance] = useState<number>(4);

  // 3) Chemistry: Le Chatelier Explorer
  const [stress, setStress] = useState<"none" | "heat" | "pressure" | "reactant">("none");

  // 4) Biology: Compare Hotspot
  const [bioTab, setBioTab] = useState<"mitosis" | "meiosis">("mitosis");

  // 5) GAT Quant: Speed-Distance-Time
  const [speed, setSpeed] = useState<number>(80);
  const [hours, setHours] = useState<number>(3);

  if (!labType) return null;

  const isStep = isLtr || labType === "step-grammar-trap";

  const renderGraphSandbox = () => {
    const points: string[] = [];
    for (let x = -5; x <= 5; x += 0.25) {
      const y = aVal * Math.pow(x - hVal, 2) + kVal;
      const sx = 120 + x * 20;
      const sy = 90 - y * 12;
      if (sy >= 5 && sy <= 175) {
        points.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
      }
    }
    return (
      <div className="w-full min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100">
          <span className="min-w-0 flex-1">حرّك المعاملات لملاحظة تغيّر الرأس واتجاه الفتحة:</span>
          <code dir="ltr" style={{ unicodeBidi: "isolate" }} className="shrink-0 rounded border border-emerald-700/60 bg-emerald-900/70 px-2 py-1 font-bold text-emerald-200">
            y = {aVal}(x {hVal >= 0 ? `- ${hVal}` : `+ ${Math.abs(hVal)}`})² {kVal >= 0 ? `+ ${kVal}` : `- ${Math.abs(kVal)}`}
          </code>
        </div>
        <div className="w-full min-w-0 overflow-x-auto">
          <svg viewBox="0 0 240 180" className="h-44 w-full min-w-[200px] rounded-lg border border-emerald-800/60 bg-emerald-950/95">
            <line x1="0" y1="90" x2="240" y2="90" stroke="#065f46" strokeWidth="1" />
            <line x1="120" y1="0" x2="120" y2="180" stroke="#065f46" strokeWidth="1" />
            {points.length > 1 && (
              <polyline fill="none" stroke="#34d399" strokeWidth="2.5" points={points.join(" ")} />
            )}
            <circle cx={120 + hVal * 20} cy={90 - kVal * 12} r="4" fill="#10b981" />
          </svg>
        </div>
        <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
          <label className="flex flex-col gap-1">
            <span dir="ltr" style={{ unicodeBidi: "isolate" }}>a = {aVal}</span>
            <input type="range" min={-2} max={2} step={0.5} value={aVal} onChange={(e) => setAVal(Number(e.target.value) || 0.5)} className="w-full accent-emerald-400" />
          </label>
          <label className="flex flex-col gap-1">
            <span dir="ltr" style={{ unicodeBidi: "isolate" }}>h = {hVal}</span>
            <input type="range" min={-3} max={3} step={1} value={hVal} onChange={(e) => setHVal(Number(e.target.value))} className="w-full accent-emerald-400" />
          </label>
          <label className="flex flex-col gap-1">
            <span dir="ltr" style={{ unicodeBidi: "isolate" }}>k = {kVal}</span>
            <input type="range" min={-4} max={4} step={1} value={kVal} onChange={(e) => setKVal(Number(e.target.value))} className="w-full accent-emerald-400" />
          </label>
        </div>
      </div>
    );
  };

  const renderPhysicsLab = () => {
    const current = (voltage / resistance).toFixed(2);
    const barWidth = Math.min(100, (Number(current) / 12) * 100);
    return (
      <div className="w-full min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100">
          <span className="min-w-0 flex-1">قانون أوم (التناسب الطردي مع الجهد والعكسي مع المقاومة):</span>
          <code dir="ltr" style={{ unicodeBidi: "isolate" }} className="shrink-0 rounded border border-emerald-700/60 bg-emerald-900/70 px-2 py-1 font-bold text-emerald-200">
            I = V / R = {current} A
          </code>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-emerald-900/80">
          <div className="h-full bg-gradient-to-r from-emerald-600 to-emerald-300 transition-all duration-200" style={{ width: `${barWidth}%` }} />
        </div>
        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span dir="ltr" style={{ unicodeBidi: "isolate" }}>V = {voltage} V</span>
            <input type="range" min={2} max={24} step={2} value={voltage} onChange={(e) => setVoltage(Number(e.target.value))} className="w-full accent-emerald-400" />
          </label>
          <label className="flex flex-col gap-1">
            <span dir="ltr" style={{ unicodeBidi: "isolate" }}>R = {resistance} Ω</span>
            <input type="range" min={1} max={12} step={1} value={resistance} onChange={(e) => setResistance(Number(e.target.value))} className="w-full accent-emerald-400" />
          </label>
        </div>
      </div>
    );
  };

  const renderChemistryLab = () => {
    const shiftText: Record<typeof stress, string> = {
      none: "النظام في حالة اتزان ديناميكي (سرعة التفاعل الأمامي = العكسي).",
      heat: "رفع الحرارة في تفاعل طارد يزيح الاتزان نحو اليسار (المتفاعلات) وتقل قيمة Keq.",
      pressure: "زيادة الضغط تزيح الاتزان نحو عدد المولات الغازية الأقل (اليمين: 2 مول مقابل 4 مول).",
      reactant: "زيادة تركيز المتفاعلات تزيح الاتزان نحو اليمين لتكوين نواتج أكثر دون تغيير Keq.",
    };
    return (
      <div className="w-full min-w-0 space-y-3">
        <div dir="ltr" style={{ unicodeBidi: "isolate" }} className="w-full overflow-x-auto rounded-lg border border-emerald-700/60 bg-emerald-900/60 p-2 text-center font-mono text-xs font-semibold text-emerald-200">
          N₂(g) + 3H₂(g) ⇌ 2NH₃(g) + Heat
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {([
            ["none", "اتزان"],
            ["heat", "رفع الحرارة"],
            ["pressure", "زيادة الضغط"],
            ["reactant", "زيادة المتفاعلات"],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStress(key)}
              className={`shrink-0 rounded-md px-2.5 py-1 transition ${
                stress === key
                  ? "bg-emerald-400 text-emerald-950 font-semibold"
                  : "bg-emerald-900/70 text-emerald-100 hover:bg-emerald-800/80"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="rounded-md border border-emerald-800/60 bg-emerald-950/70 p-2.5 text-xs leading-relaxed text-emerald-50">
          {shiftText[stress]}
        </p>
      </div>
    );
  };

  const renderBiologyLab = () => (
    <div className="w-full min-w-0 space-y-3">
      <div className="flex flex-wrap gap-2 text-xs">
        <button
          type="button"
          onClick={() => setBioTab("mitosis")}
          className={`min-w-0 flex-1 rounded-md px-2 py-1.5 font-semibold ${
            bioTab === "mitosis" ? "bg-emerald-400 text-emerald-950" : "bg-emerald-900/70 text-emerald-100"
          }`}
        >
          الانقسام المتساوي (Mitosis)
        </button>
        <button
          type="button"
          onClick={() => setBioTab("meiosis")}
          className={`min-w-0 flex-1 rounded-md px-2 py-1.5 font-semibold ${
            bioTab === "meiosis" ? "bg-emerald-400 text-emerald-950" : "bg-emerald-900/70 text-emerald-100"
          }`}
        >
          الانقسام المنصف (Meiosis)
        </button>
      </div>
      <div className="rounded-md border border-emerald-800/60 bg-emerald-950/70 p-3 text-xs leading-relaxed text-emerald-50">
        {bioTab === "mitosis" ? (
          <ul className="list-disc space-y-1 pr-4">
            <li>يحدث في <strong>الخلايا الجسمية</strong> للنمو وتعويض التالف.</li>
            <li>ينتج <strong>خليتان متطابقتان</strong> وراثياً (<code dir="ltr">2n</code>).</li>
            <li>لا يحدث فيه عبور جيني.</li>
          </ul>
        ) : (
          <ul className="list-disc space-y-1 pr-4">
            <li>يحدث في <strong>الخلايا الجنسية</strong> لتكوين الأمشاج.</li>
            <li>ينتج <strong>4 خلايا غير متطابقة</strong> وراثياً (<code dir="ltr">1n</code>).</li>
            <li>يحدث فيه <strong>العبور الجيني</strong> في الطور التمهيدي الأول.</li>
          </ul>
        )}
      </div>
    </div>
  );

  const renderGatQuantLab = () => (
    <div className="w-full min-w-0 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 text-emerald-100">
        <span className="min-w-0 flex-1">مثلث المسافة = السرعة × الزمن:</span>
        <span className="shrink-0 rounded border border-emerald-700/60 bg-emerald-900/70 px-2 py-1 font-bold text-emerald-200">
          المسافة = {speed * hours} كم
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span>السرعة: {speed} كم/س</span>
          <input type="range" min={40} max={140} step={10} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-full accent-emerald-400" />
        </label>
        <label className="flex flex-col gap-1">
          <span>الزمن: {hours} ساعات</span>
          <input type="range" min={1} max={8} step={1} value={hours} onChange={(e) => setHours(Number(e.target.value))} className="w-full accent-emerald-400" />
        </label>
      </div>
    </div>
  );

  const renderStepGrammarLab = () => (
    <div dir="ltr" className="w-full min-w-0 space-y-2 text-left text-xs text-emerald-50">
      <div className="rounded-md border border-emerald-800/60 bg-emerald-900/60 p-2.5">
        <span className="font-semibold text-emerald-300">Rule Spotlight:</span> Match singular subjects with singular verbs even when a prepositional phrase sits in between.
      </div>
      <p className="text-emerald-100/90">
        Example: <span className="underline decoration-emerald-400">The list</span> of items <strong className="text-emerald-300">is</strong> on the desk.
      </p>
    </div>
  );

  const renderContent = () => {
    switch (labType) {
      case "graph-sandbox":
        return renderGraphSandbox();
      case "law-proportionality":
        return renderPhysicsLab();
      case "reaction-explorer":
        return renderChemistryLab();
      case "compare-hotspot":
        return renderBiologyLab();
      case "gat-quant-slider":
        return renderGatQuantLab();
      case "step-grammar-trap":
        return renderStepGrammarLab();
      default:
        return (
          <p className="text-xs text-emerald-200/80">
            مختبر تفاعلي سريع لتجربة الفكرة وتثبيت القانون قبل الانتقال للسؤال التالي.
          </p>
        );
    }
  };

  return (
    <div
      data-concept-lab="true"
      dir={isStep ? "ltr" : "rtl"}
      className="mt-3 w-full min-w-0 overflow-hidden rounded-xl border border-emerald-700/60 bg-emerald-950/90 shadow-sm"
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-start text-xs font-semibold text-emerald-200 transition hover:bg-emerald-900/50"
      >
        <span className="min-w-0 flex-1">
          {title || (isStep ? "Interactive Micro-Lab" : "المختبر التفاعلي المصغّر")}
        </span>
        <span className="shrink-0 whitespace-nowrap rounded-md border border-emerald-600/50 bg-emerald-900/70 px-2 py-0.5 text-[11px] text-emerald-100">
          {open ? (isStep ? "Hide ▲" : "إخفاء ▲") : (isStep ? "Try it ▼" : "جرّب بنفسك ▼")}
        </span>
      </button>
      {open && <div className="w-full min-w-0 overflow-x-auto border-t border-emerald-800/60 p-3.5">{renderContent()}</div>}
    </div>
  );
};

export default ConceptLabPanel;
