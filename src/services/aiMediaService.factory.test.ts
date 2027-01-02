import { describe, expect, it } from 'vitest';
import {
  answerDistributionReasons,
  computeFactoryContentHash,
  findDuplicateReason,
  listeningAudioBlocksPublish,
  normalizeStemForDedupe,
  stemSimilarity,
  validateQuestionQuality,
  type QuestionQualityCandidate,
} from './aiMediaService';

const baseCandidate: QuestionQualityCandidate = {
  exam_id: 'exam-1',
  section_id: 'section-1',
  skill_id: 'skill-1',
  stem_ar: 'What is the main idea of the passage?',
  passage_text: Array.from({ length: 200 }, (_, i) => `word${i}`).join(' '),
  option_a: 'Alpha',
  option_b: 'Beta',
  option_c: 'Gamma',
  option_d: 'Delta',
  correct_option: 'B',
  explanation_ar: 'الشرح',
  distractor_explanations: { A: 'فخ أول', C: 'فخ ثان', D: 'فخ ثالث' },
};

describe('STEP factory quality gates', () => {
  it('accepts a complete candidate inside the passage word range', () => {
    const result = validateQuestionQuality(baseCandidate, {
      passageWords: [180, 320],
      requirePassage: true,
    });
    expect(result.valid).toBe(true);
    expect(result.isExplanationComplete).toBe(true);
  });

  it('rejects missing distractor rationales (all 3 required)', () => {
    const result = validateQuestionQuality({
      ...baseCandidate,
      distractor_explanations: { A: 'فخ واحد فقط' },
    });
    expect(result.valid).toBe(false);
    expect(result.reasons).toContain('missing_distractor_rationales_all_3_required');
  });

  it('rejects a passage outside the word range', () => {
    const result = validateQuestionQuality(
      { ...baseCandidate, passage_text: 'too short passage here' },
      { passageWords: [180, 320], requirePassage: true }
    );
    expect(result.valid).toBe(false);
    expect(result.reasons.some((r) => r.startsWith('passage_word_count_'))).toBe(true);
  });

  it('rejects duplicate options and missing explanation', () => {
    const result = validateQuestionQuality({
      ...baseCandidate,
      option_d: 'Alpha',
      explanation_ar: '',
    });
    expect(result.reasons).toContain('invalid_or_duplicate_options');
    expect(result.reasons).toContain('missing_explanation');
  });
});

describe('STEP factory dedupe', () => {
  it('normalizes punctuation, case and Arabic diacritics', () => {
    expect(normalizeStemForDedupe('  What IS this?! ')).toBe('what is this');
    expect(normalizeStemForDedupe('مَا هٰذَا؟')).toBe('ما هذا');
  });

  it('flags exact and >=0.85-similar stems, passes distinct stems', () => {
    const fingerprints = [
      {
        section_id: 'section-1',
        stem_ar: 'What does the speaker say about the new library opening hours today',
        content_hash: 'q_deadbeef_10',
      },
    ];
    expect(
      findDuplicateReason(
        {
          section_id: 'section-1',
          stem_ar: 'What does the speaker say about the new library opening hours today?',
          content_hash: 'q_other_1',
        },
        fingerprints
      )
    ).toBe('duplicate_stem_exact');
    expect(
      stemSimilarity(
        'What does the speaker say about the new library opening hours',
        fingerprints[0].stem_ar
      )
    ).toBeGreaterThanOrEqual(0.85);
    expect(
      findDuplicateReason(
        {
          section_id: 'section-1',
          stem_ar: 'Which train does the woman decide to take to the airport',
          content_hash: 'q_other_2',
        },
        fingerprints
      )
    ).toBeNull();
    expect(
      findDuplicateReason(
        { section_id: 'section-1', stem_ar: 'unrelated stem', content_hash: 'q_deadbeef_10' },
        fingerprints
      )
    ).toBe('duplicate_content_hash');
  });

  it('hash is stable and option-sensitive', () => {
    const h1 = computeFactoryContentHash('Stem?', 'A1', 'B1', 'C1', 'D1');
    const h2 = computeFactoryContentHash('stem', 'a1', 'b1', 'c1', 'd1');
    const h3 = computeFactoryContentHash('Stem?', 'A2', 'B1', 'C1', 'D1');
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });
});

describe('STEP factory publish guards', () => {
  it('blocks publishing listening drafts with TODO or missing audio', () => {
    expect(
      listeningAudioBlocksPublish({
        listening_script: 'Man: Hello.',
        audio_url: 'TODO://step-audio/STEP-LF-ABC123.mp3',
      })
    ).toBe(true);
    expect(
      listeningAudioBlocksPublish({ listening_script: 'Man: Hello.', audio_url: null })
    ).toBe(true);
    expect(
      listeningAudioBlocksPublish({
        listening_script: 'Man: Hello.',
        audio_url: 'https://example.com/audio.mp3',
      })
    ).toBe(false);
    expect(listeningAudioBlocksPublish({ listening_script: null, audio_url: null })).toBe(false);
  });

  it('flags skewed answer distribution', () => {
    expect(answerDistributionReasons(['A', 'A', 'A', 'A'])).toContain(
      'answer_distribution_all_same_letter'
    );
    expect(answerDistributionReasons(['A', 'A', 'A', 'B'])).toContain(
      'answer_distribution_letter_over_60pct'
    );
    expect(answerDistributionReasons(['A', 'B', 'C', 'A'])).toEqual([]);
    expect(answerDistributionReasons(['A', 'B'])).toEqual([]);
  });
});
