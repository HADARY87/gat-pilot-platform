import React from 'react';
import { Composition } from 'remotion';
import quantPowersData from './data/quant-powers.json';
import quantPowersTiming from './data/quant-powers-timing.json';
import { SkillMasteryVideo } from './SkillMasteryVideo';
import type { SceneTimingManifest, SkillLessonData } from './types';

const defaultLesson = quantPowersData as SkillLessonData;
const defaultTiming = quantPowersTiming as SceneTimingManifest;

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="QuantPowers"
      component={SkillMasteryVideo}
      durationInFrames={defaultTiming.totalFrames}
      fps={defaultTiming.fps}
      width={720}
      height={720}
      defaultProps={{
        lesson: defaultLesson,
        timing: defaultTiming,
      }}
    />
  );
};
