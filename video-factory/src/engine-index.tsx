import React from "react";
import { Composition, registerRoot } from "remotion";
import { WhiteboardEngine, LessonProps } from "./engine/WhiteboardEngine";
import sampleLesson from "../lessons/01-math-derivative.json";

const EngineRoot: React.FC = () => {
  return (
    <Composition
      id="WhiteboardLesson"
      component={WhiteboardEngine}
      durationInFrames={Math.round((sampleLesson as LessonProps).durationInSeconds * 30)}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={sampleLesson as LessonProps}
      calculateMetadata={({ props }) => ({
        durationInFrames: Math.round(props.durationInSeconds * 30),
      })}
    />
  );
};

registerRoot(EngineRoot);
