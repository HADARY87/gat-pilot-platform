import type { LabCheckQuestion, LabControlValues, LabPredictionPrompt, LabSkillDefinition } from './types';
import { shuffleOptionsDeterministic } from './tahsiliPhysicsLabs';

function num(values: LabControlValues, key: string, fallback: number): number {
  const v = values[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function makeStepCheck(
  promptAr: string,
  correctOpt: string,
  distractors: readonly [string, string, string],
  feedbackAr: string
): LabCheckQuestion {
  const raw = [correctOpt, ...distractors];
  const shuffled = shuffleOptionsDeterministic<string>(raw, 0, promptAr);
  return {
    promptAr,
    options: shuffled.options,
    correctIndex: shuffled.correctIndex,
    feedbackAr,
  };
}

const RAW_STEP_LABS: readonly LabSkillDefinition[] = [
  {
    id: 'step_reading_inference',
    track: 'step',
    subject: 'step',
    titleAr: 'STEP — Reading Inference',
    summaryAr: 'Identify evidence clues in a passage before selecting an inferred conclusion.',
    trapNoteAr: 'Avoid extreme options containing "always" or "never" unless explicitly stated.',
    prediction: {
      promptAr: 'Which option is most likely safe in a STEP reading inference question?',
      choices: [
        'A moderate conclusion supported by text clues',
        'An extreme claim using "always" or "never"',
        'A detail copied from an unrelated paragraph',
      ],
      correctIndex: 0,
      revealAr: 'Inference questions reward careful conclusions strictly grounded in passage clues.',
      actionLabelAr: 'Check Clues',
    },
    aliases: ['step_reading_inference', 'reading inference'],
    controls: [
      { kind: 'slider', id: 'clues', labelAr: 'Evidence clues matched', min: 1, max: 4, step: 1, defaultValue: 2 },
    ],
    compute(values) {
      const clues = num(values, 'clues', 2);
      const confidence = clues * 25;
      return {
        formulaLtr: `Clues → Best Supported Inference`,
        resultLabelAr: 'Evidence Match',
        resultValueLtr: `${confidence}%`,
        insightAr: 'Always verify that your choice is implied by at least one sentence in the text.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Clue Match', value: confidence, max: 100, unit: '%' },
        checkQuestion: makeStepCheck(
          'When a passage says "Sales fell sharply after the price hike", what is inferred?',
          'Higher prices may have reduced demand',
          ['The store closed permanently', 'Customers preferred higher prices', 'Quality dropped to zero'],
          'It is a cautious, text-supported conclusion without extreme assumptions.'
        ),
      };
    },
  },
  {
    id: 'step_grammar_tenses',
    track: 'step',
    subject: 'step',
    titleAr: 'STEP — Grammar: Verb Tenses',
    summaryAr: 'Match time markers (since, for, yesterday, by tomorrow) to the exact tense.',
    trapNoteAr: 'Use "since" with a starting point (since 2021) and "for" with a duration (for 3 years).',
    prediction: {
      promptAr: 'Choose the correct form: "She ___ in Riyadh since 2021."',
      choices: ['lived', 'has lived', 'lives yesterday'],
      correctIndex: 1,
      revealAr: 'Time marker "since + point in time" requires the present perfect (has lived).',
      actionLabelAr: 'Match Tense',
    },
    aliases: ['step_grammar_tenses', 'verb tenses'],
    controls: [
      { kind: 'slider', id: 'tense', labelAr: 'Timeline marker (1=Past, 2=Perf, 3=Fut)', min: 1, max: 3, step: 1, defaultValue: 2 },
    ],
    compute(values) {
      const t = num(values, 'tense', 2);
      const labels: Record<number, string> = {
        1: 'yesterday → V2 (Past)',
        2: 'since/for → has/have + V3',
        3: 'by tomorrow → will have + V3',
      };
      return {
        formulaLtr: labels[t] ?? labels[2],
        resultLabelAr: 'Target Pattern',
        resultValueLtr: labels[t] ?? labels[2],
        insightAr: 'Scan the sentence for time expressions before reading the verb choices.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Timeline Step', value: t, max: 3, unit: '' },
        checkQuestion: makeStepCheck(
          'Choose the correct completion: "They ___ the project for two weeks."',
          'have worked',
          ['worked yesterday', 'are work', 'will worked'],
          '"for + duration" connects past to present with present perfect.'
        ),
      };
    },
  },
  {
    id: 'step_grammar_conditionals',
    track: 'step',
    subject: 'step',
    titleAr: 'STEP — Grammar: Conditionals',
    summaryAr: 'Align the if-clause tense with the main-clause modal verb.',
    trapNoteAr: 'Never put "will" inside the if-clause in standard first conditionals.',
    prediction: {
      promptAr: 'Complete: "If it rains tomorrow, we ___ indoors."',
      choices: ['stayed', 'would stay', 'will stay'],
      correctIndex: 2,
      revealAr: 'First conditional pattern: If + present simple, will + base verb.',
      actionLabelAr: 'Test Condition',
    },
    aliases: ['step_grammar_conditionals', 'conditionals'],
    controls: [
      { kind: 'slider', id: 'type', labelAr: 'Conditional Type (1, 2, 3)', min: 1, max: 3, step: 1, defaultValue: 1 },
    ],
    compute(values) {
      const tp = num(values, 'type', 1);
      const map: Record<number, string> = {
        1: 'If + V1 → will + V1',
        2: 'If + V2 → would + V1',
        3: 'If + had V3 → would have V3',
      };
      return {
        formulaLtr: map[tp] ?? map[1],
        resultLabelAr: `Type ${tp} Structure`,
        resultValueLtr: map[tp] ?? map[1],
        insightAr: 'Identify the verb form in the complete half first, then match its pair.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Type', value: tp, max: 3, unit: '' },
        checkQuestion: makeStepCheck(
          'Complete: "If I had studied harder, I ___ the exam."',
          'would have passed',
          ['will pass', 'passed', 'would pass'],
          'Third conditional uses "would have + V3" with "if + had + V3".'
        ),
      };
    },
  },
  {
    id: 'step_grammar_passive',
    track: 'step',
    subject: 'step',
    titleAr: 'STEP — Grammar: Passive Voice',
    summaryAr: 'Spot the receiver of the action and confirm "be + V3" structure.',
    trapNoteAr: 'Every passive sentence must contain a form of "be" followed by past participle (V3).',
    prediction: {
      promptAr: 'Choose the passive form: "The new library ___ in 2024."',
      choices: ['was opened', 'opened itself', 'has opening'],
      correctIndex: 0,
      revealAr: 'A library receives the action, so we use past passive: was + V3 (opened).',
      actionLabelAr: 'Check Voice',
    },
    aliases: ['step_grammar_passive', 'passive voice'],
    controls: [
      { kind: 'slider', id: 'step', labelAr: 'Voice check step (1-3)', min: 1, max: 3, step: 1, defaultValue: 2 },
    ],
    compute(values) {
      const s = num(values, 'step', 2);
      return {
        formulaLtr: `Object + be + V3 (+ by agent)`,
        resultLabelAr: 'Check Step',
        resultValueLtr: `Step ${s} / 3`,
        insightAr: 'Clue word "by + agent" strongly signals passive voice.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Voice Check', value: s, max: 3, unit: '' },
        checkQuestion: makeStepCheck(
          'Choose the correct passive form: "The report ___ by the manager tomorrow."',
          'will be signed',
          ['will sign', 'is signing', 'signed'],
          'Future passive uses "will be + V3".'
        ),
      };
    },
  },
  {
    id: 'step_vocabulary_context',
    track: 'step',
    subject: 'step',
    titleAr: 'STEP — Vocabulary in Context',
    summaryAr: 'Use contrast words (however, although) and synonym clues to guess meaning.',
    trapNoteAr: 'A contrast connector flips the polarity of the unknown word.',
    prediction: {
      promptAr: 'In "The task looked easy; however, it proved ___", the blank means:',
      choices: ['simple', 'difficult', 'fast'],
      correctIndex: 1,
      revealAr: 'The connector "however" reverses "easy", pointing directly to "difficult".',
      actionLabelAr: 'Find Meaning',
    },
    aliases: ['step_vocabulary_context', 'vocabulary context'],
    controls: [
      { kind: 'slider', id: 'clues', labelAr: 'Context clues spotted', min: 1, max: 4, step: 1, defaultValue: 3 },
    ],
    compute(values) {
      const clues = num(values, 'clues', 3);
      return {
        formulaLtr: `Connector → Tone (+/-) → Eliminate`,
        resultLabelAr: 'Guess Confidence',
        resultValueLtr: `${clues * 25}%`,
        insightAr: 'Substitute your chosen synonym back into the sentence to verify natural flow.',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Match %', value: clues * 25, max: 100, unit: '%' },
        checkQuestion: makeStepCheck(
          'In "Although the hall was vast, it felt crowded", "vast" means:',
          'very large',
          ['tiny', 'quiet', 'dark'],
          '"Although" contrasts "vast" with "crowded", so "vast" means very large.'
        ),
      };
    },
  },
  {
    id: 'step_listening_strategy',
    track: 'step',
    subject: 'step',
    titleAr: 'STEP — Listening Strategy',
    summaryAr: 'Preview the question stem and note numbers, places, and key nouns first.',
    trapNoteAr: 'Focus on stressed keywords and contrast markers (but, actually, instead).',
    prediction: {
      promptAr: 'What should you do FIRST before a STEP listening clip starts?',
      choices: [
        'Write down every word',
        'Translate the speaker literally',
        'Preview the question stem for target keywords',
      ],
      correctIndex: 2,
      revealAr: 'Previewing the question tells your ear whether to listen for a time, place, or reason.',
      actionLabelAr: 'Apply Strategy',
    },
    aliases: ['step_listening_strategy', 'listening strategy'],
    controls: [
      { kind: 'slider', id: 'focus', labelAr: 'Keywords tracked', min: 1, max: 5, step: 1, defaultValue: 3 },
    ],
    compute(values) {
      const f = num(values, 'focus', 3);
      return {
        formulaLtr: `Preview → Track Keywords → Match`,
        resultLabelAr: 'Recall Score',
        resultValueLtr: `${f * 20}%`,
        insightAr: 'Speakers often correct an earlier detail right after "actually" or "sorry".',
        visual: { kind: 'physics-bar-meter', labelLtr: 'Focus %', value: f * 20, max: 100, unit: '%' },
        checkQuestion: makeStepCheck(
          'Speaker says: "Meet at 3 PM—actually, let us make it 4 PM." What is the final time?',
          '4 PM',
          ['3 PM', '2 PM', '5 PM'],
          'Always track the correction following "actually".'
        ),
      };
    },
  },
];

export const STEP_SKILL_LABS: readonly LabSkillDefinition[] = RAW_STEP_LABS.map((lab) => {
  const specPred: LabPredictionPrompt | undefined = lab.prediction;
  if (!specPred) {
    throw new Error(`Missing prediction for STEP lab '${lab.id}'`);
  }
  const shuffled = shuffleOptionsDeterministic<string>(
    specPred.choices,
    specPred.correctIndex,
    `${lab.id}:prediction`
  );
  const choices: readonly [string, string, string] = [
    shuffled.options[0],
    shuffled.options[1],
    shuffled.options[2],
  ];
  const correctIndex: 0 | 1 | 2 =
    shuffled.correctIndex === 1 ? 1 : shuffled.correctIndex === 2 ? 2 : 0;
  return {
    ...lab,
    prediction: {
      ...specPred,
      choices,
      correctIndex,
    },
  };
});
