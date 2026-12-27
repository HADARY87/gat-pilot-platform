import type {
  AtomPhotoelectricSpec,
  CapacitorPlatesSpec,
  DoubleSlitSpec,
  ElectricFieldChargesSpec,
  FluidBernoulliSpec,
  FreeBodyForcesSpec,
  InstrumentScaleSpec,
  MagnetismInductionSpec,
  MomentumCollisionSpec,
  NuclearDecaySpec,
  OpticsRayConceptSpec,
  ProjectileMotionSpec,
  TorqueLeverSpec,
  TransformerAcSpec,
  WorkEnergySceneSpec,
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

export const SVG_ARROW_DEFS = `<defs>
  <marker id="arr-em" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#047857"/></marker>
  <marker id="arr-rs" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#e11d48"/></marker>
  <marker id="arr-sk" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#0284c7"/></marker>
  <marker id="arr-sl" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#334155"/></marker>
  <marker id="arr-vi" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed"/></marker>
</defs>`;

function wrapPhysicsSvg(title: string | undefined, body: string, width = 400, height = 240): string {
  const safeTitle = title ? escapeXml(title) : '';
  const titleEl = safeTitle
    ? `<text x="${width / 2}" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">${safeTitle}</text>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" style="max-width:${width}px;height:auto;font-family:sans-serif;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px" role="img" aria-label="${safeTitle || 'diagram'}">${SVG_ARROW_DEFS}${titleEl}${body}</svg>`;
}

export function renderProjectileMotion(spec: ProjectileMotionSpec): string {
  const groundY = 186;
  const xStart = 58;
  const xEnd = 338;
  const xMid = (xStart + xEnd) / 2;
  const yApex = 62;
  const hasCliff = (spec.launchHeight ?? 0) > 0;

  const trajectory = hasCliff
    ? `<rect x="28" y="84" width="38" height="${groundY - 84}" fill="#e2e8f0" stroke="#64748b" stroke-width="1.5"/>
       <path d="M 66 84 Q 210 84 ${xEnd} ${groundY}" fill="none" stroke="#047857" stroke-width="2.5" stroke-dasharray="6 4"/>
       <circle cx="66" cy="84" r="5" fill="#047857"/>
       <line x1="66" y1="84" x2="128" y2="84" stroke="#0284c7" stroke-width="2.5" marker-end="url(#arr-sk)"/>
       <text x="136" y="80" font-size="11" font-weight="700" fill="#0284c7" direction="ltr">vx = ${fmt(spec.vx)} ${escapeXml(spec.unitSpeed ?? 'm/s')}</text>`
    : `<path d="M ${xStart} ${groundY} Q ${xMid} ${yApex - 44} ${xEnd} ${groundY}" fill="none" stroke="#047857" stroke-width="2.5" stroke-dasharray="6 4"/>
       <circle cx="${xStart}" cy="${groundY}" r="5" fill="#047857"/>
       <circle cx="${xEnd}" cy="${groundY}" r="4.5" fill="#e11d48"/>
       <line x1="${xStart}" y1="${groundY}" x2="${xStart + 52}" y2="${groundY - 46}" stroke="#0284c7" stroke-width="2.5" marker-end="url(#arr-sk)"/>
       <text x="${xStart + 22}" y="${groundY - 62}" text-anchor="start" font-size="11" font-weight="700" fill="#0284c7" direction="ltr">vx = ${fmt(spec.vx)} ${escapeXml(spec.unitSpeed ?? 'm/s')}</text>
       ${spec.markApex ? `<circle cx="${xMid}" cy="${yApex + 16}" r="4" fill="#d97706"/><text x="${xMid}" y="${yApex + 4}" text-anchor="middle" font-size="10" fill="#b45309">أقصى ارتفاع</text>` : ''}`;

  const body = `
    <line x1="24" y1="${groundY}" x2="376" y2="${groundY}" stroke="#334155" stroke-width="2"/>
    ${trajectory}
    <line x1="${xStart}" y1="204" x2="${xEnd}" y2="204" stroke="#334155" stroke-width="1.5" marker-start="url(#arr-sl)" marker-end="url(#arr-sl)"/>
    <text x="${xMid}" y="222" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">R = ?   |   t = ${fmt(spec.flightTime)} ${escapeXml(spec.unitTime ?? 's')}</text>
  `;
  return wrapPhysicsSvg(spec.title, body);
}

export function renderFreeBodyForces(spec: FreeBodyForcesSpec): string {
  if (spec.mode === 'spring') {
    const wallX = 54;
    const y = 128;
    const springEnd = 216;
    const coils = 7;
    const dx = (springEnd - wallX - 24) / (coils * 2);
    const pts: string[] = [`${wallX},${y}`, `${wallX + 12},${y}`];
    for (let i = 0; i < coils * 2; i += 1) {
      const px = wallX + 12 + (i + 0.5) * dx;
      const py = i % 2 === 0 ? y - 14 : y + 14;
      pts.push(`${px.toFixed(1)},${py}`);
    }
    pts.push(`${springEnd - 12},${y}`, `${springEnd},${y}`);

    const body = `
      <rect x="${wallX - 12}" y="76" width="12" height="104" fill="#cbd5e1" stroke="#334155" stroke-width="2"/>
      <line x1="${wallX}" y1="168" x2="364" y2="168" stroke="#64748b" stroke-width="1.5"/>
      <polyline fill="none" stroke="#0284c7" stroke-width="2.5" points="${pts.join(' ')}"/>
      <rect x="${springEnd}" y="${y - 24}" width="60" height="48" rx="6" fill="#ecfdf5" stroke="#047857" stroke-width="2.5"/>
      <text x="${springEnd + 30}" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#065f46">الكتلة</text>
      <line x1="${springEnd + 60}" y1="${y}" x2="${springEnd + 116}" y2="${y}" stroke="#e11d48" stroke-width="2.5" marker-end="url(#arr-rs)"/>
      <text x="${springEnd + 88}" y="${y - 10}" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c" direction="ltr">F = ?</text>
      <text x="134" y="96" text-anchor="middle" font-size="11" font-weight="700" fill="#0369a1" direction="ltr">k = ${fmt(spec.springK ?? 20)} N/m</text>
      <line x1="${springEnd}" y1="186" x2="${springEnd + 64}" y2="186" stroke="#334155" stroke-width="1.5" marker-start="url(#arr-sl)" marker-end="url(#arr-sl)"/>
      <text x="${springEnd + 32}" y="206" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">x = ${fmt(spec.springX ?? 0.2)} m</text>
    `;
    return wrapPhysicsSvg(spec.title, body);
  }

  if (spec.mode === 'incline') {
    const body = `
      <line x1="48" y1="182" x2="352" y2="182" stroke="#334155" stroke-width="2"/>
      <rect x="166" y="132" width="68" height="50" rx="6" fill="#ecfdf5" stroke="#047857" stroke-width="2.5"/>
      <text x="200" y="161" text-anchor="middle" font-size="11" font-weight="700" fill="#065f46" direction="ltr">µk=${fmt(spec.frictionCoeff ?? 0.2)}</text>
      <line x1="200" y1="132" x2="200" y2="66" stroke="#0284c7" stroke-width="2.5" marker-end="url(#arr-sk)"/>
      <text x="210" y="76" font-size="11" font-weight="700" fill="#0284c7" direction="ltr">FN = ${fmt(spec.normalForceN ?? 50)} N</text>
      <line x1="200" y1="182" x2="200" y2="218" stroke="#64748b" stroke-width="2" marker-end="url(#arr-sl)"/>
      <text x="212" y="216" font-size="10" fill="#475569" direction="ltr">Fg</text>
      <line x1="234" y1="157" x2="322" y2="157" stroke="#047857" stroke-width="2.5" marker-end="url(#arr-em)"/>
      <text x="284" y="146" text-anchor="middle" font-size="11" fill="#047857">اتجاه الحركة</text>
      <line x1="166" y1="157" x2="88" y2="157" stroke="#e11d48" stroke-width="2.5" marker-end="url(#arr-rs)"/>
      <text x="122" y="146" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c" direction="ltr">fk = ?</text>
    `;
    return wrapPhysicsSvg(spec.title, body);
  }

  // Horizontal Newton 2nd law FBD
  const body = `
    <line x1="42" y1="178" x2="358" y2="178" stroke="#334155" stroke-width="2"/>
    <rect x="164" y="122" width="72" height="56" rx="6" fill="#ecfdf5" stroke="#047857" stroke-width="2.5"/>
    <text x="200" y="154" text-anchor="middle" font-size="12" font-weight="700" fill="#065f46" direction="ltr">m = ${fmt(spec.massKg ?? 4)} kg</text>
    <line x1="200" y1="122" x2="200" y2="72" stroke="#64748b" stroke-width="2" marker-end="url(#arr-sl)"/>
    <text x="210" y="82" font-size="10" fill="#475569" direction="ltr">FN</text>
    <line x1="200" y1="178" x2="200" y2="216" stroke="#64748b" stroke-width="2" marker-end="url(#arr-sl)"/>
    <text x="210" y="214" font-size="10" fill="#475569" direction="ltr">Fg</text>
    <line x1="236" y1="150" x2="334" y2="150" stroke="#e11d48" stroke-width="3" marker-end="url(#arr-rs)"/>
    <text x="288" y="138" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c" direction="ltr">F = ?</text>
    <line x1="252" y1="98" x2="320" y2="98" stroke="#0284c7" stroke-width="2" stroke-dasharray="4 3" marker-end="url(#arr-sk)"/>
    <text x="286" y="88" text-anchor="middle" font-size="11" font-weight="700" fill="#0284c7" direction="ltr">a = ${fmt(spec.accelMs2 ?? 3)} m/s²</text>
  `;
  return wrapPhysicsSvg(spec.title, body);
}

export function renderTorqueLever(spec: TorqueLeverSpec): string {
  const body = `
    <polygon points="84,142 66,184 102,184" fill="#cbd5e1" stroke="#334155" stroke-width="2"/>
    <circle cx="84" cy="140" r="5" fill="#0f172a"/>
    <text x="84" y="202" text-anchor="middle" font-size="10" fill="#334155">محور الدوران</text>
    <rect x="80" y="132" width="234" height="14" rx="4" fill="#ecfdf5" stroke="#047857" stroke-width="2"/>
    <line x1="84" y1="112" x2="306" y2="112" stroke="#334155" stroke-width="1.5" marker-start="url(#arr-sl)" marker-end="url(#arr-sl)"/>
    <text x="195" y="102" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">L = ${fmt(spec.armLengthM)} m</text>
    <line x1="306" y1="146" x2="306" y2="210" stroke="#e11d48" stroke-width="3" marker-end="url(#arr-rs)"/>
    <rect x="292" y="146" width="14" height="14" fill="none" stroke="#0f172a" stroke-width="1.5"/>
    <text x="306" y="226" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c" direction="ltr">F = ${fmt(spec.forceN)} N</text>
    <path d="M 116 168 A 28 28 0 0 1 94 118" fill="none" stroke="#0284c7" stroke-width="2" marker-end="url(#arr-sk)"/>
    <text x="150" y="176" font-size="11" font-weight="700" fill="#0284c7" direction="ltr">τ = ?</text>
  `;
  return wrapPhysicsSvg(spec.title, body);
}

export function renderMomentumCollision(spec: MomentumCollisionSpec): string {
  if (spec.mode === 'impulse_force') {
    const body = `
      <rect x="48" y="72" width="16" height="114" fill="#cbd5e1" stroke="#334155" stroke-width="2"/>
      <line x1="48" y1="186" x2="352" y2="186" stroke="#334155" stroke-width="2"/>
      <circle cx="152" cy="144" r="30" fill="#e0f2fe" stroke="#0284c7" stroke-width="2.5"/>
      <text x="152" y="148" text-anchor="middle" font-size="11" font-weight="700" fill="#0369a1">الجسم</text>
      <line x1="184" y1="144" x2="296" y2="144" stroke="#e11d48" stroke-width="3" marker-end="url(#arr-rs)"/>
      <text x="242" y="132" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c" direction="ltr">F = ${fmt(spec.forceN ?? 20)} N</text>
      <text x="200" y="214" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">Δt = ${fmt(spec.deltaTS ?? 2)} s   |   J = ?</text>
    `;
    return wrapPhysicsSvg(spec.title, body);
  }

  const body = `
    <line x1="36" y1="176" x2="364" y2="176" stroke="#334155" stroke-width="2"/>
    <rect x="92" y="114" width="90" height="50" rx="8" fill="#ecfdf5" stroke="#047857" stroke-width="2.5"/>
    <circle cx="114" cy="170" r="8" fill="#475569"/>
    <circle cx="160" cy="170" r="8" fill="#475569"/>
    <text x="137" y="144" text-anchor="middle" font-size="12" font-weight="700" fill="#065f46" direction="ltr">m = ${fmt(spec.massKg ?? 4)} kg</text>
    <line x1="188" y1="138" x2="310" y2="138" stroke="#0284c7" stroke-width="3" marker-end="url(#arr-sk)"/>
    <text x="250" y="126" text-anchor="middle" font-size="11" font-weight="700" fill="#0284c7" direction="ltr">v = ${fmt(spec.velocityMs ?? 5)} m/s</text>
    <text x="200" y="212" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">p = ?</text>
  `;
  return wrapPhysicsSvg(spec.title, body);
}

export function renderWorkEnergyScene(spec: WorkEnergySceneSpec): string {
  if (spec.mode === 'work_displacement') {
    const body = `
      <line x1="36" y1="168" x2="364" y2="168" stroke="#334155" stroke-width="2"/>
      <rect x="64" y="118" width="54" height="50" rx="6" fill="#ecfdf5" stroke="#047857" stroke-width="2.5"/>
      <text x="91" y="147" text-anchor="middle" font-size="11" font-weight="700" fill="#065f46">A</text>
      <rect x="278" y="118" width="54" height="50" rx="6" fill="#f0fdf4" stroke="#047857" stroke-width="2" stroke-dasharray="5 3"/>
      <text x="305" y="147" text-anchor="middle" font-size="11" font-weight="700" fill="#047857">B</text>
      <line x1="118" y1="143" x2="220" y2="143" stroke="#e11d48" stroke-width="3" marker-end="url(#arr-rs)"/>
      <text x="170" y="130" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c" direction="ltr">F = ${fmt(spec.forceN ?? 20)} N</text>
      <line x1="91" y1="190" x2="305" y2="190" stroke="#334155" stroke-width="1.5" marker-start="url(#arr-sl)" marker-end="url(#arr-sl)"/>
      <text x="200" y="212" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">d = ${fmt(spec.distanceM ?? 5)} m   |   W = ?</text>
    `;
    return wrapPhysicsSvg(spec.title, body);
  }

  // Kinetic energy scene with motion + scale bars of givens
  const body = `
    <line x1="36" y1="164" x2="364" y2="164" stroke="#334155" stroke-width="2"/>
    <rect x="78" y="108" width="84" height="56" rx="8" fill="#fef3c7" stroke="#d97706" stroke-width="2.5"/>
    <text x="120" y="140" text-anchor="middle" font-size="12" font-weight="700" fill="#92400e" direction="ltr">m = ${fmt(spec.massKg ?? 4)} kg</text>
    <line x1="168" y1="136" x2="300" y2="136" stroke="#047857" stroke-width="3" marker-end="url(#arr-em)"/>
    <text x="234" y="122" text-anchor="middle" font-size="11" font-weight="700" fill="#047857" direction="ltr">v = ${fmt(spec.velocityMs ?? 6)} m/s</text>
    <text x="200" y="206" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">KE = ?</text>
  `;
  return wrapPhysicsSvg(spec.title, body);
}

export function renderFluidBernoulli(spec: FluidBernoulliSpec): string {
  if (spec.mode === 'venturi') {
    const body = `
      <path d="M 38 74 L 160 74 Q 192 74 214 102 L 362 102 L 362 154 L 214 154 Q 192 182 160 182 L 38 182 Z" fill="#e0f2fe" stroke="#0284c7" stroke-width="2.5"/>
      <line x1="60" y1="128" x2="122" y2="128" stroke="#047857" stroke-width="2.5" marker-end="url(#arr-em)"/>
      <text x="94" y="114" text-anchor="middle" font-size="11" font-weight="700" fill="#047857" direction="ltr">v₁ = ${fmt(spec.velocity1Ms ?? 2)} m/s</text>
      <text x="94" y="166" text-anchor="middle" font-size="10" fill="#0f172a" direction="ltr">A₁ = ${fmt(spec.area1Cm2 ?? 8)} cm²</text>
      <line x1="238" y1="128" x2="338" y2="128" stroke="#e11d48" stroke-width="3" marker-end="url(#arr-rs)"/>
      <text x="288" y="92" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c" direction="ltr">v₂ = ?</text>
      <text x="288" y="172" text-anchor="middle" font-size="10" fill="#0f172a" direction="ltr">A₂ = ${fmt(spec.area2Cm2 ?? 2)} cm²</text>
      <text x="94" y="64" text-anchor="middle" font-size="10" fill="#0369a1">ضغط أعلى</text>
      <text x="288" y="64" text-anchor="middle" font-size="10" fill="#be123c">ضغط أقل</text>
    `;
    return wrapPhysicsSvg(spec.title, body);
  }

  // Static hydraulic piston pressure
  const body = `
    <rect x="122" y="106" width="156" height="86" rx="4" fill="#e0f2fe" stroke="#0284c7" stroke-width="2.5"/>
    <rect x="122" y="94" width="156" height="16" rx="2" fill="#94a3b8" stroke="#334155" stroke-width="2"/>
    <line x1="200" y1="42" x2="200" y2="90" stroke="#e11d48" stroke-width="3" marker-end="url(#arr-rs)"/>
    <text x="212" y="66" font-size="11" font-weight="700" fill="#be123c" direction="ltr">F = ${fmt(spec.forceN ?? 100)} N</text>
    <text x="200" y="148" text-anchor="middle" font-size="11" font-weight="700" fill="#0369a1" direction="ltr">A = ${fmt(spec.areaM2 ?? 2)} m²</text>
    <text x="200" y="216" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">P = ?</text>
  `;
  return wrapPhysicsSvg(spec.title, body);
}

export function renderDoubleSlit(spec: DoubleSlitSpec): string {
  const body = `
    <line x1="48" y1="74" x2="48" y2="182" stroke="#0284c7" stroke-width="1.8"/>
    <line x1="68" y1="74" x2="68" y2="182" stroke="#0284c7" stroke-width="1.8"/>
    <line x1="88" y1="74" x2="88" y2="182" stroke="#0284c7" stroke-width="1.8"/>
    <rect x="124" y="54" width="10" height="44" fill="#0f172a"/>
    <rect x="124" y="114" width="10" height="28" fill="#0f172a"/>
    <rect x="124" y="158" width="10" height="44" fill="#0f172a"/>
    <text x="114" y="109" text-anchor="end" font-size="10" fill="#0f172a" direction="ltr">S₁</text>
    <text x="114" y="154" text-anchor="end" font-size="10" fill="#0f172a" direction="ltr">S₂</text>
    <path d="M 134 106 Q 210 106 286 128" fill="none" stroke="#047857" stroke-width="1.8" stroke-dasharray="4 3"/>
    <path d="M 134 150 Q 210 150 286 128" fill="none" stroke="#047857" stroke-width="1.8" stroke-dasharray="4 3"/>
    <line x1="290" y1="54" x2="290" y2="202" stroke="#334155" stroke-width="3"/>
    <rect x="294" y="116" width="28" height="24" rx="4" fill="#047857"/>
    <rect x="294" y="84" width="18" height="14" rx="3" fill="#34d399"/>
    <rect x="294" y="158" width="18" height="14" rx="3" fill="#34d399"/>
    <rect x="294" y="60" width="11" height="10" rx="2" fill="#a7f3d0"/>
    <rect x="294" y="186" width="11" height="10" rx="2" fill="#a7f3d0"/>
    <text x="328" y="132" font-size="10" font-weight="700" fill="#065f46" direction="ltr">m=0</text>
    <text x="318" y="94" font-size="10" fill="#047857" direction="ltr">m=+1</text>
    <text x="318" y="168" font-size="10" fill="#047857" direction="ltr">m=-1</text>
    <text x="200" y="222" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">λ = ${fmt(spec.wavelengthNm)} nm   |   m = ${fmt(spec.orderM)}   |   ΔL = ?</text>
  `;
  return wrapPhysicsSvg(spec.title, body);
}

export function renderOpticsRayConcept(spec: OpticsRayConceptSpec): string {
  if (spec.mode === 'refraction_snell') {
    const body = `
      <rect x="36" y="128" width="328" height="72" fill="#e0f2fe" fill-opacity="0.7"/>
      <line x1="36" y1="128" x2="364" y2="128" stroke="#0284c7" stroke-width="2"/>
      <line x1="200" y1="52" x2="200" y2="202" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 4"/>
      <line x1="112" y1="62" x2="200" y2="128" stroke="#047857" stroke-width="2.5" marker-end="url(#arr-em)"/>
      <line x1="200" y1="128" x2="246" y2="196" stroke="#e11d48" stroke-width="2.5" marker-end="url(#arr-rs)"/>
      <text x="74" y="88" font-size="11" font-weight="700" fill="#047857">الفراغ</text>
      <text x="74" y="106" font-size="11" fill="#0f172a" direction="ltr">c = ${fmt(spec.cRel ?? 15)}</text>
      <text x="74" y="156" font-size="11" font-weight="700" fill="#0369a1">الوسط</text>
      <text x="74" y="174" font-size="11" fill="#0f172a" direction="ltr">v = ${fmt(spec.vRel ?? 10)}</text>
      <text x="296" y="170" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c" direction="ltr">n = ?</text>
    `;
    return wrapPhysicsSvg(spec.title, body);
  }

  // Inverse square illumination cone
  const body = `
    <circle cx="62" cy="128" r="14" fill="#fef08a" stroke="#d97706" stroke-width="2.5"/>
    <line x1="76" y1="120" x2="328" y2="68" stroke="#d97706" stroke-width="1.5" stroke-dasharray="4 3"/>
    <line x1="76" y1="136" x2="328" y2="188" stroke="#d97706" stroke-width="1.5" stroke-dasharray="4 3"/>
    <rect x="170" y="100" width="12" height="56" rx="2" fill="#047857"/>
    <rect x="316" y="68" width="14" height="120" rx="2" fill="#94a3b8"/>
    <text x="176" y="176" text-anchor="middle" font-size="11" font-weight="700" fill="#065f46" direction="ltr">E₁ = ${fmt(spec.initialLux ?? 36)} lux</text>
    <text x="176" y="92" text-anchor="middle" font-size="10" fill="#334155" direction="ltr">r</text>
    <text x="323" y="60" text-anchor="middle" font-size="10" fill="#334155" direction="ltr">${fmt(spec.distFactor ?? 2)}r</text>
    <text x="323" y="206" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c" direction="ltr">E₂ = ?</text>
  `;
  return wrapPhysicsSvg(spec.title, body);
}

export function renderElectricFieldCharges(spec: ElectricFieldChargesSpec): string {
  const body = `
    <circle cx="118" cy="124" r="36" fill="none" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4 4"/>
    <circle cx="282" cy="124" r="36" fill="none" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4 4"/>
    <circle cx="118" cy="124" r="18" fill="#fee2e2" stroke="#e11d48" stroke-width="2.5"/>
    <text x="118" y="129" text-anchor="middle" font-size="13" font-weight="700" fill="#be123c" direction="ltr">+q₁</text>
    <circle cx="282" cy="124" r="18" fill="#fee2e2" stroke="#e11d48" stroke-width="2.5"/>
    <text x="282" y="129" text-anchor="middle" font-size="13" font-weight="700" fill="#be123c" direction="ltr">+q₂</text>
    <line x1="94" y1="124" x2="54" y2="124" stroke="#e11d48" stroke-width="2.5" marker-end="url(#arr-rs)"/>
    <line x1="306" y1="124" x2="346" y2="124" stroke="#e11d48" stroke-width="2.5" marker-end="url(#arr-rs)"/>
    <line x1="140" y1="124" x2="260" y2="124" stroke="#334155" stroke-width="1.5" marker-start="url(#arr-sl)" marker-end="url(#arr-sl)"/>
    <text x="200" y="114" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">d → ${fmt(spec.distScale)}d</text>
    <text x="200" y="206" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">F₁ = ${fmt(spec.initialForceN)} N   |   F₂ = ?</text>
  `;
  return wrapPhysicsSvg(spec.title, body);
}

export function renderCapacitorPlates(spec: CapacitorPlatesSpec): string {
  const body = `
    <rect x="148" y="66" width="104" height="104" fill="#f1f5f9"/>
    <rect x="140" y="62" width="10" height="112" rx="2" fill="#e11d48"/>
    <rect x="250" y="62" width="10" height="112" rx="2" fill="#0284c7"/>
    <text x="126" y="88" font-size="12" font-weight="700" fill="#be123c">+</text>
    <text x="126" y="122" font-size="12" font-weight="700" fill="#be123c">+</text>
    <text x="126" y="156" font-size="12" font-weight="700" fill="#be123c">+</text>
    <text x="268" y="88" font-size="13" font-weight="700" fill="#0369a1">−</text>
    <text x="268" y="122" font-size="13" font-weight="700" fill="#0369a1">−</text>
    <text x="268" y="156" font-size="13" font-weight="700" fill="#0369a1">−</text>
    <line x1="164" y1="90" x2="234" y2="90" stroke="#047857" stroke-width="1.8" marker-end="url(#arr-em)"/>
    <line x1="164" y1="118" x2="234" y2="118" stroke="#047857" stroke-width="1.8" marker-end="url(#arr-em)"/>
    <line x1="164" y1="146" x2="234" y2="146" stroke="#047857" stroke-width="1.8" marker-end="url(#arr-em)"/>
    <text x="200" y="54" text-anchor="middle" font-size="11" font-weight="700" fill="#065f46" direction="ltr">E</text>
    <line x1="68" y1="118" x2="140" y2="118" stroke="#334155" stroke-width="2"/>
    <line x1="260" y1="118" x2="332" y2="118" stroke="#334155" stroke-width="2"/>
    <text x="200" y="206" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">C = ${fmt(spec.capacitanceUf)} µF   |   V = ${fmt(spec.voltageV)} V   |   q = ?</text>
  `;
  return wrapPhysicsSvg(spec.title, body);
}

export function renderMagnetismInduction(spec: MagnetismInductionSpec): string {
  const crosses: string[] = [];
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const cx = 86 + col * 58;
      const cy = 72 + row * 46;
      crosses.push(`<text x="${cx}" y="${cy}" text-anchor="middle" font-size="13" fill="#94a3b8">×</text>`);
    }
  }

  if (spec.mode === 'induction_rod') {
    const body = `
      <rect x="52" y="48" width="296" height="140" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
      ${crosses.join('')}
      <line x1="76" y1="74" x2="318" y2="74" stroke="#334155" stroke-width="2.5"/>
      <line x1="76" y1="164" x2="318" y2="164" stroke="#334155" stroke-width="2.5"/>
      <line x1="76" y1="74" x2="76" y2="164" stroke="#334155" stroke-width="2.5"/>
      <line x1="216" y1="66" x2="216" y2="172" stroke="#047857" stroke-width="5"/>
      <line x1="224" y1="119" x2="296" y2="119" stroke="#0284c7" stroke-width="3" marker-end="url(#arr-sk)"/>
      <text x="262" y="108" text-anchor="middle" font-size="11" font-weight="700" fill="#0284c7" direction="ltr">v = ${fmt(spec.velocityMs ?? 4)} m/s</text>
      <text x="200" y="212" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">B = ${fmt(spec.fieldT)} T  |  L = ${fmt(spec.lengthM)} m  |  ε = ?</text>
    `;
    return wrapPhysicsSvg(spec.title, body);
  }

  // Current-carrying wire in B field
  const body = `
    <rect x="52" y="48" width="296" height="140" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
    ${crosses.join('')}
    <line x1="72" y1="126" x2="328" y2="126" stroke="#047857" stroke-width="4" marker-end="url(#arr-em)"/>
    <text x="276" y="144" text-anchor="middle" font-size="11" font-weight="700" fill="#065f46" direction="ltr">I = ${fmt(spec.currentA ?? 3)} A</text>
    <line x1="200" y1="124" x2="200" y2="64" stroke="#e11d48" stroke-width="3" marker-end="url(#arr-rs)"/>
    <text x="212" y="80" font-size="11" font-weight="700" fill="#be123c" direction="ltr">F = ?</text>
    <text x="200" y="212" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">B = ${fmt(spec.fieldT)} T  |  L = ${fmt(spec.lengthM)} m</text>
  `;
  return wrapPhysicsSvg(spec.title, body);
}

export function renderTransformerAc(spec: TransformerAcSpec): string {
  const secTurns = Math.min(8, Math.max(3, Math.round(spec.turnsRatio * 2)));
  const primCoils = [0, 1, 2].map(
    (i) => `<ellipse cx="128" cy="${94 + i * 24}" rx="18" ry="8" fill="none" stroke="#047857" stroke-width="2.5"/>`
  );
  const secCoils = Array.from({ length: secTurns }, (_, i) => {
    const y = 78 + (i * 84) / Math.max(1, secTurns - 1);
    return `<ellipse cx="272" cy="${y.toFixed(1)}" rx="18" ry="7" fill="none" stroke="#0284c7" stroke-width="2.2"/>`;
  });
  const body = `
    <rect x="116" y="64" width="168" height="112" rx="8" fill="none" stroke="#64748b" stroke-width="14"/>
    <rect x="116" y="64" width="168" height="112" rx="8" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 4"/>
    ${primCoils.join('')}
    ${secCoils.join('')}
    <text x="64" y="114" text-anchor="middle" font-size="11" font-weight="700" fill="#065f46">الابتدائي</text>
    <text x="64" y="132" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">Vp = ${fmt(spec.primaryV)} V</text>
    <text x="336" y="114" text-anchor="middle" font-size="11" font-weight="700" fill="#0369a1">الثانوي</text>
    <text x="336" y="132" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c" direction="ltr">Vs = ?</text>
    <text x="200" y="212" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">Ns / Np = ${fmt(spec.turnsRatio)}</text>
  `;
  return wrapPhysicsSvg(spec.title, body);
}

export function renderAtomPhotoelectric(spec: AtomPhotoelectricSpec): string {
  if (spec.mode === 'photoelectric') {
    const body = `
      <rect x="176" y="62" width="22" height="116" rx="4" fill="#94a3b8" stroke="#334155" stroke-width="2"/>
      <text x="187" y="194" text-anchor="middle" font-size="10" fill="#334155">فلز</text>
      <path d="M 52 78 Q 72 64 92 78 T 132 78 T 168 92" fill="none" stroke="#7c3aed" stroke-width="2.5" marker-end="url(#arr-vi)"/>
      <text x="98" y="60" text-anchor="middle" font-size="11" font-weight="700" fill="#6d28d9" direction="ltr">f = ${fmt(spec.frequency ?? 5)}</text>
      <line x1="202" y1="106" x2="314" y2="76" stroke="#047857" stroke-width="2.5" marker-end="url(#arr-em)"/>
      <circle cx="322" cy="74" r="9" fill="#dcfce7" stroke="#047857" stroke-width="2"/>
      <text x="322" y="78" text-anchor="middle" font-size="10" font-weight="700" fill="#065f46" direction="ltr">e⁻</text>
      <text x="200" y="218" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">h = ${fmt(spec.hConst ?? 6)}   |   E = ?</text>
    `;
    return wrapPhysicsSvg(spec.title, body);
  }

  if (spec.mode === 'quantum_levels') {
    const qN = spec.quantumN ?? 3;
    const midLine =
      qN > 2
        ? `<line x1="78" y1="138" x2="322" y2="138" stroke="#64748b" stroke-width="2" stroke-dasharray="5 3"/>
           <text x="330" y="142" font-size="10" fill="#64748b" direction="ltr">n=2</text>`
        : '';
    const body = `
      <line x1="78" y1="176" x2="322" y2="176" stroke="#334155" stroke-width="2.5"/>
      <text x="330" y="180" font-size="10" fill="#334155" direction="ltr">n=1</text>
      ${midLine}
      <line x1="78" y1="78" x2="322" y2="78" stroke="#047857" stroke-width="3"/>
      <text x="330" y="82" font-size="11" font-weight="700" fill="#065f46" direction="ltr">n=${fmt(qN)}</text>
      <circle cx="200" cy="78" r="7" fill="#0284c7"/>
      <text x="200" y="212" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">E₀ = ${fmt(spec.unitE ?? 4)}   |   En = ?</text>
    `;
    return wrapPhysicsSvg(spec.title, body);
  }

  // Bohr energy transition
  const body = `
    <line x1="88" y1="74" x2="254" y2="74" stroke="#0284c7" stroke-width="3"/>
    <text x="80" y="78" text-anchor="end" font-size="11" font-weight="700" fill="#0369a1" direction="ltr">${fmt(spec.eHighEv ?? 12)} eV</text>
    <line x1="88" y1="168" x2="254" y2="168" stroke="#047857" stroke-width="3"/>
    <text x="80" y="172" text-anchor="end" font-size="11" font-weight="700" fill="#065f46" direction="ltr">${fmt(spec.eLowEv ?? 4)} eV</text>
    <circle cx="170" cy="74" r="6" fill="#0284c7"/>
    <line x1="170" y1="84" x2="170" y2="158" stroke="#e11d48" stroke-width="2.5" marker-end="url(#arr-rs)"/>
    <path d="M 192 122 Q 212 108 232 122 T 272 122 T 306 122" fill="none" stroke="#7c3aed" stroke-width="2.5" marker-end="url(#arr-vi)"/>
    <text x="342" y="126" text-anchor="middle" font-size="11" font-weight="700" fill="#6d28d9" direction="ltr">ΔE = ?</text>
    <text x="200" y="208" text-anchor="middle" font-size="11" fill="#334155">انبعاث فوتون عند هبوط الإلكترون</text>
  `;
  return wrapPhysicsSvg(spec.title, body);
}

export function renderNuclearDecay(spec: NuclearDecaySpec): string {
  if (spec.mode === 'reaction') {
    const body = `
      <circle cx="88" cy="126" r="34" fill="#fee2e2" stroke="#e11d48" stroke-width="2.5"/>
      <text x="88" y="122" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c">النواة الأم</text>
      <text x="88" y="140" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">A = ${fmt(spec.parentA ?? 226)}</text>
      <line x1="130" y1="126" x2="188" y2="126" stroke="#334155" stroke-width="2.5" marker-end="url(#arr-sl)"/>
      <circle cx="242" cy="126" r="28" fill="#ecfdf5" stroke="#047857" stroke-width="2.5"/>
      <text x="242" y="122" text-anchor="middle" font-size="10" font-weight="700" fill="#065f46">الناتجة</text>
      <text x="242" y="138" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">A' = ?</text>
      <text x="292" y="131" text-anchor="middle" font-size="16" font-weight="700" fill="#334155">+</text>
      <circle cx="338" cy="126" r="20" fill="#fef3c7" stroke="#d97706" stroke-width="2.5"/>
      <text x="338" y="130" text-anchor="middle" font-size="11" font-weight="700" fill="#92400e" direction="ltr">α (${fmt(spec.emittedA ?? 4)})</text>
    `;
    return wrapPhysicsSvg(spec.title, body);
  }

  if (spec.mode === 'baryon_quarks') {
    const body = `
      <circle cx="144" cy="124" r="48" fill="#f0fdf4" stroke="#047857" stroke-width="2.5" stroke-dasharray="5 3"/>
      <circle cx="126" cy="112" r="14" fill="#fee2e2" stroke="#e11d48" stroke-width="2"/>
      <text x="126" y="116" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c">q</text>
      <circle cx="162" cy="112" r="14" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
      <text x="162" y="116" text-anchor="middle" font-size="11" font-weight="700" fill="#0369a1">q</text>
      <circle cx="144" cy="144" r="14" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
      <text x="144" y="148" text-anchor="middle" font-size="11" font-weight="700" fill="#92400e">q</text>
      <text x="144" y="192" text-anchor="middle" font-size="10" fill="#065f46">باريون واحد = 3 كواركات</text>
      <rect x="226" y="92" width="136" height="64" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
      <text x="294" y="118" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">عدد الباريونات: ${fmt(spec.baryonCount ?? 4)}</text>
      <text x="294" y="142" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c">مجموع الكواركات = ؟</text>
    `;
    return wrapPhysicsSvg(spec.title, body);
  }

  if (spec.mode === 'relativity_mass') {
    const body = `
      <rect x="64" y="96" width="88" height="58" rx="8" fill="#ecfdf5" stroke="#047857" stroke-width="2.5"/>
      <text x="108" y="130" text-anchor="middle" font-size="12" font-weight="700" fill="#065f46" direction="ltr">m = ${fmt(spec.massKg ?? 3)} kg</text>
      <line x1="162" y1="125" x2="238" y2="125" stroke="#d97706" stroke-width="3" marker-end="url(#arr-sl)"/>
      <text x="200" y="112" text-anchor="middle" font-size="11" font-weight="700" fill="#b45309" direction="ltr">c² = ${fmt(spec.c2Factor ?? 9)}</text>
      <circle cx="304" cy="125" r="36" fill="#fef3c7" stroke="#d97706" stroke-width="2.5"/>
      <text x="304" y="129" text-anchor="middle" font-size="12" font-weight="700" fill="#92400e" direction="ltr">E₀ = ?</text>
    `;
    return wrapPhysicsSvg(spec.title, body);
  }

  // Exponential half-life curve (zero numeric giveaway at target half-life!)
  const x0 = 64;
  const y0 = 186;
  const w = 292;
  const h = 128;
  const pts: string[] = [];
  for (let i = 0; i <= 40; i += 1) {
    const t = (i / 40) * 3; // 0 to 3 half-lives
    const px = x0 + (t / 3) * w;
    const py = y0 - Math.pow(0.5, t) * h;
    pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
  }
  const x1 = x0 + w / 3;
  const x2 = x0 + (2 * w) / 3;
  const yHalf = y0 - h * 0.5;
  const yQuarter = y0 - h * 0.25;
  const body = `
    <line x1="${x0}" y1="${y0}" x2="${x0 + w + 12}" y2="${y0}" stroke="#334155" stroke-width="1.8"/>
    <line x1="${x0}" y1="${y0 - h - 10}" x2="${x0}" y2="${y0}" stroke="#334155" stroke-width="1.8"/>
    <polyline fill="none" stroke="#047857" stroke-width="2.8" points="${pts.join(' ')}"/>
    <line x1="${x1.toFixed(1)}" y1="${yHalf.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y0}" stroke="#94a3b8" stroke-dasharray="4 3"/>
    <line x1="${x2.toFixed(1)}" y1="${yQuarter.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y0}" stroke="#e11d48" stroke-dasharray="4 3"/>
    <circle cx="${x0}" cy="${y0 - h}" r="4" fill="#047857"/>
    <circle cx="${x2.toFixed(1)}" cy="${yQuarter.toFixed(1)}" r="5" fill="#e11d48"/>
    <text x="${x0 - 8}" y="${y0 - h + 4}" text-anchor="end" font-size="11" font-weight="700" fill="#0f172a" direction="ltr">${fmt(spec.initialMassG ?? 32)} g</text>
    <text x="${x2.toFixed(1)}" y="${(yQuarter - 10).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c">؟</text>
    <text x="${x1.toFixed(1)}" y="${y0 + 18}" text-anchor="middle" font-size="10" fill="#334155" direction="ltr">1 t½</text>
    <text x="${x2.toFixed(1)}" y="${y0 + 18}" text-anchor="middle" font-size="10" font-weight="700" fill="#be123c" direction="ltr">${fmt(spec.halfLives ?? 2)} t½</text>
    <text x="210" y="222" text-anchor="middle" font-size="11" fill="#334155">منحنى الاضمحلال الإشعاعي</text>
  `;
  return wrapPhysicsSvg(spec.title, body);
}

export function renderInstrumentScale(spec: InstrumentScaleSpec): string {
  if (spec.mode === 'thermometer') {
    const body = `
      <rect x="176" y="48" width="24" height="122" rx="12" fill="#f8fafc" stroke="#334155" stroke-width="2"/>
      <circle cx="188" cy="182" r="20" fill="#e11d48" stroke="#9f1239" stroke-width="2"/>
      <rect x="182" y="96" width="12" height="78" fill="#e11d48"/>
      <line x1="206" y1="142" x2="220" y2="142" stroke="#334155" stroke-width="1.5"/>
      <text x="226" y="146" font-size="10" fill="#475569" direction="ltr">0 °C = 273 K</text>
      <line x1="158" y1="96" x2="174" y2="96" stroke="#047857" stroke-width="2"/>
      <text x="150" y="100" text-anchor="end" font-size="12" font-weight="700" fill="#065f46" direction="ltr">${fmt(spec.value)} °C</text>
      <line x1="206" y1="96" x2="222" y2="96" stroke="#e11d48" stroke-width="2"/>
      <text x="228" y="100" font-size="12" font-weight="700" fill="#be123c" direction="ltr">? K</text>
    `;
    return wrapPhysicsSvg(spec.title, body);
  }

  if (spec.mode === 'gas_piston') {
    const body = `
      <rect x="44" y="68" width="114" height="114" rx="4" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
      <rect x="44" y="68" width="114" height="16" fill="#64748b"/>
      <text x="101" y="126" text-anchor="middle" font-size="11" font-weight="700" fill="#0369a1" direction="ltr">P₁ = ${fmt(spec.p1Atm ?? 2)} atm</text>
      <text x="101" y="146" text-anchor="middle" font-size="11" fill="#0f172a" direction="ltr">V₁ = ${fmt(spec.v1L ?? 8)} L</text>
      <line x1="168" y1="126" x2="224" y2="126" stroke="#334155" stroke-width="2.5" marker-end="url(#arr-sl)"/>
      <text x="196" y="114" text-anchor="middle" font-size="10" fill="#334155">T ثابتة</text>
      <rect x="236" y="116" width="114" height="66" rx="4" fill="#bae6fd" stroke="#0284c7" stroke-width="2"/>
      <rect x="236" y="100" width="114" height="16" fill="#475569"/>
      <text x="293" y="144" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c" direction="ltr">P₂ = ?</text>
      <text x="293" y="164" text-anchor="middle" font-size="11" fill="#0f172a" direction="ltr">V₂ = ${fmt(spec.v2L ?? 2)} L</text>
    `;
    return wrapPhysicsSvg(spec.title, body);
  }

  // Calibrated ruler / unit conversion scale
  const ticks: string[] = [];
  for (let i = 0; i <= 20; i += 1) {
    const x = 44 + i * 15.6;
    const h = i % 5 === 0 ? 18 : 10;
    ticks.push(`<line x1="${x.toFixed(1)}" y1="112" x2="${x.toFixed(1)}" y2="${112 + h}" stroke="#0f172a" stroke-width="${i % 5 === 0 ? 1.8 : 1}"/>`);
  }
  const body = `
    <rect x="36" y="112" width="328" height="44" rx="4" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/>
    ${ticks.join('')}
    <line x1="44" y1="88" x2="294" y2="88" stroke="#047857" stroke-width="2.5" marker-start="url(#arr-em)" marker-end="url(#arr-em)"/>
    <text x="169" y="76" text-anchor="middle" font-size="12" font-weight="700" fill="#065f46" direction="ltr">${fmt(spec.value)} ${escapeXml(spec.unitFrom ?? 'km')}</text>
    <text x="200" y="196" text-anchor="middle" font-size="12" font-weight="700" fill="#be123c" direction="ltr">= ? ${escapeXml(spec.unitTo ?? 'm')}</text>
  `;
  return wrapPhysicsSvg(spec.title, body);
}
