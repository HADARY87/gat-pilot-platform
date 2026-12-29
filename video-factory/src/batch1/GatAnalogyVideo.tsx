import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { CaptionCue, ThemePalette, VideoShell } from './shared';
import gatCues from './captions/04-gat-analogy.json';

export const GAT_ANALOGY_DURATION_S = 144.504;

const THEME: ThemePalette = {
  bgDark: '#1b072e',
  bgMid: '#4c1d95',
  accent: '#c084fc',
  accentSoft: '#f472b6',
  accentGlow: 'rgba(244, 114, 182, 0.55)',
  text: '#fdf4ff',
  muted: '#f5d0fe',
  cardBg: 'rgba(30, 10, 52, 0.8)',
  cardBorder: 'rgba(244, 114, 182, 0.42)',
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

const PairCard: React.FC<{ a: string; b: string; relation: string; accepted?: boolean; pulse?: number }> = ({
  a,
  b,
  relation,
  accepted,
  pulse = 0,
}) => (
  <div
    style={{
      padding: '24px 30px',
      borderRadius: 22,
      border: `2px solid ${accepted === undefined ? THEME.accent : accepted ? '#4ade80' : '#f87171'}`,
      background: accepted === undefined ? 'rgba(192,132,252,0.16)' : accepted ? 'rgba(74,222,128,0.16)' : 'rgba(248,113,113,0.14)',
      textAlign: 'center',
      transform: `translateY(${pulse}px)`,
      flex: 1,
    }}
  >
    <div style={{ fontSize: 38, fontWeight: 900 }}>{a} ← {b}</div>
    <div style={{ fontSize: 24, color: accepted === false ? '#fca5a5' : THEME.muted, marginTop: 10 }}>
      {accepted === true ? '✓ ' : accepted === false ? '✗ ' : ''}{relation}
    </div>
  </div>
);

export const GatAnalogyVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const isVertical = height > width;
  const bob = Math.sin(t * 2.5) * 6;

  let sceneLabel = '1/6 • علاقة مكان العمل';
  let content: React.ReactNode = null;

  if (t < 31) {
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div style={{ fontSize: 34, fontWeight: 900, textAlign: 'center', color: THEME.accentSoft }}>
          العلاقة تفتح الباب — اسأل: ما العلاقة المضبوطة؟
        </div>
        <div style={{ display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 20 }}>
          <PairCard a="طبيب" b="مستشفى" relation="مكان عمل" pulse={bob} />
          <PairCard a="معلم" b="جامعة" relation="مكان عمل" accepted={true} pulse={-bob} />
          <PairCard a="طبيب" b="مريض" relation="مقدم خدمة ومستفيد" accepted={false} pulse={bob} />
        </div>
      </div>
    );
  } else if (t >= 31 && t < 50) {
    sceneLabel = '2/6 • شيء ومكان حفظه';
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 20 }}>
        <PairCard a="كتاب" b="مكتبة" relation="شيء ومكان حفظه" pulse={bob} />
        <PairCard a="قلم" b="مقلمة" relation="شيء ومكان حفظه" accepted={true} pulse={-bob} />
        <PairCard a="مكتبة" b="أمين" relation="مكان وشخص (مستبعد)" accepted={false} pulse={bob} />
      </div>
    );
  } else if (t >= 50 && t < 68) {
    sceneLabel = '3/6 • جزء وكل';
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 20 }}>
        <PairCard a="صفحة" b="كتاب" relation="جزء من كل" pulse={bob} />
        <PairCard a="غصن" b="شجرة" relation="جزء من كل" accepted={true} pulse={-bob} />
        <PairCard a="ورق" b="كتابة" relation="مادة وفعل (مستبعد)" accepted={false} pulse={bob} />
      </div>
    );
  } else if (t >= 68 && t < 88) {
    sceneLabel = '4/6 • فخ الأداة والوظيفة مقابل السبب والنتيجة';
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 24 }}>
        <PairCard a="مفتاح" b="يفتح" relation="أداة ووظيفتها" pulse={bob} />
        <PairCard a="مطر" b="زرع" relation="سبب ونتيجة" pulse={-bob} />
      </div>
    );
  } else if (t >= 88 && t < 119) {
    sceneLabel = '5/6 • أشهر العلاقات + التضاد + الخطوات';
    const items = ['مكان', 'جزء وكل', 'أداة ووظيفة', 'سبب ونتيجة', 'صفة وموصوف'];
    const active = Math.floor((t - 88) / 3.5) % 5;
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 24, alignItems: 'center' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'center' }}>
          {items.map((it, i) => (
            <div key={i} style={{ padding: '16px 28px', borderRadius: 999, fontSize: 30, fontWeight: 800, background: i === active ? THEME.accentSoft : 'rgba(255,255,255,0.08)', color: i === active ? '#1b072e' : '#fff' }}>
              {it}
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 20, width: '100%' }}>
          <PairCard a="حار" b="بارد" relation="تضاد" pulse={bob} />
          <PairCard a="ليل" b="نهار" relation="تضاد" accepted={true} pulse={-bob} />
        </div>
      </div>
    );
  } else {
    sceneLabel = '6/6 • اختبر نفسك + الخلاصة';
    const reveal = t >= 129;
    content = (
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 22, textAlign: 'center' }}>
        <div style={{ fontSize: 36, fontWeight: 900, color: THEME.accentSoft }}>اختبر نفسك: عطش ← ماء</div>
        <div style={{ display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 20 }}>
          <PairCard a="جوع" b="طعام" relation="حاجة يزيلها" accepted={reveal ? true : undefined} pulse={bob} />
          <PairCard a="نوم" b="فراش" relation="فعل ومكانه" accepted={reveal ? false : undefined} pulse={-bob} />
        </div>
        <div style={{ fontSize: 28, color: THEME.muted }}>الخلاصة: الجملة المضبوطة أولًا • والترتيب نفسه دائمًا</div>
      </div>
    );
  }

  return (
    <VideoShell
      audioFile="batch1/04-gat-analogy.mp3"
      subject="قدرات لفظي"
      title="التناظر اللفظي"
      sceneLabel={sceneLabel}
      cues={gatCues as CaptionCue[]}
      theme={THEME}
    >
      {content}
    </VideoShell>
  );
};
