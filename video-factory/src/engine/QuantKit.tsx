import React from "react";
// عدة مشاهد الكمي: خامات وتدرجات وظلال وحركة، بمعيار الدوائر المعتمد
export interface QCtx { T: number; dt: number; idx: number; ph: number; bob: number; }
export const C = { blue:"#1D4ED8", sky:"#38BDF8", deep:"#1E3A8A", red:"#DC2626", green:"#059669", amber:"#F59E0B", violet:"#7C3AED", ink:"#0F172A" };
export const PALETTE = [C.sky, C.blue, C.violet, C.green, C.amber, "#EC4899"];
export const QDefs = () => (<defs>
  <linearGradient id="qWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#F8FAFC"/><stop offset="55%" stopColor="#DBEAFE"/><stop offset="100%" stopColor="#93C5FD"/></linearGradient>
  <linearGradient id="qBench" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FDE68A"/><stop offset="18%" stopColor="#D97706"/><stop offset="100%" stopColor="#78350F"/></linearGradient>
  <pattern id="qPeg" width="52" height="52" patternUnits="userSpaceOnUse"><circle cx="26" cy="26" r="5" fill="#1E3A8A" opacity="0.28"/><circle cx="24" cy="24" r="2" fill="#FFFFFF" opacity="0.7"/></pattern>
  <linearGradient id="qGround" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2563EB"/><stop offset="100%" stopColor="#1E3A8A"/></linearGradient>
  <linearGradient id="qMetal" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#F1F5F9"/><stop offset="50%" stopColor="#94A3B8"/><stop offset="100%" stopColor="#475569"/></linearGradient>
  <linearGradient id="qCopper" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FDBA74"/><stop offset="50%" stopColor="#EA580C"/><stop offset="100%" stopColor="#7C2D12"/></linearGradient>
  <linearGradient id="qGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95"/><stop offset="45%" stopColor="#E0F2FE" stopOpacity="0.35"/><stop offset="100%" stopColor="#38BDF8" stopOpacity="0.6"/></linearGradient>
  <linearGradient id="qWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FDE68A"/><stop offset="55%" stopColor="#D97706"/><stop offset="100%" stopColor="#92400E"/></linearGradient>
  <radialGradient id="qSun" cx="0.5" cy="0.5" r="0.5"><stop offset="0%" stopColor="#FEF9C3"/><stop offset="70%" stopColor="#FDE68A"/><stop offset="100%" stopColor="#F59E0B"/></radialGradient>
  <radialGradient id="qBall" cx="0.35" cy="0.3" r="0.85"><stop offset="0%" stopColor="#E0F2FE"/><stop offset="55%" stopColor="#38BDF8"/><stop offset="100%" stopColor="#0369A1"/></radialGradient>
  <filter id="qShadow" x="-25%" y="-25%" width="150%" height="150%"><feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#0C4A6E" floodOpacity="0.3"/></filter>
  <pattern id="qGrid" width="56" height="56" patternUnits="userSpaceOnUse"><path d="M56 0 H0 V56" fill="none" stroke="#FFFFFF" strokeWidth="2" opacity="0.35"/></pattern>
</defs>);
// خلفية طاولة عمل بمستوى الدوائر: جدار مثقب وخامات وعمق، بلا سماء ولا شمس ولا سحب عامة
export const Backdrop: React.FC<{ctx:QCtx}> = ({ctx}) => { const {T, idx} = ctx; const hues=["#BFDBFE","#DDD6FE","#FECACA","#E0E7FF","#FEF3C7","#BBF7D0"];
  return (<g><rect x={0} y={0} width={1008} height={620} fill="url(#qWall)"/>
  <rect x={0} y={0} width={1008} height={520} fill={hues[idx%6]} opacity={0.32}/>
  <rect x={0} y={0} width={1008} height={520} fill="url(#qPeg)"/>
  <rect x={0} y={0} width={1008} height={120} fill="#FFFFFF" opacity={0.35}/>
  <ellipse cx={504} cy={548} rx={470} ry={46} fill="#0C4A6E" opacity={0.22}/>
  <rect x={0} y={520} width={1008} height={100} fill="url(#qBench)"/>
  <rect x={0} y={520} width={1008} height={16} fill="#FFFFFF" opacity={0.45}/>
  {Array.from({length:9}).map((_,i)=><line key={i} x1={40+i*116} y1={552} x2={92+i*116} y2={552} stroke="#78350F" strokeWidth={5} strokeLinecap="round" opacity={0.55}/>)}
  <line x1={36} y1={520} x2={972} y2={520} stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.9}/>
  {Array.from({length:8}).map((_,i)=>{const p=((T*0.11+i/8)%1);return <circle key={i} cx={90+p*828} cy={582+Math.sin(p*11+T*3)*7} r={9} fill="url(#qBall)" stroke="#FFFFFF" strokeWidth={3}/>;})}
  </g>); };
export const Chip: React.FC<{x:number;y:number;label:string;color?:string;w?:number;ctx:QCtx;delay?:number}> = ({x,y,label,color=C.blue,w=460,ctx,delay=0.4}) => {
  const p=Math.max(0,Math.min(1,(ctx.dt-delay)/0.5)); if(p<=0) return null;
  const cx=Math.max(36+w/2,Math.min(1008-36-w/2,x)), cy=Math.max(72,Math.min(548,y));
  return (<g opacity={p} transform={`translate(0 ${(1-p)*14})`} filter="url(#qShadow)">
    <rect x={cx-w/2} y={cy-36} width={w} height={66} rx={18} fill="#FFFFFF" stroke={color} strokeWidth={5}/>
    <text x={cx} y={cy+11} textAnchor="middle" fontSize={label.length>18?27:33} fontWeight={900} fill={color}>{label}</text></g>); };
export const Arrow: React.FC<{x1:number;y1:number;x2:number;y2:number;color?:string;ctx:QCtx;delay?:number;w?:number}> = ({x1,y1,x2,y2,color=C.red,ctx,delay=0.6,w=13}) => {
  const p=Math.max(0,Math.min(1,(ctx.dt-delay)/1.1)); if(p<=0) return null;
  const ex=x1+(x2-x1)*p, ey=y1+(y2-y1)*p, ang=Math.atan2(y2-y1,x2-x1), hs=32;
  return (<g><line x1={x1} y1={y1} x2={ex} y2={ey} stroke={color} strokeWidth={w} strokeLinecap="round"/>
  {p>0.85&&<polygon points={`${ex},${ey} ${ex-hs*Math.cos(ang-0.42)},${ey-hs*Math.sin(ang-0.42)} ${ex-hs*Math.cos(ang+0.42)},${ey-hs*Math.sin(ang+0.42)}`} fill={color}/>}</g>); };
// علامة محطة: فخ خطأ/صواب، اختبار استفهام، خلاصة أشعة، خطوات أرقام
export const StationMark: React.FC<{ctx:QCtx}> = ({ctx}) => { const {idx,T,bob}=ctx;
  if(idx===2) return (<g filter="url(#qShadow)"><circle cx={128} cy={128+bob} r={52} fill="#FEF2F2" stroke={C.red} strokeWidth={7}/><path d="M104 104 L152 152 M152 104 L104 152" stroke={C.red} strokeWidth={13} strokeLinecap="round"/>
    <circle cx={884} cy={128-bob} r={52} fill="#ECFDF5" stroke={C.green} strokeWidth={7}/><path d="M856 130 L876 150 L914 106" fill="none" stroke={C.green} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round"/></g>);
  if(idx===4) return (<g filter="url(#qShadow)"><circle cx={504} cy={112+bob} r={56} fill="#FFFBEB" stroke={C.amber} strokeWidth={7}/><text x={504} y={134+bob} textAnchor="middle" fontSize={66} fontWeight={900} fill="#B45309">؟</text></g>);
  if(idx===5) return (<g>{Array.from({length:12}).map((_,i)=>{const a=(i/12)*Math.PI*2+T*0.25;return <line key={i} x1={504+Math.cos(a)*120} y1={300+Math.sin(a)*120} x2={504+Math.cos(a)*(165+Math.sin(T*3+i)*14)} y2={300+Math.sin(a)*(165+Math.sin(T*3+i)*14)} stroke={C.amber} strokeWidth={9} strokeLinecap="round" opacity={0.75}/>;})}</g>);
  if(idx===3) return (<g>{[0,1,2].map(i=><g key={i} filter="url(#qShadow)"><circle cx={180+i*324} cy={112+Math.sin(T*2.4+i)*7} r={42} fill={PALETTE[i+1]} stroke="#FFFFFF" strokeWidth={6}/><text x={180+i*324} y={128+Math.sin(T*2.4+i)*7} textAnchor="middle" fontSize={42} fontWeight={900} fill="#FFFFFF">{["١","٢","٣"][i]}</text></g>)}</g>);
  return null; };
export const Bar3D: React.FC<{x:number;h:number;color:string;label:string;ctx:QCtx;w?:number}> = ({x,h,color,label,ctx,w=112}) => {
  const hh=h*Math.min(1,ctx.dt/2.2); return (<g filter="url(#qShadow)">
  <polygon points={`${x},${520-hh} ${x+22},${498-hh} ${x+w+22},${498-hh} ${x+w},${520-hh}`} fill="#FFFFFF" opacity={0.55}/>
  <rect x={x} y={520-hh} width={w} height={hh} rx={14} fill={color} stroke="#FFFFFF" strokeWidth={4}/>
  <rect x={x+13} y={520-hh+12} width={24} height={Math.max(0,hh-24)} rx={11} fill="#FFFFFF" opacity={0.35}/>
  <text x={x+w/2} y={492-hh} textAnchor="middle" fontSize={35} fontWeight={900} fill={C.deep}>{label}</text></g>); };
export const Balance: React.FC<{tilt:number;left:string;right:string;ctx:QCtx;scale?:number}> = ({tilt,left,right,ctx,scale=1}) => (
  <g transform={`translate(504 310) scale(${scale}) translate(-504 -310)`} filter="url(#qShadow)">
    <polygon points="504,492 442,556 566,556" fill="url(#qMetal)" stroke="#475569" strokeWidth={4}/>
    <rect x={491} y={292} width={26} height={212} rx={11} fill="url(#qMetal)" stroke="#475569" strokeWidth={3}/>
    <g transform={`rotate(${tilt*Math.sin(ctx.T*1.5)} 504 292)`}>
      <line x1={202} y1={292} x2={806} y2={292} stroke="#334155" strokeWidth={15} strokeLinecap="round"/>
      <line x1={228} y1={292} x2={176} y2={398} stroke="#64748B" strokeWidth={5}/><line x1={228} y1={292} x2={280} y2={398} stroke="#64748B" strokeWidth={5}/>
      <line x1={780} y1={292} x2={728} y2={398} stroke="#64748B" strokeWidth={5}/><line x1={780} y1={292} x2={832} y2={398} stroke="#64748B" strokeWidth={5}/>
      <path d="M132 398 A98 62 0 0 0 324 398 Z" fill="url(#qCopper)" stroke="#7C2D12" strokeWidth={4}/>
      <path d="M684 398 A98 62 0 0 0 876 398 Z" fill="url(#qCopper)" stroke="#7C2D12" strokeWidth={4}/>
      <text x={228} y={390} textAnchor="middle" fontSize={46} fontWeight={900} fill={C.deep}>{left}</text>
      <text x={780} y={390} textAnchor="middle" fontSize={46} fontWeight={900} fill={C.deep}>{right}</text>
    </g><circle cx={504} cy={292} r={25} fill="url(#qSun)" stroke="#B45309" strokeWidth={5}/></g>);
export const Person: React.FC<{x:number;color:string;ctx:QCtx;flip?:boolean}> = ({x,color,ctx,flip}) => { const b=Math.sin(ctx.T*3+x)*5; return (
  <g transform={`translate(${x} ${b}) ${flip?"scale(-1 1)":""}`} filter="url(#qShadow)">
    <circle cx={0} cy={330} r={42} fill="#FDE68A" stroke="#B45309" strokeWidth={5}/>
    <path d="M-42 322 A42 42 0 0 1 42 322 L42 306 A42 30 0 0 0 -42 306 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={3}/>
    <rect x={-38} y={372} width={76} height={132} rx={28} fill={color} stroke="#FFFFFF" strokeWidth={4}/>
    <line x1={30} y1={398} x2={86} y2={356+Math.sin(ctx.T*4)*12} stroke={color} strokeWidth={20} strokeLinecap="round"/>
    <line x1={-30} y1={398} x2={-72} y2={452} stroke={color} strokeWidth={20} strokeLinecap="round"/></g>); };
