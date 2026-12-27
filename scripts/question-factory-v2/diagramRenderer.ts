import type {
  BarChartSpec,
  CircuitSpec,
  DisplacementTimeSpec,
  FigureSpec,
  GeometryShadedAreaSpec,
  LensRaySpec,
  LineGraphSpec,
  MirrorReflectionSpec,
  PieChartSpec,
  SineWaveSpec,
  StandingWaveSpec,
} from './types';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : Number(n.toFixed(2)).toString();
}

function wrapSvg(title: string | undefined, body: string, width = 420, height = 240): string {
  const safeTitle = title ? escapeXml(title) : '';
  const titleEl = safeTitle
    ? `<text x="${width / 2}" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">${safeTitle}</text>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${safeTitle || 'diagram'}" style="font-family:sans-serif;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px">${titleEl}${body}</svg>`;
}

function renderSineWave(spec: SineWaveSpec): string {
  const cycles = spec.cycles ?? 2;
  const pts: string[] = [];
  const x0 = 40;
  const w = 340;
  const yMid = 128;
  const ampPx = 56;
  const steps = 120;
  for (let i = 0; i <= steps; i += 1) {
    const ratio = i / steps;
    const x = x0 + ratio * w;
    const y = yMid - Math.sin(ratio * cycles * Math.PI * 2) * ampPx;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  const unitX = escapeXml(spec.unitX ?? 'm');
  const unitY = escapeXml(spec.unitY ?? 'cm');
  const body = `
    <line x1="40" y1="${yMid}" x2="390" y2="${yMid}" stroke="#64748b" stroke-width="1.5"/>
    <line x1="40" y1="54" x2="40" y2="202" stroke="#64748b" stroke-width="1.5"/>
    <polyline fill="none" stroke="#047857" stroke-width="2.5" points="${pts.join(' ')}"/>
    <text x="12" y="76" font-size="11" fill="#0f172a" direction="ltr">+${fmt(spec.amplitude)} ${unitY}</text>
    <text x="12" y="188" font-size="11" fill="#0f172a" direction="ltr">-${fmt(spec.amplitude)} ${unitY}</text>
    <text x="210" y="218" text-anchor="middle" font-size="11" fill="#334155" direction="ltr">lambda = ${fmt(spec.wavelength)} ${unitX}</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderStandingWave(spec: StandingWaveSpec): string {
  const n = Math.max(1, Math.round(spec.harmonics));
  const x0 = 44;
  const w = 332;
  const yMid = 128;
  const ampPx = 52;
  const ptsA: string[] = [];
  const ptsB: string[] = [];
  const steps = 120;
  for (let i = 0; i <= steps; i += 1) {
    const ratio = i / steps;
    const x = x0 + ratio * w;
    const dy = Math.sin(ratio * n * Math.PI) * ampPx;
    ptsA.push(`${x.toFixed(1)},${(yMid - dy).toFixed(1)}`);
    ptsB.push(`${x.toFixed(1)},${(yMid + dy).toFixed(1)}`);
  }
  const unit = escapeXml(spec.unit ?? 'm');
  const body = `
    <line x1="${x0}" y1="${yMid}" x2="${x0 + w}" y2="${yMid}" stroke="#94a3b8" stroke-dasharray="4 4"/>
    <line x1="${x0}" y1="64" x2="${x0}" y2="192" stroke="#0f172a" stroke-width="3"/>
    <line x1="${x0 + w}" y1="64" x2="${x0 + w}" y2="192" stroke="#0f172a" stroke-width="3"/>
    <polyline fill="none" stroke="#047857" stroke-width="2.5" points="${ptsA.join(' ')}"/>
    <polyline fill="none" stroke="#0ea5e9" stroke-width="2" stroke-dasharray="5 3" points="${ptsB.join(' ')}"/>
    <text x="210" y="216" text-anchor="middle" font-size="11" fill="#0f172a" direction="ltr">n = ${n}, L = ${fmt(spec.length)} ${unit}</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderDisplacementTime(spec: DisplacementTimeSpec): string {
  const maxT = Math.max(1, ...spec.points.map((p) => p.t));
  const maxX = Math.max(1, ...spec.points.map((p) => Math.abs(p.x)));
  const x0 = 52;
  const y0 = 192;
  const w = 330;
  const h = 136;
  const pts = spec.points.map((p) => {
    const px = x0 + (p.t / maxT) * w;
    const py = y0 - (p.x / maxX) * h;
    return `${px.toFixed(1)},${py.toFixed(1)}`;
  });
  const markers = spec.points
    .map((p) => {
      const px = x0 + (p.t / maxT) * w;
      const py = y0 - (p.x / maxX) * h;
      return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.5" fill="#047857"/><text x="${(px + 4).toFixed(1)}" y="${(py - 6).toFixed(1)}" font-size="9" fill="#0f172a" direction="ltr">(${fmt(p.t)},${fmt(p.x)})</text>`;
    })
    .join('');
  const body = `
    <line x1="${x0}" y1="${y0}" x2="${x0 + w}" y2="${y0}" stroke="#334155" stroke-width="1.5"/>
    <line x1="${x0}" y1="${y0 - h - 8}" x2="${x0}" y2="${y0}" stroke="#334155" stroke-width="1.5"/>
    <polyline fill="none" stroke="#047857" stroke-width="2.5" points="${pts.join(' ')}"/>
    ${markers}
    <text x="${x0 + w / 2}" y="220" text-anchor="middle" font-size="11" fill="#334155">${escapeXml(spec.xLabel ?? 't (s)')}</text>
    <text x="16" y="${y0 - h / 2}" font-size="11" fill="#334155">${escapeXml(spec.yLabel ?? 'x (m)')}</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderMirrorReflection(spec: MirrorReflectionSpec): string {
  const rad = (spec.incidenceAngleDeg * Math.PI) / 180;
  const cx = 210;
  const cy = 166;
  const len = 100;
  const dx = Math.sin(rad) * len;
  const dy = Math.cos(rad) * len;
  const mirrorPath =
    spec.mirrorType === 'plane'
      ? `<line x1="90" y1="${cy}" x2="330" y2="${cy}" stroke="#0f172a" stroke-width="4"/>`
      : spec.mirrorType === 'concave'
        ? `<path d="M 95 ${cy - 18} Q ${cx} ${cy + 16} 325 ${cy - 18}" fill="none" stroke="#0f172a" stroke-width="4"/>`
        : `<path d="M 95 ${cy + 18} Q ${cx} ${cy - 16} 325 ${cy + 18}" fill="none" stroke="#0f172a" stroke-width="4"/>`;
  const body = `
    ${mirrorPath}
    <line x1="${cx}" y1="48" x2="${cx}" y2="${cy}" stroke="#94a3b8" stroke-dasharray="4 4" stroke-width="1.5"/>
    <line x1="${(cx - dx).toFixed(1)}" y1="${(cy - dy).toFixed(1)}" x2="${cx}" y2="${cy}" stroke="#047857" stroke-width="2.5"/>
    <line x1="${cx}" y1="${cy}" x2="${(cx + dx).toFixed(1)}" y2="${(cy - dy).toFixed(1)}" stroke="#e11d48" stroke-width="2.5"/>
    <text x="${cx - 34}" y="${cy - 44}" font-size="11" fill="#047857" direction="ltr">${fmt(spec.incidenceAngleDeg)}°</text>
    <text x="${cx + 12}" y="${cy - 44}" font-size="11" fill="#e11d48" direction="ltr">${fmt(spec.incidenceAngleDeg)}°</text>
    <text x="${cx}" y="218" text-anchor="middle" font-size="11" fill="#334155">${escapeXml(spec.mirrorType)} mirror${spec.focalLength !== undefined ? `, f=${fmt(spec.focalLength)}` : ''}</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderLensRay(spec: LensRaySpec): string {
  const cx = 210;
  const cy = 126;
  const unit = escapeXml(spec.unit ?? 'cm');
  const lensEl =
    spec.lensType === 'convex'
      ? `<path d="M ${cx} 54 Q ${cx + 22} ${cy} ${cx} 198 Q ${cx - 22} ${cy} ${cx} 54 Z" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2"/>`
      : `<path d="M ${cx - 12} 54 Q ${cx + 6} ${cy} ${cx - 12} 198 L ${cx + 12} 198 Q ${cx - 6} ${cy} ${cx + 12} 54 Z" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2"/>`;
  const body = `
    <line x1="30" y1="${cy}" x2="390" y2="${cy}" stroke="#64748b" stroke-width="1.5"/>
    ${lensEl}
    <circle cx="${cx - 65}" cy="${cy}" r="3" fill="#0f172a"/>
    <circle cx="${cx + 65}" cy="${cy}" r="3" fill="#0f172a"/>
    <line x1="${cx - 125}" y1="${cy}" x2="${cx - 125}" y2="${cy - 46}" stroke="#047857" stroke-width="3"/>
    <line x1="${cx - 125}" y1="${cy - 46}" x2="${cx}" y2="${cy - 46}" stroke="#e11d48" stroke-width="1.8"/>
    <line x1="${cx}" y1="${cy - 46}" x2="${cx + 130}" y2="${cy + 46}" stroke="#e11d48" stroke-width="1.8"/>
    <text x="${cx}" y="220" text-anchor="middle" font-size="11" fill="#0f172a" direction="ltr">${escapeXml(spec.lensType)} lens: f=${fmt(spec.focalLength)} ${unit}, d_o=${fmt(spec.objectDistance)} ${unit}</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderBarChart(spec: BarChartSpec): string {
  const maxVal = Math.max(1, ...spec.bars.map((b) => b.value));
  const chartX = 48;
  const baseY = 188;
  const chartW = 336;
  const chartH = 132;
  const barSlot = chartW / Math.max(1, spec.bars.length);
  const barW = Math.min(48, barSlot * 0.62);
  const unit = escapeXml(spec.unit ?? '');
  const bars = spec.bars
    .map((b, i) => {
      const h = (b.value / maxVal) * chartH;
      const x = chartX + i * barSlot + (barSlot - barW) / 2;
      const y = baseY - h;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="#047857"/>
        <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-size="10" fill="#0f172a" direction="ltr">${fmt(b.value)}${unit ? ` ${unit}` : ''}</text>
        <text x="${(x + barW / 2).toFixed(1)}" y="${baseY + 18}" text-anchor="middle" font-size="10" fill="#334155">${escapeXml(b.label)}</text>`;
    })
    .join('');
  const body = `
    <line x1="${chartX}" y1="${baseY}" x2="${chartX + chartW}" y2="${baseY}" stroke="#334155" stroke-width="1.5"/>
    <line x1="${chartX}" y1="${baseY - chartH - 12}" x2="${chartX}" y2="${baseY}" stroke="#334155" stroke-width="1.5"/>
    ${bars}
  `;
  return wrapSvg(spec.title, body);
}

function renderPieChart(spec: PieChartSpec): string {
  const palette = ['#047857', '#0284c7', '#f59e0b', '#e11d48', '#7c3aed'];
  const total = Math.max(1, spec.slices.reduce((sum, s) => sum + s.value, 0));
  const cx = 132;
  const cy = 128;
  const r = 68;
  let angle = -Math.PI / 2;

  const paths = spec.slices
    .map((s, idx) => {
      const sliceAngle = (s.value / total) * Math.PI * 2;
      const x1 = cx + r * Math.cos(angle);
      const y1 = cy + r * Math.sin(angle);
      angle += sliceAngle;
      const x2 = cx + r * Math.cos(angle);
      const y2 = cy + r * Math.sin(angle);
      const largeArc = sliceAngle > Math.PI ? 1 : 0;
      const color = palette[idx % palette.length];
      return `<path d="M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z" fill="${color}" stroke="#ffffff" stroke-width="1.5"/>`;
    })
    .join('');

  const legend = spec.slices
    .map((s, idx) => {
      const y = 78 + idx * 24;
      const color = palette[idx % palette.length];
      return `<rect x="234" y="${y - 10}" width="12" height="12" rx="2" fill="${color}"/>
        <text x="252" y="${y}" font-size="11" fill="#0f172a">${escapeXml(s.label)}: ${fmt(s.value)}</text>`;
    })
    .join('');

  return wrapSvg(spec.title, `${paths}${legend}`);
}

function renderLineGraph(spec: LineGraphSpec): string {
  const maxX = Math.max(1, ...spec.points.map((p) => p.x));
  const maxY = Math.max(1, ...spec.points.map((p) => p.y));
  const x0 = 52;
  const y0 = 192;
  const w = 330;
  const h = 136;
  const pts = spec.points.map((p) => `${(x0 + (p.x / maxX) * w).toFixed(1)},${(y0 - (p.y / maxY) * h).toFixed(1)}`);
  const labels = spec.points
    .map((p) => {
      const px = x0 + (p.x / maxX) * w;
      const py = y0 - (p.y / maxY) * h;
      return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.5" fill="#0284c7"/>
        <text x="${(px + 4).toFixed(1)}" y="${(py - 5).toFixed(1)}" font-size="9" fill="#0f172a" direction="ltr">${fmt(p.x)},${fmt(p.y)}</text>`;
    })
    .join('');
  const body = `
    <line x1="${x0}" y1="${y0}" x2="${x0 + w}" y2="${y0}" stroke="#334155" stroke-width="1.5"/>
    <line x1="${x0}" y1="${y0 - h - 8}" x2="${x0}" y2="${y0}" stroke="#334155" stroke-width="1.5"/>
    <polyline fill="none" stroke="#0284c7" stroke-width="2.5" points="${pts.join(' ')}"/>
    ${labels}
    <text x="${x0 + w / 2}" y="220" text-anchor="middle" font-size="11" fill="#334155">${escapeXml(spec.xLabel ?? 'x')}</text>
    <text x="16" y="${y0 - h / 2}" font-size="11" fill="#334155">${escapeXml(spec.yLabel ?? 'y')}</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderCircuit(spec: CircuitSpec): string {
  const layout = spec.layout ?? 'series';
  const body = `
    <rect x="70" y="64" width="280" height="122" rx="6" fill="none" stroke="#0f172a" stroke-width="2.5"/>
    <line x1="70" y1="114" x2="70" y2="136" stroke="#ffffff" stroke-width="6"/>
    <line x1="56" y1="116" x2="84" y2="116" stroke="#0f172a" stroke-width="3"/>
    <line x1="62" y1="130" x2="78" y2="130" stroke="#0f172a" stroke-width="5"/>
    <rect x="176" y="52" width="68" height="24" rx="4" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
    <circle cx="350" cy="125" r="18" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/>
    <path d="M 340 125 Q 350 112 360 125" fill="none" stroke="#854d0e" stroke-width="2"/>
    <text x="22" y="128" font-size="11" fill="#0f172a" direction="ltr">${fmt(spec.voltageV)} V</text>
    <text x="210" y="68" text-anchor="middle" font-size="11" font-weight="700" fill="#92400e" direction="ltr">${fmt(spec.resistorOhm)} ohm</text>
    <text x="350" y="158" text-anchor="middle" font-size="10" fill="#0f172a" direction="ltr">${spec.bulbPowerW !== undefined ? `${fmt(spec.bulbPowerW)} W` : 'bulb'}</text>
    <text x="210" y="216" text-anchor="middle" font-size="11" fill="#334155">${escapeXml(layout)} circuit</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderGeometryShadedArea(spec: GeometryShadedAreaSpec): string {
  const unit = escapeXml(spec.unit ?? 'cm');
  const side = 128;
  const x = 146;
  const y = 52;
  const shapeSvg =
    spec.shape === 'square_minus_circle'
      ? `<rect x="${x}" y="${y}" width="${side}" height="${side}" fill="#a7f3d0" stroke="#047857" stroke-width="2.5"/>
         <circle cx="${x + side / 2}" cy="${y + side / 2}" r="46" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
         <text x="${x + side / 2}" y="${y + side / 2 + 4}" text-anchor="middle" font-size="11" fill="#0f172a" direction="ltr">r=${fmt(spec.innerRadius ?? spec.outerWidth / 2)} ${unit}</text>`
      : `<rect x="${x - 16}" y="${y}" width="${side + 32}" height="${side - 18}" fill="#a7f3d0" stroke="#047857" stroke-width="2.5"/>
         <polygon points="${x - 16},${y + side - 18} ${x + side / 2},${y} ${x + side + 16},${y + side - 18}" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>`;
  const body = `
    ${shapeSvg}
    <text x="210" y="214" text-anchor="middle" font-size="11" fill="#0f172a" direction="ltr">${fmt(spec.outerWidth)} ${unit}${spec.outerHeight !== undefined ? ` x ${fmt(spec.outerHeight)} ${unit}` : ''}</text>
  `;
  return wrapSvg(spec.title, body);
}

export function renderFigureSvg(spec: FigureSpec): string {
  switch (spec.kind) {
    case 'sine_wave':
      return renderSineWave(spec);
    case 'standing_wave':
      return renderStandingWave(spec);
    case 'displacement_time':
      return renderDisplacementTime(spec);
    case 'mirror_reflection':
      return renderMirrorReflection(spec);
    case 'lens_ray':
      return renderLensRay(spec);
    case 'bar_chart':
      return renderBarChart(spec);
    case 'pie_chart':
      return renderPieChart(spec);
    case 'line_graph':
      return renderLineGraph(spec);
    case 'circuit':
      return renderCircuit(spec);
    case 'geometry_shaded_area':
      return renderGeometryShadedArea(spec);
  }
}
