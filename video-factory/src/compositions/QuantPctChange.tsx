import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { FONT_ARABIC } from '../theme';

export const QUANT_PCT_CHANGE_FPS = 30;
export const QUANT_PCT_CHANGE_FRAMES = 1755; // 420 + 366 + 351 + 327 + 291

interface PillItem {
  label: string;
  value: string;
}

interface SceneCardProps {
  badge: string;
  title: string;
  pills?: PillItem[];
  expr?: string;
  suffixText?: string;
  note: string;
  accent: string;
  audioSrc: string;
}

const DecimalText: React.FC<{ value: string; color: string; size?: number }> = ({
  value,
  color,
  size = 56,
}) => {
  const normalized = value.replace('.', '٫');
  return (
    <span
      dir="ltr"
      style={{
        display: 'inline-block',
        direction: 'ltr',
        unicodeBidi: 'isolate',
        fontFamily: FONT_ARABIC,
        fontSize: size,
        fontWeight: 800,
        color,
        lineHeight: 1.25,
        whiteSpace: 'nowrap',
      }}
    >
      {normalized}
    </span>
  );
};

const SceneCard: React.FC<SceneCardProps> = ({
  badge,
  title,
  pills,
  expr,
  suffixText,
  note,
  accent,
  audioSrc,
}) => (
  <AbsoluteFill
    dir="rtl"
    style={{
      backgroundColor: '#F8FAFC',
      fontFamily: FONT_ARABIC,
      padding: '36px 64px 48px',
      justifyContent: 'space-between',
      boxSizing: 'border-box',
    }}
  >
    <Audio src={staticFile(audioSrc)} />

    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span
        style={{
          padding: '10px 24px',
          borderRadius: 999,
          backgroundColor: '#ECFDF5',
          border: `2px solid ${accent}`,
          color: '#065F46',
          fontSize: 28,
          fontWeight: 800,
        }}
      >
        {badge}
      </span>
      <span
        style={{
          padding: '10px 22px',
          borderRadius: 14,
          backgroundColor: '#FFFFFF',
          border: '1px solid #CBD5E1',
          color: '#0F172A',
          fontSize: 26,
          fontWeight: 700,
        }}
      >
        منصة الصفوة
      </span>
    </div>

    <div
      style={{
        backgroundColor: '#FFFFFF',
        borderRadius: 32,
        border: '1px solid #E2E8F0',
        padding: '36px 44px',
        textAlign: 'center',
        boxShadow: '0 18px 45px rgba(15, 23, 42, 0.06)',
        maxHeight: 740,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 22,
      }}
    >
      <div style={{ fontSize: 36, fontWeight: 800, color: '#0F172A', lineHeight: 1.35 }}>
        {title}
      </div>

      {pills && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 28,
            flexWrap: 'wrap',
          }}
        >
          {pills.map((p, idx) => (
            <div
              key={idx}
              style={{
                backgroundColor: '#F1F5F9',
                border: `2px solid ${accent}`,
                borderRadius: 20,
                padding: '16px 30px',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <span style={{ fontSize: 30, fontWeight: 700, color: '#0F172A' }}>{p.label}</span>
              <DecimalText value={p.value} color={accent} size={46} />
            </div>
          ))}
        </div>
      )}

      {expr && (
        <div
          dir="rtl"
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 18,
            flexWrap: 'wrap',
          }}
        >
          <DecimalText value={expr} color={accent} size={56} />
          {suffixText && (
            <span
              style={{
                fontSize: 40,
                fontWeight: 800,
                color: '#0F172A',
                lineHeight: 1.25,
              }}
            >
              {suffixText}
            </span>
          )}
        </div>
      )}

      <div style={{ fontSize: 30, fontWeight: 600, color: '#475569', lineHeight: 1.4 }}>
        {note}
      </div>
    </div>

    <div
      style={{
        textAlign: 'center',
        fontSize: 24,
        color: '#64748B',
        fontWeight: 600,
        lineHeight: 1.4,
      }}
    >
      القدرات الكمي • النسبة المئوية والتغير المتتابع
    </div>
  </AbsoluteFill>
);

export const QuantPctChange: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: '#F8FAFC' }}>
      <Sequence from={0} durationInFrames={420}>
        <SceneCard
          badge="الفخ"
          title="سلعة سعرها ٢٠٠ ريال: ارتفعت ٢٠٪ ثم انخفضت ٢٠٪"
          expr="٢٠٠ × ١٫٢ × ٠٫٨"
          note="الفخ الشائع: الظن أن السعر يرجع ٢٠٠ ريال"
          accent="#EF4444"
          audioSrc="audio/pct/scene1_ar.mp3"
        />
      </Sequence>

      <Sequence from={420} durationInFrames={366}>
        <SceneCard
          badge="الفكرة"
          title="حوّل كل تغيّر إلى معامل ضرب"
          pills={[
            { label: 'زيادة ٢٠٪ =', value: '١٫٢' },
            { label: 'نقص ٢٠٪ =', value: '٠٫٨' },
          ]}
          note="الأساس يتغير بعد الخطوة الأولى فلا نجمع النسب"
          accent="#0EA5E9"
          audioSrc="audio/pct/scene2_ar.mp3"
        />
      </Sequence>

      <Sequence from={786} durationInFrames={351}>
        <SceneCard
          badge="الحيلة"
          title="اضرب المعاملين مباشرة"
          expr="١٫٢ × ٠٫٨ = ٠٫٩٦"
          suffixText="نقص ٤٪"
          note="الناتج يمثل نقصاً صافياً قدره ٤٪"
          accent="#10B981"
          audioSrc="audio/pct/scene3_ar.mp3"
        />
      </Sequence>

      <Sequence from={1137} durationInFrames={327}>
        <SceneCard
          badge="أمثلة"
          title="قاعدة التغيّر المتساوي"
          expr="٢٠² ÷ ١٠٠"
          suffixText="= نقص ٤٪"
          note="زيادة ونقصان متساويان ينتهيان دائماً بنقصان"
          accent="#8B5CF6"
          audioSrc="audio/pct/scene4_ar.mp3"
        />
      </Sequence>

      <Sequence from={1464} durationInFrames={291}>
        <SceneCard
          badge="اختبر نفسك"
          title="احسب السعر النهائي"
          expr="٢٠٠ × ٠٫٩٦ = ١٩٢"
          suffixText="ريالاً"
          note="السعر النهائي ١٩٢ ريالاً"
          accent="#059669"
          audioSrc="audio/pct/scene5_ar.mp3"
        />
      </Sequence>
    </AbsoluteFill>
  );
};
