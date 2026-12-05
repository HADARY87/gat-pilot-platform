import type { MistakeReason, StudentMistake, UUID } from '../../types/domain';

const LOCAL_REASONS_KEY = 'gat_pilot_mistake_reasons_v1';

export interface MistakeReasonMeta {
  key: MistakeReason;
  labelAr: string;
  mentorAdviceAr: string;
}

export const MISTAKE_REASON_OPTIONS: MistakeReasonMeta[] = [
  {
    key: 'rushed',
    labelAr: 'تسرّعت',
    mentorAdviceAr:
      'أغلب أخطائك بسبب التسرّع؛ خذ 5 ثوانٍ إضافية لقراءة رأس السؤال والتحقق من المطلوب وسترتفع درجتك فوراً.',
  },
  {
    key: 'forgot_rule',
    labelAr: 'نسيت القانون/القاعدة',
    mentorAdviceAr:
      'أكثر ما يوقفك هو تذكّر القاعدة أو القانون؛ خصّص 10 دقائق يومياً لمراجعة ملخص القوانين مع أمثلة محلولة قبل التدريب.',
  },
  {
    key: 'misread_stem',
    labelAr: 'لم أفهم الصيغة',
    mentorAdviceAr:
      'أغلب الفخاخ لديك تأتي من قراءة الصيغة؛ استخدم أداة شطب الخيارات المستبعدة وحدّد الكلمات المفتاحية في السؤال أولاً.',
  },
  {
    key: 'time_out',
    labelAr: 'انتهى الوقت',
    mentorAdviceAr:
      'ضغط الوقت هو التحدي الأبرز لديك؛ تدرّب يومياً على «سبرنت الـ 3 دقائق ⚡» لتعويد عقلك على الإيقاع السريع دون توتر.',
  },
];

export const MISTAKE_REASON_MAP: Record<MistakeReason, MistakeReasonMeta> = {
  rushed: MISTAKE_REASON_OPTIONS[0],
  forgot_rule: MISTAKE_REASON_OPTIONS[1],
  misread_stem: MISTAKE_REASON_OPTIONS[2],
  time_out: MISTAKE_REASON_OPTIONS[3],
};

export function readLocalMistakeReasons(): Record<UUID, MistakeReason> {
  try {
    const raw = localStorage.getItem(LOCAL_REASONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<UUID, MistakeReason>;
    }
    return {};
  } catch {
    return {};
  }
}

export function saveLocalMistakeReason(questionId: UUID, reason: MistakeReason) {
  try {
    const current = readLocalMistakeReasons();
    current[questionId] = reason;
    localStorage.setItem(LOCAL_REASONS_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
}

export interface TrapRadarSummary {
  totalTagged: number;
  counts: Record<MistakeReason, number>;
  topReason: MistakeReasonMeta | null;
}

export function buildTrapRadarSummary(dbMistakes: StudentMistake[]): TrapRadarSummary {
  const localMap = readLocalMistakeReasons();
  const mergedByQuestion: Record<UUID, MistakeReason> = { ...localMap };

  for (const m of dbMistakes) {
    if (m.mistake_reason && m.mistake_reason in MISTAKE_REASON_MAP) {
      mergedByQuestion[m.question_id] = m.mistake_reason;
    }
  }

  const counts: Record<MistakeReason, number> = {
    rushed: 0,
    forgot_rule: 0,
    misread_stem: 0,
    time_out: 0,
  };

  let totalTagged = 0;
  for (const reason of Object.values(mergedByQuestion)) {
    if (reason in counts) {
      counts[reason] += 1;
      totalTagged += 1;
    }
  }

  let topKey: MistakeReason | null = null;
  let maxCount = 0;
  for (const opt of MISTAKE_REASON_OPTIONS) {
    if (counts[opt.key] > maxCount) {
      maxCount = counts[opt.key];
      topKey = opt.key;
    }
  }

  return {
    totalTagged,
    counts,
    topReason: topKey ? MISTAKE_REASON_MAP[topKey] : null,
  };
}
