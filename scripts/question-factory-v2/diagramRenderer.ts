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
import {
  renderAtomPhotoelectric,
  renderCapacitorPlates,
  renderDoubleSlit,
  renderElectricFieldCharges,
  renderFluidBernoulli,
  renderFreeBodyForces,
  renderInstrumentScale,
  renderMagnetismInduction,
  renderMomentumCollision,
  renderNuclearDecay,
  renderOpticsRayConcept,
  renderProjectileMotion,
  renderTorqueLever,
  renderTransformerAc,
  renderWorkEnergyScene,
  SVG_ARROW_DEFS,
} from './physicsScientificRenderers';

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

function isArabicTitle(title?: string): boolean {
  return Boolean(title && /[\u0600-\u06FF]/.test(title));
}

function wrapSvg(title: string | undefined, body: string, width = 400, height = 240): string {
  const safeTitle = title ? escapeXml(title) : '';
  const titleEl = safeTitle
    ? `<text x="${width / 2}" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">${safeTitle}</text>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" style="max-width:${width}px;height:auto;font-family:sans-serif;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px" role="img" aria-label="${safeTitle || 'diagram'}">${SVG_ARROW_DEFS}${titleEl}${body}</svg>`;
}

function renderSineWave(spec: SineWaveSpec): string {
  const cycles = spec.cycles ?? 2;
  const pts: string[] = [];
  const x0 = 54;
  const w = 316;
  const yMid = 128;
  const ampPx = 50;
  const steps = 120;
  for (let i = 0; i <= steps; i += 1) {
    const ratio = i / steps;
    const x = x0 + ratio * w;
    const y = yMid - Math.sin(ratio * cycles * Math.PI * 2) * ampPx;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  const unitX = escapeXml(spec.unitX ?? 'm');
  const unitY = escapeXml(spec.unitY ?? 'cm');
  const crest1X = x0 + (0.25 / cycles) * w;
  const crest2X = x0 + (1.25 / cycles) * w;
  const body = `
    <line x1="${x0}" y1="${yMid}" x2="384" y2="${yMid}" stroke="#64748b" stroke-width="1.5" stroke-dasharray="4 3"/>
    <line x1="${x0}" y1="54" x2="${x0}" y2="196" stroke="#64748b" stroke-width="1.5"/>
    <polyline fill="none" stroke="#047857" stroke-width="2.5" points="${pts.join(' ')}"/>
    <line x1="${crest1X.toFixed(1)}" y1="${yMid}" x2="${crest1X.toFixed(1)}" y2="${yMid - ampPx + 4}" stroke="#e11d48" stroke-width="2" marker-end="url(#arr-rs)"/>
    <line x1="${crest1X.toFixed(1)}" y1="62" x2="${crest2X.toFixed(1)}" y2="62" stroke="#0284c7" stroke-width="1.8" marker-start="url(#arr-sk)" marker-end="url(#arr-sk)"/>
    <text x="${((crest1X + crest2X) / 2).toFixed(1)}" y="54" text-anchor="middle" font-size="10" font-weight="700" fill="#0284c7" direction="ltr">${isArabicTitle(spec.title) ? 'λ' : 'lambda'}</text>
    <text x="10" y="82" font-size="10" fill="#0f172a" direction="ltr">+${fmt(spec.amplitude)} ${unitY}</text>
    <text x="10" y="182" font-size="10" fill="#0f172a" direction="ltr">-${fmt(spec.amplitude)} ${unitY}</text>
    <text x="210" y="218" text-anchor="middle" font-size="11" fill="#334155" direction="ltr">${isArabicTitle(spec.title) ? 'λ' : 'lambda'} = ${fmt(spec.wavelength)} ${unitX}</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderStandingWave(spec: StandingWaveSpec): string {
  const n = Math.max(1, Math.round(spec.harmonics));
  const x0 = 44;
  const w = 312;
  const yMid = 128;
  const ampPx = 46;
  const ptsA: string[] = [];
  const ptsB: string[] = [];
  const steps = 120;
  const isClosedPipe = spec.pipeMode === 'closed_pipe';
  const phaseMult = isClosedPipe ? (2 * n - 1) * 0.5 : n;

  for (let i = 0; i <= steps; i += 1) {
    const ratio = i / steps;
    const x = x0 + ratio * w;
    const dy = Math.sin(ratio * phaseMult * Math.PI) * ampPx;
    ptsA.push(`${x.toFixed(1)},${(yMid - dy).toFixed(1)}`);
    ptsB.push(`${x.toFixed(1)},${(yMid + dy).toFixed(1)}`);
  }
  const unit = escapeXml(spec.unit ?? 'm');
  const pipeWalls = isClosedPipe
    ? `<line x1="${x0}" y1="68" x2="${x0 + w}" y2="68" stroke="#0f172a" stroke-width="2.5"/>
       <line x1="${x0}" y1="188" x2="${x0 + w}" y2="188" stroke="#0f172a" stroke-width="2.5"/>
       <line x1="${x0}" y1="68" x2="${x0}" y2="188" stroke="#0f172a" stroke-width="4"/>
       <circle cx="${x0}" cy="${yMid}" r="4.5" fill="#e11d48"/>
       <text x="${x0 + 18}" y="60" font-size="10" fill="#be123c">عقدة</text>
       <text x="${x0 + w - 26}" y="60" font-size="10" fill="#047857">بطن</text>`
    : `<line x1="${x0}" y1="64" x2="${x0}" y2="192" stroke="#0f172a" stroke-width="3"/>
       <line x1="${x0 + w}" y1="64" x2="${x0 + w}" y2="192" stroke="#0f172a" stroke-width="3"/>`;
  const footerLabel =
    spec.wavelength !== undefined
      ? `n = ${n}, λ = ${fmt(spec.wavelength)} ${unit}, L = ?`
      : `n = ${n}, L = ${fmt(spec.length)} ${unit}`;
  const body = `
    <line x1="${x0}" y1="${yMid}" x2="${x0 + w}" y2="${yMid}" stroke="#94a3b8" stroke-dasharray="4 4"/>
    ${pipeWalls}
    <polyline fill="none" stroke="#047857" stroke-width="2.5" points="${ptsA.join(' ')}"/>
    <polyline fill="none" stroke="#0284c7" stroke-width="2" stroke-dasharray="5 3" points="${ptsB.join(' ')}"/>
    <text x="200" y="216" text-anchor="middle" font-size="11" fill="#0f172a" direction="ltr">${footerLabel}</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderDisplacementTime(spec: DisplacementTimeSpec): string {
  const maxT = Math.max(1, ...spec.points.map((p) => p.t));
  const maxX = Math.max(1, ...spec.points.map((p) => Math.abs(p.x)));
  const x0 = 56;
  const y0 = 190;
  const w = 288;
  const h = 122;
  const pts = spec.points.map((p) => {
    const px = x0 + (p.t / maxT) * w;
    const py = y0 - (p.x / maxX) * h;
    return `${px.toFixed(1)},${py.toFixed(1)}`;
  });
  const markers = spec.points
    .map((p, idx) => {
      const px = x0 + (p.t / maxT) * w;
      const py = y0 - (p.x / maxX) * h;
      const isLast = idx === spec.points.length - 1;
      const labelTxt =
        isLast && spec.unknownEndY
          ? `(${fmt(p.t)}, ?)`
          : `(${fmt(p.t)},${fmt(p.x)})`;
      const anchor = isLast ? 'end' : 'start';
      const dx = isLast ? -4 : 6;
      return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.5" fill="#047857"/><text x="${(px + dx).toFixed(1)}" y="${(py - 7).toFixed(1)}" text-anchor="${anchor}" font-size="10" font-weight="${isLast && spec.unknownEndY ? '700' : '400'}" fill="${isLast && spec.unknownEndY ? '#be123c' : '#0f172a'}" direction="ltr">${labelTxt}</text>`;
    })
    .join('');
  const slopeBadge = spec.slopeLabel
    ? `<text x="${x0 + w * 0.5}" y="${y0 - h * 0.58}" text-anchor="middle" font-size="11" font-weight="700" fill="#0284c7" direction="ltr">${escapeXml(spec.slopeLabel)}</text>`
    : '';
  const body = `
    <line x1="${x0}" y1="${y0}" x2="${x0 + w + 16}" y2="${y0}" stroke="#334155" stroke-width="1.5" marker-end="url(#arr-sl)"/>
    <line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y0 - h - 16}" stroke="#334155" stroke-width="1.5" marker-end="url(#arr-sl)"/>
    <polyline fill="none" stroke="#047857" stroke-width="2.5" points="${pts.join(' ')}"/>
    ${markers}
    ${slopeBadge}
    <text x="${x0 + w / 2}" y="220" text-anchor="middle" font-size="11" fill="#334155">${escapeXml(spec.xLabel ?? 't (s)')}</text>
    <text x="${x0 - 8}" y="${y0 - h - 22}" text-anchor="start" font-size="11" fill="#334155">${escapeXml(spec.yLabel ?? 'x (m)')}</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderMirrorReflection(spec: MirrorReflectionSpec): string {
  const rad = (spec.incidenceAngleDeg * Math.PI) / 180;
  const cx = 200;
  const cy = 166;
  const len = 96;
  const dx = Math.sin(rad) * len;
  const dy = Math.cos(rad) * len;
  const mirrorPath =
    spec.mirrorType === 'plane'
      ? `<line x1="84" y1="${cy}" x2="316" y2="${cy}" stroke="#0f172a" stroke-width="4"/>`
      : spec.mirrorType === 'concave'
        ? `<path d="M 88 ${cy - 18} Q ${cx} ${cy + 16} 312 ${cy - 18}" fill="none" stroke="#0f172a" stroke-width="4"/>`
        : `<path d="M 88 ${cy + 18} Q ${cx} ${cy - 16} 312 ${cy + 18}" fill="none" stroke="#0f172a" stroke-width="4"/>`;
  const mirrorAr =
    spec.mirrorType === 'plane'
      ? 'مرآة مستوية'
      : spec.mirrorType === 'concave'
        ? 'مرآة مقعرة'
        : 'مرآة محدبة';
  const footerParts = [isArabicTitle(spec.title) ? mirrorAr : `${escapeXml(spec.mirrorType)} mirror`];
  if (spec.radiusOfCurvature !== undefined) footerParts.push(`R=${fmt(spec.radiusOfCurvature)}`);
  if (spec.focalLength !== undefined) footerParts.push(`f=${fmt(spec.focalLength)}`);
  const body = `
    ${mirrorPath}
    <line x1="${cx}" y1="48" x2="${cx}" y2="${cy}" stroke="#94a3b8" stroke-dasharray="4 4" stroke-width="1.5"/>
    <line x1="${(cx - dx).toFixed(1)}" y1="${(cy - dy).toFixed(1)}" x2="${cx}" y2="${cy}" stroke="#047857" stroke-width="2.5"/>
    <line x1="${cx}" y1="${cy}" x2="${(cx + dx).toFixed(1)}" y2="${(cy - dy).toFixed(1)}" stroke="#e11d48" stroke-width="2.5"/>
    <text x="${(cx - Math.max(44, dx * 0.65)).toFixed(1)}" y="${cy - 68}" text-anchor="end" font-size="11" font-weight="700" fill="#047857" direction="ltr">${fmt(spec.incidenceAngleDeg)}°</text>
    <text x="${(cx + Math.max(44, dx * 0.65)).toFixed(1)}" y="${cy - 68}" text-anchor="start" font-size="11" font-weight="700" fill="#e11d48" direction="ltr">${fmt(spec.incidenceAngleDeg)}°</text>
    <text x="${cx}" y="218" text-anchor="middle" font-size="11" fill="#334155" direction="ltr">${footerParts.join(', ')}</text>
  `;
  return wrapSvg(spec.title, body);
}

function renderLensRay(spec: LensRaySpec): string {
  const cx = 200;
  const cy = 124;
  const unit = escapeXml(spec.unit ?? 'cm');
  const fPx = 56;
  const objScale = Math.min(2.6, Math.max(0.55, spec.objectDistance / Math.max(1, spec.focalLength)));
  const objX = cx - objScale * fPx;
  const isReal = spec.lensType === 'convex' && spec.objectDistance > spec.focalLength;
  const diRatio = isReal ? objScale / (objScale - 1) : 1.5;
  const imgX = isReal ? Math.min(372, cx + diRatio * fPx) : Math.max(28, cx - diRatio * fPx);
  const imgH = isReal ? Math.min(54, Math.max(20, 42 * (diRatio / objScale))) : 52;
  const imgTipY = isReal ? cy + imgH : cy - imgH;
  const lensEl =
    spec.lensType === 'convex'
      ? `<path d="M ${cx} 50 Q ${cx + 18} ${cy} ${cx} 198 Q ${cx - 18} ${cy} ${cx} 50 Z" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2"/>`
      : `<path d="M ${cx - 12} 50 Q ${cx + 6} ${cy} ${cx - 12} 198 L ${cx + 12} 198 Q ${cx - 6} ${cy} ${cx + 12} 50 Z" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2"/>`;
  const footer =
    spec.magnification !== undefined && spec.objectHeight !== undefined
      ? `ho = ${fmt(spec.objectHeight)} ${unit}   |   m = ${fmt(spec.magnification)}   |   hi = ?`
      : `${isArabicTitle(spec.title) ? (spec.lensType === 'convex' ? 'عدسة محدبة' : 'عدسة مقعرة') : `${escapeXml(spec.lensType)} lens`}: f=${fmt(spec.focalLength)} ${unit}, d_o=${fmt(spec.objectDistance)} ${unit}`;
  const body = `
    <line x1="22" y1="${cy}" x2="378" y2="${cy}" stroke="#64748b" stroke-width="1.5"/>
    ${lensEl}
    <circle cx="${cx - fPx}" cy="${cy}" r="3.5" fill="#0f172a"/><text x="${cx - fPx}" y="${cy + 15}" text-anchor="middle" font-size="10" fill="#0f172a">F</text>
    <circle cx="${cx + fPx}" cy="${cy}" r="3.5" fill="#0f172a"/><text x="${cx + fPx}" y="${cy + 15}" text-anchor="middle" font-size="10" fill="#0f172a">F'</text>
    <line x1="${objX.toFixed(1)}" y1="${cy}" x2="${objX.toFixed(1)}" y2="${cy - 42}" stroke="#047857" stroke-width="3" marker-end="url(#arr-em)"/>
    <polyline fill="none" stroke="#e11d48" stroke-width="1.8" points="${objX.toFixed(1)},${cy - 42} ${cx},${cy - 42} ${imgX.toFixed(1)},${imgTipY.toFixed(1)}"/>
    <line x1="${objX.toFixed(1)}" y1="${cy - 42}" x2="${imgX.toFixed(1)}" y2="${imgTipY.toFixed(1)}" stroke="#0284c7" stroke-width="1.6" stroke-dasharray="4 3"/>
    <line x1="${imgX.toFixed(1)}" y1="${cy}" x2="${imgX.toFixed(1)}" y2="${imgTipY.toFixed(1)}" stroke="#7c3aed" stroke-width="2.5" ${isReal ? '' : 'stroke-dasharray="4 3"'} marker-end="url(#arr-vi)"/>
    <text x="${cx}" y="220" text-anchor="middle" font-size="11" fill="#0f172a" direction="ltr">${footer}</text>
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
        <text x="${(px + 4).toFixed(1)}" y="${(py - 5).toFixed(1)}" font-size="10" fill="#0f172a" direction="ltr">${fmt(p.x)},${fmt(p.y)}</text>`;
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
  const ar = isArabicTitle(spec.title);
  const ohmUnit = ar ? 'Ω' : 'ohm';
  const hasTwo = spec.resistor2Ohm !== undefined;
  const resistorMarkup = hasTwo
    ? layout === 'parallel'
      ? `<line x1="70" y1="125" x2="330" y2="125" stroke="#0f172a" stroke-width="2"/>
         <rect x="166" y="52" width="68" height="24" rx="4" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
         <text x="200" y="68" text-anchor="middle" font-size="11" font-weight="700" fill="#92400e" direction="ltr">${fmt(spec.resistorOhm)} ${ohmUnit}</text>
         <rect x="166" y="113" width="68" height="24" rx="4" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
         <text x="200" y="129" text-anchor="middle" font-size="11" font-weight="700" fill="#92400e" direction="ltr">${fmt(spec.resistor2Ohm!)} ${ohmUnit}</text>`
      : `<rect x="122" y="52" width="62" height="24" rx="4" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
         <text x="153" y="68" text-anchor="middle" font-size="11" font-weight="700" fill="#92400e" direction="ltr">${fmt(spec.resistorOhm)} ${ohmUnit}</text>
         <rect x="218" y="52" width="62" height="24" rx="4" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
         <text x="249" y="68" text-anchor="middle" font-size="11" font-weight="700" fill="#92400e" direction="ltr">${fmt(spec.resistor2Ohm!)} ${ohmUnit}</text>`
    : `<rect x="166" y="52" width="68" height="24" rx="4" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
       <text x="200" y="68" text-anchor="middle" font-size="11" font-weight="700" fill="#92400e" direction="ltr">${fmt(spec.resistorOhm)} ${ohmUnit}</text>`;
  const layoutLabel = ar ? (layout === 'parallel' ? 'دائرة توازي' : 'دائرة توالي') : `${escapeXml(layout)} circuit`;
  const diodeEl = spec.hasDiode
    ? `<polygon points="316,114 344,114 330,136" fill="#0284c7" stroke="#0369a1" stroke-width="1.5"/>
       <line x1="316" y1="138" x2="344" y2="138" stroke="#0369a1" stroke-width="3"/>
       <text x="364" y="130" text-anchor="middle" font-size="10" font-weight="700" fill="#0369a1" direction="ltr">${fmt(spec.diodeDropV ?? 0.7)} V</text>`
    : spec.showAmmeter
      ? `<circle cx="330" cy="125" r="16" fill="#ecfdf5" stroke="#047857" stroke-width="2"/>
         <text x="330" y="130" text-anchor="middle" font-size="12" font-weight="700" fill="#065f46">A</text>`
      : `<circle cx="330" cy="125" r="16" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/>
         <path d="M 321 125 Q 330 113 339 125" fill="none" stroke="#854d0e" stroke-width="2"/>`;
  const body = `
    <rect x="70" y="64" width="260" height="122" rx="6" fill="none" stroke="#0f172a" stroke-width="2.5"/>
    <line x1="70" y1="114" x2="70" y2="136" stroke="#ffffff" stroke-width="6"/>
    <line x1="56" y1="116" x2="84" y2="116" stroke="#0f172a" stroke-width="2.5"/>
    <line x1="62" y1="130" x2="78" y2="130" stroke="#0f172a" stroke-width="5"/>
    <text x="48" y="114" font-size="10" fill="#047857">+</text>
    ${resistorMarkup}
    ${diodeEl}
    <text x="16" y="128" font-size="11" fill="#0f172a" direction="ltr">${fmt(spec.voltageV)} V</text>
    <text x="330" y="156" text-anchor="middle" font-size="10" fill="#0f172a" direction="ltr">${spec.bulbPowerW !== undefined ? `${fmt(spec.bulbPowerW)} W` : ''}</text>
    <text x="200" y="216" text-anchor="middle" font-size="11" fill="#334155">${layoutLabel}</text>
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
  const r = 64;
  const angle = spec.centralAngleDeg;
  const sectorEl =
    angle !== undefined
      ? `<line x1="${cx}" y1="${cy}" x2="${(cx + r * Math.cos((-angle * Math.PI) / 180)).toFixed(1)}" y2="${(cy + r * Math.sin((-angle * Math.PI) / 180)).toFixed(1)}" stroke="#e11d48" stroke-width="2"/>
         <text x="${cx + 18}" y="${cy - 14}" font-size="11" fill="#e11d48" direction="ltr">${fmt(angle)}°</text>`
      : '';
  const orbitVectors =
    spec.orbitVelocity !== undefined
      ? `<circle cx="${cx + r}" cy="${cy}" r="6" fill="#0284c7"/>
         <line x1="${cx + r}" y1="${cy}" x2="${cx + r}" y2="${cy - 44}" stroke="#047857" stroke-width="2.5" marker-end="url(#arr-em)"/>
         <text x="${cx + r + 10}" y="${cy - 34}" font-size="10" font-weight="700" fill="#047857" direction="ltr">v=${fmt(spec.orbitVelocity)}</text>
         <line x1="${cx + r - 6}" y1="${cy}" x2="${cx + r - 40}" y2="${cy}" stroke="#e11d48" stroke-width="2.5" marker-end="url(#arr-rs)"/>
         <text x="${cx + r - 36}" y="${cy - 10}" font-size="10" font-weight="700" fill="#e11d48" direction="ltr">ac</text>`
      : `<line x1="${cx}" y1="${cy}" x2="${cx + r}" y2="${cy}" stroke="#0f172a" stroke-width="2"/>`;
  const body = `
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="#f0fdf4" stroke="#047857" stroke-width="2.5" ${spec.orbitVelocity !== undefined ? 'stroke-dasharray="5 4"' : ''}/>
    <circle cx="${cx}" cy="${cy}" r="4" fill="#0f172a"/>
    ${orbitVectors}
    ${sectorEl}
    <text x="${cx}" y="214" text-anchor="middle" font-size="11" fill="#0f172a" direction="ltr">r = ${fmt(spec.radius)} ${unit}</text>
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
    case 'projectile_motion':
      return renderProjectileMotion(spec);
    case 'free_body_forces':
      return renderFreeBodyForces(spec);
    case 'torque_lever':
      return renderTorqueLever(spec);
    case 'momentum_collision':
      return renderMomentumCollision(spec);
    case 'work_energy_scene':
      return renderWorkEnergyScene(spec);
    case 'fluid_bernoulli':
      return renderFluidBernoulli(spec);
    case 'double_slit_interference':
      return renderDoubleSlit(spec);
    case 'optics_ray_concept':
      return renderOpticsRayConcept(spec);
    case 'electric_field_charges':
      return renderElectricFieldCharges(spec);
    case 'capacitor_plates':
      return renderCapacitorPlates(spec);
    case 'magnetism_induction':
      return renderMagnetismInduction(spec);
    case 'transformer_ac':
      return renderTransformerAc(spec);
    case 'atom_photoelectric':
      return renderAtomPhotoelectric(spec);
    case 'nuclear_decay':
      return renderNuclearDecay(spec);
    case 'instrument_scale':
      return renderInstrumentScale(spec);
  }
}
