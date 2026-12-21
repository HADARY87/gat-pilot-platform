import React from 'react';
import { Composition, getInputProps, type CalculateMetadataFunction } from 'remotion';
import { SkillMasteryVideo } from './SkillMasteryVideo';
import type { SceneTimingManifest, SkillLessonData } from './types';
import defaultLesson from './data/quant-powers.json';
import defaultTiming from './data/quant-powers-timing.json';

import { QuantPctChange, QUANT_PCT_CHANGE_FPS, QUANT_PCT_CHANGE_FRAMES } from './compositions/QuantPctChange';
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
    </>
  );
};
