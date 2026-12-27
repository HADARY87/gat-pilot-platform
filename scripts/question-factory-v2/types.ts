export type SourceType = 'youtube' | 'telegram' | 'teacher_file' | 'official' | 'web';
export type ExamKey = 'gat' | 'tahsili' | 'step';
export type UpdateCadence = 'daily' | 'weekly' | 'biweekly' | 'monthly';

export interface SourceRegistryEntry {
  id: string;
  type: SourceType;
  name: string;
  url: string;
  rightsNote: string;
  lastChecked: string | null;
  enabled: boolean;
  exam?: ExamKey;
  section?: string;
  skillsCovered?: ReadonlyArray<string>;
  updateCadence?: UpdateCadence;
}

export interface Provenance {
  sourceId: string;
  sourceType: SourceType;
  sourceName: string;
  sourceRef: string;
  retrievedAt: string;
  timestampSec?: number;
  messageId?: string;
  fileName?: string;
  pageNumber?: number;
  url?: string;
}

export type OptionKey = 'A' | 'B' | 'C' | 'D';
export type CognitiveMode = 'recall' | 'compare' | 'apply' | 'trap';
export type GradeLevel = 10 | 11 | 12;
export type SubjectKey = 'math' | 'physics' | 'chemistry' | 'biology' | 'gat' | 'step';

export interface SineWaveSpec {
  kind: 'sine_wave';
  title?: string;
  amplitude: number;
  wavelength: number;
  cycles?: number;
  unitX?: string;
  unitY?: string;
}

export interface StandingWaveSpec {
  kind: 'standing_wave';
  title?: string;
  harmonics: number;
  length: number;
  unit?: string;
}

export interface DisplacementTimeSpec {
  kind: 'displacement_time';
  title?: string;
  points: ReadonlyArray<{ t: number; x: number }>;
  xLabel?: string;
  yLabel?: string;
}

export interface MirrorReflectionSpec {
  kind: 'mirror_reflection';
  title?: string;
  mirrorType: 'plane' | 'concave' | 'convex';
  incidenceAngleDeg: number;
  focalLength?: number;
  objectDistance?: number;
}

export interface LensRaySpec {
  kind: 'lens_ray';
  title?: string;
  lensType: 'convex' | 'concave';
  focalLength: number;
  objectDistance: number;
  objectHeight?: number;
  unit?: string;
}

export interface BarChartSpec {
  kind: 'bar_chart';
  title?: string;
  bars: ReadonlyArray<{ label: string; value: number }>;
  unit?: string;
}

export interface PieChartSpec {
  kind: 'pie_chart';
  title?: string;
  slices: ReadonlyArray<{ label: string; value: number }>;
}

export interface LineGraphSpec {
  kind: 'line_graph';
  title?: string;
  points: ReadonlyArray<{ x: number; y: number }>;
  xLabel?: string;
  yLabel?: string;
}

export interface CircuitSpec {
  kind: 'circuit';
  title?: string;
  voltageV: number;
  resistorOhm: number;
  bulbPowerW?: number;
  layout?: 'series' | 'parallel';
}

export interface GeometryShadedAreaSpec {
  kind: 'geometry_shaded_area';
  title?: string;
  shape: 'square_minus_circle' | 'rectangle_minus_triangle';
  outerWidth: number;
  outerHeight?: number;
  innerRadius?: number;
  unit?: string;
}

export type FigureSpec =
  | SineWaveSpec
  | StandingWaveSpec
  | DisplacementTimeSpec
  | MirrorReflectionSpec
  | LensRaySpec
  | BarChartSpec
  | PieChartSpec
  | LineGraphSpec
  | CircuitSpec
  | GeometryShadedAreaSpec;

export interface RawIntakeItem {
  rawId: string;
  provenance: Provenance;
  stem: string;
  options: Partial<Record<OptionKey, string>>;
  answer?: OptionKey;
  explanation?: string;
  triggerHint?: string;
  distractorMap?: Partial<Record<OptionKey, string>>;
  subjectHint?: SubjectKey;
  skillSlugHint?: string;
  conceptIdHint?: string | null;
  gradeHint?: GradeLevel;
  cognitiveModeHint?: CognitiveMode;
  difficultyHint?: 1 | 2 | 3 | 4 | 5;
  figureSpec?: FigureSpec | null;
  audioTranscript?: string | null;
  solverClaim?: OptionKey;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface IntakeAdapter {
  readonly sourceType: SourceType;
  fetchItems(source: SourceRegistryEntry): Promise<RawIntakeItem[]>;
}

export interface QuestionCard {
  rawId: string;
  stem: string;
  options: Record<OptionKey, string>;
  answer: OptionKey | null;
  subject: SubjectKey;
  skillSlug: string;
  conceptId: string | null;
  skillConfidence: number;
  skillEvidenceWords?: ReadonlyArray<string>;
  skillAmbiguous?: boolean;
  candidateSkills?: ReadonlyArray<{ skillSlug: string; score: number; evidence: ReadonlyArray<string> }>;
  isWitnessQuestion?: boolean;
  sourceStemSimilarity?: number;
  grade: GradeLevel | null;
  cognitiveMode: CognitiveMode;
  difficultyLevel: 1 | 2 | 3 | 4 | 5;
  figureSpec: FigureSpec | null;
  diagramSvg: string | null;
  audioTranscript: string | null;
  sourceRef: string;
  provenance: Provenance;
  triggerHint: string;
  coreSolution: string;
  distractorMap: Partial<Record<OptionKey, string>>;
  contentHash: string;
  solverClaim?: OptionKey;
}

export type ValidationSeverity = 'error' | 'warning';

export interface ValidationIssue {
  code:
    | 'LOW_SKILL_CONFIDENCE'
    | 'AMBIGUOUS_SKILL_LINK'
    | 'KATEX_UNBALANCED'
    | 'KATEX_EMPTY'
    | 'DUPLICATE_CONTENT_HASH'
    | 'MISSING_ANSWER'
    | 'MISSING_OPTION'
    | 'DUPLICATE_OPTIONS'
    | 'INCOMPLETE_DISTRACTOR_MAP'
    | 'MISSING_FIGURE_SPEC'
    | 'DIRECTION_ERROR'
    | 'NUMERAL_MIXED'
    | 'UNIT_INCONSISTENCY'
    | 'TOO_SIMILAR_TO_SOURCE';
  severity: ValidationSeverity;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

export type SolveGateStatus = 'verified' | 'quarantined' | 'manual_review';

export interface SolveGateResult {
  status: SolveGateStatus;
  solvedOption: OptionKey | null;
  keyOption: OptionKey | null;
  solverName: string;
  reason: string;
}

export interface IndependentSolver {
  readonly name: string;
  solve(card: QuestionCard): Promise<OptionKey | null>;
}

export type RefineryStatus = 'staged_ready' | 'quarantined' | 'rejected';

export interface ProcessedItem {
  card: QuestionCard;
  validation: ValidationResult;
  solveGate: SolveGateResult;
  status: RefineryStatus;
}

export interface CoverageTarget {
  skillSlug: string;
  targetWeight: number;
  targetCount: number;
  targetFigureShare?: number;
}

export interface SkillCoverageRow {
  skillSlug: string;
  actualCount: number;
  targetCount: number;
  targetWeight: number;
  gap: number;
  coveragePct: number;
  figureCount: number;
  actualFigureShare: number;
  targetFigureShare: number;
  figureGap: number;
}

export interface CoverageReport {
  totalCards: number;
  rows: SkillCoverageRow[];
  totalGap: number;
  totalFigureGap: number;
  uncoveredSkills: string[];
}

export interface StagingQuestionRow {
  exam_id: string;
  section_id: string;
  skill_id: string;
  subject: SubjectKey;
  grade_level: GradeLevel | null;
  concept_id: string | null;
  cognitive_mode: CognitiveMode;
  question_type: 'mcq';
  difficulty_level: 1 | 2 | 3 | 4 | 5;
  target_time_sec: number;
  stem_ar: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: OptionKey;
  explanation_ar: string;
  core_solution: string;
  trigger_hint: string;
  distractor_map: Partial<Record<OptionKey, string>>;
  media_rel_path: string | null;
  diagram_svg: string | null;
  batch_id: string;
  is_active: false;
  is_published: false;
  retired_at: null;
  content_hash: string;
}

export interface StagingWriteResult {
  batchId: string;
  insertedCount: number;
  skippedDuplicateCount: number;
  blockedCount: number;
}

export interface PublishApproval {
  approvedBy: string;
  confirmed: boolean;
}

export interface PublishBatchResult {
  batchId: string;
  publishedCount: number;
  status: 'published' | 'blocked';
  reason?: string;
}

export interface StagingWriter {
  writeStaging(batchId: string, items: ProcessedItem[]): Promise<StagingWriteResult>;
  publishBatch(batchId: string, approval: PublishApproval): Promise<PublishBatchResult>;
  rollbackBatch(batchId: string): Promise<{ batchId: string; rolledBackCount: number }>;
  listBatch(batchId: string): ReadonlyArray<StagingQuestionRow & { published: boolean; retiredAt: string | null }>;
}
