import React from 'react';
import { Audio, Sequence, staticFile } from 'remotion';
import { CockpitChrome } from './components/CockpitChrome';
import { Scene1Trap } from './scenes/Scene1Trap';
import { Scene2Decode } from './scenes/Scene2Decode';
import { Scene3Trick } from './scenes/Scene3Trick';
import { Scene4Patterns } from './scenes/Scene4Patterns';
import { Scene5Challenge } from './scenes/Scene5Challenge';
import { getExamPalette } from './theme';
import type { SceneTimingManifest, SkillLessonData } from './types';

export type SkillMasteryVideoProps = {
  lesson: SkillLessonData;
  timing: SceneTimingManifest;
};

export const SkillMasteryVideo: React.FC<SkillMasteryVideoProps> = ({ lesson, timing }) => {
  const palette = getExamPalette(lesson.examType, lesson.skillTier);
  const isGat = lesson.examType === 'GAT';
  const [s1, s2, s3, s4, s5] = timing.scenes;

  const sceneRanges: readonly [number, number][] = timing.scenes.map((s) => [
    s.from,
    s.from + s.durationInFrames,
  ]);

  return (
    <CockpitChrome
      palette={palette}
      brandNameAr={lesson.brandNameAr}
      skillBadgeAr={lesson.skillBadgeAr}
      chapters={lesson.chapters}
      sceneRanges={sceneRanges}
      arabicNotation={isGat}
    >
      {/* Scene 1: الفخ + Voiceover (1.45x) + Pop & Crimson Cross SFX */}
      <Sequence from={s1.from} durationInFrames={s1.durationInFrames} layout="none">
        <Audio src={staticFile(s1.audioFile)} volume={1.45} />
        <Sequence from={0} layout="none">
          <Audio src={staticFile('sfx/pop.wav')} volume={0.4} />
        </Sequence>
        <Sequence from={Math.round(0.45 * s1.durationInFrames)} layout="none">
          <Audio src={staticFile('sfx/cross.wav')} volume={0.46} />
        </Sequence>
        <Scene1Trap data={lesson.scene1Trap} arabicNotation={isGat} />
      </Sequence>

      {/* Scene 2: فك الشفرة + Voiceover (1.45x) + Whoosh + Step Pops + Circle Scratch */}
      <Sequence from={s2.from} durationInFrames={s2.durationInFrames} layout="none">
        <Audio src={staticFile(s2.audioFile)} volume={1.45} />
        <Sequence from={0} layout="none">
          <Audio src={staticFile('sfx/whoosh.wav')} volume={0.42} />
        </Sequence>
        <Sequence from={Math.round(0.36 * s2.durationInFrames)} layout="none">
          <Audio src={staticFile('sfx/pop.wav')} volume={0.38} />
        </Sequence>
        <Sequence from={Math.round(0.65 * s2.durationInFrames)} layout="none">
          <Audio src={staticFile('sfx/scratch.wav')} volume={0.44} />
        </Sequence>
        <Scene2Decode data={lesson.scene2Decode} palette={palette} arabicNotation={isGat} />
      </Sequence>

      {/* Scene 3: حيلة الـ 3 ثوانٍ + Voiceover (1.45x) + Whoosh + Highlighter Scratch + Ding */}
      <Sequence from={s3.from} durationInFrames={s3.durationInFrames} layout="none">
        <Audio src={staticFile(s3.audioFile)} volume={1.45} />
        <Sequence from={0} layout="none">
          <Audio src={staticFile('sfx/whoosh.wav')} volume={0.42} />
        </Sequence>
        <Sequence from={Math.round(0.25 * s3.durationInFrames)} layout="none">
          <Audio src={staticFile('sfx/scratch.wav')} volume={0.4} />
        </Sequence>
        <Sequence from={Math.round(0.65 * s3.durationInFrames)} layout="none">
          <Audio src={staticFile('sfx/ding.wav')} volume={0.48} />
        </Sequence>
        <Scene3Trick data={lesson.scene3Trick} arabicNotation={isGat} />
      </Sequence>

      {/* Scene 4: مصفوفة الأنماط + Voiceover (1.45x) + Whoosh + Pattern Pops & Checkmarks */}
      <Sequence from={s4.from} durationInFrames={s4.durationInFrames} layout="none">
        <Audio src={staticFile(s4.audioFile)} volume={1.45} />
        <Sequence from={0} layout="none">
          <Audio src={staticFile('sfx/whoosh.wav')} volume={0.42} />
        </Sequence>
        <Sequence from={Math.round(0.14 * s4.durationInFrames)} layout="none">
          <Audio src={staticFile('sfx/pop.wav')} volume={0.38} />
        </Sequence>
        <Sequence from={Math.round(0.42 * s4.durationInFrames)} layout="none">
          <Audio src={staticFile('sfx/pop.wav')} volume={0.38} />
        </Sequence>
        <Sequence from={Math.round(0.7 * s4.durationInFrames)} layout="none">
          <Audio src={staticFile('sfx/ding.wav')} volume={0.42} />
        </Sequence>
        <Scene4Patterns data={lesson.scene4Patterns} palette={palette} arabicNotation={isGat} />
      </Sequence>

      {/* Scene 5: تحدي الـ 5 ثوانٍ + الخاتمة + Voiceover (1.45x) + Whoosh + Ticks + Ding */}
      <Sequence from={s5.from} durationInFrames={s5.durationInFrames} layout="none">
        <Audio src={staticFile(s5.audioFile)} volume={1.45} />
        <Sequence from={0} layout="none">
          <Audio src={staticFile('sfx/whoosh.wav')} volume={0.42} />
        </Sequence>
        <Sequence from={Math.round(0.3 * s5.durationInFrames)} layout="none">
          <Audio src={staticFile('sfx/tick.wav')} volume={0.42} />
        </Sequence>
        <Sequence from={Math.round(0.37 * s5.durationInFrames)} layout="none">
          <Audio src={staticFile('sfx/tick.wav')} volume={0.42} />
        </Sequence>
        <Sequence from={Math.round(0.45 * s5.durationInFrames)} layout="none">
          <Audio src={staticFile('sfx/tick.wav')} volume={0.42} />
        </Sequence>
        <Sequence from={Math.round(0.52 * s5.durationInFrames)} layout="none">
          <Audio src={staticFile('sfx/ding.wav')} volume={0.48} />
        </Sequence>
        <Scene5Challenge data={lesson.scene5Challenge} palette={palette} arabicNotation={isGat} />
      </Sequence>
    </CockpitChrome>
  );
};
