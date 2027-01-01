import React, { useMemo, useState } from 'react';

export type MawhibaLevelId = 'L1' | 'L2' | 'L3';

interface MawhibaLevelMeta {
  id: MawhibaLevelId;
  labelAr: string;
  gradesAr: string;
  totalQuestions: number;
  durationMinutes: number;
  perDomain: number;
  questionFontPx: number;
  minTouchPx: number;
  readAloudDefault: boolean;
}

const LEVELS: MawhibaLevelMeta[] = [
  {
    id: 'L1',
    labelAr: 'المستوى الأول',
    gradesAr: '3–5 ابتدائي',
    totalQuestions: 64,
    durationMinutes: 103,
    perDomain: 16,
    questionFontPx: 20,
    minTouchPx: 52,
    readAloudDefault: false,
  },
  {
    id: 'L2',
    labelAr: 'المستوى الثاني',
    gradesAr: '6 ابتدائي – 2 متوسط',
    totalQuestions: 96,
    durationMinutes: 120,
    perDomain: 24,
    questionFontPx: 18,
    minTouchPx: 48,
    readAloudDefault: false,
  },
  {
    id: 'L3',
    labelAr: 'المستوى الثالث',
    gradesAr: '3 متوسط – 1 ثانوي',
    totalQuestions: 120,
    durationMinutes: 168,
    perDomain: 30,
    questionFontPx: 17,
    minTouchPx: 44,
    readAloudDefault: false,
  },
];

interface MawhibaDomainCard {
  id: 'MAWHIBA_FLEX' | 'MAWHIBA_MATH_SPATIAL' | 'MAWHIBA_SCI' | 'MAWHIBA_VERBAL';
  titleAr: string;
  subtitleAr: string;
  accentHex: string;
  softBgHex: string;
  subSkillsCount: number;
}

const DOMAINS: MawhibaDomainCard[] = [
  {
    id: 'MAWHIBA_FLEX',
    titleAr: 'المرونة العقلية',
    subtitleAr: 'الافتراضات، الترميز، تبديل القواعد',
    accentHex: '#7C3AED',
    softBgHex: '#F5F3FF',
    subSkillsCount: 6,
  },
  {
    id: 'MAWHIBA_MATH_SPATIAL',
    titleAr: 'الاستدلال الرياضي والمكاني',
    subtitleAr: 'الأنماط، طيّ المكعبات، التدوير',
    accentHex: '#0284C7',
    softBgHex: '#F0F9FF',
    subSkillsCount: 6,
  },
  {
    id: 'MAWHIBA_SCI',
    titleAr: 'الاستدلال العلمي والميكانيكي',
    subtitleAr: 'التروس، الروافع، التجارب، البيانات',
    accentHex: '#0D9488',
    softBgHex: '#F0FDFA',
    subSkillsCount: 6,
  },
  {
    id: 'MAWHIBA_VERBAL',
    titleAr: 'الاستدلال اللغوي وفهم المقروء',
    subtitleAr: 'التناظر، إكمال الجمل، الاستنتاج',
    accentHex: '#D97706',
    softBgHex: '#FFFBEB',
    subSkillsCount: 6,
  },
];

export interface MawhibaHubSectionProps {
  onStartMode?: (params: {
    levelId: MawhibaLevelId;
    mode: 'sprint' | 'diagnostic' | 'cbt';
    domainId?: MawhibaDomainCard['id'];
    readAloud: boolean;
  }) => void;
}

export const MawhibaHubSection: React.FC<MawhibaHubSectionProps> = ({ onStartMode }) => {
  const [levelId, setLevelId] = useState<MawhibaLevelId>('L1');
  const level = useMemo(
    () => LEVELS.find((item) => item.id === levelId) ?? LEVELS[0],
    [levelId]
  );

  const handleSelectLevel = (next: MawhibaLevelMeta) => {
    setLevelId(next.id);
  };

  return (
    <section
      dir="rtl"
      className="rounded-3xl border border-[#C7D2FE] bg-[#FFFDF7] p-5 text-[#1E293B] shadow-xs sm:p-6"
      aria-label="واحة الاكتشاف - مقياس موهبة"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div>
          <span className="inline-flex items-center rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-bold text-[#3730A3]">
            واحة الاكتشاف • Child Mode
          </span>
          <h2 className="mt-2 text-xl font-extrabold text-[#1E293B] sm:text-2xl">
            مقياس موهبة للقدرات العقلية المتعددة
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            {level.gradesAr} • {level.totalQuestions} سؤالاً رسمياً • {level.durationMinutes} دقيقة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onStartMode?.({ levelId: level.id, mode: 'diagnostic', readAloud: false })
            }
            className="cursor-pointer rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-bold text-[#1E293B] hover:border-[#4F46E5]"
          >
            تشخيص سريع (20 سؤالاً)
          </button>
          <button
            type="button"
            onClick={() => onStartMode?.({ levelId: level.id, mode: 'cbt', readAloud: false })}
            className="cursor-pointer rounded-2xl bg-[#4F46E5] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#4338CA]"
          >
            محاكي الاختبار ({level.id})
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="اختيار المستوى الدراسي">
        {LEVELS.map((item) => {
          const active = item.id === level.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => handleSelectLevel(item)}
              style={{ minHeight: `${item.minTouchPx}px` }}
              className={`cursor-pointer rounded-2xl border px-4 py-2 text-right transition-all ${
                active
                  ? 'border-[#4F46E5] bg-[#4F46E5] text-white shadow-xs'
                  : 'border-[#E2E8F0] bg-white text-[#1E293B] hover:border-[#4F46E5]'
              }`}
            >
              <div className="text-sm font-extrabold">{item.labelAr}</div>
              <div className={`text-xs ${active ? 'text-[#E0E7FF]' : 'text-[#475569]'}`}>
                {item.gradesAr}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        {DOMAINS.map((domain) => (
          <div
            key={domain.id}
            style={{ backgroundColor: domain.softBgHex, borderColor: `${domain.accentHex}44` }}
            className="flex flex-col justify-between rounded-2xl border p-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3
                  style={{ color: domain.accentHex, fontSize: `${level.questionFontPx}px` }}
                  className="font-extrabold"
                >
                  {domain.titleAr}
                </h3>
                <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-bold text-[#1E293B]">
                  ~{level.perDomain} سؤالاً
                </span>
              </div>
              <p className="mt-1.5 text-sm text-[#334155]">{domain.subtitleAr}</p>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#475569]">
                {domain.subSkillsCount} مهارات فرعية
              </span>
              <button
                type="button"
                onClick={() =>
                  onStartMode?.({
                    levelId: level.id,
                    mode: 'sprint',
                    domainId: domain.id,
                    readAloud: false,
                  })
                }
                style={{ backgroundColor: domain.accentHex, minHeight: `${level.minTouchPx}px` }}
                className="cursor-pointer rounded-xl px-4 py-2 text-sm font-bold text-white hover:opacity-95"
              >
                جولة 5 أسئلة ▶
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};