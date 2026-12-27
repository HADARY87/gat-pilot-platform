import type {
  BarChartSpec,
  BiologyDiagramSpec,
  ChemistryApparatusSpec,
  CircuitSpec,
  CoordinateGraphSpec,
  DataTableSpec,
  DisplacementTimeSpec,
  FigureSpec,
  FunctionGraphSpec,
  GeometryAnglesSpec,
  GeometryCircleSpec,
  GeometryShadedAreaSpec,
  GeometryTriangleSpec,
  LensRaySpec,
  LineGraphSpec,
  MirrorReflectionSpec,
  NumberLineSpec,
  PieChartSpec,
  ProbabilityTreeSpec,
  SineWaveSpec,
  StandingWaveSpec,
  VennDiagramSpec,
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

function wrapSvg(title: string | undefined, body: string, width = 400, height = 240): string {
  const safeTitle = title ? escapeXml(title) : '';
  const titleEl = safeTitle
    ? `<text x="${width / 2}" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">${safeTitle}</text>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" style="max-width:${width}px;height:auto;font-family:sans-serif;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px" role="img" aria-label="${safeTitle || 'diagram'}">${titleEl}${body}</svg>`;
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

function renderGeometryTriangle(spec: GeometryTriangleSpec): string {
  const unit = escapeXml(spec.unit ?? 'cm');
  const rightMarker = spec.rightAngle
    ? `<rect x="100" y="168" width="16" height="16" fill="none" stroke="#047857" stroke-width="2"/>`
    : '';
  const body = `
    <polygon points="100,184 300,184 100,64" fill="#ecfdf5" stroke="#047857" stroke-width="2.5"/>
    ${rightMarker}
    <text x="64" y="128" font-size="11" fill="#0f172a" direction="ltr">${fmt(spec.sideA)} ${unit}</text>
    <text x="200" y="206" text-anchor="middle" font-size="11" fill="#0f172a" direction="ltr">${fmt(spec.sideB)} ${unit}</text>
    ${spec.sideC !== undefined ? `<text x="220" y="114" font-size="11" fill="#0f172a" direction="ltr">${fmt(spec.sideC)} ${unit}</text>` : ''}
  `;
  return wrapSvg(spec.title, body);
}

function renderGeometryCircle(spec: GeometryCircleSpec): string {
  const unit = escapeXml(spec.unit ?? 'cm');
  const cx = 200;
  const cy = 128;
  const r = 68;
  const angle = spec.centralAngleDeg;
  const sectorEl =
    angle !== undefined
      ? `<line x1="${cx}" y1="${cy}" x2="${(cx + r * Math.cos((-angle * Math.PI) / 180)).toFixed(1)}" y2="${(cy + r * Math.sin((-angle * Math.PI) / 180)).toFixed(1)}" stroke="#e11d48" stroke-width="2"/>
         <text x="${cx + 18}" y="${cy - 14}" font-size="11" fill="#e11d48" direction="ltr">${fmt(angle)}°</text>`
      : '';
  const body = `
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="#f0fdf4" stroke="#047857" stroke-width="2.5"/>
    <circle cx="${cx}" cy="${cy}" r="3" fill="#0f172a"/>
    <line x1="${cx}" y1="${cy}" x2="${cx + r}" y2="${cy}" stroke="#0f172a" stroke-width="2"/>
    ${sectorEl}
    <text x="${cx + r / 2}" y="${cy + 16}" text-anchor="middle" font-size="11" fill="#0f172a" direction="ltr">r = ${fmt(spec.radius)} ${unit}</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderGeometryAngles(spec: GeometryAnglesSpec): string {
  const parallel = spec.parallelLines ?? true;
  const body = `
    <line x1="60" y1="88" x2="340" y2="88" stroke="#0f172a" stroke-width="2.5"/>
    ${parallel ? '<line x1="60" y1="168" x2="340" y2="168" stroke="#0f172a" stroke-width="2.5"/>' : ''}
    <line x1="120" y1="48" x2="280" y2="208" stroke="#047857" stroke-width="2.5"/>
    <text x="192" y="80" font-size="11" font-weight="700" fill="#047857" direction="ltr">${fmt(spec.angleA)}°</text>
    <text x="252" y="160" font-size="11" font-weight="700" fill="#e11d48" direction="ltr">${fmt(spec.angleB)}°</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderCoordinateGraph(spec: CoordinateGraphSpec): string {
  const cx = 200;
  const cy = 128;
  const scale = 14;
  const dots = spec.points
    .map((p) => {
      const px = cx + p.x * scale;
      const py = cy - p.y * scale;
      return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4" fill="#047857"/>
        <text x="${(px + 6).toFixed(1)}" y="${(py - 6).toFixed(1)}" font-size="10" fill="#0f172a" direction="ltr">${escapeXml(p.label)}(${fmt(p.x)},${fmt(p.y)})</text>`;
    })
    .join('');
  const body = `
    <line x1="40" y1="${cy}" x2="360" y2="${cy}" stroke="#334155" stroke-width="1.5"/>
    <line x1="${cx}" y1="42" x2="${cx}" y2="214" stroke="#334155" stroke-width="1.5"/>
    <text x="364" y="${cy + 4}" font-size="11" fill="#334155">x</text>
    <text x="${cx + 6}" y="48" font-size="11" fill="#334155">y</text>
    ${dots}
  `;
  return wrapSvg(spec.title, body);
}

function renderFunctionGraph(spec: FunctionGraphSpec): string {
  const maxX = Math.max(1, ...spec.points.map((p) => Math.abs(p.x)));
  const maxY = Math.max(1, ...spec.points.map((p) => Math.abs(p.y)));
  const cx = 200;
  const cy = 136;
  const sx = 130 / maxX;
  const sy = 76 / maxY;
  const pts = spec.points.map((p) => `${(cx + p.x * sx).toFixed(1)},${(cy - p.y * sy).toFixed(1)}`);
  const body = `
    <line x1="44" y1="${cy}" x2="356" y2="${cy}" stroke="#64748b" stroke-width="1.5"/>
    <line x1="${cx}" y1="46" x2="${cx}" y2="212" stroke="#64748b" stroke-width="1.5"/>
    <polyline fill="none" stroke="#0284c7" stroke-width="2.5" points="${pts.join(' ')}"/>
    <text x="200" y="226" text-anchor="middle" font-size="11" font-weight="700" fill="#0284c7" direction="ltr">${escapeXml(spec.expressionLabel)}</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderNumberLine(spec: NumberLineSpec): string {
  const x0 = 44;
  const w = 312;
  const y = 128;
  const span = Math.max(1, spec.max - spec.min);
  const toX = (v: number) => x0 + ((v - spec.min) / span) * w;
  const highlight = spec.highlightRange
    ? `<line x1="${toX(spec.highlightRange.from).toFixed(1)}" y1="${y}" x2="${toX(spec.highlightRange.to).toFixed(1)}" y2="${y}" stroke="#047857" stroke-width="6"/>`
    : '';
  const marks = spec.markedValues
    .map((v) => {
      const px = toX(v);
      return `<line x1="${px.toFixed(1)}" y1="${y - 8}" x2="${px.toFixed(1)}" y2="${y + 8}" stroke="#0f172a" stroke-width="2"/>
        <circle cx="${px.toFixed(1)}" cy="${y}" r="4" fill="#e11d48"/>
        <text x="${px.toFixed(1)}" y="${y + 24}" text-anchor="middle" font-size="11" fill="#0f172a" direction="ltr">${fmt(v)}</text>`;
    })
    .join('');
  const body = `
    <line x1="${x0}" y1="${y}" x2="${x0 + w}" y2="${y}" stroke="#334155" stroke-width="2"/>
    ${highlight}
    ${marks}
    <text x="${x0}" y="${y - 16}" font-size="10" fill="#64748b" direction="ltr">${fmt(spec.min)}</text>
    <text x="${x0 + w}" y="${y - 16}" text-anchor="end" font-size="10" fill="#64748b" direction="ltr">${fmt(spec.max)}</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderDataTable(spec: DataTableSpec): string {
  const cols = Math.max(1, spec.headers.length);
  const colW = 352 / cols;
  const x0 = 24;
  const y0 = 44;
  const rowH = 30;
  const headerCells = spec.headers
    .map(
      (h, c) =>
        `<rect x="${(x0 + c * colW).toFixed(1)}" y="${y0}" width="${colW.toFixed(1)}" height="${rowH}" fill="#ecfdf5" stroke="#94a3b8"/>
         <text x="${(x0 + c * colW + colW / 2).toFixed(1)}" y="${y0 + 19}" text-anchor="middle" font-size="11" font-weight="700" fill="#065f46">${escapeXml(h)}</text>`
    )
    .join('');
  const dataCells = spec.rows
    .map((row, r) =>
      row
        .map(
          (val, c) =>
            `<rect x="${(x0 + c * colW).toFixed(1)}" y="${y0 + (r + 1) * rowH}" width="${colW.toFixed(1)}" height="${rowH}" fill="#ffffff" stroke="#cbd5e1"/>
             <text x="${(x0 + c * colW + colW / 2).toFixed(1)}" y="${y0 + (r + 1) * rowH + 19}" text-anchor="middle" font-size="11" fill="#0f172a">${escapeXml(String(val))}</text>`
        )
        .join('')
    )
    .join('');
  const height = Math.max(180, y0 + (spec.rows.length + 1) * rowH + 24);
  return wrapSvg(spec.title, `${headerCells}${dataCells}`, 400, height);
}

function renderVennDiagram(spec: VennDiagramSpec): string {
  const body = `
    <circle cx="156" cy="128" r="64" fill="#a7f3d0" fill-opacity="0.55" stroke="#047857" stroke-width="2"/>
    <circle cx="244" cy="128" r="64" fill="#bae6fd" fill-opacity="0.55" stroke="#0284c7" stroke-width="2"/>
    <text x="122" y="56" text-anchor="middle" font-size="11" font-weight="700" fill="#065f46">${escapeXml(spec.labelA)}</text>
    <text x="278" y="56" text-anchor="middle" font-size="11" font-weight="700" fill="#0369a1">${escapeXml(spec.labelB)}</text>
    <text x="130" y="132" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a" direction="ltr">${fmt(spec.onlyA)}</text>
    <text x="200" y="132" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a" direction="ltr">${fmt(spec.both)}</text>
    <text x="270" y="132" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a" direction="ltr">${fmt(spec.onlyB)}</text>
    ${spec.outside !== undefined ? `<text x="348" y="214" text-anchor="end" font-size="11" fill="#475569" direction="ltr">outside: ${fmt(spec.outside)}</text>` : ''}
  `;
  return wrapSvg(spec.title, body);
}

function renderProbabilityTree(spec: ProbabilityTreeSpec): string {
  const rootX = 48;
  const rootY = 128;
  const count = Math.max(1, spec.branches.length);
  const gapY = 132 / count;
  const items = spec.branches
    .map((b, i) => {
      const y = 76 + i * gapY;
      const childrenSvg = (b.children ?? [])
        .map((ch, j) => {
          const cy = y - 16 + j * 32;
          return `<line x1="216" y1="${y}" x2="310" y2="${cy}" stroke="#0284c7" stroke-width="1.8"/>
            <text x="262" y="${cy - 4}" font-size="10" fill="#0369a1" direction="ltr">${escapeXml(ch.probability)}</text>
            <text x="316" y="${cy + 4}" font-size="11" fill="#0f172a">${escapeXml(ch.label)}</text>`;
        })
        .join('');
      return `<line x1="${rootX + 18}" y1="${rootY}" x2="176" y2="${y}" stroke="#047857" stroke-width="2"/>
        <text x="112" y="${(rootY + y) / 2 - 5}" font-size="10" fill="#065f46" direction="ltr">${escapeXml(b.probability)}</text>
        <text x="182" y="${y + 4}" font-size="11" font-weight="700" fill="#0f172a">${escapeXml(b.label)}</text>
        ${childrenSvg}`;
    })
    .join('');
  const body = `
    <circle cx="${rootX}" cy="${rootY}" r="14" fill="#ecfdf5" stroke="#047857" stroke-width="2"/>
    <text x="${rootX}" y="${rootY + 4}" text-anchor="middle" font-size="10" font-weight="700" fill="#065f46">${escapeXml(spec.rootLabel)}</text>
    ${items}
  `;
  return wrapSvg(spec.title, body);
}

function renderChemistryApparatus(spec: ChemistryApparatusSpec): string {
  const vessel =
    spec.apparatus === 'flask'
      ? `<path d="M 184 56 L 216 56 L 216 96 L 254 186 L 146 186 L 184 96 Z" fill="#e0f2fe" stroke="#0284c7" stroke-width="2.5"/>`
      : spec.apparatus === 'burette'
        ? `<rect x="188" y="48" width="24" height="138" rx="4" fill="#e0f2fe" stroke="#0284c7" stroke-width="2.5"/>`
        : `<rect x="150" y="64" width="100" height="122" rx="6" fill="#e0f2fe" stroke="#0284c7" stroke-width="2.5"/>`;
  const body = `
    ${vessel}
    <text x="200" y="148" text-anchor="middle" font-size="11" font-weight="700" fill="#0369a1">${escapeXml(spec.reagentLabel)}</text>
    <text x="200" y="210" text-anchor="middle" font-size="11" fill="#0f172a" direction="ltr">${fmt(spec.volumeMl)} mL${spec.temperatureC !== undefined ? `, ${fmt(spec.temperatureC)} °C` : ''}${spec.phValue !== undefined ? `, pH=${fmt(spec.phValue)}` : ''}</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderBiologyDiagram(spec: BiologyDiagramSpec): string {
  const callouts = spec.labels
    .map((item, idx) => {
      const y = 66 + idx * 32;
      return `<line x1="184" y1="${y}" x2="228" y2="${y}" stroke="#047857" stroke-width="1.8"/>
        <circle cx="184" cy="${y}" r="3.5" fill="#047857"/>
        <text x="234" y="${y + 4}" font-size="11" fill="#0f172a">${escapeXml(item.part)}${item.role ? ` — ${escapeXml(item.role)}` : ''}</text>`;
    })
    .join('');
  const body = `
    <ellipse cx="124" cy="128" rx="74" ry="62" fill="#f0fdf4" stroke="#15803d" stroke-width="2.5"/>
    <circle cx="124" cy="128" r="22" fill="#bbf7d0" stroke="#166534" stroke-width="2"/>
    <text x="124" y="212" text-anchor="middle" font-size="11" font-weight="700" fill="#166534">${escapeXml(spec.organOrCell)}</text>
    ${callouts}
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
    case 'geometry_triangle':
      return renderGeometryTriangle(spec);
    case 'geometry_circle':
      return renderGeometryCircle(spec);
    case 'geometry_angles':
      return renderGeometryAngles(spec);
    case 'coordinate_graph':
      return renderCoordinateGraph(spec);
    case 'function_graph':
      return renderFunctionGraph(spec);
    case 'number_line':
      return renderNumberLine(spec);
    case 'data_table':
      return renderDataTable(spec);
    case 'venn_diagram':
      return renderVennDiagram(spec);
    case 'probability_tree':
      return renderProbabilityTree(spec);
    case 'chemistry_apparatus':
      return renderChemistryApparatus(spec);
    case 'biology_diagram':
      return renderBiologyDiagram(spec);
  }
}
