export type ExamType = 'GAT' | 'STEP';
export type SkillTier = 'foundation' | 'speed' | 'elite';

export interface DecodeStep {
  expression: string;
  captionAr: string;
  highlightExponents?: boolean;
  isFinal?: boolean;
}

export interface PatternExample {
  labelAr: string;
  expandedExpr: string;
  resultExpr: string;
}

export type OptionKeyLabel = 'A' | 'B' | 'C' | 'D' | 'أ' | 'ب' | 'ج' | 'د';

export interface ChallengeOption {
  key: OptionKeyLabel;
  expression: string;
}

export interface SkillLessonData {
  id: string;
  examType: ExamType;
  skillTier?: SkillTier;
  brandNameAr: string;
  skillBadgeAr: string;
  titleAr: string;
  chapters: [string, string, string, string, string];
  scene1Trap: {
    questionExpr: string;
    wrongAnswerExpr: string;
    wrongLabelAr: string;
    hookQuestionAr: string;
    voiceoverText?: string;
  };
  scene2Decode: {
    headingAr: string;
    subheadingAr: string;
    voiceoverText?: string;
    steps: DecodeStep[];
  };
  scene3Trick: {
    badgeAr: string;
    headlineAr: string;
    conditionAr?: string;
    payoffAr?: string;
    ruleAr: string;
    formulaHintExpr: string;
    voiceoverText?: string;
  };
  scene4Patterns: {
    headingAr: string;
    subheadingAr: string;
    voiceoverText?: string;
    examples: PatternExample[];
  };
  scene5Challenge: {
    headingAr: string;
    countdownSeconds: number;
    questionExpr: string;
    options: ChallengeOption[];
    correctKey: OptionKeyLabel;
    revealNoteAr: string;
    outroHeadlineAr: string;
    outroSubtextAr: string;
    voiceoverText?: string;
  };
}

export interface SceneTimingManifest {
  fps: number;
  totalFrames: number;
  totalDurationSec: number;
  scenes: Array<{
    scene: number;
    audioFile: string;
    audioDurationSec: number;
    durationInFrames: number;
    from: number;
  }>;
}
