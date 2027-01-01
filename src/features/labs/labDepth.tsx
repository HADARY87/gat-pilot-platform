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
      {children}
    </div>
  );
}
