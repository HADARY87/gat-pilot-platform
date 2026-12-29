import React from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { CaptionCue, Ltr, ThemePalette, VideoShell } from './shared';
import mathCues from './captions/07-math-derivative.json';

export const MATH_DERIVATIVE_DURATION_S = 163.248;

const THEME: ThemePalette = {
  bgDark: '#031f17',
  bgMid: '#064e3b',
  accent: '#10b981',
  accentSoft: '#a3e635',
  accentGlow: 'rgba(163, 230, 53, 0.55)',
  text: '#f0fdf4',
  muted: '#bbf7d0',
  cardBg: 'rgba(4, 34, 25, 0.78)',
  cardBorder: 'rgba(163, 230, 53, 0.4)',
};

const cardStyle: React.CSSProperties = {
  background: THEME.cardBg,
  border: `2px solid ${THEME.cardBorder}`,
  borderRadius: 28,
  padding: '32px 38px',
  boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
  width: '100%',
  maxWidth: 1460,
};

const SpeedometerCurve: React.FC<{ t: number; isVertical: boolean }> = ({ t, isVertical }) => {
  const phase = (t * 0.55) % (Math.PI * 2);
  const px = 60 + ((Math.sin(phase) * 0.5 + 0.5) * 480);
  // Parabola peaking at x=300
  const norm = (px - 300) / 240;
  const py = 75 + norm * norm * 165;
  const slope = (-2 * norm * 165) / 240; // visual slope
  const angle = Math.atan(slope) * (180 / Math.PI);
  const speedVal = Math.max(-4, Math.min(4, -slope * 3.2));
  const needleDeg = speedVal * 26;

  return (
    <div style={{ ...cardStyle, display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 36, alignItems: 'center', justifyContent: 'space-around' }}>
      <div style={{ flex: 1.4, width: '100%' }}>
        <div style={{ fontSize: 32, fontWeight: 800, color: THEME.accentSoft, marginBottom: 14, textAlign: 'center' }}>
          المشتقة = عداد سرعة المنحنى عند كل نقطة
        </div>
        <svg viewBox="0 0 600 280" style={{ width: '100%', height: 'auto', overflow: 'visible' }}>
          <line x1="40" y1="250" x2="560" y2="250" stroke="#4ade8055" strokeWidth="3" />
          <line x1="300" y1="20" x2="300" y2="260" stroke="#4ade8044" strokeWidth="2" strokeDasharray="8 6" />
          <path
            d="M 60 240 Q 300 -90 540 240"
            fill="none"
            stroke={THEME.accent}
            strokeWidth="7"
            strokeLinecap="round"
          />
          {/* Peak marker */}
          <circle cx="300" cy="75" r="8" fill={THEME.accentSoft} />
          <text x="300" y="54" fill={THEME.accentSoft} fontSize="22" fontWeight="bold" textAnchor="middle">
            قمة: f&apos;(x) = 0
          </text>
          {/* Tangent line */}
          <g transform={`translate(${px}, ${py}) rotate(${angle})`}>
            <line x1="-90" y1="0" x2="90" y2="0" stroke="#fde047" strokeWidth="5" strokeLinecap="round" />
            <circle cx="0" cy="0" r="11" fill="#fde047" stroke="#031f17" strokeWidth="3" />
          </g>
        </svg>
      </div>

      {/* Live speedometer */}
      <div style={{ flex: 0.9, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <svg viewBox="0 0 260 175" style={{ width: isVertical ? 320 : 300, height: 'auto' }}>
          <path d="M 30 140 A 100 100 0 0 1 230 140" fill="none" stroke="#1e293b" strokeWidth="22" strokeLinecap="round" />
          <path d="M 30 140 A 100 100 0 0 1 130 40" fill="none" stroke="#f87171" strokeWidth="14" strokeLinecap="round" />
          <path d="M 130 40 A 100 100 0 0 1 230 140" fill="none" stroke="#a3e635" strokeWidth="14" strokeLinecap="round" />
          <g transform={`translate(130, 140) rotate(${needleDeg})`}>
            <line x1="0" y1="0" x2="0" y2="-84" stroke="#f8fafc" strokeWidth="7" strokeLinecap="round" />
            <circle cx="0" cy="0" r="13" fill={THEME.accentSoft} />
          </g>
        </svg>
        <div style={{ fontSize: 30, fontWeight: 900, color: '#fff', marginTop: 8 }}>
          ميل المماس: <Ltr style={{ color: THEME.accentSoft }}>{`f'(x) = ${speedVal.toFixed(1)}`}</Ltr>
        </div>
        <div style={{ fontSize: 22, color: THEME.muted, marginTop: 6 }}>
          {Math.abs(speedVal) < 0.35 ? 'سرعة صفرية عند القمة!' : speedVal > 0 ? 'موجب → الدالة تصعد' : 'سالب → الدالة تنزل'}
        </div>
      </div>
    </div>
  );
};

export const MathDerivativeVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const isVertical = height > width;

  let sceneLabel = '1/7 • الفكرة: عداد سرعة المنحنى';
  let content: React.ReactNode = <SpeedometerCurve t={t} isVertical={isVertical} />;

  if (t >= 21 && t < 44) {
    sceneLabel = '2/7 • قاعدة القوة خطوة بخطوة';
    const step = (t - 21) / 23;
    const bounce = Math.sin(t * 2.4) * 6;
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 28, alignItems: 'center' }}>
        <div style={{ fontSize: 36, fontWeight: 900, color: THEME.accentSoft }}>
          نزّل الأس • اضربه في المعامل • نقص الأس <Ltr>1</Ltr>
        </div>
        <div style={{ display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 28, width: '100%', justifyContent: 'center' }}>
          <div style={{ flex: 1, background: 'rgba(16,185,129,0.16)', border: `2px solid ${THEME.accent}`, borderRadius: 22, padding: 28, textAlign: 'center', transform: `translateY(${bounce}px)` }}>
            <div style={{ fontSize: 26, color: THEME.muted, marginBottom: 12 }}>مثال أساسي</div>
            <div style={{ fontSize: 52, fontWeight: 900 }}><Ltr>d/dx (x³) = 3x²</Ltr></div>
            <div style={{ fontSize: 24, color: THEME.accentSoft, marginTop: 12 }}>ومشتقة الثابت = <Ltr>0</Ltr></div>
          </div>
          <div style={{ flex: 1, background: 'rgba(163,230,53,0.16)', border: `2px solid ${THEME.accentSoft}`, borderRadius: 22, padding: 28, textAlign: 'center', opacity: interpolate(step, [0.25, 0.5], [0.35, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }), transform: `translateY(${-bounce}px)` }}>
            <div style={{ fontSize: 26, color: THEME.muted, marginBottom: 12 }}>حد بمعامل</div>
            <div style={{ fontSize: 52, fontWeight: 900 }}><Ltr>5x² → 5 × 2 x¹ = 10x</Ltr></div>
            <div style={{ fontSize: 24, color: '#fef08a', marginTop: 12 }}>الأس <Ltr>1</Ltr> يُكتب <Ltr>x</Ltr> فقط</div>
          </div>
        </div>
      </div>
    );
  } else if (t >= 44 && t < 62) {
    sceneLabel = '3/7 • إشارة المشتقة والحكم';
    const pulse = 1 + Math.sin(t * 3) * 0.04;
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 24, justifyContent: 'space-around' }}>
        {[
          { sign: "f'(x) > 0", label: 'الدالة تصعد ↑', color: '#4ade80' },
          { sign: "f'(x) < 0", label: 'الدالة تنزل ↓', color: '#f87171' },
          { sign: "f'(x) = 0", label: 'قمة / قاع / انعطاف', color: '#fde047' },
        ].map((item, i) => (
          <div key={i} style={{ flex: 1, borderRadius: 22, padding: 30, textAlign: 'center', border: `2px solid ${item.color}`, background: `${item.color}18`, transform: `scale(${Math.floor(t) % 3 === i ? pulse : 1})` }}>
            <div style={{ fontSize: 44, fontWeight: 900, color: item.color, marginBottom: 14 }}><Ltr>{item.sign}</Ltr></div>
            <div style={{ fontSize: 30, fontWeight: 800 }}>{item.label}</div>
          </div>
        ))}
      </div>
    );
  } else if (t >= 62 && t < 88) {
    sceneLabel = '4/7 • مثال تطبيقي: القاع عند x = 2';
    const move = ((t - 62) * 0.7) % 1;
    const xVal = 0.2 + move * 3.6;
    const yVal = xVal * xVal - 4 * xVal + 3;
    const sx = 80 + (xVal / 4) * 440;
    const sy = 190 - yVal * 32;
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 32, alignItems: 'center' }}>
        <div style={{ flex: 1.2, width: '100%' }}>
          <svg viewBox="0 0 600 280" style={{ width: '100%', height: 'auto' }}>
            <line x1="60" y1="190" x2="540" y2="190" stroke="#94a3b855" strokeWidth="2" />
            <path d="M 80 94 Q 300 350 520 94" fill="none" stroke={THEME.accentSoft} strokeWidth="6" />
            <circle cx="300" cy="222" r="9" fill="#fde047" />
            <text x="300" y="254" fill="#fde047" fontSize="22" fontWeight="bold" textAnchor="middle">قاع (2 , -1)</text>
            <circle cx={sx} cy={sy} r="11" fill="#38bdf8" stroke="#fff" strokeWidth="3" />
          </svg>
        </div>
        <div style={{ flex: 1, fontSize: 32, lineHeight: 1.8, fontWeight: 800 }}>
          <div><Ltr style={{ color: THEME.accentSoft }}>f(x) = x² - 4x + 3</Ltr></div>
          <div><Ltr>f&apos;(x) = 2x - 4 = 0 ⇒ x = 2</Ltr></div>
          <div style={{ color: '#f87171' }}>قبل <Ltr>2</Ltr>: سالبة (تنزل)</div>
          <div style={{ color: '#4ade80' }}>بعد <Ltr>2</Ltr>: موجبة (تصعد)</div>
          <div style={{ color: '#fde047' }}>إذن قاع وقيمته <Ltr>f(2) = -1</Ltr></div>
        </div>
      </div>
    );
  } else if (t >= 88 && t < 110) {
    sceneLabel = '5/7 • خطوات الحل المرتبة';
    const steps = ['1. حدد نوع الدالة (قوة / ضرب / تركيب)', '2. طبق قاعدة كل حد على حدة', '3. بسط الناتج واجمع المتشابه', '4. افحص إشارة المشتقة حول الصفر'];
    const active = Math.floor((t - 88) / 5.5) % 4;
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 18 }}>
        {steps.map((s, i) => (
          <div key={i} style={{ padding: '20px 28px', borderRadius: 20, fontSize: 32, fontWeight: 800, background: i === active ? `${THEME.accent}44` : 'rgba(255,255,255,0.06)', border: `2px solid ${i === active ? THEME.accentSoft : 'transparent'}`, transform: `translateX(${i === active ? -12 : 0}px)` }}>
            {s}
          </div>
        ))}
      </div>
    );
  } else if (t >= 110 && t < 136) {
    sceneLabel = '6/7 • الفخّان الشائعان';
    const glow = 0.65 + Math.sin(t * 4) * 0.35;
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 26 }}>
        <div style={{ flex: 1, padding: 28, borderRadius: 22, border: '2px solid #f87171', background: 'rgba(248,113,113,0.14)' }}>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#fca5a5', marginBottom: 12 }}>الفخ الأول: الضرب</div>
          <div style={{ fontSize: 30, fontWeight: 800 }}><Ltr>(u·v)&apos; = u·v&apos; + v·u&apos;</Ltr></div>
          <div style={{ fontSize: 24, color: THEME.muted, marginTop: 10 }}>ليست ضرب المشتقتين!</div>
        </div>
        <div style={{ flex: 1, padding: 28, borderRadius: 22, border: `2px solid ${THEME.accentSoft}`, background: 'rgba(163,230,53,0.14)', boxShadow: `0 0 ${24 * glow}px rgba(163,230,53,0.4)` }}>
          <div style={{ fontSize: 28, fontWeight: 900, color: THEME.accentSoft, marginBottom: 12 }}>الفخ الثاني: القوس المركب</div>
          <div style={{ fontSize: 32, fontWeight: 800 }}><Ltr>d/dx (x² + 1)³ = 3(x² + 1)² · 2x</Ltr></div>
          <div style={{ fontSize: 24, color: '#fde047', marginTop: 10 }}>لا تنسَ مشتقة الداخل <Ltr>2x</Ltr></div>
        </div>
      </div>
    );
  } else if (t >= 136) {
    sceneLabel = '7/7 • اختبر نفسك + الخلاصة';
    const reveal = t >= 145;
    content = (
      <div style={{ ...cardStyle, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ fontSize: 36, fontWeight: 900, color: THEME.accentSoft }}>اختبر نفسك الآن</div>
        <div style={{ fontSize: 50, fontWeight: 900 }}><Ltr>f(x) = 4x³ - 2x + 9</Ltr></div>
        <div style={{ fontSize: 48, fontWeight: 900, color: '#fde047', opacity: reveal ? 1 : 0.25, transform: `scale(${reveal ? 1 + Math.sin(t * 3) * 0.03 : 0.96})` }}>
          <Ltr>f&apos;(x) = 12x² - 2</Ltr>
        </div>
        <div style={{ fontSize: 28, color: THEME.muted }}>
          الخلاصة: نزّل الأس • اضرب • نقص <Ltr>1</Ltr> — المشتقة تقيس التغير اللحظي وميل المماس
        </div>
      </div>
    );
  }

  return (
    <VideoShell
      audioFile="batch1/07-math-derivative.mp3"
      subject="تحصيلي رياضيات"
      title="المشتقات وتطبيقاتها"
      sceneLabel={sceneLabel}
      cues={mathCues as CaptionCue[]}
      theme={THEME}
    >
      {content}
    </VideoShell>
  );
};
