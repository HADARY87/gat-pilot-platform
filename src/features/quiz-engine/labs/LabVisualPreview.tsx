import React from 'react';
import type { LabVisualSpec } from './types';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function GridAxes({
  size,
  scale,
}: {
  size: number;
  scale: number;
}): React.ReactElement {
  const half = size / 2;
  const ticks: number[] = [];
  for (let i = -scale; i <= scale; i += 1) {
    if (i !== 0) ticks.push(i);
  }
  const step = (half - 18) / scale;
  return (
    <g>
      {ticks.map((t) => {
        const pos = half + t * step;
        return (
          <g key={t} stroke="#d1fae5" strokeWidth="1">
            <line x1={pos} y1={14} x2={pos} y2={size - 14} />
            <line x1={14} y1={pos} x2={size - 14} y2={pos} />
          </g>
        );
      })}
      <line x1={12} y1={half} x2={size - 12} y2={half} stroke="#059669" strokeWidth="1.4" />
      <line x1={half} y1={12} x2={half} y2={size - 12} stroke="#059669" strokeWidth="1.4" />
      <text x={size - 11} y={half - 5} fontSize="10" fill="#065f46" fontWeight="700">
        x
      </text>
      <text x={half + 5} y={18} fontSize="10" fill="#065f46" fontWeight="700">
        y
      </text>
    </g>
  );
}

const Frame: React.FC<{ children: React.ReactNode; label: string }> = ({
  children,
  label,
}) => (
  <div
    dir="ltr"
    style={{ unicodeBidi: 'isolate' }}
    className="flex w-full items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-50/45 p-2"
  >
    <svg
      viewBox="0 0 220 220"
      className="h-[188px] w-[188px] max-w-full sm:h-[208px] sm:w-[208px]"
      role="img"
      aria-label={label}
    >
      {children}
    </svg>
  </div>
);

export const LabVisualPreview: React.FC<{ visual: LabVisualSpec }> = ({ visual }) => {
  const size = 220;
  const half = size / 2;

  if (visual.kind === 'coordinate-point') {
    const scale = 6;
    const step = (half - 18) / scale;
    const x1 = half + clamp(visual.px, -scale, scale) * step;
    const y1 = half - clamp(visual.py, -scale, scale) * step;
    const x2 = half + clamp(visual.rx, -scale, scale) * step;
    const y2 = half - clamp(visual.ry, -scale, scale) * step;

    return (
      <Frame label="Coordinate reflection plot">
        <GridAxes size={size} scale={scale} />
        {visual.mode === 'x-axis' ? (
          <line x1={12} y1={half} x2={size - 12} y2={half} stroke="#047857" strokeWidth="3" opacity="0.35" />
        ) : null}
        {visual.mode === 'y-axis' ? (
          <line x1={half} y1={12} x2={half} y2={size - 12} stroke="#047857" strokeWidth="3" opacity="0.35" />
        ) : null}
        {visual.mode === 'origin' ? (
          <circle cx={half} cy={half} r="6" fill="none" stroke="#047857" strokeWidth="2.5" opacity="0.55" />
        ) : null}
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke="#10b981"
          strokeWidth="1.6"
          strokeDasharray="4 4"
        />
        <circle cx={x1} cy={y1} r="5.5" fill="#047857" />
        <text x={x1 + 7} y={y1 - 6} fontSize="10" fill="#064e3b" fontWeight="700">
          P({visual.px},{visual.py})
        </text>
        <circle cx={x2} cy={y2} r="5.5" fill="#ffffff" stroke="#059669" strokeWidth="2.5" />
        <text x={x2 + 7} y={y2 + 12} fontSize="10" fill="#059669" fontWeight="700">
          P&apos;({visual.rx},{visual.ry})
        </text>
      </Frame>
    );
  }

  if (visual.kind === 'unit-circle') {
    const r = 74;
    const rad = (clamp(visual.angleDeg, 0, 360) * Math.PI) / 180;
    const cx = half + r * Math.cos(rad);
    const cy = half - r * Math.sin(rad);
    return (
      <Frame label="Unit circle angle diagram">
        <GridAxes size={size} scale={1} />
        <circle cx={half} cy={half} r={r} fill="none" stroke="#059669" strokeWidth="2" />
        <line x1={cx} y1={half} x2={cx} y2={cy} stroke="#10b981" strokeWidth="1.6" strokeDasharray="3 3" />
        <line x1={half} y1={half} x2={cx} y2={half} stroke="#047857" strokeWidth="2" opacity="0.55" />
        <line x1={half} y1={half} x2={cx} y2={cy} stroke="#047857" strokeWidth="2.4" />
        <circle cx={cx} cy={cy} r="5" fill="#059669" />
        <text x={cx + 6} y={cy - 6} fontSize="10" fill="#064e3b" fontWeight="700">
          {Math.round(visual.angleDeg)}°
        </text>
      </Frame>
    );
  }

  if (visual.kind === 'polygon') {
    const sides = Math.max(3, Math.min(12, Math.round(visual.sides)));
    const r = 76;
    const pts: string[] = [];
    for (let i = 0; i < sides; i += 1) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / sides;
      pts.push(`${(half + r * Math.cos(a)).toFixed(1)},${(half + r * Math.sin(a)).toFixed(1)}`);
    }
    return (
      <Frame label="Regular polygon diagram">
        <polygon
          points={pts.join(' ')}
          fill="#d1fae5"
          fillOpacity="0.65"
          stroke="#059669"
          strokeWidth="2.2"
        />
        {pts.map((p, idx) => {
          const [x, y] = p.split(',').map(Number);
          return <circle key={idx} cx={x} cy={y} r="3.2" fill="#047857" />;
        })}
        <text x={half} y={half + 4} textAnchor="middle" fontSize="12" fill="#065f46" fontWeight="700">
          n = {sides}
        </text>
      </Frame>
    );
  }

  if (visual.kind === 'line-plot') {
    const scale = 6;
    const step = (half - 18) / scale;
    const xMin = -scale;
    const xMax = scale;
    const yMin = visual.slope * xMin + visual.intercept;
    const yMax = visual.slope * xMax + visual.intercept;
    const toX = (x: number) => half + x * step;
    const toY = (y: number) => half - y * step;
    const hx = typeof visual.holeX === 'number' ? visual.holeX : null;
    const hy = hx !== null ? visual.slope * hx + visual.intercept : null;
    return (
      <Frame label="Linear graph plot">
        <GridAxes size={size} scale={scale} />
        <line
          x1={toX(xMin)}
          y1={toY(yMin)}
          x2={toX(xMax)}
          y2={toY(yMax)}
          stroke="#059669"
          strokeWidth="2.4"
        />
        {hx !== null && hy !== null && Math.abs(hx) <= scale && Math.abs(hy) <= scale ? (
          <circle cx={toX(hx)} cy={toY(hy)} r="5" fill="#ffffff" stroke="#047857" strokeWidth="2.2" />
        ) : null}
        <circle cx={toX(0)} cy={toY(clamp(visual.intercept, -scale, scale))} r="4" fill="#047857" />
      </Frame>
    );
  }

  if (visual.kind === 'parabola') {
    const scale = 6;
    const step = (half - 18) / scale;
    const toX = (x: number) => half + x * step;
    const toY = (y: number) => half - y * step;
    const f = (x: number) => visual.a * x * x + visual.b * x + visual.c;
    const df = (x: number) => 2 * visual.a * x + visual.b;

    const pathPts: string[] = [];
    for (let i = -60; i <= 60; i += 1) {
      const x = i / 10;
      const y = f(x);
      if (y >= -scale - 2 && y <= scale + 2) {
        pathPts.push(`${pathPts.length === 0 ? 'M' : 'L'} ${toX(x).toFixed(1)} ${toY(y).toFixed(1)}`);
      }
    }

    let shadePath = '';
    if (typeof visual.shadeFrom === 'number' && typeof visual.shadeTo === 'number') {
      const x0 = Math.min(visual.shadeFrom, visual.shadeTo);
      const x1 = Math.max(visual.shadeFrom, visual.shadeTo);
      const parts: string[] = [`M ${toX(x0).toFixed(1)} ${toY(0).toFixed(1)}`];
      for (let k = 0; k <= 24; k += 1) {
        const x = x0 + ((x1 - x0) * k) / 24;
        const y = clamp(f(x), -scale, scale);
        parts.push(`L ${toX(x).toFixed(1)} ${toY(y).toFixed(1)}`);
      }
      parts.push(`L ${toX(x1).toFixed(1)} ${toY(0).toFixed(1)} Z`);
      shadePath = parts.join(' ');
    }

    const tx = typeof visual.tangentAtX === 'number' ? visual.tangentAtX : null;
    const ty = tx !== null ? f(tx) : null;
    const tm = tx !== null ? df(tx) : null;

    return (
      <Frame label="Quadratic curve diagram">
        <GridAxes size={size} scale={scale} />
        {shadePath ? <path d={shadePath} fill="#10b981" fillOpacity="0.28" stroke="none" /> : null}
        <path d={pathPts.join(' ')} fill="none" stroke="#059669" strokeWidth="2.4" />
        {tx !== null && ty !== null && tm !== null && Math.abs(ty) <= scale + 1 ? (
          <>
            <line
              x1={toX(tx - 2)}
              y1={toY(ty - 2 * tm)}
              x2={toX(tx + 2)}
              y2={toY(ty + 2 * tm)}
              stroke="#047857"
              strokeWidth="1.8"
              strokeDasharray="4 3"
            />
            <circle cx={toX(tx)} cy={toY(clamp(ty, -scale, scale))} r="4.5" fill="#047857" />
          </>
        ) : null}
      </Frame>
    );
  }

  if (visual.kind === 'vector-2d') {
    const scale = 6;
    const step = (half - 18) / scale;
    const ax = half + clamp(visual.ax, -scale, scale) * step;
    const ay = half - clamp(visual.ay, -scale, scale) * step;
    const bx = half + clamp(visual.bx, -scale, scale) * step;
    const by = half - clamp(visual.by, -scale, scale) * step;
    return (
      <Frame label="2D vectors diagram">
        <GridAxes size={size} scale={scale} />
        <line x1={half} y1={half} x2={ax} y2={ay} stroke="#047857" strokeWidth="2.6" />
        <circle cx={ax} cy={ay} r="4.5" fill="#047857" />
        <text x={ax + 6} y={ay - 5} fontSize="10" fill="#064e3b" fontWeight="700">
          u
        </text>
        <line x1={half} y1={half} x2={bx} y2={by} stroke="#10b981" strokeWidth="2.6" />
        <circle cx={bx} cy={by} r="4.5" fill="#10b981" />
        <text x={bx + 6} y={by + 11} fontSize="10" fill="#059669" fontWeight="700">
          v
        </text>
      </Frame>
    );
  }

  if (visual.kind === 'complex-plane') {
    const scale = 5;
    const step = (half - 20) / scale;
    const re = clamp(visual.re, -scale, scale);
    const im = clamp(visual.im, -scale, scale);
    const zx = half + re * step;
    const zy = half - im * step;
    const rPx = Math.hypot(zx - half, zy - half);
    const arcR = Math.min(26, Math.max(14, rPx * 0.45));
    const rad = (clamp(visual.angleDeg, 0, 359.9) * Math.PI) / 180;
    const ax = half + arcR * Math.cos(rad);
    const ay = half - arcR * Math.sin(rad);
    const largeArc = visual.angleDeg > 180 ? 1 : 0;
    const showArc = rPx > 8 && visual.angleDeg > 0 && visual.angleDeg < 360;
    const imSign = im >= 0 ? '+' : '-';

    return (
      <Frame label="Complex Argand plane diagram">
        <line x1={14} y1={half} x2={size - 14} y2={half} stroke="#059669" strokeWidth="1.4" />
        <line x1={half} y1={14} x2={half} y2={size - 14} stroke="#059669" strokeWidth="1.4" />
        <circle cx={half} cy={half} r={step} fill="none" stroke="#d1fae5" strokeWidth="1" />
        <circle cx={half} cy={half} r={step * 2} fill="none" stroke="#d1fae5" strokeWidth="1" />
        <circle cx={half} cy={half} r={step * 3} fill="none" stroke="#d1fae5" strokeWidth="1" />
        <circle cx={half} cy={half} r={step * 4} fill="none" stroke="#d1fae5" strokeWidth="1" />
        <text x={size - 16} y={half - 5} fontSize="9.5" fill="#065f46" fontWeight="700">
          Re
        </text>
        <text x={half + 5} y={20} fontSize="9.5" fill="#065f46" fontWeight="700">
          Im
        </text>
        <line x1={zx} y1={half} x2={zx} y2={zy} stroke="#10b981" strokeWidth="1.4" strokeDasharray="3 3" />
        <line x1={half} y1={zy} x2={zx} y2={zy} stroke="#10b981" strokeWidth="1.4" strokeDasharray="3 3" />
        {showArc ? (
          <path
            d={`M ${half + arcR} ${half} A ${arcR} ${arcR} 0 ${largeArc} 0 ${ax.toFixed(1)} ${ay.toFixed(1)}`}
            fill="none"
            stroke="#047857"
            strokeWidth="1.5"
          />
        ) : null}
        <line x1={half} y1={half} x2={zx} y2={zy} stroke="#047857" strokeWidth="2.6" />
        <circle cx={zx} cy={zy} r="5" fill="#047857" />
        <text
          x={re >= 0 ? zx + 6 : zx - 6}
          y={im >= 0 ? zy - 7 : zy + 13}
          textAnchor={re >= 0 ? 'start' : 'end'}
          fontSize="10"
          fill="#064e3b"
          fontWeight="700"
        >
          {`${re} ${imSign} ${Math.abs(im)}i`}
        </text>
      </Frame>
    );
  }

  if (visual.kind === 'bell-curve') {
    const baseY = 178;
    const topY = 38;
    const sigmaPx = 30;
    const gauss = (z: number) => Math.exp(-0.5 * z * z);
    const toX = (z: number) => half + z * sigmaPx;
    const toY = (z: number) => baseY - (baseY - topY) * gauss(z);

    const curvePts: string[] = [];
    for (let i = -35; i <= 35; i += 1) {
      const z = i / 10;
      curvePts.push(`${curvePts.length === 0 ? 'M' : 'L'} ${toX(z).toFixed(1)} ${toY(z).toFixed(1)}`);
    }

    const k = visual.kSigma;
    const shadePts: string[] = [`M ${toX(-k).toFixed(1)} ${baseY}`];
    for (let i = -k * 10; i <= k * 10; i += 1) {
      const z = i / 10;
      shadePts.push(`L ${toX(z).toFixed(1)} ${toY(z).toFixed(1)}`);
    }
    shadePts.push(`L ${toX(k).toFixed(1)} ${baseY} Z`);

    const pctLabel = k === 1 ? '68%' : k === 2 ? '95%' : '99.7%';
    return (
      <Frame label="Normal distribution bell curve">
        <line x1={14} y1={baseY} x2={size - 14} y2={baseY} stroke="#059669" strokeWidth="1.5" />
        <path d={shadePts.join(' ')} fill="#10b981" fillOpacity="0.28" stroke="none" />
        <path d={curvePts.join(' ')} fill="none" stroke="#059669" strokeWidth="2.4" />
        <line x1={half} y1={topY} x2={half} y2={baseY} stroke="#047857" strokeWidth="1.3" strokeDasharray="3 3" />
        <text x={half} y={baseY + 15} textAnchor="middle" fontSize="9.5" fill="#065f46" fontWeight="700">
          μ
        </text>
        <text x={toX(-k)} y={baseY + 15} textAnchor="middle" fontSize="9" fill="#065f46" fontWeight="700">
          -{k}σ
        </text>
        <text x={toX(k)} y={baseY + 15} textAnchor="middle" fontSize="9" fill="#065f46" fontWeight="700">
          +{k}σ
        </text>
        <text x={half} y={118} textAnchor="middle" fontSize="14" fill="#064e3b" fontWeight="800">
          {pctLabel}
        </text>
      </Frame>
    );
  }

  if (visual.kind === 'circle-sector') {
    const r = 72;
    const deg = clamp(visual.angleDeg, 1, 359);
    const rad = (deg * Math.PI) / 180;
    const x2 = half + r * Math.cos(rad);
    const y2 = half - r * Math.sin(rad);
    const largeArc = deg > 180 ? 1 : 0;
    const d = `M ${half} ${half} L ${half + r} ${half} A ${r} ${r} 0 ${largeArc} 0 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
    return (
      <Frame label="Circle sector diagram">
        <circle cx={half} cy={half} r={r} fill="none" stroke="#059669" strokeWidth="2" />
        <path d={d} fill="#10b981" fillOpacity="0.28" stroke="#047857" strokeWidth="1.6" />
        <circle cx={half} cy={half} r="3.5" fill="#047857" />
        <text x={half + r / 2} y={half + 14} textAnchor="middle" fontSize="10" fill="#065f46" fontWeight="700">
          r = {visual.radius}
        </text>
      </Frame>
    );
  }

  if (visual.kind === 'physics-wave') {
    if (visual.subMode === 'photoelectric') {
      const f0 = visual.thresholdFreq ?? 5;
      const ejects = visual.frequency >= f0;
      const dur = `${Math.max(0.5, 2.2 - visual.frequency * 0.14).toFixed(2)}s`;
      return (
        <Frame label="Photoelectric effect simulation">
          <rect x="20" y="34" width="24" height="152" rx="4" fill="#475569" stroke="#0f172a" strokeWidth="2" />
          <text x="32" y="198" textAnchor="middle" fontSize="9" fill="#0f172a" fontWeight="700">Metal</text>
          <rect x="184" y="34" width="16" height="152" rx="4" fill="#cbd5e1" stroke="#334155" strokeWidth="1.5" />
          {/* Incoming photon beam */}
          <line x1="120" y1="54" x2="46" y2="96" stroke={ejects ? '#7c3aed' : '#f59e0b'} strokeWidth="2.5" strokeDasharray="5 3">
            <animate attributeName="stroke-dashoffset" from="16" to="0" dur="0.7s" repeatCount="indefinite" />
          </line>
          <line x1="120" y1="86" x2="46" y2="128" stroke={ejects ? '#7c3aed' : '#f59e0b'} strokeWidth="2.5" strokeDasharray="5 3">
            <animate attributeName="stroke-dashoffset" from="16" to="0" dur="0.7s" repeatCount="indefinite" />
          </line>
          {/* Ejected electrons ONLY when f >= f0 */}
          {ejects ? (
            <>
              <circle cx="50" cy="84" r="5" fill="#0284c7">
                <animate attributeName="cx" values="50;180" dur={dur} repeatCount="indefinite" />
              </circle>
              <circle cx="50" cy="116" r="5" fill="#0284c7">
                <animate attributeName="cx" values="50;180" dur={dur} begin="0.35s" repeatCount="indefinite" />
              </circle>
              <circle cx="50" cy="148" r="5" fill="#0284c7">
                <animate attributeName="cx" values="50;180" dur={dur} begin="0.7s" repeatCount="indefinite" />
              </circle>
            </>
          ) : (
            <text x="114" y="120" textAnchor="middle" fontSize="10" fill="#be123c" fontWeight="700">
              f &lt; f₀ (No e⁻)
            </text>
          )}
          <text x={half} y="206" textAnchor="middle" fontSize="10" fill={ejects ? '#065f46' : '#be123c'} fontWeight="700">
            f={visual.frequency} | f₀={f0} {ejects ? '→ e⁻ Ejected!' : '→ Blocked'}
          </text>
        </Frame>
      );
    }

    const ptsUp: string[] = [];
    const ptsDown: string[] = [];
    const cycles = clamp(visual.frequency, 1, 6);
    const amp = clamp(visual.amplitude * 8, 16, 58);
    for (let i = 0; i <= 80; i += 1) {
      const r = i / 80;
      const x = 16 + r * 188;
      const dy = Math.sin(r * cycles * Math.PI * 2) * amp;
      ptsUp.push(`${x.toFixed(1)},${(half - dy).toFixed(1)}`);
      ptsDown.push(`${x.toFixed(1)},${(half + dy).toFixed(1)}`);
    }
    const dur = `${Math.max(0.4, 2.2 - cycles * 0.25).toFixed(2)}s`;
    const nodes = Array.from({ length: Math.min(7, cycles + 1) }, (_, idx) => 16 + (idx / cycles) * 188);
    return (
      <Frame label="Animated physics wave string">
        <line x1="14" y1={half} x2="206" y2={half} stroke="#94a3b8" strokeDasharray="4 4" />
        <polyline fill="none" stroke="#047857" strokeWidth="2.8" points={ptsUp.join(' ')}>
          <animate attributeName="points" values={`${ptsUp.join(' ')};${ptsDown.join(' ')};${ptsUp.join(' ')}`} dur={dur} repeatCount="indefinite" />
        </polyline>
        {visual.standing
          ? nodes.map((nx, idx) => <circle key={idx} cx={nx} cy={half} r="4" fill="#e11d48" />)
          : null}
        <text x={half} y="204" textAnchor="middle" fontSize="10" fill="#064e3b" fontWeight="700">
          f={visual.frequency}Hz | λ={visual.wavelength}m
        </text>
      </Frame>
    );
  }

  if (visual.kind === 'physics-optics') {
    const f = clamp(visual.focalOrAngle, 5, 40);
    const doVal = visual.objectDist ?? f * 2;
    const objX = clamp(half - (doVal / 45) * 86, 20, half - 14);
    const isVirtual = visual.mode === 'lens' && doVal <= f;
    const di = visual.mode === 'lens' && doVal !== f ? (f * doVal) / (doVal - f) : doVal;
    const imgX = clamp(half + (di / 45) * 86, 20, 202);
    const imgY = isVirtual ? half - 46 : half + 34;

    return (
      <Frame label="Interactive optics ray bench">
        <line x1="14" y1={half} x2="206" y2={half} stroke="#64748b" strokeWidth="1.5" />
        {visual.mode === 'mirror' ? (
          <path d={`M 164 34 Q 186 ${half} 164 186`} fill="none" stroke="#047857" strokeWidth="3.5" />
        ) : visual.mode === 'lens' ? (
          <path d={`M ${half} 30 Q ${half + 20} ${half} ${half} 190 Q ${half - 20} ${half} ${half} 30 Z`} fill="#dbeafe" stroke="#0284c7" strokeWidth="2" />
        ) : (
          <rect x={half} y="26" width="94" height="168" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.5" />
        )}
        {/* Object arrow */}
        <line x1={objX} y1={half} x2={objX} y2={half - 38} stroke="#047857" strokeWidth="3" />
        <polygon points={`${objX - 4},${half - 34} ${objX + 4},${half - 34} ${objX},${half - 44}`} fill="#047857" />
        {/* Animated principal ray */}
        <polyline
          fill="none"
          stroke="#e11d48"
          strokeWidth="2"
          strokeDasharray="6 3"
          points={`${objX},${half - 38} ${visual.mode === 'mirror' ? 172 : half},${half - 38} ${visual.mode === 'mirror' ? 68 : imgX},${imgY}`}
        >
          <animate attributeName="stroke-dashoffset" from="18" to="0" dur="1.1s" repeatCount="indefinite" />
        </polyline>
        {/* Formed image arrow */}
        {visual.mode === 'lens' ? (
          <line
            x1={imgX}
            y1={half}
            x2={imgX}
            y2={imgY}
            stroke={isVirtual ? '#7c3aed' : '#0284c7'}
            strokeWidth="3"
            strokeDasharray={isVirtual ? '4 2' : undefined}
          />
        ) : null}
        <text x={half} y="205" textAnchor="middle" fontSize="10" fill="#064e3b" fontWeight="700">
          {visual.mode} | {visual.objectDist ? `f=${f}, do=${doVal}` : `f=${f}`}
        </text>
      </Frame>
    );
  }

  if (visual.kind === 'physics-circuit') {
    const glowR = clamp(12 + visual.current * 4, 14, 30);
    const glowOpacity = clamp(0.18 + visual.current * 0.12, 0.2, 0.85);
    const flowDur = `${Math.max(0.4, 2.6 - visual.current * 0.25).toFixed(2)}s`;
    return (
      <Frame label="Animated electric circuit">
        <rect x="36" y="42" width="148" height="122" rx="6" fill="none" stroke="#0f172a" strokeWidth="2.5" />
        {/* Animated flowing current dots */}
        <rect x="36" y="42" width="148" height="122" rx="6" fill="none" stroke="#10b981" strokeWidth="3.2" strokeDasharray="5 14">
          <animate attributeName="stroke-dashoffset" from="38" to="0" dur={flowDur} repeatCount="indefinite" />
        </rect>
        {visual.parallel ? <line x1="36" y1={half} x2="184" y2={half} stroke="#0f172a" strokeWidth="2" /> : null}
        {/* Glowing bulb on right wire */}
        <circle cx="184" cy={half} r={glowR} fill="#fde047" opacity={glowOpacity} />
        <circle cx="184" cy={half} r="12" fill="#fef08a" stroke="#ca8a04" strokeWidth="2" />
        <rect x="82" y="30" width="56" height="24" rx="4" fill="#fef3c7" stroke="#d97706" strokeWidth="2" />
        <text x="110" y="46" textAnchor="middle" fontSize="10" fontWeight="700" fill="#92400e">
          {visual.resistance}Ω
        </text>
        <text x="18" y={half} fontSize="10" fontWeight="700" fill="#047857">
          {visual.voltage}V
        </text>
        <text x={half} y="198" textAnchor="middle" fontSize="10" fontWeight="700" fill="#064e3b">
          I = {visual.current} A
        </text>
      </Frame>
    );
  }

  if (visual.kind === 'physics-motion') {
    if (visual.subMode === 'projectile') {
      const endX = clamp(60 + visual.x * 1.1, 80, 198);
      const midX = (28 + endX) / 2;
      const peakY = clamp(160 - visual.t * 14, 34, 130);
      const pathD = `M 28 176 Q ${midX.toFixed(1)} ${peakY.toFixed(1)} ${endX.toFixed(1)} 176`;
      return (
        <Frame label="Animated projectile launch">
          <line x1="16" y1="176" x2="206" y2="176" stroke="#334155" strokeWidth="2" />
          <path d={pathD} fill="none" stroke="#047857" strokeWidth="2.2" strokeDasharray="5 4" />
          {/* Target flag */}
          <line x1={endX} y1="154" x2={endX} y2="176" stroke="#e11d48" strokeWidth="2" />
          <polygon points={`${endX},154 ${endX + 12},160 ${endX},166`} fill="#e11d48" />
          {/* Animated projectile ball */}
          <circle r="5.5" fill="#0284c7">
            <animateMotion dur="2s" repeatCount="indefinite" path={pathD} />
          </circle>
          <text x={half} y="202" textAnchor="middle" fontSize="10" fill="#064e3b" fontWeight="700">
            R = {visual.x} m | t = {visual.t} s
          </text>
        </Frame>
      );
    }

    const xEnd = 192;
    const yEnd = clamp(180 - (visual.x / Math.max(10, visual.x + 20)) * 130, 38, 175);
    return (
      <Frame label="Physics motion graph">
        <line x1="28" y1="180" x2="196" y2="180" stroke="#334155" strokeWidth="1.5" />
        <line x1="28" y1="30" x2="28" y2="180" stroke="#334155" strokeWidth="1.5" />
        <polyline fill="none" stroke="#047857" strokeWidth="2.5" points={`28,180 ${xEnd},${yEnd.toFixed(1)}`} />
        <circle r="5" fill="#e11d48">
          <animateMotion dur="2.2s" repeatCount="indefinite" path={`M 28 180 L ${xEnd} ${yEnd.toFixed(1)}`} />
        </circle>
        <text x={half} y="204" textAnchor="middle" fontSize="10" fill="#064e3b" fontWeight="700">
          t={visual.t}s | v={visual.v}m/s
        </text>
      </Frame>
    );
  }

  if (visual.kind === 'physics-force') {
    if (visual.subMode === 'incline') {
      const deg = clamp(visual.angleDeg ?? 25, 5, 55);
      const crit = visual.criticalAngleDeg ?? 20;
      const slips = deg > crit;
      return (
        <Frame label="Tilting incline friction simulator">
          <g transform={`rotate(${deg} 42 162)`}>
            <line x1="30" y1="162" x2="194" y2="162" stroke="#334155" strokeWidth="3.5" />
            <rect x="78" y="132" width="32" height="30" rx="4" fill={slips ? '#fecdd3' : '#a7f3d0'} stroke={slips ? '#e11d48' : '#047857'} strokeWidth="2">
              {slips ? <animate attributeName="x" values="78;146;78" dur="2s" repeatCount="indefinite" /> : null}
            </rect>
          </g>
          <text x={half} y="204" textAnchor="middle" fontSize="10" fill={slips ? '#be123c' : '#064e3b'} fontWeight="700">
            θ={deg}° {slips ? '→ Slips!' : '→ Static'} ({visual.labelLtr ?? ''})
          </text>
        </Frame>
      );
    }

    if (visual.subMode === 'orbit') {
      return (
        <Frame label="Animated planetary orbit">
          <circle cx={half} cy={half} r="64" fill="none" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth="1.5" />
          <circle cx={half} cy={half} r="14" fill="#f59e0b" />
          <g>
            <animateTransform attributeName="transform" type="rotate" from={`0 ${half} ${half}`} to={`360 ${half} ${half}`} dur="4s" repeatCount="indefinite" />
            <circle cx={half + 64} cy={half} r="7" fill="#0284c7" />
            <line x1={half + 64} y1={half} x2={half + 64} y2={half - 28} stroke="#047857" strokeWidth="2.5" />
            <line x1={half + 64} y1={half} x2={half + 34} y2={half} stroke="#e11d48" strokeWidth="2" />
          </g>
          <text x={half} y="204" textAnchor="middle" fontSize="10" fill="#064e3b" fontWeight="700">
            {visual.labelLtr ?? 'Orbit v & ac'}
          </text>
        </Frame>
      );
    }

    const arrowLen = clamp(40 + visual.force * 0.85, 44, 108);
    return (
      <Frame label="Animated force vector">
        <line x1="20" y1="154" x2="200" y2="154" stroke="#64748b" strokeWidth="2" />
        <g>
          <animateTransform attributeName="transform" type="translate" values="0 0; 22 0; 0 0" dur="2.2s" repeatCount="indefinite" />
          <rect x="40" y="108" width="44" height="44" rx="6" fill="#d1fae5" stroke="#047857" strokeWidth="2.5" />
          <line x1="84" y1="130" x2={84 + arrowLen * 0.7} y2="130" stroke="#e11d48" strokeWidth="3" />
        </g>
        <text x={half} y="196" textAnchor="middle" fontSize="11" fill="#064e3b" fontWeight="700">
          {visual.labelLtr ?? `F=${visual.force}N`}
        </text>
      </Frame>
    );
  }

  if (visual.kind === 'physics-bar-meter') {
    const pct = clamp((visual.value / Math.max(1, visual.max)) * 100, 4, 100);
    return (
      <div
        dir="ltr"
        style={{ unicodeBidi: 'isolate' }}
        className="w-full space-y-2 rounded-lg border border-emerald-200/80 bg-emerald-50/45 p-3"
      >
        <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
          <span>{visual.labelLtr}</span>
          <span className="font-mono tabular-nums">
            {visual.value} {visual.unit}
          </span>
        </div>
        <div className="h-4 w-full overflow-hidden rounded-full border border-emerald-300 bg-white">
          <div className="h-full rounded-full bg-emerald-600 transition-all duration-150" style={{ width: `${pct}%` }} />
        </div>
      </div>
    );
  }

  if (visual.kind === 'physics-heat') {
    const tHot = clamp(visual.tempHotC, 0, 100);
    const tCold = clamp(visual.tempColdC, 0, 100);
    const diff = tHot - tCold;
    const isEq = Math.abs(diff) <= 2;
    const flowDir = diff >= 0 ? 1 : -1;
    const durHot = `${Math.max(0.45, 2.2 - (tHot / 100) * 1.65).toFixed(2)}s`;
    const durCold = `${Math.max(0.45, 2.2 - (tCold / 100) * 1.65).toFixed(2)}s`;
    const spreadHot = 4 + (tHot / 100) * 10;
    const spreadCold = 4 + (tCold / 100) * 10;
    const rodWidth = Math.round(70 + (tHot / 100) * 110);

    const particles = (cxBase: number, color: string, dur: string, spread: number) =>
      [
        [-22, -20],
        [0, -24],
        [20, -14],
        [-16, 4],
        [8, 6],
        [22, 18],
        [-10, 22],
      ].map(([dx, dy], i) => (
        <circle key={`${cxBase}-${i}`} cx={cxBase + dx} cy={88 + dy} r={4.2} fill={color} opacity={0.92}>
          <animateTransform
            attributeName="transform"
            type="translate"
            values={`0 0; ${(i % 2 === 0 ? spread : -spread).toFixed(1)} ${(i % 3 === 0 ? -spread : spread).toFixed(1)}; 0 0`}
            dur={dur}
            repeatCount="indefinite"
          />
        </circle>
      ));

    return (
      <Frame label="Thermal particles and heat flow simulation">
        {/* Hot chamber (left) */}
        <rect x={14} y={40} width={76} height={92} rx={10} fill="#fef2f2" stroke="#e11d48" strokeWidth={2.2} />
        <text x={52} y={32} textAnchor="middle" fontSize={11} fontWeight={800} fill="#be123c">
          {tHot} °C
        </text>
        {particles(52, '#e11d48', durHot, spreadHot)}

        {/* Conducting bridge */}
        <rect x={90} y={78} width={40} height={16} fill="#cbd5e1" stroke="#64748b" strokeWidth={1.2} />
        {isEq ? (
          <text x={110} y={70} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#047857">
            Eq: {visual.eqTempC}°C
          </text>
        ) : (
          <g>
            <line
              x1={flowDir > 0 ? 94 : 126}
              y1={86}
              x2={flowDir > 0 ? 126 : 94}
              y2={86}
              stroke="#d97706"
              strokeWidth={3}
            />
            <polygon
              points={flowDir > 0 ? '128,86 120,81 120,91' : '92,86 100,81 100,91'}
              fill="#d97706"
            />
            <text x={110} y={70} textAnchor="middle" fontSize={9} fontWeight={800} fill="#b45309">
              Heat →
            </text>
          </g>
        )}

        {/* Cold chamber (right) */}
        <rect x={130} y={40} width={76} height={92} rx={10} fill="#eff6ff" stroke="#0284c7" strokeWidth={2.2} />
        <text x={168} y={32} textAnchor="middle" fontSize={11} fontWeight={800} fill="#0369a1">
          {tCold} °C
        </text>
        {particles(168, '#0284c7', durCold, spreadCold)}

        {/* Thermal expansion metal rod */}
        <text x={110} y={160} textAnchor="middle" fontSize={10} fontWeight={700} fill="#334155">
          Thermal Expansion (+{visual.expansionPct.toFixed(1)}%)
        </text>
        <rect x={20} y={170} width={180} height={18} rx={4} fill="#f1f5f9" stroke="#cbd5e1" strokeWidth={1.2} />
        <rect x={20} y={170} width={rodWidth} height={18} rx={4} fill="#f59e0b" stroke="#b45309" strokeWidth={1.5} />
        <text x={110} y={206} textAnchor="middle" fontSize={10} fontWeight={800} fill="#065f46">
          Teq = {visual.eqTempC} °C
        </text>
      </Frame>
    );
  }

  // probability-bar
  const total = Math.max(1, visual.total);
  const fav = clamp(visual.fav, 0, total);
  const pct = (fav / total) * 100;
  const activePct = visual.complement ? 100 - pct : pct;
  return (
    <div
      dir="ltr"
      style={{ unicodeBidi: 'isolate' }}
      className="w-full space-y-1.5 rounded-lg border border-emerald-200/80 bg-emerald-50/45 p-3"
    >
      <div className="flex items-center justify-between text-[11px] font-bold text-emerald-900">
        <span>{visual.complement ? "P(A')" : 'P(A)'}</span>
        <span className="font-mono tabular-nums">{activePct.toFixed(1)}%</span>
      </div>
      <div className="h-4 w-full overflow-hidden rounded-full border border-emerald-300 bg-white">
        <div
          className="h-full rounded-full bg-emerald-600 transition-all duration-150"
          style={{ width: `${activePct}%` }}
        />
      </div>
      <div className="flex items-center justify-between font-mono text-[10px] text-emerald-700">
        <span>0%</span>
        <span>
          {visual.complement ? total - fav : fav}/{total}
        </span>
        <span>100%</span>
      </div>
    </div>
  );
};
