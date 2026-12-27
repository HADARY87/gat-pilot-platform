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
  pipeMode?: 'string' | 'closed_pipe' | 'open_pipe';
  wavelength?: number;
}

export interface DisplacementTimeSpec {
  kind: 'displacement_time';
  title?: string;
  points: ReadonlyArray<{ t: number; x: number }>;
  xLabel?: string;
  yLabel?: string;
  slopeLabel?: string;
  unknownEndY?: boolean;
}

export interface MirrorReflectionSpec {
  kind: 'mirror_reflection';
  title?: string;
  mirrorType: 'plane' | 'concave' | 'convex';
  incidenceAngleDeg: number;
  focalLength?: number;
  radiusOfCurvature?: number;
  objectDistance?: number;
}

export interface LensRaySpec {
  kind: 'lens_ray';
  title?: string;
  lensType: 'convex' | 'concave';
  focalLength: number;
  objectDistance: number;
  objectHeight?: number;
  magnification?: number;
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
  resistor2Ohm?: number;
  bulbPowerW?: number;
  layout?: 'series' | 'parallel';
  hideCurrent?: boolean;
  showAmmeter?: boolean;
  hasDiode?: boolean;
  diodeDropV?: number;
}

export interface ProjectileMotionSpec {
  kind: 'projectile_motion';
  title?: string;
  vx: number;
  flightTime: number;
  launchHeight?: number;
  launchAngleDeg?: number;
  markApex?: boolean;
  unitSpeed?: string;
  unitTime?: string;
}

export interface FreeBodyForcesSpec {
  kind: 'free_body_forces';
  title?: string;
  mode: 'horizontal' | 'incline' | 'spring';
  massKg?: number;
  accelMs2?: number;
  normalForceN?: number;
  frictionCoeff?: number;
  inclineDeg?: number;
  springK?: number;
  springX?: number;
}

export interface TorqueLeverSpec {
  kind: 'torque_lever';
  title?: string;
  forceN: number;
  armLengthM: number;
}

export interface MomentumCollisionSpec {
  kind: 'momentum_collision';
  title?: string;
  mode: 'cart_momentum' | 'impulse_force';
  massKg?: number;
  velocityMs?: number;
  forceN?: number;
  deltaTS?: number;
}

export interface WorkEnergySceneSpec {
  kind: 'work_energy_scene';
  title?: string;
  mode: 'work_displacement' | 'kinetic_bars';
  forceN?: number;
  distanceM?: number;
  massKg?: number;
  velocityMs?: number;
}

export interface FluidBernoulliSpec {
  kind: 'fluid_bernoulli';
  title?: string;
  mode: 'piston_pressure' | 'venturi';
  forceN?: number;
  areaM2?: number;
  area1Cm2?: number;
  velocity1Ms?: number;
  area2Cm2?: number;
}

export interface DoubleSlitSpec {
  kind: 'double_slit_interference';
  title?: string;
  wavelengthNm: number;
  orderM: number;
}

export interface OpticsRayConceptSpec {
  kind: 'optics_ray_concept';
  title?: string;
  mode: 'inverse_square' | 'refraction_snell';
  initialLux?: number;
  distFactor?: number;
  cRel?: number;
  vRel?: number;
}

export interface ElectricFieldChargesSpec {
  kind: 'electric_field_charges';
  title?: string;
  initialForceN: number;
  distScale: number;
}

export interface CapacitorPlatesSpec {
  kind: 'capacitor_plates';
  title?: string;
  capacitanceUf: number;
  voltageV: number;
}

export interface MagnetismInductionSpec {
  kind: 'magnetism_induction';
  title?: string;
  mode: 'wire_force' | 'induction_rod';
  fieldT: number;
  lengthM: number;
  currentA?: number;
  velocityMs?: number;
}

export interface TransformerAcSpec {
  kind: 'transformer_ac';
  title?: string;
  primaryV: number;
  turnsRatio: number;
}

export interface AtomPhotoelectricSpec {
  kind: 'atom_photoelectric';
  title?: string;
  mode: 'photoelectric' | 'bohr_levels' | 'quantum_levels';
  hConst?: number;
  frequency?: number;
  eHighEv?: number;
  eLowEv?: number;
  quantumN?: number;
  unitE?: number;
}

export interface NuclearDecaySpec {
  kind: 'nuclear_decay';
  title?: string;
  mode: 'half_life' | 'reaction' | 'baryon_quarks' | 'relativity_mass';
  initialMassG?: number;
  halfLives?: number;
  parentA?: number;
  emittedA?: number;
  baryonCount?: number;
  massKg?: number;
  c2Factor?: number;
}

export interface InstrumentScaleSpec {
  kind: 'instrument_scale';
  title?: string;
  mode: 'ruler' | 'thermometer' | 'gas_piston';
  value: number;
  unitFrom?: string;
  unitTo?: string;
  p1Atm?: number;
  v1L?: number;
  v2L?: number;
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

export interface GeometryTriangleSpec {
  kind: 'geometry_triangle';
  title?: string;
  sideA: number;
  sideB: number;
  sideC?: number;
  rightAngle?: boolean;
  unit?: string;
}

export interface GeometryCircleSpec {
  kind: 'geometry_circle';
  title?: string;
  radius: number;
  centralAngleDeg?: number;
  orbitVelocity?: number;
  unit?: string;
}

export interface GeometryAnglesSpec {
  kind: 'geometry_angles';
  title?: string;
  angleA: number;
  angleB: number;
  parallelLines?: boolean;
}

export interface CoordinateGraphSpec {
  kind: 'coordinate_graph';
  title?: string;
  points: ReadonlyArray<{ label: string; x: number; y: number }>;
}

export interface FunctionGraphSpec {
  kind: 'function_graph';
  title?: string;
  expressionLabel: string;
  points: ReadonlyArray<{ x: number; y: number }>;
  xLabel?: string;
  yLabel?: string;
}

export interface NumberLineSpec {
  kind: 'number_line';
  title?: string;
  min: number;
  max: number;
  markedValues: ReadonlyArray<number>;
  highlightRange?: { from: number; to: number };
}

export interface DataTableSpec {
  kind: 'data_table';
  title?: string;
  headers: ReadonlyArray<string>;
  rows: ReadonlyArray<ReadonlyArray<string | number>>;
}

export interface VennDiagramSpec {
  kind: 'venn_diagram';
  title?: string;
  labelA: string;
  labelB: string;
  onlyA: number;
  both: number;
  onlyB: number;
  outside?: number;
}

export interface ProbabilityTreeSpec {
  kind: 'probability_tree';
  title?: string;
  rootLabel: string;
  branches: ReadonlyArray<{
    label: string;
    probability: string;
    children?: ReadonlyArray<{ label: string; probability: string }>;
  }>;
}

export interface ChemistryApparatusSpec {
  kind: 'chemistry_apparatus';
  title?: string;
  apparatus: 'beaker' | 'flask' | 'burette';
  reagentLabel: string;
  volumeMl: number;
  temperatureC?: number;
  phValue?: number;
}

export interface BiologyDiagramSpec {
  kind: 'biology_diagram';
  title?: string;
  organOrCell: string;
  labels: ReadonlyArray<{ part: string; role?: string }>;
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
  | GeometryShadedAreaSpec
  | GeometryTriangleSpec
  | GeometryCircleSpec
  | GeometryAnglesSpec
  | CoordinateGraphSpec
  | FunctionGraphSpec
  | NumberLineSpec
  | DataTableSpec
  | VennDiagramSpec
  | ProbabilityTreeSpec
  | ChemistryApparatusSpec
  | BiologyDiagramSpec
  | ProjectileMotionSpec
  | FreeBodyForcesSpec
  | TorqueLeverSpec
  | MomentumCollisionSpec
  | WorkEnergySceneSpec
  | FluidBernoulliSpec
  | DoubleSlitSpec
  | OpticsRayConceptSpec
  | ElectricFieldChargesSpec
  | CapacitorPlatesSpec
  | MagnetismInductionSpec
  | TransformerAcSpec
  | AtomPhotoelectricSpec
  | NuclearDecaySpec
  | InstrumentScaleSpec;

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
  calcSpec?: {
    formula: 'product' | 'quotient' | 'sum' | 'diff' | 'percentage' | 'mirror_focal' | 'ohm_current' | 'lens_image';
    operands: ReadonlyArray<number>;
  };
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
  calcSpec?: RawIntakeItem['calcSpec'];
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
  recomputedValue?: number | null;
  trapNames?: ReadonlyArray<string>;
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
