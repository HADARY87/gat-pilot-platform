import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { CaptionCue, Ltr, ThemePalette, VideoShell } from './shared';
import bioCues from './captions/18-bio-dna.json';

export const BIO_DNA_DURATION_S = 159.48;

const THEME: ThemePalette = {
  bgDark: '#03201b',
  bgMid: '#065f46',
  accent: '#14b8a6',
  accentSoft: '#5eead4',
  accentGlow: 'rgba(94, 234, 212, 0.55)',
  text: '#f0fdfa',
  muted: '#99f6e4',
  cardBg: 'rgba(4, 34, 28, 0.8)',
  cardBorder: 'rgba(94, 234, 212, 0.42)',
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

const DnaHelix: React.FC<{ t: number }> = ({ t }) => {
  const pairs = [
    ['A', 'T'],
    ['G', 'C'],
    ['T', 'A'],
    ['C', 'G'],
    ['A', 'T'],
    ['G', 'C'],
  ];
  const unzip = 0.5 + 0.5 * Math.sin(t * 1.1);
  return (
    <svg viewBox="0 0 600 260" style={{ width: '100%', maxWidth: 820, height: 'auto' }}>
      {pairs.map(([left, right], i) => {
        const y = 34 + i * 38;
        const spread = unzip * Math.max(0, (i - 1) * 28);
        const wave = Math.sin(t * 2 + i * 0.6) * 8;
        const x1 = 230 - spread + wave;
        const x2 = 370 + spread - wave;
        return (
          <g key={i}>
            <line x1={x1} y1={y} x2={x2} y2={y} stroke={spread > 20 ? '#14b8a644' : '#5eead4'} strokeWidth="5" strokeDasharray={spread > 20 ? '6 6' : 'none'} />
            <circle cx={x1} cy={y} r="15" fill="#10b981" />
            <text x={x1} y={y + 6} fill="#fff" fontSize="17" fontWeight="bold" textAnchor="middle">{left}</text>
            <circle cx={x2} cy={y} r="15" fill="#0d9488" />
            <text x={x2} y={y + 6} fill="#fff" fontSize="17" fontWeight="bold" textAnchor="middle">{right}</text>
          </g>
        );
      })}
    </svg>
  );
};

export const BioDnaVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const isVertical = height > width;

  let sceneLabel = '1/6 • سحاب DNA ينفتح ويتضاعف';
  let content: React.ReactNode = (
    <div style={{ ...cardStyle, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 18, alignItems: 'center' }}>
      <div style={{ fontSize: 34, fontWeight: 900, color: THEME.accentSoft }}>
        سحاب يفتح وينسخ: <Ltr>A ↔ T</Ltr>  •  <Ltr>G ↔ C</Ltr>
      </div>
      <DnaHelix t={t} />
      <div style={{ fontSize: 26, color: THEME.muted }}>تضاعف شبه محافظ: نصف قديم + نصف جديد</div>
    </div>
  );

  if (t >= 34 && t < 68) {
    sceneLabel = '2/6 • النسخ والترجمة وصناعة البروتين';
    const shift = Math.sin(t * 2) * 8;
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 26, textAlign: 'center' }}>
        <div style={{ fontSize: 34, fontWeight: 900, color: THEME.accentSoft }}>
          النسخ في النواة (<Ltr>U</Ltr> بدل <Ltr>T</Ltr>) ← الترجمة على الريبوسوم
        </div>
        <div style={{ display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 22, justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ flex: 1, padding: 26, borderRadius: 20, border: `2px solid ${THEME.accent}`, transform: `translateY(${shift}px)` }}>
            <div style={{ fontSize: 26, color: THEME.muted }}>قالب DNA</div>
            <div style={{ fontSize: 44, fontWeight: 900 }}><Ltr>C - A - G</Ltr></div>
          </div>
          <div style={{ fontSize: 42, fontWeight: 900, color: THEME.accentSoft }}>⇒</div>
          <div style={{ flex: 1, padding: 26, borderRadius: 20, border: '2px solid #fde047', transform: `translateY(${-shift}px)` }}>
            <div style={{ fontSize: 26, color: '#fde047' }}>mRNA الناتج</div>
            <div style={{ fontSize: 44, fontWeight: 900 }}><Ltr>G - U - C</Ltr></div>
          </div>
        </div>
        <div style={{ fontSize: 26, color: THEME.muted }}>كل <Ltr>3</Ltr> قواعد = كودون يحدد حمضًا أمينيًا</div>
      </div>
    );
  } else if (t >= 68 && t < 96) {
    sceneLabel = '3/6 • مثال تضاعف ثانٍ + الفخان';
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 24 }}>
        <div style={{ flex: 1, padding: 28, borderRadius: 22, border: `2px solid ${THEME.accentSoft}`, background: 'rgba(20,184,166,0.16)', textAlign: 'center' }}>
          <div style={{ fontSize: 28, fontWeight: 900, color: THEME.accentSoft, marginBottom: 12 }}>مثال التضاعف</div>
          <div style={{ fontSize: 42, fontWeight: 900 }}><Ltr>ATG → TAC</Ltr></div>
        </div>
        <div style={{ flex: 1, padding: 28, borderRadius: 22, border: '2px solid #f87171', background: 'rgba(248,113,113,0.14)' }}>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#fca5a5', marginBottom: 10 }}>احذر الفخين!</div>
          <div style={{ fontSize: 26 }}>1. خلط <Ltr>T</Ltr> بـ <Ltr>U</Ltr> أو النسخ بالترجمة</div>
          <div style={{ fontSize: 26, marginTop: 8 }}>2. عكس اتجاه السؤال (القالب ↔ المكمل)</div>
        </div>
      </div>
    );
  } else if (t >= 96 && t < 124) {
    sceneLabel = '4/6 • خطوات الحل المرتبة';
    const steps = ['1. حدد نوع الجزيء (DNA أم mRNA)', '2. اكتب القواعد بالترتيب دون قلب', '3. قابل كل قاعدة (U في mRNA فقط)', '4. راجع الناتج قاعدة بقاعدة'];
    const active = Math.floor((t - 96) / 6.5) % 4;
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 18 }}>
        {steps.map((s, i) => (
          <div key={i} style={{ padding: '20px 28px', borderRadius: 20, fontSize: 32, fontWeight: 800, background: i === active ? `${THEME.accent}44` : 'rgba(255,255,255,0.06)', border: `2px solid ${i === active ? THEME.accentSoft : 'transparent'}`, transform: `translateX(${i === active ? -12 : 0}px)` }}>
            {s}
          </div>
        ))}
      </div>
    );
  } else if (t >= 124 && t < 138) {
    sceneLabel = '5/6 • أثر تغيير قاعدة واحدة';
    content = (
      <div style={{ ...cardStyle, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ fontSize: 34, fontWeight: 900, color: '#fde047' }}>تغيير قاعدة واحدة = قد يتغير كودون كامل!</div>
        <div style={{ fontSize: 48, fontWeight: 900 }}><Ltr>A G T</Ltr> → <Ltr style={{ color: '#f87171' }}>A C T</Ltr></div>
        <div style={{ fontSize: 28, color: THEME.muted }}>ضبط المقابلة يحمي تسلسل الأحماض الأمينية</div>
      </div>
    );
  } else {
    sceneLabel = '6/6 • اختبر نفسك + الخلاصة';
    const reveal = t >= 146;
    content = (
      <div style={{ ...cardStyle, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ fontSize: 36, fontWeight: 900, color: THEME.accentSoft }}>اختبر نفسك: قالب <Ltr>AGT</Ltr></div>
        <div style={{ fontSize: 40, fontWeight: 900, opacity: reveal ? 1 : 0.3 }}>
          تضاعف DNA: <Ltr style={{ color: THEME.accentSoft }}>TCA</Ltr>
        </div>
        <div style={{ fontSize: 40, fontWeight: 900, opacity: reveal ? 1 : 0.3 }}>
          نسخ mRNA: <Ltr style={{ color: '#fde047' }}>UCA</Ltr>
        </div>
        <div style={{ fontSize: 28, color: THEME.muted }}>الخلاصة: المقابلة ثابتة • اليوراسيل في الناقل • اتجاه السؤال نصف الحل</div>
      </div>
    );
  }

  return (
    <VideoShell
      audioFile="batch1/18-bio-dna.mp3"
      subject="تحصيلي أحياء"
      title="تضاعف الحمض النووي والبروتين"
      sceneLabel={sceneLabel}
      cues={bioCues as CaptionCue[]}
      theme={THEME}
    >
      {content}
    </VideoShell>
  );
};
