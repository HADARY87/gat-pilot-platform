export type LabControlValue = number | boolean | string;

export type LabControlValues = Record<string, LabControlValue>;

export interface LabSliderControl {
  kind: 'slider';
  id: string;
  labelAr: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit?: string;
}

export interface LabToggleControl {
  kind: 'toggle';
  id: string;
  labelAr: string;
  onLabelAr: string;
  offLabelAr: string;
  defaultValue: boolean;
}

export interface LabChoiceOption {
  value: string;
  labelAr: string;
}

export interface LabChoiceControl {
  kind: 'choice';
  id: string;
  labelAr: string;
  options: readonly LabChoiceOption[];
  defaultValue: string;
}

export type LabControl = LabSliderControl | LabToggleControl | LabChoiceControl;

export type LabVisualSpec =
  | {
      kind: 'coordinate-point';
      px: number;
      py: number;
      rx: number;
      ry: number;
      mode: 'x-axis' | 'y-axis' | 'origin';
    }
  | { kind: 'unit-circle'; angleDeg: number }
  | { kind: 'polygon'; sides: number }
  | { kind: 'line-plot'; slope: number; intercept: number; holeX?: number }
  | {
      kind: 'parabola';
      a: number;
      b: number;
      c: number;
      tangentAtX?: number;
      shadeFrom?: number;
      shadeTo?: number;
    }
  | { kind: 'vector-2d'; ax: number; ay: number; bx: number; by: number }
  | { kind: 'complex-plane'; re: number; im: number; angleDeg: number }
  | { kind: 'bell-curve'; kSigma: 1 | 2 | 3 }
  | { kind: 'circle-sector'; radius: number; angleDeg: number }
  | { kind: 'probability-bar'; fav: number; total: number; complement: boolean }
  | {
      kind: 'physics-wave';
      amplitude: number;
      frequency: number;
      wavelength: number;
      standing?: boolean;
      subMode?: 'wave' | 'photoelectric';
      thresholdFreq?: number;
    }
  | { kind: 'physics-optics'; mode: 'mirror' | 'lens' | 'refraction'; focalOrAngle: number; objectDist?: number }
  | { kind: 'physics-circuit'; voltage: number; resistance: number; current: number; parallel?: boolean }
  | {
      kind: 'physics-motion';
      v: number;
      a: number;
      t: number;
      x: number;
      subMode?: 'graph' | 'projectile' | 'collision';
    }
  | {
      kind: 'physics-force';
      force: number;
      mass: number;
      angleDeg?: number;
      criticalAngleDeg?: number;
      labelLtr?: string;
      subMode?: 'force' | 'incline' | 'orbit';
    }
  | {
      kind: 'physics-heat';
      tempHotC: number;
      tempColdC: number;
      eqTempC: number;
      expansionPct: number;
    }
  | { kind: 'physics-bar-meter'; labelLtr: string; value: number; max: number; unit: string };

export interface LabPredictionPrompt {
  promptAr: string;
  choices: readonly [string, string, string];
  correctIndex: 0 | 1 | 2;
  revealAr: string;
  actionLabelAr: string;
}

export type LabPrediction = LabPredictionPrompt;

export interface LabCheckQuestion {
  promptAr: string;
  options: readonly string[];
  correctIndex: number;
  feedbackAr: string;
}

export interface LabComputeOutput {
  formulaLtr: string;
  resultLabelAr: string;
  resultValueLtr: string;
  insightAr: string;
  visual?: LabVisualSpec;
  checkQuestion?: LabCheckQuestion;
}

export interface LabSkillDefinition {
  id: string;
  track: 'tahsili' | 'gat' | 'step';
  subject: 'math' | 'physics' | 'chemistry' | 'biology' | 'gat-quant' | 'gat-verbal' | 'step';
  titleAr: string;
  summaryAr: string;
  trapNoteAr: string;
  prediction?: LabPredictionPrompt;
  aliases: readonly string[];
  controls: readonly LabControl[];
  compute: (values: LabControlValues) => LabComputeOutput;
}

export function getInitialLabValues(lab: LabSkillDefinition): LabControlValues {
  const values: LabControlValues = {};
  for (const ctrl of lab.controls) {
    values[ctrl.id] = ctrl.defaultValue;
  }
  return values;
}
