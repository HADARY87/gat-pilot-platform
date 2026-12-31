import React from 'react';
import { Composition, getInputProps, type CalculateMetadataFunction } from 'remotion';
import { SkillMasteryVideo } from './SkillMasteryVideo';
import type { SceneTimingManifest, SkillLessonData } from './types';
import defaultLesson from './data/quant-powers.json';
import defaultTiming from './data/quant-powers-timing.json';

import { QuantPctChange, QUANT_PCT_CHANGE_FPS, QUANT_PCT_CHANGE_FRAMES } from './compositions/QuantPctChange';
import { FPS as B1_FPS } from './batch1/shared';
import { MathDerivativeVideo, MATH_DERIVATIVE_DURATION_S } from './batch1/MathDerivativeVideo';
import { PhysPhotoelectricVideo, PHYS_PHOTOELECTRIC_DURATION_S } from './batch1/PhysPhotoelectricVideo';
import { BioDnaVideo, BIO_DNA_DURATION_S } from './batch1/BioDnaVideo';
import { GatAnalogyVideo, GAT_ANALOGY_DURATION_S } from './batch1/GatAnalogyVideo';
import { SkillVideoVertical, type SkillVideoVerticalProps } from './batch1/SkillVideoVertical';
import { NewtonFullPreview, NEWTON_FULL_DURATION_S, NEWTON_FULL_FPS } from './batch1/NewtonFullPreview';
export interface SkillCompositionProps {
  lesson: SkillLessonData;
  timing: SceneTimingManifest;
  [key: string]: unknown;
}

const typedDefaultLesson = defaultLesson as unknown as SkillLessonData;
const typedDefaultTiming = defaultTiming as unknown as SceneTimingManifest;

function isValidLesson(value: unknown): value is SkillLessonData {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return Boolean(
    candidate.scene1Trap &&
      candidate.scene2Decode &&
      candidate.scene3Trick &&
      candidate.scene4Patterns &&
      candidate.scene5Challenge
  );
}

function isValidTiming(value: unknown): value is SceneTimingManifest {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.fps === 'number' &&
    candidate.fps > 0 &&
    typeof candidate.totalFrames === 'number' &&
    candidate.totalFrames > 0 &&
    Array.isArray(candidate.scenes) &&
    candidate.scenes.length >= 5
  );
}

function resolveCompositionProps(rawProps: unknown): SkillCompositionProps {
  const input = (rawProps && typeof rawProps === 'object'
    ? rawProps
    : {}) as Record<string, unknown>;

  const resolvedLesson = isValidLesson(input.lesson)
    ? input.lesson
    : typedDefaultLesson;

  const resolvedTiming = isValidTiming(input.timing)
    ? input.timing
    : typedDefaultTiming;

  return {
    lesson: resolvedLesson,
    timing: resolvedTiming,
  };
}

const calculateSkillMetadata: CalculateMetadataFunction<SkillCompositionProps> = ({
  props,
}) => {
  const safeTiming = isValidTiming(props.timing) ? props.timing : typedDefaultTiming;
  return {
    fps: safeTiming.fps,
    durationInFrames: safeTiming.totalFrames,
    props: {
      lesson: isValidLesson(props.lesson) ? props.lesson : typedDefaultLesson,
      timing: safeTiming,
    },
  };
};

export const RemotionRoot: React.FC = () => {
  const initialProps = resolveCompositionProps(getInputProps());

  return (
    <>
      <Composition
        id="QuantPowers"
        component={SkillMasteryVideo as React.ComponentType<Record<string, unknown>>}
        width={720}
        height={720}
        fps={initialProps.timing.fps}
        durationInFrames={initialProps.timing.totalFrames}
        defaultProps={initialProps as Record<string, unknown>}
        calculateMetadata={
          calculateSkillMetadata as unknown as CalculateMetadataFunction<Record<string, unknown>>
        }
      />
      <Composition
        id="SkillLesson"
        component={SkillMasteryVideo as React.ComponentType<Record<string, unknown>>}
        width={720}
        height={720}
        fps={initialProps.timing.fps}
        durationInFrames={initialProps.timing.totalFrames}
        defaultProps={initialProps as Record<string, unknown>}
        calculateMetadata={
          calculateSkillMetadata as unknown as CalculateMetadataFunction<Record<string, unknown>>
        }
      />
      <Composition id="QuantPctChange" component={QuantPctChange} durationInFrames={QUANT_PCT_CHANGE_FRAMES} fps={QUANT_PCT_CHANGE_FPS} width={1920} height={1080} />
      <Composition id="07-math-derivative-vertical" component={MathDerivativeVideo} durationInFrames={Math.round(MATH_DERIVATIVE_DURATION_S * B1_FPS)} fps={B1_FPS} width={1080} height={1920} />
      <Composition id="07-math-derivative-horizontal" component={MathDerivativeVideo} durationInFrames={Math.round(MATH_DERIVATIVE_DURATION_S * B1_FPS)} fps={B1_FPS} width={1920} height={1080} />
      <Composition id="12-phys-photoelectric-vertical" component={PhysPhotoelectricVideo} durationInFrames={Math.round(PHYS_PHOTOELECTRIC_DURATION_S * B1_FPS)} fps={B1_FPS} width={1080} height={1920} />
      <Composition id="12-phys-photoelectric-horizontal" component={PhysPhotoelectricVideo} durationInFrames={Math.round(PHYS_PHOTOELECTRIC_DURATION_S * B1_FPS)} fps={B1_FPS} width={1920} height={1080} />
      <Composition id="18-bio-dna-vertical" component={BioDnaVideo} durationInFrames={Math.round(BIO_DNA_DURATION_S * B1_FPS)} fps={B1_FPS} width={1080} height={1920} />
      <Composition id="18-bio-dna-horizontal" component={BioDnaVideo} durationInFrames={Math.round(BIO_DNA_DURATION_S * B1_FPS)} fps={B1_FPS} width={1920} height={1080} />
      <Composition id="04-gat-analogy-vertical" component={GatAnalogyVideo} durationInFrames={Math.round(GAT_ANALOGY_DURATION_S * B1_FPS)} fps={B1_FPS} width={1080} height={1920} />
      <Composition id="04-gat-analogy-horizontal" component={GatAnalogyVideo} durationInFrames={Math.round(GAT_ANALOGY_DURATION_S * B1_FPS)} fps={B1_FPS} width={1920} height={1080} />
      <Composition
        id="NewtonFullPreview"
        component={NewtonFullPreview}
        durationInFrames={Math.round(NEWTON_FULL_DURATION_S * NEWTON_FULL_FPS)}
        fps={NEWTON_FULL_FPS}
        width={540}
        height={960}
      />
      <Composition
        id="SkillVideoVertical"
        component={SkillVideoVertical as React.ComponentType<Record<string, unknown>>}
        width={1080}
        height={1920}
        fps={30}
        durationInFrames={300}
        defaultProps={{
          audioFile: 'batch1/07-math-derivative.mp3',
          timing: { durationSeconds: 10, stageStarts: [0, 2, 4, 6, 8], pointStarts: [0], testStart: 8, revealStart: 9, closingStart: 9.5 },
          skill: {
            id: 'sample',
            subject: 'رياضيات',
            title: 'عينة',
            sceneType: 'curve',
            stages: ['الفخ', 'الفكرة', 'الحيلة', 'أمثلة', 'اختبر نفسك'],
            equations: [{ stageIndex: 0, title: 'مثال', expr: 'f(x) = x²', isLtr: true }],
            summaryPoints: ['نقطة 1'],
            test: { question: '4x³ − 2x', questionIsLtr: true, options: [{ key: 'A', text: '12x² − 2', correct: true }, { key: 'B', text: '4x² − 2' }, { key: 'C', text: '12x³ − 2' }] },
          },
        } as unknown as Record<string, unknown>}
        calculateMetadata={({ props }) => {
          const p = props as unknown as SkillVideoVerticalProps;
          const fps = p.timing?.fps ?? 30;
          const dur = Math.max(1, p.timing?.durationSeconds ?? 10);
          return { fps, durationInFrames: Math.round(dur * fps), props };
        }}
      />
    </>
  );
};
