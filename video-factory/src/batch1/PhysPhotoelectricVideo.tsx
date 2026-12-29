import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { CaptionCue, Ltr, ThemePalette, VideoShell } from './shared';
import physCues from './captions/12-phys-photoelectric.json';

export const PHYS_PHOTOELECTRIC_DURATION_S = 163.704;

const THEME: ThemePalette = {
  bgDark: '#060c1f',
  bgMid: '#0f294d',
  accent: '#06b6d4',
  accentSoft: '#38bdf8',
  accentGlow: 'rgba(56, 189, 248, 0.55)',
  text: '#f0f9ff',
  muted: '#bae6fd',
  cardBg: 'rgba(9, 22, 46, 0.8)',
  cardBorder: 'rgba(56, 189, 248, 0.42)',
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

export const PhysPhotoelectricVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const isVertical = height > width;

  let sceneLabel = '1/6 • فوتون أحمر يرتد وبنفسجي يحرر';
  let content: React.ReactNode = null;

  if (t < 42) {
    const p1 = (t * 0.8) % 1;
    const redX = p1 < 0.5 ? 60 + p1 * 2 * 220 : 280 - (p1 - 0.5) * 2 * 180;
    const violetX = 60 + p1 * 240;
    const elecX = p1 > 0.45 ? 310 + (p1 - 0.45) * 320 : 310;
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 22, alignItems: 'center' }}>
        <div style={{ fontSize: 34, fontWeight: 900, color: THEME.accentSoft }}>
          باب لا يفتحه إلا مفتاح طاقة كافٍ: <Ltr>E = φ + KE_max</Ltr>
        </div>
        <svg viewBox="0 0 600 260" style={{ width: '100%', maxWidth: 820, height: 'auto' }}>
          {/* Metal plate */}
          <rect x="280" y="30" width="28" height="200" rx="6" fill="#334155" stroke={THEME.accent} strokeWidth="3" />
          <text x="294" y="252" fill="#bae6fd" fontSize="18" textAnchor="middle">سطح معدن</text>
          {/* Red photon bounces */}
          <circle cx={redX} cy="85" r="14" fill="#ef4444" />
          <text x="140" y="55" fill="#fca5a5" fontSize="20" fontWeight="bold" textAnchor="middle">ضوء أحمر (أقل من العتبة)</text>
          {/* Violet photon ejects electron */}
          <circle cx={Math.min(violetX, 280)} cy="175" r="14" fill="#a855f7" />
          <text x="140" y="218" fill="#d8b4fe" fontSize="20" fontWeight="bold" textAnchor="middle">ضوء بنفسجي (يحرر إلكترونًا)</text>
          <circle cx={elecX} cy="175" r="10" fill="#38bdf8" opacity={p1 > 0.45 ? 1 : 0.25} />
          <text x="455" y="150" fill="#38bdf8" fontSize="20" fontWeight="bold" textAnchor="middle">e⁻ منبعث</text>
        </svg>
      </div>
    );
  } else if (t >= 42 && t < 84) {
    sceneLabel = '2/6 • مثال بالأرقام: دالة الشغل φ = 2 eV';
    const cases = [
      { e: '1.5 eV', out: 'لا انبعاث (0)', color: '#f87171', note: 'أقل من العتبة' },
      { e: '3.0 eV', out: 'KE_max = 1 eV', color: '#38bdf8', note: '3 - 2 = 1' },
      { e: '4.0 eV', out: 'KE_max = 2 eV', color: '#a3e635', note: '4 - 2 = 2' },
    ];
    const active = Math.floor((t - 42) / 10) % 3;
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ fontSize: 34, fontWeight: 900, textAlign: 'center', color: THEME.accentSoft }}>
          دالة الشغل <Ltr>φ = 2 eV</Ltr> — قارن طاقة الفوتون بالعتبة
        </div>
        <div style={{ display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 22 }}>
          {cases.map((c, i) => (
            <div key={i} style={{ flex: 1, borderRadius: 22, padding: 28, textAlign: 'center', border: `2px solid ${c.color}`, background: i === active ? `${c.color}28` : 'rgba(255,255,255,0.05)', transform: `scale(${i === active ? 1.04 : 0.98})` }}>
              <div style={{ fontSize: 40, fontWeight: 900 }}><Ltr>{c.e}</Ltr></div>
              <div style={{ fontSize: 32, fontWeight: 800, color: c.color, margin: '12px 0' }}><Ltr>{c.out}</Ltr></div>
              <div style={{ fontSize: 24, color: THEME.muted }}><Ltr>{c.note}</Ltr></div>
            </div>
          ))}
        </div>
      </div>
    );
  } else if (t >= 84 && t < 105) {
    sceneLabel = '3/6 • مضاعفة الشدة فوق العتبة';
    const shift = (t * 90) % 240;
    content = (
      <div style={{ ...cardStyle, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ fontSize: 34, fontWeight: 900, color: THEME.accentSoft }}>
          الشدة ↑ 2× ⇒ عدد الإلكترونات والتيار ↑ 2× (نفس <Ltr>KE_max</Ltr>)
        </div>
        <svg viewBox="0 0 600 180" style={{ width: '100%', maxWidth: 820, height: 'auto' }}>
          {[40, 80, 120, 155].map((y, i) => (
            <g key={i}>
              <circle cx={60 + ((shift + i * 50) % 480)} cy={y} r="10" fill="#38bdf8" />
              <line x1={30 + ((shift + i * 50) % 480)} y1={y} x2={55 + ((shift + i * 50) % 480)} y2={y} stroke="#38bdf888" strokeWidth="4" />
            </g>
          ))}
        </svg>
        <div style={{ fontSize: 26, color: THEME.muted }}>طاقة كل إلكترون ثابتة لأن التردد ثابت</div>
      </div>
    );
  } else if (t >= 105 && t < 128) {
    sceneLabel = '4/6 • خطوات الحل المرتبة';
    const steps = ['1. قارن طاقة الفوتون أو تردده بالعتبة', '2. اطرح دالة الشغل لحساب KE_max', '3. اسأل عن الشدة فقط عند العدد أو التيار', '4. انتبه للوحدات (غالبًا eV)'];
    const active = Math.floor((t - 105) / 5.5) % 4;
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 18 }}>
        {steps.map((s, i) => (
          <div key={i} style={{ padding: '20px 28px', borderRadius: 20, fontSize: 32, fontWeight: 800, background: i === active ? `${THEME.accent}44` : 'rgba(255,255,255,0.06)', border: `2px solid ${i === active ? THEME.accentSoft : 'transparent'}`, transform: `translateX(${i === active ? -12 : 0}px)` }}>
            {s}
          </div>
        ))}
      </div>
    );
  } else if (t >= 128 && t < 146) {
    sceneLabel = '5/6 • الفخّان الشائعان';
    const pulse = 1 + Math.sin(t * 4) * 0.03;
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 26 }}>
        <div style={{ flex: 1, padding: 28, borderRadius: 22, border: '2px solid #f87171', background: 'rgba(248,113,113,0.14)', transform: `scale(${pulse})` }}>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#fca5a5', marginBottom: 12 }}>الفخ الأول: خلط الشدة بالتردد</div>
          <div style={{ fontSize: 26 }}>التردد ← طاقة الفوتون وعتبة الانبعاث</div>
          <div style={{ fontSize: 26, marginTop: 8 }}>الشدة ← عدد الفوتونات والتيار</div>
        </div>
        <div style={{ flex: 1, padding: 28, borderRadius: 22, border: `2px solid ${THEME.accentSoft}`, background: 'rgba(56,189,248,0.14)' }}>
          <div style={{ fontSize: 28, fontWeight: 900, color: THEME.accentSoft, marginBottom: 12 }}>الفخ الثاني: تجميع الطاقة</div>
          <div style={{ fontSize: 26 }}>الانبعاث فوري متى تجاوز الفوتون العتبة!</div>
        </div>
      </div>
    );
  } else {
    sceneLabel = '6/6 • اختبر نفسك + الخلاصة';
    const reveal = t >= 153;
    content = (
      <div style={{ ...cardStyle, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div style={{ fontSize: 36, fontWeight: 900, color: THEME.accentSoft }}>اختبر نفسك الآن</div>
        <div style={{ fontSize: 42, fontWeight: 900 }}><Ltr>φ = 2.5 eV</Ltr>  |  <Ltr>E = 2.0 eV</Ltr></div>
        <div style={{ fontSize: 44, fontWeight: 900, color: '#f87171', opacity: reveal ? 1 : 0.25 }}>
          لا ينبعث إلكترون — الفوتون دون العتبة!
        </div>
        <div style={{ fontSize: 28, color: THEME.muted }}>
          الخلاصة: التردد يقرر هل يخرج الإلكترون وكم طاقته • الشدة تقرر كم عدد الخارجين
        </div>
      </div>
    );
  }

  return (
    <VideoShell
      audioFile="batch1/12-phys-photoelectric.mp3"
      subject="تحصيلي فيزياء"
      title="الظاهرة الكهروضوئية"
      sceneLabel={sceneLabel}
      cues={physCues as CaptionCue[]}
      theme={THEME}
    >
      {content}
    </VideoShell>
  );
};
