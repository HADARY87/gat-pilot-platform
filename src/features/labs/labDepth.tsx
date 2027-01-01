import type { ReactNode } from 'react';

/**
 * Central rich-2D depth system for Al-Safwa labs (sample pack).
 *
 * Every lab scene is an inline SVG rendered inside one shared shell
 * (SurgicalSampleLabView). Wrapping that single render point in this frame
 * gives all 208 labs a layered, material backdrop — subject-tinted gradient,
 * soft top light, dotted depth grid, horizon shade and an elevated frame —
 * without moving, resizing or recoloring any scene content, label, slider or
 * interaction. Pure CSS gradients: no dependencies, mobile-safe.
 *
 * True 3D is deliberately NOT used here: Mohamed cancelled a 3D engine on
 * 2026-12-29 because complex screens distract the student. Depth comes from
 * light, shadow and material shading inside the 2D scene.
 */

export type LabSection = 'PHYS' | 'MATH' | 'CHEM' | 'BIO' | 'QUANT';

const SECTION_DEPTH: Record<LabSection, { sky: string; glow: string; horizon: string; ring: string }> = {
  // physics: sky blue laboratory light
  PHYS: { sky: 'linear-gradient(180deg,#e0f2fe 0%,#f0f9ff 55%,#e2e8f0 100%)', glow: 'rgba(56,189,248,0.35)', horizon: 'rgba(2,132,199,0.16)', ring: 'rgba(2,132,199,0.35)' },
  // maths: teal graph-paper calm
  MATH: { sky: 'linear-gradient(180deg,#ccfbf1 0%,#f0fdfa 55%,#e2e8f0 100%)', glow: 'rgba(45,212,191,0.32)', horizon: 'rgba(15,118,110,0.15)', ring: 'rgba(15,118,110,0.35)' },
  // chemistry: cyan bench glass
  CHEM: { sky: 'linear-gradient(180deg,#cffafe 0%,#ecfeff 55%,#e2e8f0 100%)', glow: 'rgba(34,211,238,0.34)', horizon: 'rgba(8,145,178,0.16)', ring: 'rgba(8,145,178,0.35)' },
  // biology: lime living light
  BIO: { sky: 'linear-gradient(180deg,#ecfccb 0%,#f7fee7 55%,#e7e5e4 100%)', glow: 'rgba(163,230,53,0.34)', horizon: 'rgba(101,163,13,0.16)', ring: 'rgba(101,163,13,0.38)' },
  // quantitative: warm amber paper
  QUANT: { sky: 'linear-gradient(180deg,#fef3c7 0%,#fffbeb 55%,#e7e5e4 100%)', glow: 'rgba(251,191,36,0.34)', horizon: 'rgba(217,119,6,0.16)', ring: 'rgba(217,119,6,0.38)' },
};


/**
 * Material enrichment for every lab scene (generalization pack).
 * Scene shapes use flat hex fills; a shared gradient palette + CSS rules
 * scoped to this frame re-skin those fills as shaded materials (light from
 * above, darker base) and give solid shapes a soft cast shadow, without
 * touching any scene geometry, label, value or interaction. Text is
 * explicitly excluded so labels keep their exact colors and readability.
 */
const MATERIAL_PALETTE = ["#ffffff", "#dc2626", "#991b1b", "#334155", "#0f172a", "#92400e", "#2563eb", "#1d4ed8", "#5b21b6", "#b91c1c", "#7c3aed", "#047857", "#9d174d", "#059669", "#065f46", "#f59e0b", "#075985", "#facc15", "#475569", "#64748b", "#d97706", "#38bdf8", "#16a34a", "#166534", "#f9a8d4", "#bae6fd", "#b45309", "#fda4af", "#e0f2fe", "#22c55e", "#1e293b", "#bbf7d0", "#fef3c7", "#fde68a", "#ddd6fe", "#dcfce7", "#831843", "#0ea5e9", "#0284c7", "#eab308", "#ea580c", "#f97316", "#a78bfa", "#c4b5fd", "#93c5fd", "#fca5a5", "#86efac", "#e2e8f0", "#cbd5e1", "#94a3b8"];

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  const r = ch((n >> 16) & 255); const g = ch((n >> 8) & 255); const b = ch(n & 255);
  return `rgb(${r},${g},${b})`;
}

const materialId = (hex: string) => `labmat-${hex.slice(1)}`;

const MATERIAL_CSS = [
  '[data-testid="lab-scene-depth-frame"] svg rect, [data-testid="lab-scene-depth-frame"] svg circle, [data-testid="lab-scene-depth-frame"] svg ellipse, [data-testid="lab-scene-depth-frame"] svg polygon { filter: drop-shadow(0 1.5px 1.5px rgba(15,23,42,0.28)); }',
  ...MATERIAL_PALETTE.flatMap((hex) => [
    `[data-testid="lab-scene-depth-frame"] svg :not(text)[fill="${hex}"] { fill: url(#${materialId(hex)}); }`,
    ...(hex === '#ffffff' ? [`[data-testid="lab-scene-depth-frame"] svg :not(text)[fill="#fff"] { fill: url(#${materialId(hex)}); }`] : []),
  ]),
].join('\n');

function LabMaterialDefs() {
  return (
    <>
      <style>{MATERIAL_CSS}</style>
      <svg aria-hidden="true" width="0" height="0" style={{ position: 'absolute' }}>
        <defs>
          {MATERIAL_PALETTE.map((hex) => (
            <linearGradient key={hex} id={materialId(hex)} x1="0" y1="0" x2="0.35" y2="1">
              <stop offset="0%" stopColor={shade(hex, 0.38)} />
              <stop offset="45%" stopColor={hex} />
              <stop offset="100%" stopColor={shade(hex, -0.22)} />
            </linearGradient>
          ))}
        </defs>
      </svg>
    </>
  );
}

export function LabSceneDepthFrame({ section, children }: { section: LabSection; children: ReactNode }) {
  const d = SECTION_DEPTH[section] ?? SECTION_DEPTH.PHYS;
  return (
    <div
      data-testid="lab-scene-depth-frame"
      className="relative overflow-hidden rounded-2xl p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-14px_24px_rgba(15,23,42,0.10),0_10px_24px_-12px_rgba(15,23,42,0.45)] [&>svg]:relative [&>svg]:z-[1] [&>svg]:!bg-transparent [&>svg]:!border-0"
      style={{
        backgroundImage: [
          // soft top light source
          `radial-gradient(ellipse 90% 55% at 50% -10%, ${d.glow} 0%, rgba(255,255,255,0) 60%)`,
          // dotted depth grid, fading toward the horizon
          'radial-gradient(rgba(100,116,139,0.20) 1px, rgba(255,255,255,0) 1.4px)',
          // subject-tinted sky-to-bench gradient
          d.sky,
        ].join(','),
        backgroundSize: '100% 100%, 18px 18px, 100% 100%',
        boxShadow: `inset 0 0 0 1px ${d.ring}, inset 0 1px 0 rgba(255,255,255,0.9), inset 0 -18px 28px ${d.horizon}, 0 12px 26px -14px rgba(15,23,42,0.5)`,
      }}
    >
      {/* horizon shade: grounds the scene like a bench surface */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[22%]"
        style={{ backgroundImage: `linear-gradient(180deg, rgba(255,255,255,0) 0%, ${d.horizon} 100%)` }}
      />
      <LabMaterialDefs />
      {children}
      {/* glossy top sheen: light falling on the bench, never over labels enough to wash them */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-[16%]" style={{ backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,0.20) 0%, rgba(255,255,255,0) 100%)' }} />
    </div>
  );
}
