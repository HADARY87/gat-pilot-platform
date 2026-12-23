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

export interface LabComputeOutput {
  formulaLtr: string;
  resultLabelAr: string;
  resultValueLtr: string;
  insightAr: string;
}

export interface LabSkillDefinition {
  id: string;
  track: 'tahsili';
  subject: 'math';
  titleAr: string;
  summaryAr: string;
  trapNoteAr: string;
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
