import React from 'react';
import { useNavigate } from 'react-router-dom';

interface TrackItem {
  id: 'gat' | 'step' | 'tahsili';
  code: string;
  titleAr: string;
  titleEn: string;
  summary: string;
  targetPath: string;
  comingSoon?: boolean;
}

const TRACKS: TrackItem[] = [
  {
    id: 'gat',
    code: '٠١',
    titleAr: 'القدرات',
    titleEn: 'GAT',
    summary: 'تدريب كمي ولفظي، محاكاة اختبارات، ودفتر أخطاء يرفع سرعتك ودقتك.',
    targetPath: '/practice?track=gat',
  },
  {
    id: 'step',
    code: '٠٢',
    titleAr: 'ستيب',
    titleEn: 'STEP',
    summary: 'فهم المقروء، القواعد، والاستماع بأسلوب عملي يثبّت الدرجة.',
    targetPath: '/practice?track=step',
  },
  {
    id: 'tahsili',
    code: '٠٣',
    titleAr: 'التحصيلي',
    titleEn: 'Tahsili',
    summary: 'تأسيس المقررات العلمية خطوة بخطوة وفق أحدث المعايير.',
    targetPath: '/practice?track=tahsili',
    comingSoon: true,
  },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <main
      dir="rtl"
      style={{
        minHeight: '100vh',
        background:
          'radial-gradient(circle at 85% 10%, rgba(16, 185, 129, 0.22), transparent 40%), radial-gradient(circle at 12% 75%, rgba(217, 119, 6, 0.16), transparent 45%), #071412',
        color: '#F8FAFC',
        padding: '28px 20px 64px',
        fontFamily: 'inherit',
      }}
    >
      <div style={{ maxWidth: 1240, margin: '0 auto' }}>
        {/* Minimal Brand Bar */}
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            padding: '14px 22px',
            borderRadius: 20,
            border: '1px solid rgba(255,255,255,0.12)',
            backgroundColor: 'rgba(13, 31, 28, 0.72)',
            backdropFilter: 'blur(12px)',
            marginBottom: 24,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span
              style={{
                width: 12,
                height: 12,
                borderRadius: 999,
                backgroundColor: '#F59E0B',
                boxShadow: '0 0 16px #F59E0B',
              }}
            />
            <span style={{ fontSize: 22, fontWeight: 900, letterSpacing: '-0.02em' }}>
              منصّة الصفوة
            </span>
            <span
              dir="ltr"
              style={{
                unicodeBidi: 'isolate',
                fontSize: 12,
                fontWeight: 800,
                color: '#A7F3D0',
                backgroundColor: 'rgba(16, 185, 129, 0.14)',
                border: '1px solid rgba(167, 243, 208, 0.25)',
                padding: '4px 10px',
                borderRadius: 999,
              }}
            >
              Al-Safwa
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate('/diagnostic')}
            style={{
              backgroundColor: 'transparent',
              color: '#FDE68A',
              border: '1px solid rgba(253, 230, 138, 0.35)',
              padding: '9px 16px',
              borderRadius: 12,
              fontSize: 13,
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            تشخيص فوري مجاني
          </button>
        </header>

        {/* Cinematic Hero */}
        <section
          style={{
            position: 'relative',
            borderRadius: 32,
            overflow: 'hidden',
            border: '1px solid rgba(255,255,255,0.14)',
            minHeight: 500,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            backgroundColor: '#0C1E1B',
            boxShadow: '0 30px 90px rgba(0, 0, 0, 0.45)',
            marginBottom: 32,
          }}
        >
          <div
            style={{
              padding: '44px 38px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: 20,
              zIndex: 2,
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignSelf: 'flex-start',
                gap: 8,
                padding: '6px 14px',
                borderRadius: 999,
                backgroundColor: 'rgba(245, 158, 11, 0.14)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                color: '#FCD34D',
                fontSize: 13,
                fontWeight: 800,
              }}
            >
              <span>منظومة قياس مركّزة</span>
              <span>•</span>
              <span>بلا تشتيت</span>
            </div>

            <h1
              style={{
                fontSize: 'clamp(28px, 3.4vw, 44px)',
                fontWeight: 900,
                lineHeight: 1.12,
                margin: 0,
                color: '#FFFFFF',
              }}
            >لا تحتاج ساعات أطول من السهر؛ تحتاج منصة ترتّب قدراتك، تعمّق تحصيلك، وتصقل لغتك</h1>

            <p
              style={{
                fontSize: 18,
                lineHeight: 1.75,
                color: '#CBD5E1',
                margin: 0,
                maxWidth: 540,
              }}
            >
              محاكاة اختبارات واقعية، رادار للسرعة والدقة، ودفتر أخطاء ذكي يحوّل ساعات المذاكرة إلى درجة ثابتة.
            </p>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', paddingTop: 6 }}>
              <a
                href="#tracks"
                style={{
                  background: 'linear-gradient(135deg, #10B981, #059669)',
                  color: '#052E24',
                  padding: '14px 28px',
                  borderRadius: 16,
                  fontWeight: 900,
                  fontSize: 15,
                  textDecoration: 'none',
                  boxShadow: '0 12px 30px rgba(16, 185, 129, 0.3)',
                }}
              >
                اختر مسارك الآن
              </a>
              <button
                type="button"
                onClick={() => navigate('/diagnostic')}
                style={{
                  backgroundColor: 'rgba(255,255,255,0.06)',
                  color: '#F8FAFC',
                  border: '1px solid rgba(255,255,255,0.18)',
                  padding: '14px 22px',
                  borderRadius: 16,
                  fontWeight: 800,
                  fontSize: 14,
                  cursor: 'pointer',
                }}
              >
                ابدأ التشخيص المجاني
              </button>
            </div>
          </div>

          <div style={{ position: 'relative', minHeight: 380 }}>
            <img
              src="/images/saudi-student-studying.png"
              alt="طالب سعودي يذاكر استعداداً لاختبارات القياس"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'top center',
                display: 'block',
              }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(90deg, #0C1E1B 0%, rgba(12,30,27,0.22) 45%, rgba(7,20,18,0.65) 100%)',
                pointerEvents: 'none',
              }}
            />
            <div
              style={{
                position: 'absolute',
                right: 22,
                bottom: 22,
                left: 22,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                padding: '14px 18px',
                borderRadius: 18,
                backgroundColor: 'rgba(7, 20, 18, 0.78)',
                border: '1px solid rgba(255,255,255,0.14)',
                backdropFilter: 'blur(10px)',
              }}
            >
              <div>
                <div style={{ fontSize: 12, color: '#6EE7B7', fontWeight: 800 }}>
                  تركيز يومي موجّه
                </div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#FFFFFF' }}>
                  تدريب عملي + تحليل أخطاء فوري
                </div>
              </div>
              <span style={{ fontSize: 12, color: '#FDE68A', fontWeight: 800 }}>
                ٣ مسارات
              </span>
            </div>
          </div>
        </section>

        {/* 3 Core Tracks */}
        <section id="tracks">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              marginBottom: 18,
            }}
          >
            <h2 style={{ fontSize: 28, fontWeight: 900, margin: 0 }}>الأقسام الرئيسية</h2>
            <span style={{ fontSize: 14, color: '#94A3B8' }}>قدرات • ستيب • تحصيلي</span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: 20,
            }}
          >
            {TRACKS.map((track) => (
              <div
                key={track.id}
                style={{
                  borderRadius: 26,
                  padding: 28,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 24,
                  background: track.comingSoon
                    ? 'linear-gradient(160deg, rgba(245,158,11,0.14), rgba(13,31,28,0.92))'
                    : 'rgba(13, 31, 28, 0.85)',
                  border: track.comingSoon
                    ? '1px solid rgba(251, 191, 36, 0.45)'
                    : '1px solid rgba(255, 255, 255, 0.12)',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ fontSize: 13, fontWeight: 900, color: '#6EE7B7' }}>
                      {track.code}
                    </span>
                    <span
                      dir="ltr"
                      style={{
                        unicodeBidi: 'isolate',
                        fontSize: 12,
                        fontWeight: 800,
                        color: '#E2E8F0',
                        backgroundColor: 'rgba(255,255,255,0.08)',
                        padding: '4px 10px',
                        borderRadius: 999,
                      }}
                    >
                      {track.titleEn}
                    </span>
                  </div>

                  <h3 style={{ fontSize: 28, fontWeight: 900, margin: 0, color: '#FFFFFF' }}>
                    {track.titleAr}
                  </h3>

                  <p style={{ fontSize: 15, lineHeight: 1.7, color: '#CBD5E1', margin: 0 }}>
                    {track.summary}
                  </p>
                </div>

                {track.comingSoon ? (
                  <div
                    style={{
                      width: '100%',
                      padding: '13px 16px',
                      borderRadius: 15,
                      backgroundColor: 'rgba(251, 191, 36, 0.16)',
                      border: '1px solid rgba(251, 191, 36, 0.5)',
                      color: '#FDE68A',
                      fontWeight: 900,
                      fontSize: 14,
                      textAlign: 'center',
                      boxSizing: 'border-box',
                    }}
                  >
                    <span>قريباً</span>{' '}
                    <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                      • Coming Soon
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate(track.targetPath)}
                    style={{
                      width: '100%',
                      padding: '13px 16px',
                      borderRadius: 15,
                      backgroundColor: '#FFFFFF',
                      color: '#071412',
                      fontWeight: 900,
                      fontSize: 14,
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    دخول قسم {track.titleAr}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
};

export default LandingPage;

